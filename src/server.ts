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

const server = new McpServer(
  {
    name: 'colab-studio',
    version: getCurrentPluginVersion(),
  },
  {
    instructions:
      'Colab Studio manages Google Colab GPU runtimes, multi-account Compute Units (CU), and 18 built-in AI workflows on macOS. Always call get_colab_status before booting GPUs or starting billable work; confirm GPU tier and burn rate with the user before renting A100/G4/H100. Use set_auto_stop_guard after booting to prevent idle credit burn, and stop_colab_session to release an active VM. Distinguish job tools clearly: start_recipe_job starts/queues a workflow, get_job_status polls local progress, remove_queued_job drops a not-yet-started queued item, cancel_recipe_job aborts the running job and stops the GPU, and dismiss_recipe_job clears finished history cards.',
  },
);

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
      '打开并刷新 Colab Studio 交互式控制面板（非阻塞调用），立即返回当前 CU 余额、活跃 GPU 会话、排队任务与本地产物列表。仅在用户要求可视化查看面板时调用；纯查询状态请优先用 get_colab_status。注意：面板内含一键关机与保险丝操作，但本调用本身为只读刷新，不修改云端状态；未登录时会提示需先在面板完成 Google OAuth 授权。',
    inputSchema: {
      focus: z
        .string()
        .optional()
        .describe('可选：面板顶部高亮展示的聚焦提示文本（例如刚完成的任务名或告警摘要）；留空则正常展示默认视图。'),
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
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
    description:
      '只读查询 Google Colab 当前 CLI 安装态、已登录多账号列表（含 accountId 与各自余额）、总可用 CU、燃耗速率、可用 GPU 档位、活跃云端会话及本机防忘关保险丝状态。在租用显卡、切换账号、关机或启动任务前应先调用本工具确认余额与 accountId；轮询本地运行中任务进度请改用 get_job_status。若 CLI 未安装或未授权，会在返回的 error/authenticated 字段中标明而不会抛错。',
    inputSchema: {},
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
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
    description:
      '立即停止指定（或默认）Google Colab 活跃云端 GPU 实例并复核停机后的最新状态，返回 ok、message 与刷新后的 status。该操作会不可逆地终止目标云端 VM 并销毁未下载的临时磁盘数据，用于任务完成后释放算力或止损；若需同时中止本机正在执行的直跑任务请改用 cancel_recipe_job。调用前可通过 get_colab_status 获取 session 与 accountId；无活跃会话时返回失败提示而非抛错。',
    inputSchema: {
      session: z
        .string()
        .optional()
        .describe('要停止的 Colab 会话名称（来自 get_colab_status 的 sessions[].name）；留空则停止当前默认活跃会话。'),
      accountId: z
        .string()
        .optional()
        .describe('可选：目标会话所属账号 ID（来自 get_colab_status 的 accounts[].id）；留空则使用当前主力账号。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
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
      '在本机后台启动独立定时看门狗进程，到达 minutes 分钟后自动执行 colab stop 释放 GPU（即使关闭 Antigravity 也生效），返回 guard 详情与最新 status。重新调用会替换已有定时器；传入 minutes=0 可取消现有保险丝。仅用于延后自动停机保护，需立即关机请改用 stop_colab_session。',
    inputSchema: {
      minutes: z
        .number()
        .min(0)
        .max(720)
        .describe('自动关机倒计时分钟数（0–720）；传入 0 表示取消现有看门狗，建议设为 30–120。'),
      session: z
        .string()
        .optional()
        .describe('可选：到期后仅停止指定 Colab 会话名；留空则停止当前默认会话。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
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
    description:
      '在后台启动保活的 colab CLI Google OAuth 登录进程并返回授权页 authUrl、ok 与 message（非阻塞）。仅在新增账号或重新授权时调用，重复调用会替换旧的未完成登录进程；用户在浏览器完成授权并复制授权码后，必须紧接着调用 submit_colab_auth_code 完成认证。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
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
    description:
      '将用户在浏览器复制的 Google OAuth 授权码写入由 start_colab_login 启动的保活登录进程以完成认证，返回 ok、message 与刷新后的多账号 status。必须先调用 start_colab_login 存在进行中的登录会话；若授权码无效、过期或无活跃登录进程，返回 ok=false 及错误说明。',
    inputSchema: {
      code: z.string().min(1).describe('用户在 Google OAuth 浏览器授权页复制的一次性授权码字符串（非空）。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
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
    description:
      '将指定已授权 Google 账号设为当前主力账号并同步写入本机 colab CLI 凭证配置，返回 ok、message 与刷新后的 status。切换操作完全可逆，不会删除原账号凭证，也不会终止其他账号上已在运行的云端会话；调用前请先用 get_colab_status 查看可用 accountId。若需彻底删除本地凭证档案请改用 remove_colab_account。',
    inputSchema: {
      accountId: z.string().min(1).describe('目标已授权账号 ID（来自 get_colab_status 返回的 accounts[].id）。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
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
    description:
      '永久删除指定账号保存在本机的 Google OAuth 凭证档案（不影响远端 Google 账号本身），返回 ok、message 与刷新后的 status。该本地删除不可逆，移除后需重新走 start_colab_login 授权；若该账号当前有活跃 GPU 会话，应先用 stop_colab_session 关机再移除；仅需切换开机账号请改用 switch_colab_account。',
    inputSchema: {
      accountId: z.string().min(1).describe('要移除的本地账号 ID（来自 get_colab_status 返回的 accounts[].id）。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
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
    description:
      '非阻塞异步启动一台指定 GPU 档位的 Google Colab 云端实例并保持开机以供后续任务复用，返回 ok、message 与开机任务对象 activeJob（含 jobId 与状态）。开机后将持续消耗当前主力账号的 Colab Compute Units（CU），请先用 get_colab_status 确认余额与可用档位，开机后用 get_job_status 轮询进度并配合 set_auto_stop_guard 防忘关；使用完毕后用 stop_colab_session 释放机器。若已有任务在运行或目标 GPU 不可用，返回 ok=false 而非重复多开。',
    inputSchema: {
      gpu: z
        .enum(['T4', 'L4', 'A100', 'G4', 'H100'])
        .default('L4')
        .describe('要租用的云端 NVIDIA GPU 档位（可选 T4、L4、A100、G4、H100，默认 L4；A100/G4/H100 费率较高需提前确认）。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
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
    description:
      '非阻塞异步在 Google Colab 上运行指定内置创作场景（或当已有任务执行时自动加入本地排队队列），自动跟踪进度并回传产物到本地目录，返回 ok、queued、message、activeJob 与 queue。优先复用已开机的云端电脑，否则按 gpu 档位自动开机并消耗 CU；提交后请用 get_job_status 轮询进度，中止运行中任务用 cancel_recipe_job，移出未开始队列项用 remove_queued_job。',
    inputSchema: {
      recipeId: z
        .string()
        .min(1)
        .describe('内置创作场景 ID（如 minimax-h3、upscale、comfyui-ssh、video-inpaint、blender-render、video-remix、image-gen、image-lora、image-tagger、whisper、voice-clone、audio-stem、ai-music、llm-api、llm-finetune、doc-ocr、cuda-sandbox、rvc-train）。'),
      gpu: z
        .enum(['T4', 'L4', 'A100', 'G4', 'H100'])
        .optional()
        .describe('可选：覆盖场景默认 GPU 档位（T4/L4/A100/G4/H100）；留空则使用场景推荐档位或复用当前已开机 GPU。'),
      keepAlive: z
        .boolean()
        .optional()
        .describe('可选：任务完成后是否保持云端 GPU 继续开机以便后续复用（true=保留开机，false/留空=跑完自动关机省额度）。'),
      values: z
        .record(z.string())
        .optional()
        .describe('可选：场景表单键值参数映射（例如 prompt、inputPath、durationSec、targetRes 等字符串字段）；未传字段使用场景默认值。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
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
    description:
      '只读轮询本机直跑 Colab 任务的当前阶段、百分比、排队队列（queue）与本地产物列表（outputs），纯本地读取不访问远端 API。在调用 rent_colab_machine 或 start_recipe_job 后用本工具跟踪进度；若无活动任务则返回 activeJob=null。查询云端 CU 余额与活跃 VM 会话请改用 get_colab_status。',
    inputSchema: {},
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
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
    description:
      '将尚未开始执行的排队任务从本地队列中移除，返回 ok、剩余 queue 与 message。仅作用于队列中等待执行的任务，不会影响正在运行的任务或云端 GPU；若 jobId 不存在或已开始运行，返回 ok=false。中止正在运行的任务请改用 cancel_recipe_job，清除已结束卡片请改用 dismiss_recipe_job。',
    inputSchema: {
      jobId: z.string().min(1).describe('待移出的排队任务 ID（来自 start_recipe_job 或 get_job_status 返回的 queue[].id）。'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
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
    description:
      '不可逆地立即中止当前正在执行的直跑任务并执行云端 GPU 关机释放算力，返回 ok、message、activeJob 与刷新后的 status。仅在需强行中断运行中任务并停机时调用；移除尚未开始的排队项请用 remove_queued_job，清除已结束任务记录请用 dismiss_recipe_job，单独关机请用 stop_colab_session。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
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
    description:
      '永久清除本机已结束、失败或已取消的任务状态记录（使面板不再展示该历史卡片），返回 ok 与当前 activeJob。仅对已终态任务生效，不影响云端实例与已下载的本地产物；若任务仍在运行中则返回 ok=false，需先用 cancel_recipe_job 中止。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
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
    description:
      '在 macOS 上弹出系统原生文件或文件夹选择对话框（阻塞等待用户选择，最多 120 秒），零拷贝返回选中路径 ok、path 与 cancelled。供用户为 start_recipe_job 挑选本机输入素材时调用；查看已从 Colab 回传的成品文件请改用 list_local_outputs。若用户取消弹窗或非 macOS 环境，返回 ok=false、path=null、cancelled=true。',
    inputSchema: {
      kind: z
        .enum(['file', 'folder'])
        .default('file')
        .describe('选择框类型："file" 选择单个本地文件（默认），"folder" 选择本地文件夹（如 LoRA/批量打标目录）。'),
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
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
    description:
      '非阻塞调用本机 ffmpeg 从 macOS 默认麦克风开始录制 24kHz 单声道 WAV 干声至插件数据目录（带时间戳不覆盖旧文件），返回 ok、path 与 message。需配对调用 stop_voice_recording 结束并落盘文件；重复调用会先结束前一段录音。若系统未授予麦克风权限或缺少 ffmpeg，返回 ok=false 并提示改用 pick_local_path 选择音频文件。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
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
    description:
      '停止由 start_voice_recording 启动的本机麦克风录音并等待 WAV 文件落盘，返回 ok、path 与 message（可直接填入 voice-clone 场景）。仅在存在进行中的录音时调用；若当前无录音或录制文件为空，返回 ok=false、path=null。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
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
    description:
      '只读扫描本机输出目录并返回最近从 Google Colab 回传的成品列表 outputs（含 name、path、uri、kind、sizeBytes、modifiedAt）及 outputsDir。用于在任务完成后查看已下载的视频、图片、音频、字幕或 Notebook 成品；需用户挑选外部输入素材请改用 pick_local_path。目录为空时返回空数组。',
    inputSchema: {},
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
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
    description:
      '只读查询 npm 仓库最新版本号并与本地版本对比，返回 currentVersion、latestVersion、hasUpdate、tarballUrl、isDevWorkspace 与 checkedAt（默认缓存 30 分钟）。应在执行 apply_plugin_update 之前调用以确认是否有新版本；网络异常时在 error 字段返回原因而不会抛错。',
    inputSchema: {
      force: z
        .boolean()
        .optional()
        .describe('可选：是否跳过 30 分钟本地缓存强制实时请求 npm 仓库（true=强制刷新，false/留空=优先读缓存）。'),
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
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
    description:
      '从 npm 下载最新 colab-studio 安装包、校验 SHA-1 完整性后按白名单覆盖本地运行文件并触发 MCP 服务热重载，返回 ok、message、updatedVersion 与 reloading。建议先调用 check_plugin_update 确认有更新，并在无运行中直跑任务时执行（热重载会重启本地 MCP 进程，但不终止云端 Colab VM）。若已是最新版或处于本地源码开发目录，将安全跳过覆写。',
    inputSchema: {},
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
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
