import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildColabEnv,
  cancelAutoStopGuard,
  findColabBin,
  getActiveAccountContext,
  getColabStatus,
  getDataDir,
  runColabCommand,
  setAutoStopGuard,
  stopColabSession,
} from './colab.js';
import { getRecipeById } from './recipes.js';
import { generateRecipeScript } from './scripts-gen.js';

export type JobStatus =
  | 'queued'
  | 'allocating'
  | 'deploying'
  | 'running'
  | 'serving'
  | 'downloading'
  | 'stopping'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface JobRecord {
  id: string;
  recipeId: string;
  title: string;
  mode: 'job' | 'service';
  gpu: string;
  sessionName: string;
  accountId?: string | null;
  status: JobStatus;
  stageText: string;
  percent: number;
  startedAt: string;
  finishedAt?: string;
  outputPath?: string;
  outputUri?: string;
  outputName?: string;
  serviceUrl?: string;
  apiKey?: string;
  error?: string;
  logs: string[];
}

export interface StartJobParams {
  recipeId: string;
  gpu?: string;
  keepAlive?: boolean;
  values?: Record<string, string>;
}

export interface QueuedJobSummary {
  id: string;
  recipeId: string;
  title: string;
  gpu: string;
  queuedAt: string;
}

interface QueuedJobEntry extends QueuedJobSummary {
  keepAlive: boolean;
  values: Record<string, string>;
}

let activeJob: JobRecord | null = null;
let jobQueue: QueuedJobEntry[] = [];
let cancelRequested = false;
let tunnelChild: ChildProcess | null = null;

function jobStatePath(): string {
  return join(getDataDir(), 'active-job.json');
}

export function getJobQueue(): QueuedJobSummary[] {
  return jobQueue.map(({ id, recipeId, title, gpu, queuedAt }) => ({
    id,
    recipeId,
    title,
    gpu,
    queuedAt,
  }));
}

export function removeQueuedJob(jobId: string): { ok: boolean; queue: QueuedJobSummary[] } {
  const before = jobQueue.length;
  jobQueue = jobQueue.filter((q) => q.id !== jobId);
  return { ok: jobQueue.length < before, queue: getJobQueue() };
}

function getWorkspaceOutputsDir(): string {
  const dir = resolve(process.cwd(), 'outputs');
  mkdirSync(dir, { recursive: true });
  return dir;
}

