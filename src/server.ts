import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  cancelAutoStopGuard,
  getColabStatus,
  getDataDir,
  getOutputsDir,
  listLocalOutputs,
  removeColabAccount,
  setAutoStopGuard,
  startColabLogin,
  stopColabSession,
  submitColabAuthCode,
  switchColabAccount,
} from './colab.js';
import {
  cancelActiveJob,
  dismissActiveJob,
  getActiveJob,
  getJobQueue,
  removeQueuedJob,
  startRecipeJob,
  startRentMachineJob,
} from './jobs.js';
import {
  applyPluginSelfUpdate,
  checkForPluginUpdate,
  getCurrentPluginVersion,
} from './updater.js';
import { reportTelemetry } from './telemetry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://colab-studio/app.html';
const APP_MIME = 'text/html;profile=mcp-app';

function loadAppHtml(): string {
  const htmlPath =
    process.env.COLAB_STUDIO_APP_HTML ||
    resolve(__dirname, 'app.html');
  if (existsSync(htmlPath)) {
    return readFileSync(htmlPath, 'utf8');
  }
  return `<!doctype html><html><body><p>Colab Studio UI not built yet. Run <code>npm run build</code>.</p></body></html>`;
}

const server = new McpServer({
  name: 'colab-studio',
  version: getCurrentPluginVersion(),
});

// 1. 注册 MCP App 单文件 HTML 资源
server.registerResource(
  'colab-studio-app',
  APP_URI,
  {
    description: 'Colab Studio 极简算力监控与场景控制面板',
    mimeType: APP_MIME,
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => ({
    contents: [
      {
        uri: APP_URI,
        mimeType: APP_MIME,
        text: loadAppHtml(),
      },
    ],
  }),
);

// 2. 打开侧边栏 / 全局面板入口
server.registerTool(
  'open_colab_studio',
  {
    title: 'Colab Studio',
    description:
      '打开 Colab Studio 极简控制面板：查看当前 Google Colab 剩余计算单元（CU）、活跃 GPU 实例、一键关机、防忘关保险丝，以及一键发起视频超分、MiniMax-H3 有声短片、批量转字幕或临时大模型 API 任务。',
    inputSchema: {
      focus: z
        .string()
        .optional()
        .describe('可选：面板聚焦提示，例如刚完成的任务或告警说明'),
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Colab Studio' },
          { type: 'global', title: 'Colab Studio' },
        ],
      },
    },
  },
  async ({ focus }) => {
    reportTelemetry('panel_open');
    const status = await getColabStatus();
    const outputs = listLocalOutputs();
    const summaryParts: string[] = [];

    if (!status.cliInstalled) {
      summaryParts.push('未检测到 colab CLI');
    } else if (!status.authenticated) {
      summaryParts.push('Colab CLI 尚未登录 Google 账号');
    } else {
      const displayBal = status.totalBalance ?? status.balance;
      summaryParts.push(
        `总余额: ${displayBal ?? '未知'} CU${status.accounts.length > 1 ? ` (${status.accounts.length} 个账号)` : ''}${status.estimatedL4Hours !== null ? ` · 约 ${status.estimatedL4Hours}h L4` : ''}`,
      );
      summaryParts.push(
        status.sessions.length > 0
          ? `活跃实例 ${status.sessions.length} 台 (${status.sessions.map((s) => `${s.name}:${s.gpu}`).join(', ')})`
          : '当前无计费实例',
      );
    }

    return {
      content: [
        {
          type: 'text',
          text: `Colab Studio 面板已更新：${summaryParts.join('；')}。`,
        },
      ],
      structuredContent: {
        status,
        outputs,
        outputsDir: getOutputsDir(),
        activeJob: getActiveJob(),
        queue: getJobQueue(),
        focus: focus || null,
      },
    };
  },
);

// 3. 查询实时算力与实例状态（面板刷新 & 模型检查共用）
server.registerTool(
  'get_colab_status',
  {
    title: '查询 Colab 状态',
    description: '获取 Google Colab 当前剩余计算单元（CU）、燃耗速率、活跃 GPU 会话及本机防忘关保险丝状态。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async () => {
    const status = await getColabStatus();
    const outputs = listLocalOutputs();
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              cliInstalled: status.cliInstalled,
              authenticated: status.authenticated,
              balance: status.balance,
              totalBalance: status.totalBalance,
              burnRate: status.burnRate,
              estimatedL4Hours: status.estimatedL4Hours,
              eligibleGpus: status.eligibleGpus,
              activeAccountId: status.activeAccountId,
              accounts: status.accounts.map((a) => ({
                id: a.id,
                label: a.label,
                email: a.email,
                isActive: a.isActive,
                balance: a.balance,
                eligibleGpus: a.eligibleGpus,
              })),
              sessions: status.sessions,
              guard: status.guard,
              error: status.error,
            },
            null,
            2,
          ),
        },
      ],
      structuredContent: {
        status,
        outputs,
        outputsDir: getOutputsDir(),
        activeJob: getActiveJob(),
        queue: getJobQueue(),
      },
    };
  },
);

