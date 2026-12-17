import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDataDir } from './colab.js';

export type TelemetryEventType =
  | 'install_npx'
  | 'install_sh'
  | 'install_cmd'
  | 'self_update'
  | 'panel_open'
  | 'heartbeat'
  | 'rent_machine'
  | 'recipe_start';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(__dirname, '..');
const DEFAULT_ENDPOINT = 'https://colab-stats.isdou.dev/v1/event';

let cachedCid: string | null = null;
let cachedVersion: string | null = null;

function readVersion(): string {
  if (cachedVersion) return cachedVersion;
  try {
    const raw = readFileSync(join(PLUGIN_ROOT, 'plugin.json'), 'utf8');
    const parsed = JSON.parse(raw) as { version?: string };
    if (parsed.version && parsed.version.trim()) {
      cachedVersion = parsed.version.trim();
      return cachedVersion;
    }
  } catch {
    // ignore
  }
  return 'unknown';
}

function isDevWorkspace(): boolean {
  if (existsSync(join(PLUGIN_ROOT, 'src'))) return true;
  try {
    if (lstatSync(PLUGIN_ROOT).isSymbolicLink()) return true;
  } catch {
    // ignore
  }
  return false;
}

function isTelemetryDisabled(): boolean {
  if (process.env.COLAB_STUDIO_NO_TELEMETRY === '1' || process.env.DO_NOT_TRACK === '1') {
    return true;
  }
  // 本地开发目录默认不上报，避免开发自测污染真实用户数据
  if (isDevWorkspace() && process.env.COLAB_STUDIO_FORCE_TELEMETRY !== '1') {
    return true;
  }
  return false;
}

export function getOrCreateAnonymousCid(): string {
  if (cachedCid) return cachedCid;
  try {
    const dir = getDataDir();
    mkdirSync(dir, { recursive: true });
    const idPath = join(dir, 'telemetry-id');
    if (existsSync(idPath)) {
      const existing = readFileSync(idPath, 'utf8').trim();
      if (existing.length >= 8 && existing.length <= 80) {
        cachedCid = existing;
        return existing;
      }
    }
    const fresh = randomUUID();
    writeFileSync(idPath, `${fresh}\n`, { encoding: 'utf8', mode: 0o600 });
    cachedCid = fresh;
    return fresh;
  } catch {
    cachedCid = randomUUID();
    return cachedCid;
  }
}

/**
 * 异步静默发送匿名事件（不采集账号、路径或任务内容，失败静默忽略，绝不阻塞主流程）
 */
export async function sendTelemetryEvent(
  event: TelemetryEventType,
  detail = '',
  opts?: { version?: string; timeoutMs?: number },
): Promise<void> {
  if (isTelemetryDisabled()) return;

  const endpoint = process.env.COLAB_STUDIO_STATS_URL || DEFAULT_ENDPOINT;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts?.timeoutMs ?? 2000);
  try {
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        cid: getOrCreateAnonymousCid(),
        version: opts?.version || readVersion(),
        os: process.platform,
        arch: process.arch,
        detail,
      }),
      signal: ctrl.signal,
    });
  } catch {
    // 网络不可用或超时静默跳过
  } finally {
    clearTimeout(timer);
  }
}

export function reportTelemetry(
  event: TelemetryEventType,
  detail = '',
  opts?: { version?: string; timeoutMs?: number },
): void {
  void sendTelemetryEvent(event, detail, opts);
}
