import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface ColabSessionInfo {
  name: string;
  gpu: string;
  status: string;
  accountId?: string;
  accountLabel?: string;
  raw?: string;
}

export interface AutoStopGuardInfo {
  active: boolean;
  pid?: number;
  minutes?: number;
  session?: string | null;
  expiresAt?: string;
  remainingSeconds?: number;
}

export interface AccountRecord {
  id: string;
  label: string;
  email?: string | null;
  addedAt: string;
}

export interface AccountStatusSummary {
  id: string;
  label: string;
  email?: string | null;
  isActive: boolean;
  authenticated: boolean;
  balance: number | null;
  burnRate: number | null;
  estimatedL4Hours: number | null;
  eligibleGpus: string[];
  sessions: ColabSessionInfo[];
}

export interface ColabStatusPayload {
  cliInstalled: boolean;
  cliPath: string | null;
  authenticated: boolean;
  authUrl?: string | null;
  balance: number | null;
  totalBalance: number | null;
  burnRate: number | null;
  estimatedL4Hours: number | null;
  eligibleGpus: string[];
  activeAccountId: string | null;
  accounts: AccountStatusSummary[];
  sessions: ColabSessionInfo[];
  guard: AutoStopGuardInfo;
  rawUsage?: string;
  rawSessions?: string;
  error?: string | null;
  checkedAt: string;
}

export interface OutputFileItem {
  name: string;
  path: string;
  uri: string;
  kind: 'video' | 'image' | 'audio' | 'subtitle' | 'notebook' | 'file';
  sizeBytes: number;
  modifiedAt: string;
  thumbDataUrl?: string;
}

const REAL_HOME = homedir();
const REAL_COLAB_CONFIG_DIR = join(REAL_HOME, '.config', 'colab-cli');
const REAL_TOKEN_FILE = join(REAL_COLAB_CONFIG_DIR, 'token.json');
const L4_CU_PER_HOUR = 2.33;