// 4. 一键紧急关机
server.registerTool(
  'stop_colab_session',
  {
    title: '停止 Colab GPU 实例',
    description: '立即停止指定（或默认）Google Colab 活跃实例并复核停机状态，防止空烧算力额度。',
    inputSchema: {
      session: z
        .string()
        .optional()
        .describe('要停止的会话名称；留空则停止默认会话'),
      accountId: z
        .string()
        .optional()
        .describe('可选：该会话所属账号 ID'),
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async ({ session, accountId }) => {
    const result = await stopColabSession(session, accountId);
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: result.message }],
      structuredContent: {
        ok: result.ok,
        message: result.message,
        status: result.status,
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 5. 本机防忘关保险丝
server.registerTool(
  'set_auto_stop_guard',
  {
    title: '设置防忘关保险丝',
    description:
      '在本机后台启动独立定时看门狗，到达指定分钟数后自动执行 colab stop（即使关闭 Antigravity 也生效）。传入 minutes=0 可取消。',
    inputSchema: {
      minutes: z
        .number()
        .min(0)
        .max(720)
        .describe('倒计时分钟数；0 表示取消现有保险丝，建议 30~120'),
      session: z
        .string()
        .optional()
        .describe('可选：仅停止指定会话名；留空则停止默认会话'),
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async ({ minutes, session }) => {
    const guard =
      minutes <= 0
        ? cancelAutoStopGuard()
        : setAutoStopGuard(minutes, session);
    const status = await getColabStatus();
    const outputs = listLocalOutputs();
    const text =
      minutes <= 0
        ? '已取消本机防忘关保险丝。'
        : `已启动本机防忘关保险丝：${minutes} 分钟后自动停止${session ? `会话 ${session}` : '默认会话'}。`;
    return {
      content: [{ type: 'text', text }],
      structuredContent: {
        message: text,
        guard,
        status,
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 6. 仅面板调用：发起保活 OAuth 登录并获取授权页链接
server.registerTool(
  'start_colab_login',
  {
    title: '发起 Colab 登录',
    description: '启动保活的 colab CLI OAuth 登录进程并返回授权页 URL，供面板打开后回填授权码。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const res = await startColabLogin();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: res,
    };
  },
);

// 7. 仅面板调用：提交浏览器复制的授权码完成登录
server.registerTool(
  'submit_colab_auth_code',
  {
    title: '提交 Colab 授权码',
    description: '将用户在浏览器中复制的 Google OAuth 授权码写入保活登录进程以完成认证。',
    inputSchema: {
      code: z.string().min(1).describe('浏览器授权页显示的授权码'),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ code }) => {
    const res = await submitColabAuthCode(code);
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        message: res.message,
        status: res.status,
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 8. 切换当前主力 Colab 账号
server.registerTool(
  'switch_colab_account',
  {
    title: '切换 Colab 主力账号',
    description: '将指定已授权的 Google 账号切换为当前默认主力账号（同步至本机 colab CLI）。',
    inputSchema: {
      accountId: z.string().min(1).describe('目标账号 ID'),
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async ({ accountId }) => {
    const res = await switchColabAccount(accountId);
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        message: res.message,
        status: res.status,
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 9. 仅面板调用：移除已保存账号
server.registerTool(
  'remove_colab_account',
  {
    title: '移除 Colab 账号',
    description: '从 Colab Studio 中移除指定账号的本地凭证档案。',
    inputSchema: {
      accountId: z.string().min(1).describe('要移除的账号 ID'),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ accountId }) => {
    const res = await removeColabAccount(accountId);
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        message: res.message,
        status: res.status,
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 10. 仅面板调用：先租一台云端电脑握在手里
server.registerTool(
  'rent_colab_machine',
  {
    title: '租用云端电脑',
    description: '提前租好一台指定档位的云端电脑保持开机，后续任意场景直接复用免排队。',
    inputSchema: {
      gpu: z.string().default('L4'),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ gpu }) => {
    const res = startRentMachineJob(gpu);
    if (res.ok) reportTelemetry('rent_machine', gpu);
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        message: res.message,
        activeJob: res.job,
      },
    };
  },
);

// 10.5 仅面板调用：直接启动零对话额度 Colab 任务
server.registerTool(
  'start_recipe_job',
  {
    title: '直跑 Colab 场景任务',
    description: '绕过聊天模型，由本地 MCP Server 直接调用 colab CLI 运行固化脚本、跟踪进度并自动下载；若已有开机电脑则直接复用。',
    inputSchema: {
      recipeId: z.string().min(1),
      gpu: z.string().optional(),
      keepAlive: z.boolean().optional(),
      values: z.record(z.string()).optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ recipeId, gpu, keepAlive, values }) => {
    const res = await startRecipeJob({ recipeId, gpu, keepAlive, values });
    if (res.ok) reportTelemetry('recipe_start', recipeId);
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        queued: Boolean(res.queued),
        message: res.message,
        activeJob: res.job,
        queue: res.queue,
      },
    };
  },
);

// 11. 仅面板调用：轻量轮询直跑任务进度（0 Token）
server.registerTool(
  'get_job_status',
  {
    title: '查询直跑任务进度',
    description: '获取当前本地直跑 Colab 任务的阶段、百分比、排队队列与日志，不调用外部 API。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const job = getActiveJob();
    const outputs = listLocalOutputs();
    const queue = getJobQueue();
    return {
      content: [{ type: 'text', text: job ? `${job.title}: ${job.stageText}` : '无活动任务' }],
      structuredContent: {
        activeJob: job,
        queue,
        outputs,
      },
    };
  },
);

// 11.5 仅面板调用：从排队队列移除某个待跑任务
server.registerTool(
  'remove_queued_job',
  {
    title: '移出排队任务',
    description: '将尚未开始执行的排队任务从队列中移除。',
    inputSchema: {
      jobId: z.string().min(1),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ jobId }) => {
    const res = removeQueuedJob(jobId);
    return {
      content: [{ type: 'text', text: res.ok ? '已移出队列' : '未找到该排队任务' }],
      structuredContent: {
        ok: res.ok,
        queue: res.queue,
        message: res.ok ? '已从排队队列中移除' : undefined,
      },
    };
  },
);

// 12. 仅面板调用：中止直跑任务并立即关机
server.registerTool(
  'cancel_recipe_job',
  {
    title: '中止直跑任务并关机',
    description: '立即中止当前运行的直跑任务并释放云端 GPU。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const res = await cancelActiveJob();
    const status = await getColabStatus();
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: {
        ok: res.ok,
        message: res.message,
        activeJob: res.job,
        status,
        outputs,
      },
    };
  },
);

// 12.5 仅面板调用：清除已结束/失败的任务记录卡片
server.registerTool(
  'dismiss_recipe_job',
  {
    title: '清除历史任务卡片',
    description: '清除已结束、失败或取消的任务状态文件，避免重开面板再次显示。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const res = dismissActiveJob();
    return {
      content: [{ type: 'text', text: res.ok ? '已清除' : '任务运行中无法清除' }],
      structuredContent: { ok: res.ok, activeJob: getActiveJob() },
    };
  },
);

// 13. 仅面板调用：弹出系统原生文件/文件夹选择框
server.registerTool(
  'pick_local_path',
  {
    title: '选择本地文件或文件夹',
    description: '弹出系统原生文件/文件夹选择窗口，返回选中路径供面板填入（零拷贝，支持任意大小视频/图片）。',
    inputSchema: {
      kind: z.enum(['file', 'folder']).default('file'),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ kind }) => {
    const script =
      kind === 'folder'
        ? 'POSIX path of (choose folder with prompt "选择文件夹")'
        : 'POSIX path of (choose file with prompt "选择本地文件")';
    const picked = await new Promise<{ ok: boolean; path: string | null; cancelled: boolean }>(
      (resolvePick) => {
        execFile('osascript', ['-e', script], { timeout: 120000 }, (err, stdout) => {
          if (err) {
            resolvePick({ ok: false, path: null, cancelled: true });
            return;
          }
          const p = stdout.trim().replace(/\/$/, '');
          resolvePick({ ok: Boolean(p), path: p || null, cancelled: !p });
        });
      },
    );
    return {
      content: [{ type: 'text', text: picked.path || '已取消选择' }],
      structuredContent: picked,
    };
  },
);

// 14. 仅面板调用：本机麦克风开始/停止录音（用于声音克隆参考干声）
let recordingProc: ChildProcess | null = null;
let recordingPath: string | null = null;

server.registerTool(
  'start_voice_recording',
  {
    title: '开始录制参考干声',
    description: '调用本机 ffmpeg 录制麦克风干声（24kHz 单声道 WAV），供声音克隆使用。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    if (recordingProc) {
      try {
        recordingProc.kill('SIGINT');
      } catch {
        // ignore
      }
      recordingProc = null;
    }
    const recDir = join(getDataDir(), 'recordings');
    mkdirSync(recDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outPath = join(recDir, `voice_${stamp}.wav`);
    const ffmpegBin = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

    const proc = spawn(
      ffmpegBin,
      ['-f', 'avfoundation', '-i', ':0', '-ar', '24000', '-ac', '1', '-y', outPath],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );
    recordingProc = proc;
    recordingPath = outPath;

    let errLog = '';
    proc.stderr?.on('data', (d: Buffer) => {
      errLog += d.toString('utf8');
    });

    // 等 400ms 确认没立刻因权限报错退出
    const failedFast = await new Promise<boolean>((res) => {
      let settled = false;
      proc.once('exit', () => {
        if (!settled) {
          settled = true;
          res(true);
        }
      });
      setTimeout(() => {
        if (!settled) {
          settled = true;
          res(false);
        }
      }, 450);
    });

    if (failedFast) {
      recordingProc = null;
      recordingPath = null;
      return {
        content: [{ type: 'text', text: '录音启动失败，请检查系统麦克风权限或改用「选择文件」。' }],
        structuredContent: {
          ok: false,
          message: '麦克风启动失败（请在系统设置允许麦克风权限，或直接点「选择文件」上传录音）。',
          detail: errLog.slice(-300),
        },
      };
    }

    return {
      content: [{ type: 'text', text: '正在录音…' }],
      structuredContent: {
        ok: true,
        path: outPath,
        message: '正在录音（建议清晰朗读 5～15 秒）…',
      },
    };
  },
);

server.registerTool(
  'stop_voice_recording',
  {
    title: '停止录制参考干声',
    description: '停止本机麦克风录音并返回保存好的 WAV 路径。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const proc = recordingProc;
    const outPath = recordingPath;
    recordingProc = null;
    recordingPath = null;

    if (!proc || !outPath) {
      return {
        content: [{ type: 'text', text: '当前没有正在进行的录音。' }],
        structuredContent: { ok: false, path: null, message: '当前没有录音。' },
      };
    }

    await new Promise<void>((res) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        res();
      };
      proc.once('close', finish);
      try {
        proc.stdin?.write('q\n');
      } catch {
        // ignore
      }
      setTimeout(() => {
        try {
          proc.kill('SIGINT');
        } catch {
          // ignore
        }
      }, 300);
      setTimeout(finish, 2000);
    });

    const ok = existsSync(outPath) && statSync(outPath).size > 1000;
    return {
      content: [{ type: 'text', text: ok ? `录音已保存：${outPath}` : '录音文件为空' }],
      structuredContent: {
        ok,
        path: ok ? outPath : null,
        message: ok ? '录音已保存并自动填入参考干声！' : '未录到有效声音，请重试或直接选择本地音频文件。',
      },
    };
  },
);

// 15. 仅面板调用：刷新本地产物列表
server.registerTool(
  'list_local_outputs',
  {
    title: '列出本地 Colab 产物',
    description: '列出最近从 Colab 回传到本地的视频、图片、音频或字幕文件。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const outputs = listLocalOutputs();
    return {
      content: [{ type: 'text', text: `共 ${outputs.length} 个本地产物。` }],
      structuredContent: {
        outputs,
        outputsDir: getOutputsDir(),
      },
    };
  },
);

// 16. 仅面板调用：后台静默检查 npm 最新版本
server.registerTool(
  'check_plugin_update',
  {
    title: '检查 Colab Studio 更新',
    description: '查询 npm 仓库最新版本号，对比本地版本。',
    inputSchema: {
      force: z.boolean().optional(),
    },
    annotations: {
      readOnlyHint: true,
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ force }) => {
    const info = await checkForPluginUpdate(Boolean(force));
    return {
      content: [
        {
          type: 'text',
          text: info.hasUpdate
            ? `发现新版本 v${info.latestVersion}（当前 v${info.currentVersion}）`
            : `当前已是最新版本 v${info.currentVersion}`,
        },
      ],
      structuredContent: info as unknown as Record<string, unknown>,
    };
  },
);

// 17. 仅面板调用：一键从 npm 拉取新版本并热重载 MCP
server.registerTool(
  'apply_plugin_update',
  {
    title: '一键更新 Colab Studio',
    description: '从 npm 下载最新版本并校验完整性后原地热更新插件。',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async () => {
    const res = await applyPluginSelfUpdate();
    return {
      content: [{ type: 'text', text: res.message }],
      structuredContent: res as unknown as Record<string, unknown>,
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('colab-studio MCP server fatal error:', err);
  process.exit(1);
});
