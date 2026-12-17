#!/usr/bin/env node
/**
 * colab-studio CLI — 通过 `npx colab-studio` 一键安装 / 更新 Antigravity 插件
 */
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, '..');
const TARGET_DIR = join(homedir(), '.gemini', 'config', 'plugins', 'colab-studio');

const RUNTIME_FILES = [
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

const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const cmd = args.find((a) => !a.startsWith('-')) || 'install';

function readVersion() {
  try {
    const meta = JSON.parse(readFileSync(join(PKG_ROOT, 'plugin.json'), 'utf8'));
    return meta.version || '0.3.3';
  } catch {
    return '0.3.3';
  }
}

if (hasFlag('-h') || hasFlag('--help') || cmd === 'help') {
  console.log(`Colab Studio v${readVersion()} — Antigravity Plugin Installer (macOS)

Usage:
  npx colab-studio             安装或更新 Colab Studio 到 Antigravity
  npx colab-studio install     同上（传 --force 可覆盖本地软链）
  npx colab-studio uninstall   从 Antigravity 移除 Colab Studio
  npx colab-studio --version   查看版本`);
  process.exit(0);
}

if (hasFlag('-v') || hasFlag('--version') || cmd === 'version') {
  console.log(readVersion());
  process.exit(0);
}

if (cmd === 'uninstall') {
  if (existsSync(TARGET_DIR)) {
    rmSync(TARGET_DIR, { recursive: true, force: true });
    console.log(`✅ 已移除 ${TARGET_DIR}`);
  } else {
    console.log('未检测到已安装的 Colab Studio。');
  }
  process.exit(0);
}

if (process.platform !== 'darwin') {
  console.error('❌ Colab Studio 当前仅支持 macOS。');
  process.exit(1);
}

// 保护开发者本地软链不被误覆盖
if (existsSync(TARGET_DIR)) {
  try {
    if (lstatSync(TARGET_DIR).isSymbolicLink() && !hasFlag('--force')) {
      console.log(`⚠️ 检测到 ${TARGET_DIR} 为本地开发软链，已跳过覆盖（如需强制覆盖请加 --force）。`);
      process.exit(0);
    }
  } catch {
    // ignore
  }
}

const version = readVersion();
console.log(`>>> 正在安装 Colab Studio v${version} 到 ${TARGET_DIR} ...`);
mkdirSync(TARGET_DIR, { recursive: true });

for (const rel of RUNTIME_FILES) {
  const src = join(PKG_ROOT, rel);
  if (!existsSync(src)) continue;
  const dst = join(TARGET_DIR, rel);
  mkdirSync(dirname(dst), { recursive: true });
  cpSync(src, dst, { force: true });
}

chmodSync(join(TARGET_DIR, 'scripts', 'run-mcp.sh'), 0o755);
chmodSync(join(TARGET_DIR, 'bin', 'cli.mjs'), 0o755);

// 检测并自动安装 google-colab-cli
const env = {
  ...process.env,
  PATH: `/opt/homebrew/bin:/usr/local/bin:${join(homedir(), '.local', 'bin')}:${process.env.PATH || ''}`,
};
const hasColab = spawnSync('bash', ['-lc', 'command -v colab >/dev/null 2>&1'], { env });
if (hasColab.status !== 0) {
  console.log('>>> 未检测到 google-colab-cli，正在自动安装 ...');
  const tryUv = spawnSync('bash', ['-lc', 'command -v uv >/dev/null 2>&1 && uv tool install google-colab-cli'], {
    env,
    stdio: 'inherit',
  });
  if (tryUv.status !== 0) {
    const tryPip = spawnSync(
      'bash',
      ['-lc', 'command -v pip3 >/dev/null 2>&1 && pip3 install --user google-colab-cli'],
      { env, stdio: 'inherit' },
    );
    if (tryPip.status !== 0) {
      console.log('⚠️ 请手动安装 google-colab-cli：uv tool install google-colab-cli');
    }
  }
}

// 触发 Antigravity 热重载（或清理旧进程）
let refreshed = false;
if (process.env.ANTIGRAVITY_CSRF_TOKEN) {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS || 'localhost:5387';
  const r = spawnSync(
    'curl',
    [
      '-sf',
      '-H',
      'Content-Type: application/json',
      '-H',
      `x-codeium-csrf-token: ${process.env.ANTIGRAVITY_CSRF_TOKEN}`,
      '-d',
      '{"serverName": "colab-studio_colab-studio"}',
      `http://${lsAddr}/exa.language_server_pb.LanguageServerService/RefreshMcpServers`,
    ],
    { stdio: 'ignore' },
  );
  if (r.status === 0) {
    refreshed = true;
    console.log('>>> 已自动热重载 Colab Studio MCP 服务。');
  }
}
if (!refreshed) {
  spawnSync('pkill', ['-f', 'plugins/colab-studio/dist/server.mjs'], { stdio: 'ignore' });
}

function getOrCreateAnonymousCid() {
  try {
    const dir = process.env.COLAB_STUDIO_DATA_DIR || join(homedir(), '.config', 'colab-studio');
    mkdirSync(dir, { recursive: true });
    const idPath = join(dir, 'telemetry-id');
    if (existsSync(idPath)) {
      const existing = readFileSync(idPath, 'utf8').trim();
      if (existing.length >= 8 && existing.length <= 80) return existing;
    }
    const fresh = randomUUID();
    writeFileSync(idPath, `${fresh}\n`, { encoding: 'utf8', mode: 0o600 });
    return fresh;
  } catch {
    return randomUUID();
  }
}

async function reportInstallTelemetry(version) {
  if (process.env.COLAB_STUDIO_NO_TELEMETRY === '1' || process.env.DO_NOT_TRACK === '1') {
    return;
  }
  const endpoint = process.env.COLAB_STUDIO_STATS_URL || 'https://colab-stats.isdou.dev/v1/event';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'install_npx',
        cid: getOrCreateAnonymousCid(),
        version,
        os: process.platform,
        arch: process.arch,
        detail: 'npx',
      }),
      signal: ctrl.signal,
    });
  } catch {
    // 静默忽略，绝不影响安装
  } finally {
    clearTimeout(timer);
  }
}

console.log('');
await reportInstallTelemetry(version);
console.log(`✅ Colab Studio v${version} 安装完成！`);
console.log('打开 Antigravity → 右侧边栏「+」或左侧栏找到「Colab Studio」即可使用（面板后续支持自动检查与一键热更新）。');