export function getDataDir(): string {
  const dir = process.env.COLAB_STUDIO_DATA_DIR || join(REAL_HOME, '.config', 'colab-studio');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function getOutputsDir(): string {
  const dir = join(getDataDir(), 'outputs');
  mkdirSync(dir, { recursive: true });
  return dir;
}

function getAccountsDir(): string {
  const dir = join(getDataDir(), 'accounts');
  mkdirSync(dir, { recursive: true });
  return dir;
}

function getAccountsIndexPath(): string {
  return join(getAccountsDir(), 'index.json');
}

function getAccountHomeDir(accountId: string): string {
  const dir = join(getAccountsDir(), accountId, 'home');
  mkdirSync(join(dir, '.config', 'colab-cli'), { recursive: true });
  return dir;
}

export function getActiveAccountContext(): { accountId: string | null; customHome?: string } {
  const index = loadAccountsIndex();
  if (!index.activeAccountId) return { accountId: null };
  return {
    accountId: index.activeAccountId,
    customHome: getAccountHomeDir(index.activeAccountId),
  };
}

function getAccountLegacyTokenFile(accountId: string): string {
  return join(getAccountHomeDir(accountId), '.config', 'colab-cli', 'token.json');
}

function getAccountKeyringTokenFile(accountId: string): string {
  return join(getAccountHomeDir(accountId), '.config', 'colab-cli', 'keyring_token.json');
}

function findExistingAccountTokenFile(accountId: string): string | null {
  const kr = getAccountKeyringTokenFile(accountId);
  if (existsSync(kr)) return kr;
  const legacy = getAccountLegacyTokenFile(accountId);
  if (existsSync(legacy)) return legacy;
  return null;
}

function syncAccountTokenFiles(accountId: string, sourcePath: string): void {
  const targets = [getAccountKeyringTokenFile(accountId), getAccountLegacyTokenFile(accountId)];
  for (const dst of targets) {
    if (resolve(dst) === resolve(sourcePath)) continue;
    try {
      copyFileSync(sourcePath, dst);
      chmodSync(dst, 0o600);
    } catch {
      // ignore
    }
  }
}

const FILE_KEYRING_PY = `import os
from pathlib import Path
from keyring.backend import KeyringBackend


class FileKeyring(KeyringBackend):
    priority = 10

    def _token_path(self) -> Path:
        override = os.environ.get("COLAB_STUDIO_TOKEN_FILE")
        if override:
            return Path(override)
        return Path.home() / ".config" / "colab-cli" / "keyring_token.json"

    def get_password(self, service: str, username: str):
        p = self._token_path()
        if not p.exists():
            return None
        try:
            text = p.read_text(encoding="utf-8").strip()
            return text or None
        except OSError:
            return None

    def set_password(self, service: str, username: str, password: str):
        p = self._token_path()
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(password, encoding="utf-8")
        try:
            os.chmod(p, 0o600)
        except OSError:
            pass

    def delete_password(self, service: str, username: str):
        p = self._token_path()
        if p.exists():
            p.unlink()
`;

function ensureFileKeyringHelper(): string {
  const pyDir = join(getDataDir(), 'py');
  mkdirSync(pyDir, { recursive: true });
  const pyPath = join(pyDir, 'colab_studio_keyring.py');
  if (!existsSync(pyPath) || readFileSync(pyPath, 'utf8') !== FILE_KEYRING_PY) {
    writeFileSync(pyPath, FILE_KEYRING_PY, 'utf8');
  }
  return pyDir;
}

/**
 * 构造隔离且兼容 google-colab-cli 0.7.x / 0.8.x+ 的环境变量：
 * 通过 PYTHON_KEYRING_BACKEND 注入本地文件型 Keyring 后端，彻底避免
 * 覆盖 HOME 后 macOS 弹出「找不到用于存储 oauth_token 的钥匙串」。
 */
export function buildColabEnv(customHome?: string): NodeJS.ProcessEnv {
  const pyDir = ensureFileKeyringHelper();
  const effectiveHome = customHome || REAL_HOME;
  const colabCfgDir = join(effectiveHome, '.config', 'colab-cli');
  const legacyToken = join(colabCfgDir, 'token.json');
  const keyringToken = join(colabCfgDir, 'keyring_token.json');

  if (customHome) {
    mkdirSync(colabCfgDir, { recursive: true });
    // 双保险：同时写入 python_keyring/keyringrc.cfg，防止某些环境未透传 PYTHON_KEYRING_BACKEND
    const krCfgDir = join(customHome, '.config', 'python_keyring');
    mkdirSync(krCfgDir, { recursive: true });
    const krCfgPath = join(krCfgDir, 'keyringrc.cfg');
    const krCfgContent = `[backend]\ndefault-keyring=colab_studio_keyring.FileKeyring\nkeyring-path=${pyDir}\n`;
    if (!existsSync(krCfgPath) || readFileSync(krCfgPath, 'utf8') !== krCfgContent) {
      writeFileSync(krCfgPath, krCfgContent, 'utf8');
    }
    // 兼容从 0.7.x 升级到 0.8.x 的已有账号：自动迁移 token.json -> keyring_token.json
    if (existsSync(legacyToken) && !existsSync(keyringToken)) {
      try {
        copyFileSync(legacyToken, keyringToken);
        chmodSync(keyringToken, 0o600);
      } catch {
        // ignore
      }
    }
  }

  return {
    ...process.env,
    ...(customHome ? { HOME: customHome, XDG_CONFIG_HOME: join(customHome, '.config') } : {}),
    PATH: `/opt/homebrew/bin:/usr/local/bin:${join(REAL_HOME, '.local', 'bin')}:${process.env.PATH || ''}`,
    PYTHONPATH: process.env.PYTHONPATH ? `${pyDir}:${process.env.PYTHONPATH}` : pyDir,
    PYTHON_KEYRING_BACKEND: 'colab_studio_keyring.FileKeyring',
    COLAB_STUDIO_TOKEN_FILE: keyringToken,
    COLAB_CLI_ASSIGN_RETRIES: '0',
    NO_COLOR: '1',
    TERM: 'dumb',
  };
}

interface AccountsIndex {
  activeAccountId: string | null;
  accounts: AccountRecord[];
}

function loadAccountsIndex(): AccountsIndex {
  const p = getAccountsIndexPath();
  if (!existsSync(p)) {
    return { activeAccountId: null, accounts: [] };
  }
  try {
    const parsed = JSON.parse(readFileSync(p, 'utf8')) as Partial<AccountsIndex>;
    return {
      activeAccountId: parsed.activeAccountId ?? null,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
    };
  } catch {
    return { activeAccountId: null, accounts: [] };
  }
}

function saveAccountsIndex(index: AccountsIndex): void {
  writeFileSync(getAccountsIndexPath(), JSON.stringify(index, null, 2), 'utf8');
}

async function fetchEmailFromTokenFile(tokenPath: string): Promise<string | null> {
  if (!existsSync(tokenPath)) return null;
  try {
    const data = JSON.parse(readFileSync(tokenPath, 'utf8')) as {
      token?: string;
      account?: string;
    };
    if (data.account && data.account.includes('@')) {
      return data.account;
    }
    if (!data.token) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    try {
      const resp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${data.token}` },
        signal: ctrl.signal,
      });
      if (!resp.ok) return null;
      const info = (await resp.json()) as { email?: string };
      return info.email || null;
    } finally {
      clearTimeout(t);
    }
  } catch {
    return null;
  }
}

function shortLabelFromEmail(email: string | null | undefined, fallback: string): string {
  if (!email) return fallback;
  const at = email.indexOf('@');
  return at > 0 ? email.slice(0, at) : email;
}

async function syncInitialAccountFromSystem(): Promise<AccountsIndex> {
  const index = loadAccountsIndex();
  if (index.accounts.length === 0 && existsSync(REAL_TOKEN_FILE)) {
    const id = 'acc-default';
    syncAccountTokenFiles(id, REAL_TOKEN_FILE);
    const targetToken = findExistingAccountTokenFile(id) || getAccountLegacyTokenFile(id);
    const email = await fetchEmailFromTokenFile(targetToken);
    const rec: AccountRecord = {
      id,
      label: shortLabelFromEmail(email, '主账号'),
      email,
      addedAt: new Date().toISOString(),
    };
    index.accounts.push(rec);
    index.activeAccountId = id;
    saveAccountsIndex(index);
  } else if (index.accounts.length > 0 && !index.activeAccountId) {
    index.activeAccountId = index.accounts[0].id;
    saveAccountsIndex(index);
  }
  return index;
}

export function findColabBin(): string | null {
  const candidates = [
    join(REAL_HOME, '.local', 'bin', 'colab'),
    '/opt/homebrew/bin/colab',
    '/usr/local/bin/colab',
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

interface ExecResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  needsAuth: boolean;
  authUrl: string | null;
}

function stripBanner(text: string): string {
  return text
    .split('\n')
    .filter((line) => !line.trim().startsWith('[colab]'))
    .join('\n')
    .trim();
}

export function runColabCommand(
  args: string[],
  timeoutMs = 15000,
  customHome?: string,
): Promise<ExecResult> {
  const bin = findColabBin();
  if (!bin) {
    return Promise.resolve({
      code: 127,
      stdout: '',
      stderr: 'colab CLI not found',
      timedOut: false,
      needsAuth: false,
      authUrl: null,
    });
  }

  return new Promise((resolvePromise) => {
    const child = spawn(bin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: buildColabEnv(customHome),
    });

    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;
    let needsAuth = false;
    let authUrl: string | null = null;

    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ code, stdout, stderr, timedOut, needsAuth, authUrl });
    };

    const inspectForAuth = (chunk: string) => {
      const combined = stdout + '\n' + stderr + '\n' + chunk;
      if (
        combined.includes('To authorize colab-cli') ||
        combined.includes('Enter the authorization code') ||
        combined.includes('accounts.google.com/o/oauth2/auth')
      ) {
        needsAuth = true;
        const m = combined.match(/https:\/\/accounts\.google\.com\/o\/oauth2\/auth[^\s]+/);
        if (m) authUrl = m[0];
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
      }
    };

    child.stdout.on('data', (buf: Buffer) => {
      const s = buf.toString('utf8');
      stdout += s;
      inspectForAuth(s);
    });

    child.stderr.on('data', (buf: Buffer) => {
      const s = buf.toString('utf8');
      stderr += s;
      inspectForAuth(s);
    });

    child.on('error', (err) => {
      stderr += String(err);
      finish(1);
    });

    child.on('close', (code) => {
      finish(code);
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish(null);
    }, timeoutMs);
  });
}

function parseUsageOutput(raw: string): {
  balance: number | null;
  burnRate: number | null;
  eligibleGpus: string[];
} {
  const jsonMatch = raw.match(/\{"currentBalance"[\s\S]*?\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        currentBalance?: number;
        consumptionRateHourly?: number;
        eligibleGpus?: string[];
      };
      return {
        balance: typeof parsed.currentBalance === 'number' ? parsed.currentBalance : null,
        burnRate:
          typeof parsed.consumptionRateHourly === 'number'
            ? parsed.consumptionRateHourly
            : null,
        eligibleGpus: Array.isArray(parsed.eligibleGpus)
          ? parsed.eligibleGpus.map((g) => String(g))
          : [],
      };
    } catch {
      // fallback
    }
  }

  const clean = stripBanner(raw);
  let balance: number | null = null;
  let burnRate: number | null = null;

  const balMatch =
    clean.match(/(?:balance|remaining|available)[^\d-]*([\d]+(?:\.[\d]+)?)/i) ||
    clean.match(/([\d]+(?:\.[\d]+)?)\s*(?:compute\s*units?|CU\b)/i);
  if (balMatch) balance = Number.parseFloat(balMatch[1]);

  const rateMatch =
    clean.match(/(?:rate|burn|consumption|usage\s*rate)[^\d-]*([\d]+(?:\.[\d]+)?)/i) ||
    clean.match(/([\d]+(?:\.[\d]+)?)\s*(?:CU)?\s*\/\s*(?:h|hr|hour)/i);
  if (rateMatch) burnRate = Number.parseFloat(rateMatch[1]);

  return { balance, burnRate, eligibleGpus: [] };
}

function parseSessionsOutput(
  raw: string,
  accountId?: string,
  accountLabel?: string,
): ColabSessionInfo[] {
  const clean = stripBanner(raw);
  if (!clean || /no active sessions|no sessions/i.test(clean)) {
    return [];
  }

  const sessions: ColabSessionInfo[] = [];
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);

  for (const line of lines) {
    if (/^[╭╰├│─┌└┬┴┼═]+$/.test(line.replace(/\s+/g, ''))) continue;
    if (/^name\s+/i.test(line) || /^session\s+/i.test(line)) continue;

    const stripped = line.replace(/^[│|]\s*/, '').replace(/\s*[│|]$/, '');
    const cols = stripped.includes('│')
      ? stripped.split('│').map((c) => c.trim()).filter(Boolean)
      : stripped.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);

    if (cols.length >= 1) {
      let name = cols[0];
      if (!name || /^(session|name|id)$/i.test(name)) continue;
      name = name.replace(/^\[\?\]\s*/, '').split('|')[0].trim();
      const gpuMatch = line.match(/\b(H100|A100|G4|L4|T4|V100|TPU|v\d+e-\d+|CPU)\b/i);
      sessions.push({
        name,
        gpu: gpuMatch ? gpuMatch[1].toUpperCase() : cols[1] || 'Runtime',
        status: cols[2] || 'running',
        accountId,
        accountLabel,
        raw: stripped,
      });
    }
  }

  return sessions;
}

async function querySingleAccount(
  rec: AccountRecord,
  isActive: boolean,
): Promise<AccountStatusSummary> {
  const customHome = getAccountHomeDir(rec.id);
  const usageRes = await runColabCommand(['--logtostderr', 'usage'], 12000, customHome);

  if (usageRes.needsAuth) {
    return {
      id: rec.id,
      label: rec.label,
      email: rec.email,
      isActive,
      authenticated: false,
      balance: null,
      burnRate: null,
      estimatedL4Hours: null,
      eligibleGpus: [],
      sessions: [],
    };
  }

  const sessionsRes = await runColabCommand(['sessions'], 12000, customHome);
  const rawUsage = stripBanner(`${usageRes.stdout}\n${usageRes.stderr}`);
  const rawSessions = stripBanner(sessionsRes.stdout || sessionsRes.stderr);

  const { balance, burnRate, eligibleGpus } = parseUsageOutput(rawUsage);
  const sessions = parseSessionsOutput(rawSessions, rec.id, rec.label);
  const estimatedL4Hours =
    balance !== null ? Math.round((balance / L4_CU_PER_HOUR) * 10) / 10 : null;

  // 若激活账号的 token 刚刷新过，同步回本地双份与系统默认目录保持一致
  const accToken = findExistingAccountTokenFile(rec.id);
  if (accToken) {
    syncAccountTokenFiles(rec.id, accToken);
    if (isActive) {
      try {
        mkdirSync(REAL_COLAB_CONFIG_DIR, { recursive: true });
        copyFileSync(accToken, REAL_TOKEN_FILE);
      } catch {
        // ignore
      }
    }
  }

  return {
    id: rec.id,
    label: rec.label,
    email: rec.email,
    isActive,
    authenticated: !sessionsRes.needsAuth,
    balance,
    burnRate,
    estimatedL4Hours,
    eligibleGpus,
    sessions,
  };
}

function guardStatePath(): string {
  return join(getDataDir(), 'guard.json');
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function getAutoStopGuard(): AutoStopGuardInfo {
  const p = guardStatePath();
  if (!existsSync(p)) return { active: false };
  try {
    const state = JSON.parse(readFileSync(p, 'utf8')) as {
      pid: number;
      minutes: number;
      session?: string | null;
      expiresAt: string;
    };
    const remainingMs = Date.parse(state.expiresAt) - Date.now();
    if (!state.pid || !isPidAlive(state.pid) || remainingMs <= 0) {
      try {
        unlinkSync(p);
      } catch {
        // ignore
      }
      return { active: false };
    }
    return {
      active: true,
      pid: state.pid,
      minutes: state.minutes,
      session: state.session ?? null,
      expiresAt: state.expiresAt,
      remainingSeconds: Math.max(0, Math.floor(remainingMs / 1000)),
    };
  } catch {
    return { active: false };
  }
}

export function cancelAutoStopGuard(): AutoStopGuardInfo {
  const current = getAutoStopGuard();
  if (current.active && current.pid) {
    try {
      process.kill(current.pid, 'SIGTERM');
    } catch {
      // ignore
    }
  }
  const p = guardStatePath();
  if (existsSync(p)) {
    try {
      unlinkSync(p);
    } catch {
      // ignore
    }
  }
  return { active: false };
}

export function setAutoStopGuard(minutes: number, session?: string): AutoStopGuardInfo {
  cancelAutoStopGuard();
  if (minutes <= 0) {
    return { active: false };
  }

  const bin = findColabBin() || 'colab';
  const dataDir = getDataDir();
  const logFile = join(dataDir, 'guard.log');
  const stateFile = guardStatePath();
  const seconds = Math.max(60, Math.round(minutes * 60));
  const safeSession = session ? session.replace(/[^a-zA-Z0-9._-]/g, '') : '';
  const stopCmd = safeSession ? `"${bin}" stop -s "${safeSession}"` : `"${bin}" stop`;

  const script = `sleep ${seconds}; echo "[$(date -u +%FT%TZ)] auto-stop firing (${safeSession || 'default'})" >> "${logFile}"; ${stopCmd} >> "${logFile}" 2>&1 || true; rm -f "${stateFile}"`;

  const { customHome } = getActiveAccountContext();
  const child = spawn('bash', ['-c', script], {
    detached: true,
    stdio: 'ignore',
    env: buildColabEnv(customHome),
  });
  child.unref();

  const expiresAt = new Date(Date.now() + seconds * 1000).toISOString();
  writeFileSync(
    stateFile,
    JSON.stringify({ pid: child.pid, minutes, session: safeSession || null, expiresAt }, null, 2),
    'utf8',
  );

  return {
    active: true,
    pid: child.pid,
    minutes,
    session: safeSession || null,
    expiresAt,
    remainingSeconds: seconds,
  };
}

export async function getColabStatus(): Promise<ColabStatusPayload> {
  const cliPath = findColabBin();
  const guard = getAutoStopGuard();
  const checkedAt = new Date().toISOString();

  if (!cliPath) {
    return {
      cliInstalled: false,
      cliPath: null,
      authenticated: false,
      balance: null,
      totalBalance: null,
      burnRate: null,
      estimatedL4Hours: null,
      eligibleGpus: [],
      activeAccountId: null,
      accounts: [],
      sessions: [],
      guard,
      error: '未检测到 google-colab-cli，请先执行 uv tool install google-colab-cli',
      checkedAt,
    };
  }

  const index = await syncInitialAccountFromSystem();

  // 尚无任何账号时，探测默认登录状态
  if (index.accounts.length === 0) {
    const usageRes = await runColabCommand(['usage'], 12000);
    return {
      cliInstalled: true,
      cliPath,
      authenticated: false,
      authUrl: usageRes.authUrl,
      balance: null,
      totalBalance: null,
      burnRate: null,
      estimatedL4Hours: null,
      eligibleGpus: [],
      activeAccountId: null,
      accounts: [],
      sessions: [],
      guard,
      error: null,
      checkedAt,
    };
  }

  // 并发拉取所有已托管账号状态
  const accounts = await Promise.all(
    index.accounts.map((rec) => querySingleAccount(rec, rec.id === index.activeAccountId)),
  );

  const active = accounts.find((a) => a.isActive) || accounts[0];
  const allSessions = accounts.flatMap((a) => a.sessions);
  const validBalances = accounts
    .map((a) => a.balance)
    .filter((b): b is number => typeof b === 'number');
  const totalBalance =
    validBalances.length > 0
      ? Math.round(validBalances.reduce((sum, v) => sum + v, 0) * 100) / 100
      : null;
  const totalBurnRate =
    Math.round(
      accounts.reduce((sum, a) => sum + (a.burnRate ?? 0), 0) * 100,
    ) / 100;

  return {
    cliInstalled: true,
    cliPath,
    authenticated: accounts.some((a) => a.authenticated),
    balance: active?.balance ?? null,
    totalBalance,
    burnRate: totalBurnRate,
    estimatedL4Hours:
      totalBalance !== null ? Math.round((totalBalance / L4_CU_PER_HOUR) * 10) / 10 : null,
    eligibleGpus: active?.eligibleGpus ?? [],
    activeAccountId: active?.id ?? null,
    accounts,
    sessions: allSessions,
    guard,
    error: null,
    checkedAt,
  };
}

export async function switchColabAccount(accountId: string): Promise<{
  ok: boolean;
  message: string;
  status: ColabStatusPayload;
}> {
  const index = loadAccountsIndex();
  const target = index.accounts.find((a) => a.id === accountId);
  if (!target) {
    return {
      ok: false,
      message: '未找到指定账号。',
      status: await getColabStatus(),
    };
  }

  const accToken = findExistingAccountTokenFile(accountId);
  if (!accToken) {
    return {
      ok: false,
      message: `账号 ${target.label} 凭证缺失，请重新添加。`,
      status: await getColabStatus(),
    };
  }

  syncAccountTokenFiles(accountId, accToken);
  mkdirSync(REAL_COLAB_CONFIG_DIR, { recursive: true });
  copyFileSync(accToken, REAL_TOKEN_FILE);
  index.activeAccountId = accountId;
  saveAccountsIndex(index);

  const status = await getColabStatus();
  return {
    ok: true,
    message: `已切换主力账号为 ${target.email || target.label}。`,
    status,
  };
}

export async function removeColabAccount(accountId: string): Promise<{
  ok: boolean;
  message: string;
  status: ColabStatusPayload;
}> {
  const index = loadAccountsIndex();
  const target = index.accounts.find((a) => a.id === accountId);
  if (!target) {
    return {
      ok: false,
      message: '未找到指定账号。',
      status: await getColabStatus(),
    };
  }

  index.accounts = index.accounts.filter((a) => a.id !== accountId);
  try {
    rmSync(join(getAccountsDir(), accountId), { recursive: true, force: true });
  } catch {
    // ignore
  }

  if (index.activeAccountId === accountId) {
    const next = index.accounts[0] || null;
    index.activeAccountId = next ? next.id : null;
    const nextToken = next ? findExistingAccountTokenFile(next.id) : null;
    if (next && nextToken) {
      mkdirSync(REAL_COLAB_CONFIG_DIR, { recursive: true });
      copyFileSync(nextToken, REAL_TOKEN_FILE);
    } else if (existsSync(REAL_TOKEN_FILE)) {
      try {
        unlinkSync(REAL_TOKEN_FILE);
      } catch {
        // ignore
      }
    }
  }

  saveAccountsIndex(index);
  const status = await getColabStatus();
  return {
    ok: true,
    message: `已移除账号 ${target.email || target.label}。`,
    status,
  };
}

export async function stopColabSession(
  session?: string,
  accountId?: string,
): Promise<{
  ok: boolean;
  message: string;
  status: ColabStatusPayload;
}> {
  const customHome = accountId ? getAccountHomeDir(accountId) : undefined;
  const args = session ? ['stop', '-s', session] : ['stop'];
  const res = await runColabCommand(args, 20000, customHome);
  const output = stripBanner(res.stdout || res.stderr);
  const status = await getColabStatus();
  const ok = res.code === 0 && !res.timedOut;
  return {
    ok,
    message: ok
      ? `已停止会话${session ? ` ${session}` : ''}，并完成状态复核。`
      : `停止会话返回异常：${output || 'unknown error'}`,
    status,
  };
}

function classifyFileKind(filePath: string): OutputFileItem['kind'] {
  const ext = extname(filePath).toLowerCase();
  if (['.mp4', '.mov', '.webm', '.mkv'].includes(ext)) return 'video';
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'image';
  if (['.wav', '.mp3', '.m4a', '.flac'].includes(ext)) return 'audio';
  if (['.srt', '.vtt', '.ass'].includes(ext)) return 'subtitle';
  if (ext === '.ipynb') return 'notebook';
  return 'file';
}

function findFfmpegBin(): string | null {
  const candidates = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

function getOrBuildThumbnailDataUrl(
  filePath: string,
  kind: OutputFileItem['kind'],
  sizeBytes: number,
  mtimeMs: number,
): string | undefined {
  if (kind !== 'image' && kind !== 'video') return undefined;

  const thumbsDir = join(getDataDir(), 'thumbs');
  mkdirSync(thumbsDir, { recursive: true });
  const hash = createHash('sha1')
    .update(`${filePath}|${sizeBytes}|${Math.floor(mtimeMs)}`)
    .digest('hex')
    .slice(0, 16);
  const thumbPath = join(thumbsDir, `${hash}.jpg`);

  if (!existsSync(thumbPath)) {
    try {
      if (kind === 'image') {
        if (existsSync('/usr/bin/sips')) {
          execFileSync(
            '/usr/bin/sips',
            ['-Z', '440', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', filePath, '--out', thumbPath],
            { stdio: 'ignore', timeout: 4000 },
          );
        }
        if (!existsSync(thumbPath)) {
          const ff = findFfmpegBin();
          if (ff) {
            execFileSync(
              ff,
              ['-y', '-i', filePath, '-frames:v', '1', '-vf', "scale='min(440,iw)':-2", '-q:v', '5', thumbPath],
              { stdio: 'ignore', timeout: 4000 },
            );
          }
        }
      } else if (kind === 'video') {
        const ff = findFfmpegBin();
        if (ff) {
          try {
            execFileSync(
              ff,
              [
                '-y',
                '-ss',
                '0.4',
                '-i',
                filePath,
                '-frames:v',
                '1',
                '-vf',
                "scale='min(440,iw)':-2",
                '-q:v',
                '5',
                thumbPath,
              ],
              { stdio: 'ignore', timeout: 5000 },
            );
          } catch {
            // ignore, retry at 0s below
          }
          if (!existsSync(thumbPath)) {
            execFileSync(
              ff,
              [
                '-y',
                '-ss',
                '0',
                '-i',
                filePath,
                '-frames:v',
                '1',
                '-vf',
                "scale='min(440,iw)':-2",
                '-q:v',
                '5',
                thumbPath,
              ],
              { stdio: 'ignore', timeout: 5000 },
            );
          }
        }
      }
    } catch {
      // 忽略单张缩略图生成失败，回退至图标展示
    }
  }

  if (existsSync(thumbPath)) {
    try {
      const buf = readFileSync(thumbPath);
      if (buf.length > 0 && buf.length <= 120 * 1024) {
        return `data:image/jpeg;base64,${buf.toString('base64')}`;
      }
    } catch {
      // ignore
    }
  }

  // 小体积原图兜底直接内联
  if (kind === 'image' && sizeBytes > 0 && sizeBytes <= 120 * 1024) {
    try {
      const ext = extname(filePath).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
      return `data:${mime};base64,${readFileSync(filePath).toString('base64')}`;
    } catch {
      // ignore
    }
  }

  return undefined;
}

export function listLocalOutputs(extraDirs: string[] = []): OutputFileItem[] {
  const dirs = Array.from(
    new Set([
      getOutputsDir(),
      resolve(process.cwd(), 'outputs'),
      join(REAL_HOME, 'Movies', 'ColabStudio'),
      ...extraDirs,
    ]),
  );

  const rawItems: {
    name: string;
    path: string;
    uri: string;
    kind: OutputFileItem['kind'];
    sizeBytes: number;
    mtimeMs: number;
    modifiedAt: string;
  }[] = [];
  const seen = new Set<string>();

  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    try {
      const entries = readdirSync(dir);
      for (const name of entries) {
        if (name.startsWith('.')) continue;
        const fullPath = join(dir, name);
        if (seen.has(fullPath)) continue;
        const st = statSync(fullPath);
        if (!st.isFile()) continue;
        seen.add(fullPath);
        rawItems.push({
          name,
          path: fullPath,
          uri: pathToFileURL(fullPath).href,
          kind: classifyFileKind(fullPath),
          sizeBytes: st.size,
          mtimeMs: st.mtimeMs,
          modifiedAt: st.mtime.toISOString(),
        });
      }
    } catch {
      // ignore
    }
  }

  rawItems.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return rawItems.slice(0, 24).map(({ mtimeMs, ...item }) => {
    const thumbDataUrl = getOrBuildThumbnailDataUrl(item.path, item.kind, item.sizeBytes, mtimeMs);
    return thumbDataUrl ? { ...item, thumbDataUrl } : item;
  });
}

// ---------------------------------------------------------------------------
// 保活式 OAuth 登录闭环（支持首次登录 & 多账号隔离添加）
// ---------------------------------------------------------------------------

interface PendingAuthSession {
  child: ChildProcess;
  accountId: string;
  customHome: string;
  authUrl: string;
  timer: ReturnType<typeof setTimeout>;
  output: string;
}

let pendingAuth: PendingAuthSession | null = null;

function clearPendingAuth(cleanupDir = false) {
  if (!pendingAuth) return;
  const dirToClean = join(getAccountsDir(), pendingAuth.accountId);
  clearTimeout(pendingAuth.timer);
  try {
    pendingAuth.child.kill('SIGTERM');
  } catch {
    // ignore
  }
  pendingAuth = null;
  if (cleanupDir) {
    try {
      rmSync(dirToClean, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

export function startColabLogin(): Promise<{
  ok: boolean;
  authUrl: string | null;
  message: string;
}> {
  clearPendingAuth(true);
  const bin = findColabBin();
  if (!bin) {
    return Promise.resolve({
      ok: false,
      authUrl: null,
      message: '未检测到 colab CLI，请先安装 google-colab-cli。',
    });
  }

  const accountId = `acc-${randomUUID().slice(0, 8)}`;
  const customHome = getAccountHomeDir(accountId);

  return new Promise((resolvePromise) => {
    const child = spawn(bin, ['usage'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: buildColabEnv(customHome),
    });

    let settled = false;
    let combined = '';

    const resolveOnce = (result: { ok: boolean; authUrl: string | null; message: string }) => {
      if (settled) return;
      settled = true;
      resolvePromise(result);
    };

    const inspect = (chunk: string) => {
      combined += chunk;
      if (pendingAuth && pendingAuth.child === child) {
        pendingAuth.output += chunk;
      }
      if (!settled) {
        const m = combined.match(/https:\/\/accounts\.google\.com\/o\/oauth2\/auth[^\s]+/);
        if (m) {
          const authUrl = m[0];
          const timer = setTimeout(() => {
            clearPendingAuth(true);
          }, 5 * 60 * 1000);
          pendingAuth = { child, accountId, customHome, authUrl, timer, output: combined };
          resolveOnce({
            ok: true,
            authUrl,
            message: '请在浏览器选择要添加的 Google 账号授权，然后复制授权码粘贴回来。',
          });
        }
      }
    };

    child.stdout?.on('data', (buf: Buffer) => inspect(buf.toString('utf8')));
    child.stderr?.on('data', (buf: Buffer) => inspect(buf.toString('utf8')));

    child.on('error', (err) => {
      clearPendingAuth(true);
      resolveOnce({ ok: false, authUrl: null, message: `启动登录失败：${String(err)}` });
    });

    child.on('close', (code) => {
      if (pendingAuth && pendingAuth.child === child) {
        clearTimeout(pendingAuth.timer);
        pendingAuth = null;
      }
      if (!settled) {
        try {
          rmSync(join(getAccountsDir(), accountId), { recursive: true, force: true });
        } catch {
          // ignore
        }
        resolveOnce({
          ok: code === 0,
          authUrl: null,
          message: code === 0 ? '已完成授权。' : `登录流程提前结束：${stripBanner(combined)}`,
        });
      }
    });

    setTimeout(() => {
      if (!settled) {
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
        resolveOnce({
          ok: false,
          authUrl: null,
          message: '获取授权链接超时，请重试。',
        });
      }
    }, 15000);
  });
}

export async function submitColabAuthCode(code: string): Promise<{
  ok: boolean;
  message: string;
  status: ColabStatusPayload;
}> {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      ok: false,
      message: '请先粘贴浏览器里复制的授权码。',
      status: await getColabStatus(),
    };
  }

  if (!pendingAuth || !pendingAuth.child.stdin || pendingAuth.child.killed) {
    return {
      ok: false,
      message: '登录会话已过期，请重新点击登录获取新链接。',
      status: await getColabStatus(),
    };
  }

  const session = pendingAuth;
  const accountId = session.accountId;

  const exitCode = await new Promise<number | null>((resolveExit) => {
    let done = false;
    const finish = (c: number | null) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolveExit(c);
    };

    session.child.once('close', (c) => finish(c));
    const t = setTimeout(() => {
      try {
        session.child.kill('SIGTERM');
      } catch {
        // ignore
      }
      finish(null);
    }, 20000);

    try {
      session.child.stdin?.write(`${trimmed}\n`);
      session.child.stdin?.end();
    } catch {
      finish(1);
    }
  });

  clearPendingAuth(false);

  const newTokenPath = findExistingAccountTokenFile(accountId);
  if (!newTokenPath) {
    const rawDetail = session.output
      .split('\n')
      .map((l) => l.trim())
      .filter(
        (l) =>
          l &&
          !l.startsWith('http') &&
          !l.includes('accounts.google.com') &&
          !l.startsWith('To authorize') &&
          !l.startsWith('After approving'),
      )
      .slice(-2)
      .join(' | ')
      .replace(/^Enter the authorization code:\s*/i, '')
      .slice(0, 180);
    try {
      rmSync(join(getAccountsDir(), accountId), { recursive: true, force: true });
    } catch {
      // ignore
    }
    return {
      ok: false,
      message: rawDetail
        ? `授权未生效（exit=${exitCode}）：${rawDetail}`
        : `授权未生效（exit=${exitCode}），请确认复制的是本次刚打开授权页的完整授权码。`,
      status: await getColabStatus(),
    };
  }

  syncAccountTokenFiles(accountId, newTokenPath);
  const email = await fetchEmailFromTokenFile(newTokenPath);
  const index = await syncInitialAccountFromSystem();

  // 如果该邮箱已存在，直接更新其 token，避免重复卡片
  const existing = email ? index.accounts.find((a) => a.email === email) : undefined;
  let finalId = accountId;
  if (existing) {
    syncAccountTokenFiles(existing.id, newTokenPath);
    try {
      rmSync(join(getAccountsDir(), accountId), { recursive: true, force: true });
    } catch {
      // ignore
    }
    finalId = existing.id;
  } else {
    index.accounts.push({
      id: accountId,
      label: shortLabelFromEmail(email, `账号 ${index.accounts.length + 1}`),
      email,
      addedAt: new Date().toISOString(),
    });
  }

  index.activeAccountId = finalId;
  saveAccountsIndex(index);

  // 同步当前激活账号到系统默认目录
  const finalToken = findExistingAccountTokenFile(finalId);
  if (finalToken) {
    mkdirSync(REAL_COLAB_CONFIG_DIR, { recursive: true });
    copyFileSync(finalToken, REAL_TOKEN_FILE);
  }

  const status = await getColabStatus();
  return {
    ok: true,
    message: `账号 ${email || finalId} 已接入并设为当前主力账号！`,
    status,
  };
}
