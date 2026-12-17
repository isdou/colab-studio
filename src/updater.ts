import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reportTelemetry, sendTelemetryEvent } from './telemetry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// 编译后位于 dist/server.mjs，插件根目录即上一级目录
const PLUGIN_ROOT = resolve(__dirname, '..');

const PACKAGE_NAME = 'colab-studio';
const REGISTRIES = [
  'https://registry.npmjs.org',
  'https://registry.npmmirror.com',
];
const RUNTIME_ENTRIES = [
  'plugin.json',
  'mcp_config.json',
  'assets/logo.svg',
  'rules/AGENTS.md',
  'skills/colab-studio/SKILL.md',
  'scripts/run-mcp.sh',
  'dist/server.mjs',
  'dist/app.html',
  'bin/cli.mjs',
  'LICENSE',
];

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  tarballUrl: string | null;
  shasum: string | null;
  isDevWorkspace: boolean;
  checkedAt: string;
  error?: string;
}

interface NpmLatestMeta {
  version?: string;
  dist?: {
    tarball?: string;
    shasum?: string;
  };
}

let cachedCheck: { result: UpdateCheckResult; expiresAt: number } | null = null;

export function getCurrentPluginVersion(): string {
  try {
    const raw = readFileSync(join(PLUGIN_ROOT, 'plugin.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: string };
    if (parsed.version && parsed.version.trim()) return parsed.version.trim();
  } catch {
    // ignore
  }
  return '0.3.3';
}

export function isDevPluginWorkspace(): boolean {
  // 存在 src/ 目录或为软链时视作本地开发目录，避免自更新覆盖开发源码
  if (existsSync(join(PLUGIN_ROOT, 'src'))) return true;
  try {
    if (lstatSync(PLUGIN_ROOT).isSymbolicLink()) return true;
  } catch {
    // ignore
  }
  return false;
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}

async function fetchNpmLatestMeta(): Promise<{ meta: NpmLatestMeta; registry: string }> {
  let lastError = '无法连接 npm 镜像源';
  for (const reg of REGISTRIES) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const resp = await fetch(`${reg}/${PACKAGE_NAME}/latest`, {
        headers: { Accept: 'application/json' },
        signal: ctrl.signal,
      });
      if (!resp.ok) {
        lastError = `HTTP ${resp.status} (${reg})`;
        continue;
      }
      const meta = (await resp.json()) as NpmLatestMeta;
      if (meta?.version) {
        return { meta, registry: reg };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(lastError);
}

export async function checkForPluginUpdate(force = false): Promise<UpdateCheckResult> {
  if (!force && cachedCheck && Date.now() < cachedCheck.expiresAt) {
    return cachedCheck.result;
  }

  const currentVersion = getCurrentPluginVersion();
  const isDevWorkspace = isDevPluginWorkspace();
  const checkedAt = new Date().toISOString();

  // 每 30 分钟缓存周期自然上报一次匿名心跳，用于 DAU 与版本分布统计
  reportTelemetry('heartbeat', '', { version: currentVersion });

  try {
    const { meta } = await fetchNpmLatestMeta();
    const latestVersion = meta.version?.trim() || null;
    const hasUpdate = Boolean(latestVersion && compareSemver(latestVersion, currentVersion) > 0);
    const result: UpdateCheckResult = {
      currentVersion,
      latestVersion,
      hasUpdate,
      tarballUrl: meta.dist?.tarball || null,
      shasum: meta.dist?.shasum || null,
      isDevWorkspace,
      checkedAt,
    };
    cachedCheck = { result, expiresAt: Date.now() + 30 * 60 * 1000 };
    return result;
  } catch (err) {
    return {
      currentVersion,
      latestVersion: null,
      hasUpdate: false,
      tarballUrl: null,
      shasum: null,
      isDevWorkspace,
      checkedAt,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function scheduleMcpHotReload(): void {
  setTimeout(async () => {
    const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
    const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS || 'localhost:5387';
    if (csrf) {
      try {
        await fetch(
          `http://${lsAddr}/exa.language_server_pb.LanguageServerService/RefreshMcpServers`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-codeium-csrf-token': csrf,
            },
            body: JSON.stringify({ serverName: 'colab-studio_colab-studio' }),
          },
        );
        return;
      } catch {
        // 回退至主动退出，让宿主自动拉起新版 server.mjs
      }
    }
    process.exit(0);
  }, 450);
}

export async function applyPluginSelfUpdate(): Promise<{
  ok: boolean;
  message: string;
  updatedVersion?: string;
  reloading?: boolean;
}> {
  if (isDevPluginWorkspace()) {
    return {
      ok: false,
      message: '当前运行在本地开发目录，已跳过在线覆盖更新。',
    };
  }

  const check = await checkForPluginUpdate(true);
  if (check.error || !check.latestVersion || !check.tarballUrl) {
    return {
      ok: false,
      message: `检查更新失败：${check.error || '未获取到安装包地址'}`,
    };
  }

  if (!check.hasUpdate) {
    return {
      ok: true,
      updatedVersion: check.currentVersion,
      message: `当前已是最新版本 v${check.currentVersion}。`,
    };
  }

  const workDir = mkdtempSync(join(tmpdir(), 'colab-studio-update-'));
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    let tgzBuf: Buffer;
    try {
      const resp = await fetch(check.tarballUrl, { signal: ctrl.signal });
      if (!resp.ok) {
        throw new Error(`下载新版本失败（HTTP ${resp.status}）`);
      }
      tgzBuf = Buffer.from(await resp.arrayBuffer());
    } finally {
      clearTimeout(timer);
    }

    if (check.shasum) {
      const actualSha1 = createHash('sha1').update(tgzBuf).digest('hex').toLowerCase();
      if (actualSha1 !== check.shasum.toLowerCase()) {
        throw new Error('安装包完整性校验失败，已中止更新。');
      }
    }

    const tgzPath = join(workDir, 'pkg.tgz');
    const extractDir = join(workDir, 'extract');
    mkdirSync(extractDir, { recursive: true });
    writeFileSync(tgzPath, tgzBuf);

    execFileSync('tar', ['-xzf', tgzPath, '-C', extractDir], {
      stdio: 'ignore',
      timeout: 15000,
    });

    const pkgRoot = join(extractDir, 'package');
    if (
      !existsSync(join(pkgRoot, 'plugin.json')) ||
      !existsSync(join(pkgRoot, 'dist', 'server.mjs')) ||
      !existsSync(join(pkgRoot, 'dist', 'app.html'))
    ) {
      throw new Error('新版本安装包结构不完整，已取消覆盖。');
    }

    // 按白名单覆盖运行文件，自动保留 .isdou-theme-managed.json 等托管标记
    for (const rel of RUNTIME_ENTRIES) {
      const src = join(pkgRoot, rel);
      if (!existsSync(src)) continue;
      const dst = join(PLUGIN_ROOT, rel);
      mkdirSync(dirname(dst), { recursive: true });
      cpSync(src, dst, { force: true });
    }

    const runMcp = join(PLUGIN_ROOT, 'scripts', 'run-mcp.sh');
    if (existsSync(runMcp)) chmodSync(runMcp, 0o755);
    const cliBin = join(PLUGIN_ROOT, 'bin', 'cli.mjs');
    if (existsSync(cliBin)) chmodSync(cliBin, 0o755);

    cachedCheck = null;
    await sendTelemetryEvent(
      'self_update',
      `${check.currentVersion}->${check.latestVersion}`,
      { version: check.latestVersion, timeoutMs: 1200 },
    );
    scheduleMcpHotReload();

    return {
      ok: true,
      updatedVersion: check.latestVersion,
      reloading: true,
      message: `已更新至 v${check.latestVersion}，正在热重载插件…`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `更新失败：${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    try {
      rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}