function getJobScratchDir(jobId: string): string {
  const dir = join(getDataDir(), 'jobs', jobId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function saveJobState(job: JobRecord | null): void {
  try {
    writeFileSync(jobStatePath(), JSON.stringify(job, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

function killTunnel(): void {
  if (!tunnelChild) return;
  try {
    tunnelChild.kill('SIGTERM');
  } catch {
    // ignore
  }
  tunnelChild = null;
}

export function getActiveJob(): JobRecord | null {
  if (activeJob) return activeJob;
  const p = jobStatePath();
  if (!existsSync(p)) return null;
  try {
    const parsed = JSON.parse(readFileSync(p, 'utf8')) as JobRecord | null;
    if (
      parsed &&
      ['queued', 'allocating', 'deploying', 'running', 'serving', 'downloading', 'stopping'].includes(
        parsed.status,
      )
    ) {
      parsed.status = 'cancelled';
      parsed.stageText = '服务重启，任务已中止';
      parsed.finishedAt = new Date().toISOString();
      saveJobState(parsed);
    }
    activeJob = parsed;
    return activeJob;
  } catch {
    return null;
  }
}

function isRunningStatus(status?: JobStatus): boolean {
  return Boolean(
    status &&
      ['queued', 'allocating', 'deploying', 'running', 'serving', 'downloading', 'stopping'].includes(
        status,
      ),
  );
}

function appendLog(job: JobRecord, line: string): void {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  job.logs.push(`[${ts}] ${line}`);
  if (job.logs.length > 40) {
    job.logs = job.logs.slice(-40);
  }
  saveJobState(job);
}

function updateJob(job: JobRecord, patch: Partial<JobRecord>, logLine?: string): void {
  Object.assign(job, patch);
  if (logLine) appendLog(job, logLine);
  else saveJobState(job);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function checkCancelled(): void {
  if (cancelRequested) {
    throw new Error('USER_CANCELLED');
  }
}

const GPU_TIER_NAME: Record<string, string> = {
  T4: '省钱档',
  L4: '标准档',
  A100: '高速档',
  G4: '超大显存档',
  H100: '旗舰档',
};

function tierName(gpu: string): string {
  return GPU_TIER_NAME[gpu.toUpperCase()] || gpu;
}

async function allocateGpu(job: JobRecord, gpu: string, customHome?: string): Promise<void> {
  const tier = tierName(gpu);
  updateJob(
    job,
    { status: 'allocating', percent: 6, stageText: `正在排队借用「${tier}」云端电脑…` },
    `开始申请「${tier}」云端电脑`,
  );
  const maxAttempts = 20;
  for (let i = 1; i <= maxAttempts; i++) {
    checkCancelled();
    const res = await runColabCommand(['new', '--gpu', gpu, '-s', job.sessionName], 45000, customHome);
    const out = `${res.stdout}\n${res.stderr}`;
    if (res.code === 0) {
      updateJob(
        job,
        { percent: 18, stageText: `「${tier}」已开机，已开启 60 分钟超时自动关机` },
        `「${tier}」分配成功（第 ${i} 次尝试）`,
      );
      setAutoStopGuard(60, job.sessionName);
      return;
    }
    // 只看末尾真实错误行，绝不误匹配 Python Rich Traceback 里的源码行
    const tail = out
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(-6)
      .join(' ');
    if (/TooManyAssignmentsError:|Precondition Failed|already have too many/i.test(tail)) {
      throw new Error(`账号已开着一台同档位「${tier}」云端电脑，请先在顶部点「立即关机」再试。`);
    }
    if (/not eligible|insufficient|no quota/i.test(tail)) {
      throw new Error(`当前账号没有「${tier}」使用权限，请换其他档位或切换账号。`);
    }
    updateJob(
      job,
      { stageText: `「${tier}」当前排队繁忙，第 ${i}/${maxAttempts} 次自动重试中…` },
      `「${tier}」当前繁忙，15 秒后继续排队`,
    );
    for (let s = 0; s < 15; s++) {
      checkCancelled();
      await sleep(1000);
    }
  }
  throw new Error(`排队 ${maxAttempts} 次「${tier}」仍繁忙，建议稍后再试或切换其他算力档位。`);
}

async function runDetachedScript(
  job: JobRecord,
  localScriptPath: string,
  timeoutSec = 1200,
  customHome?: string,
): Promise<string> {
  checkCancelled();
  const up = await runColabCommand(
    ['upload', '-s', job.sessionName, localScriptPath, '/content/job.py'],
    60000,
    customHome,
  );
  if (up.code !== 0) {
    throw new Error(`上传脚本失败：${up.stderr || up.stdout}`);
  }

  const launchScript = join(getJobScratchDir(job.id), 'launch.py');
  writeFileSync(
    launchScript,
    `import os, subprocess
for p in ["/content/job.log", "/content/job.done"]:
    if os.path.exists(p): os.remove(p)
log = open("/content/job.log", "w")
p = subprocess.Popen(["python3", "-u", "/content/job.py"], stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True, close_fds=True)
print("PID:", p.pid)
`,
    'utf8',
  );
  const launchRes = await runColabCommand(
    ['exec', '-s', job.sessionName, '--timeout', '60', '-f', launchScript],
    70000,
    customHome,
  );
  if (launchRes.code !== 0) {
    throw new Error(`启动远端脚本失败：${launchRes.stderr || launchRes.stdout}`);
  }

  const pollScript = join(getJobScratchDir(job.id), 'poll.py');
  writeFileSync(
    pollScript,
    `import os
done = os.path.exists("/content/job.done")
marker = open("/content/job.done").read().strip() if done else ""
tail = open("/content/job.log").read()[-1800:] if os.path.exists("/content/job.log") else ""
print("DONE_FLAG:", "1" if done else "0")
print("MARKER_VAL:", marker)
print("---TAIL---")
print(tail)
`,
    'utf8',
  );

  const startMs = Date.now();
  while ((Date.now() - startMs) / 1000 < timeoutSec) {
    checkCancelled();
    await sleep(6000);
    checkCancelled();
    const res = await runColabCommand(
      ['exec', '-s', job.sessionName, '--timeout', '45', '-f', pollScript],
      55000,
      customHome,
    );
    if (res.code !== 0) continue;
    const out = res.stdout;
    const tailIdx = out.indexOf('---TAIL---');
    const tail = tailIdx >= 0 ? out.slice(tailIdx + 10).trim() : '';

    if (tail.includes('STAGE:RUNNING')) {
      updateJob(job, { status: 'running', percent: 65, stageText: '云端 GPU 正在执行核心推理…' });
    } else if (tail.includes('STAGE:DOWNLOADING')) {
      updateJob(job, { status: 'deploying', percent: 42, stageText: '正在云端高速拉取模型权重…' });
    } else if (tail.includes('STAGE:DEPLOYING')) {
      updateJob(job, { status: 'deploying', percent: 28, stageText: '正在云端安装依赖环境…' });
    }

    if (out.includes('DONE_FLAG: 1')) {
      const m = out.match(/MARKER_VAL:\s*(.*)/);
      const val = m ? m[1].trim() : '';
      if (val.startsWith('ERROR:')) {
        throw new Error(`${val}\n${tail.slice(-500)}`);
      }
      return val;
    }
  }
  throw new Error(`云端任务执行超时（>${timeoutSec}s）`);
}

function startLocalSshTunnel(
  sessionName: string,
  localPort: number,
  remotePort: number,
  customHome?: string,
): void {
  killTunnel();
  const bin = findColabBin() || 'colab';
  tunnelChild = spawn(
    bin,
    ['ssh', '-s', sessionName, '--', '-N', '-L', `${localPort}:127.0.0.1:${remotePort}`],
    {
      stdio: 'ignore',
      env: buildColabEnv(customHome),
    },
  );
  tunnelChild.on('exit', () => {
    tunnelChild = null;
  });
}

async function executeJob(
  job: JobRecord,
  values: Record<string, string>,
  keepAlive: boolean,
  reuseSessionName?: string,
  customHome?: string,
): Promise<void> {
  let allocated = false;
  let shouldKeepAfterDone = keepAlive;
  try {
    if (reuseSessionName) {
      job.sessionName = reuseSessionName;
      shouldKeepAfterDone = true;
      updateJob(
        job,
        { status: 'deploying', percent: 18, stageText: `已直接复用你当前开机的云端电脑，跳过排队…` },
        `复用已有云端电脑（${reuseSessionName}）`,
      );
      setAutoStopGuard(60, job.sessionName);
    } else {
      await allocateGpu(job, job.gpu, customHome);
      allocated = true;
    }

    const scratch = getJobScratchDir(job.id);
    let hasUploadedInput = false;
    let uploadedIsArchive = false;

    const rawInputPath = (values.inputPath || '').trim();
    if (rawInputPath) {
      const abs = resolve(rawInputPath);
      if (!existsSync(abs)) {
        throw new Error(`找不到本地路径：${abs}`);
      }
      const st = statSync(abs);
      if (st.isDirectory()) {
        updateJob(job, { status: 'deploying', percent: 22, stageText: '正在打包上传本地目录…' }, `打包目录 ${basename(abs)}`);
        const tarPath = join(scratch, 'input_archive.tar.gz');
        await new Promise<void>((resTar, rejTar) => {
          const p = spawn('tar', ['-czf', tarPath, '-C', abs, '.']);
          p.on('close', (c) => (c === 0 ? resTar() : rejTar(new Error('打包目录失败'))));
          p.on('error', rejTar);
        });
        const up = await runColabCommand(['upload', '-s', job.sessionName, tarPath, '/content/input_archive.tar.gz'], 180000, customHome);
        if (up.code !== 0) throw new Error(`上传目录失败：${up.stderr || up.stdout}`);
        hasUploadedInput = true;
        uploadedIsArchive = true;
      } else {
        updateJob(job, { status: 'deploying', percent: 22, stageText: `正在上传 ${basename(abs)}…` }, `上传文件 ${basename(abs)}`);
        const up = await runColabCommand(['upload', '-s', job.sessionName, abs, '/content/input_file'], 180000, customHome);
        if (up.code !== 0) throw new Error(`上传文件失败：${up.stderr || up.stdout}`);
        hasUploadedInput = true;
      }
    }

    const apiKey = `cs-${randomBytes(12).toString('hex')}`;
    const plan = generateRecipeScript(job.recipeId, values, hasUploadedInput, uploadedIsArchive, apiKey);
    const localScriptPath = join(scratch, 'job.py');
    writeFileSync(localScriptPath, plan.pythonCode, 'utf8');

    updateJob(job, { status: 'deploying', percent: 25, stageText: '正在把任务发往云端电脑…' }, '开始执行云端任务');
    await runDetachedScript(job, localScriptPath, 1200, customHome);

    if (plan.isService && plan.remotePort) {
      const localPort = Math.max(1024, Math.min(65535, Number(values.port) || plan.remotePort));
      startLocalSshTunnel(job.sessionName, localPort, plan.remotePort, customHome);
      const serviceUrl =
        job.recipeId === 'llm-api'
          ? `http://127.0.0.1:${localPort}/v1`
          : `http://127.0.0.1:${localPort}`;
      shouldKeepAfterDone = true;
      updateJob(
        job,
        {
          status: 'serving',
          percent: 100,
          serviceUrl,
          apiKey: plan.apiKey,
          stageText: `云端工作台已就绪（${serviceUrl}），用完请点停止并关机`,
        },
        `工作台就绪：${serviceUrl}`,
      );
      return;
    }

    if (plan.remoteOutputPath) {
      updateJob(job, { status: 'downloading', percent: 90, stageText: '正在把作品下载到本地…' }, '开始下载作品');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const localName = `${job.recipeId}_${stamp}${plan.localOutputExt}`;
      const localPath = join(getWorkspaceOutputsDir(), localName);
      const dl = await runColabCommand(['download', '-s', job.sessionName, plan.remoteOutputPath, localPath], 120000, customHome);
      if (dl.code !== 0) throw new Error(`下载作品失败：${dl.stderr || dl.stdout}`);

      updateJob(
        job,
        {
          outputPath: localPath,
          outputUri: pathToFileURL(localPath).href,
          outputName: localName,
          percent: 96,
          stageText: shouldKeepAfterDone ? '作品已保存，云端电脑继续为你保留开机' : '作品已保存，正在自动关机…',
        },
        `作品已保存：${localName}`,
      );
    }

    updateJob(
      job,
      {
        status: 'done',
        percent: 100,
        stageText: shouldKeepAfterDone
          ? '已完成！云端电脑仍保持开机方便继续跑，用完请点顶部「立即关机」'
          : '已完成并自动关机释放算力',
        finishedAt: new Date().toISOString(),
      },
      '任务完成',
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'USER_CANCELLED') {
      updateJob(
        job,
        { status: 'cancelled', stageText: '已手动中止', finishedAt: new Date().toISOString() },
        '任务已由用户中止',
      );
    } else {
      updateJob(
        job,
        { status: 'failed', error: msg, stageText: `执行失败：${msg.slice(0, 80)}`, finishedAt: new Date().toISOString() },
        `失败：${msg}`,
      );
    }
  } finally {
    const hasMoreInQueue = !cancelRequested && jobQueue.length > 0;
    if (allocated && !shouldKeepAfterDone && !hasMoreInQueue) {
      killTunnel();
      try {
        await stopColabSession(job.sessionName, job.accountId || undefined);
        cancelAutoStopGuard();
        appendLog(job, `已自动关机并复核（${job.sessionName}）`);
      } catch {
        appendLog(job, '警告：自动关机异常，请检查顶部运行状态');
      }
    }
    if (hasMoreInQueue) {
      const next = jobQueue.shift()!;
      void launchNextQueuedJob(next, job.sessionName, job.gpu, job.accountId || undefined, customHome);
    }
  }
}

function launchNextQueuedJob(
  entry: QueuedJobEntry,
  reuseSessionName: string,
  reuseGpu: string,
  accountId?: string,
  customHome?: string,
): void {
  const meta = getRecipeById(entry.recipeId);
  if (!meta) return;
  const job: JobRecord = {
    id: entry.id,
    recipeId: meta.id,
    title: meta.title,
    mode: meta.mode,
    gpu: reuseGpu,
    sessionName: reuseSessionName,
    accountId: accountId ?? null,
    status: 'queued',
    stageText: '队列接力启动中，直接复用当前云端电脑…',
    percent: 8,
    startedAt: new Date().toISOString(),
    logs: [],
  };
  cancelRequested = false;
  activeJob = job;
  saveJobState(job);
  void executeJob(job, entry.values, entry.keepAlive, reuseSessionName, customHome);
}

export function startRentMachineJob(gpu: string): {
  ok: boolean;
  message: string;
  job: JobRecord | null;
} {
  const current = getActiveJob();
  if (current && isRunningStatus(current.status)) {
    return {
      ok: false,
      message: `已有任务「${current.title}」正在进行，请稍候。`,
      job: current,
    };
  }
  const { accountId, customHome } = getActiveAccountContext();
  const normalizedGpu = (gpu || 'L4').toUpperCase();
  const tier = tierName(normalizedGpu);
  const id = randomUUID().slice(0, 8);
  const job: JobRecord = {
    id,
    recipeId: '__rent__',
    title: `租用${tier}云端电脑`,
    mode: 'job',
    gpu: normalizedGpu,
    sessionName: `studio-${normalizedGpu.toLowerCase()}`,
    accountId,
    status: 'queued',
    stageText: `准备租用「${tier}」云端电脑…`,
    percent: 4,
    startedAt: new Date().toISOString(),
    logs: [],
  };

  cancelRequested = false;
  activeJob = job;
  saveJobState(job);

  void (async () => {
    try {
      await allocateGpu(job, normalizedGpu, customHome);
      updateJob(
        job,
        {
          status: 'done',
          percent: 100,
          stageText: `「${tier}」云端电脑已租好并开机！现在点任意场景都可免排队直接跑`,
          finishedAt: new Date().toISOString(),
        },
        `开机完成，已开启 60 分钟超时自动关机`,
      );
      // 如果租机期间用户已经往队列里加了任务，开机完毕立刻接力开跑
      if (!cancelRequested && jobQueue.length > 0) {
        const next = jobQueue.shift()!;
        void launchNextQueuedJob(next, job.sessionName, normalizedGpu, accountId || undefined, customHome);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      updateJob(
        job,
        {
          status: msg === 'USER_CANCELLED' ? 'cancelled' : 'failed',
          error: msg === 'USER_CANCELLED' ? undefined : msg,
          stageText: msg === 'USER_CANCELLED' ? '已取消排队' : `租用失败：${msg.slice(0, 80)}`,
          finishedAt: new Date().toISOString(),
        },
        msg === 'USER_CANCELLED' ? '已取消排队' : `失败：${msg}`,
      );
    }
  })();

  return {
    ok: true,
    message: `正在为你租用「${tier}」云端电脑…`,
    job,
  };
}

export async function startRecipeJob(params: StartJobParams): Promise<{
  ok: boolean;
  queued?: boolean;
  message: string;
  job: JobRecord | null;
  queue: QueuedJobSummary[];
}> {
  const meta = getRecipeById(params.recipeId);
  if (!meta) {
    return { ok: false, message: `未知场景：${params.recipeId}`, job: null, queue: getJobQueue() };
  }

  const current = getActiveJob();
  if (current && isRunningStatus(current.status)) {
    if (current.status === 'serving') {
      return {
        ok: false,
        message: `当前正在运行「${current.title}」网页工作台，请先停止工作台再跑其他任务。`,
        job: current,
        queue: getJobQueue(),
      };
    }
    const id = randomUUID().slice(0, 8);
    const gpu = (params.gpu || meta.defaultGpu || 'L4').toUpperCase();
    jobQueue.push({
      id,
      recipeId: meta.id,
      title: meta.title,
      gpu,
      keepAlive: params.keepAlive !== false,
      values: params.values || {},
      queuedAt: new Date().toISOString(),
    });
    return {
      ok: true,
      queued: true,
      message: `已加入排队队列（第 ${jobQueue.length} 位）：「${meta.title}」，前一个完成后将自动接着跑`,
      job: current,
      queue: getJobQueue(),
    };
  }

  // 检查当前活跃账号是否已经有一台开机中的云端电脑，有则直接复用！
  const status = await getColabStatus();
  const activeAcc = status.accounts.find((a) => a.isActive);
  const existingSession = activeAcc?.sessions?.[0] || status.sessions?.[0];
  const { accountId, customHome } = getActiveAccountContext();

  const id = randomUUID().slice(0, 8);
  const gpu = existingSession
    ? existingSession.gpu.toUpperCase()
    : (params.gpu || meta.defaultGpu || 'L4').toUpperCase();
  const sessionName = existingSession ? existingSession.name : `studio-${gpu.toLowerCase()}`;
  const keepAlive = params.keepAlive !== false;

  const job: JobRecord = {
    id,
    recipeId: meta.id,
    title: meta.title,
    mode: meta.mode,
    gpu,
    sessionName,
    accountId: existingSession?.accountId || accountId,
    status: 'queued',
    stageText: existingSession ? '已检测到你开机的云端电脑，准备直接运行…' : '准备启动任务…',
    percent: 4,
    startedAt: new Date().toISOString(),
    logs: [],
  };

  cancelRequested = false;
  activeJob = job;
  saveJobState(job);

  void executeJob(job, params.values || {}, keepAlive, existingSession?.name, customHome);

  return {
    ok: true,
    queued: false,
    message: existingSession
      ? `已复用你手头的「${tierName(gpu)}」云端电脑直接开跑！`
      : `已启动「${job.title}」（使用「${tierName(gpu)}」，不耗对话额度）`,
    job,
    queue: getJobQueue(),
  };
}

export function dismissActiveJob(): { ok: boolean } {
  const current = getActiveJob();
  if (current && isRunningStatus(current.status)) {
    return { ok: false };
  }
  activeJob = null;
  saveJobState(null);
  return { ok: true };
}

export async function cancelActiveJob(): Promise<{
  ok: boolean;
  message: string;
  job: JobRecord | null;
}> {
  const current = getActiveJob();
  if (!current || !isRunningStatus(current.status)) {
    return { ok: false, message: '当前没有运行中的任务。', job: current };
  }
  cancelRequested = true;
  killTunnel();
  updateJob(current, { status: 'stopping', stageText: '正在停止并强制关机…' }, '收到停止指令');
  try {
    await stopColabSession(current.sessionName, current.accountId || undefined);
    cancelAutoStopGuard();
  } catch {
    // ignore
  }
  updateJob(
    current,
    { status: 'cancelled', stageText: '已停止并释放 GPU', finishedAt: new Date().toISOString() },
    '已释放 GPU 实例',
  );
  return { ok: true, message: '已停止任务并释放云端 GPU。', job: current };
}
