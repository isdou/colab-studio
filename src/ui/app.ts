import { App } from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';
import type { ColabSessionInfo, ColabStatusPayload, OutputFileItem } from '../colab.js';
import type { JobRecord, QueuedJobSummary } from '../jobs.js';
import {
  CATEGORIES,
  RECIPES,
  getRecipeById,
  type CategoryId,
  type RecipeField,
  type RecipeMeta,
} from '../recipes.js';
import { ICON_SYMBOLS_SVG, getRecipeDisplay } from './illustrations.js';
import {
  detectInitialLocale,
  formatRelativeTimeI18n,
  formatRemainingI18n,
  getCategoryLabel,
  getEnTier,
  getFileKindLabel,
  getLocalizedField,
  getLocalizedRecipeDisplay,
  getLocalizedRecipeMeta,
  getStatusLabel,
  persistLocale,
  tr,
  type Locale,
} from './i18n.js';

interface PanelPayload {
  status?: ColabStatusPayload;
  outputs?: OutputFileItem[];
  outputsDir?: string;
  activeJob?: JobRecord | null;
  queue?: QueuedJobSummary[];
  message?: string;
  focus?: string | null;
}

interface TierSpec {
  gpu: string;
  name: string;
  selectLabel: string;
  cardDesc: string;
  gpuName: string;
  memory: string;
  rate: number;
  description: string;
  shortNote: string;
}

const GPU_ORDER = ['T4', 'L4', 'A100', 'G4', 'H100'];

const TIER_SPECS: Record<string, TierSpec> = {
  T4: {
    gpu: 'T4',
    name: '省钱档',
    selectLabel: '省钱档 · 图片与音频处理',
    cardDesc: '省钱档 · 图片与音频',
    gpuName: 'NVIDIA T4',
    memory: '15 GB 显存',
    rate: 1.2,
    description: '适合语音字幕、图片理解与常规轻量任务',
    shortNote: '省钱入门',
  },
  L4: {
    gpu: 'L4',
    name: '标准档',
    selectLabel: '标准档 · 日常创作推荐',
    cardDesc: '标准档 · 日常创作',
    gpuName: 'NVIDIA L4',
    memory: '24 GB 显存',
    rate: 2.3,
    description: '适合日常视频生成、超分与图像处理',
    shortNote: '日常推荐',
  },
  A100: {
    gpu: 'A100',
    name: '高速档',
    selectLabel: '高速档 · 视频生成更快',
    cardDesc: '高速档 · 视频生成',
    gpuName: 'NVIDIA A100',
    memory: '40 GB 显存',
    rate: 8.2,
    description: '更快的视频生成与大模型推理速度',
    shortNote: '视频加速',
  },
  G4: {
    gpu: 'G4',
    name: '大显存档',
    selectLabel: '大显存 · 复杂模型训练',
    cardDesc: '大显存档 · 模型训练',
    gpuName: 'NVIDIA G4',
    memory: '96 GB 显存',
    rate: 10.0,
    description: '适合大型模型训练与高显存负载任务',
    shortNote: '复杂模型',
  },
  H100: {
    gpu: 'H100',
    name: '旗舰档',
    selectLabel: '旗舰档 · 极致算力性能',
    cardDesc: '旗舰档 · 极致算力',
    gpuName: 'NVIDIA H100',
    memory: '80 GB 显存',
    rate: 18.0,
    description: '面向高强度模型微调与极速推理任务',
    shortNote: '极致性能',
  },
};

function getTierSpec(gpu: string): TierSpec {
  const key = gpu.toUpperCase();
  const base: TierSpec = TIER_SPECS[key] || {
    gpu: key,
    name: key,
    selectLabel: `${key} 云端显卡`,
    cardDesc: `${key} · 云端显卡`,
    gpuName: `NVIDIA ${key}`,
    memory: '按实例分配',
    rate: 2.3,
    description: '由 Google Colab 按当前库存分配的云端显卡',
    shortNote: '云端显卡',
  };
  if (state.locale === 'en') {
    return { ...base, ...getEnTier(key) };
  }
  return base;
}

type MainTab = 'workspace' | 'tasks' | 'files';
type SubView = 'none' | 'machine-confirm' | 'machine-boot' | 'task-form';

const app = new App({ name: 'Colab Studio', version: '0.3.3' }, {});
const isPreviewMode = new URLSearchParams(window.location.search).get('preview') === '1';

const state: {
  locale: Locale;
  loading: boolean;
  busy: boolean;
  status: ColabStatusPayload | null;
  outputs: OutputFileItem[];
  activeJob: JobRecord | null;
  queue: QueuedJobSummary[];
  canOpenLinks: boolean;
  activeTab: MainTab;
  subView: SubView;
  activeCategory: CategoryId;
  skipOnboarding: boolean;
  justConnectedOnboarding: boolean;
  loadingTimedOut: boolean;
  autoStopMinutes: number;
  rentGpu: string;
  selectedRecipeId: string | null;
  pendingDraftRecipeId: string | null;
  selectedGpu: string;
  keepAliveAfterJob: boolean;
  fieldValues: Record<string, string>;
  recordingFieldKey: string | null;
  recordingSeconds: number;
  pendingRemoveAccount: ColabStatusPayload['accounts'][number] | null;
  awaitingAuthCode: boolean;
  pendingAuthUrl: string | null;
  authCodeDraft: string;
  pendingShutdownSession: ColabSessionInfo | null;
  shutdownDoubleConfirmed: boolean;
  updateInfo: {
    currentVersion: string;
    latestVersion: string | null;
    hasUpdate: boolean;
    isDevWorkspace?: boolean;
  } | null;
  updatingPlugin: boolean;
  updateDismissed: boolean;
  updateReadyReload: boolean;
} = {
  locale: detectInitialLocale(),
  loading: !isPreviewMode,
  busy: false,
  status: null,
  outputs: [],
  activeJob: null,
  queue: [],
  canOpenLinks: false,
  activeTab: 'workspace',
  subView: 'none',
  activeCategory: 'all',
  skipOnboarding: false,
  justConnectedOnboarding: false,
  loadingTimedOut: false,
  autoStopMinutes: 30,
  rentGpu: 'L4',
  selectedRecipeId: null,
  pendingDraftRecipeId: null,
  selectedGpu: 'L4',
  keepAliveAfterJob: true,
  fieldValues: {},
  recordingFieldKey: null,
  recordingSeconds: 0,
  pendingRemoveAccount: null,
  awaitingAuthCode: false,
  pendingAuthUrl: null,
  authCodeDraft: '',
  pendingShutdownSession: null,
  shutdownDoubleConfirmed: false,
  updateInfo: null,
  updatingPlugin: false,
  updateDismissed: false,
  updateReadyReload: false,
};

let jobPollTimer: ReturnType<typeof setInterval> | null = null;
let recTimer: ReturnType<typeof setInterval> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let loadTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

function armLoadingTimeout() {
  if (loadTimeoutTimer) clearTimeout(loadTimeoutTimer);
  state.loadingTimedOut = false;
  loadTimeoutTimer = setTimeout(() => {
    if (state.loading) {
      state.loadingTimedOut = true;
      render();
    }
  }, 12000);
}

function clearLoadingTimeout() {
  if (loadTimeoutTimer) {
    clearTimeout(loadTimeoutTimer);
    loadTimeoutTimer = null;
  }
  state.loadingTimedOut = false;
}

function isJobBusy(job: JobRecord | null): boolean {
  return Boolean(
    job &&
      ['queued', 'allocating', 'deploying', 'running', 'serving', 'downloading', 'stopping'].includes(
        job.status,
      ),
  );
}

function shouldPollJob(job: JobRecord | null): boolean {
  return Boolean(
    job &&
      ['queued', 'allocating', 'deploying', 'running', 'downloading', 'stopping'].includes(
        job.status,
      ),
  );
}

function isRentJob(job: JobRecord | null): boolean {
  return Boolean(job && (job.recipeId === '__rent__' || job.recipeId === 'rent-machine'));
}

function isRentBooting(): boolean {
  return Boolean(
    isRentJob(state.activeJob) &&
      state.activeJob &&
      ['queued', 'allocating', 'deploying', 'running'].includes(state.activeJob.status),
  );
}

function ensureJobPolling() {
  if (isPreviewMode) return;
  if (shouldPollJob(state.activeJob)) {
    if (!jobPollTimer) {
      jobPollTimer = setInterval(() => void pollJobStatus(), 4000);
    }
  } else if (jobPollTimer) {
    clearInterval(jobPollTimer);
    jobPollTimer = null;
  }
}

function t(key: Parameters<typeof tr>[1], vars?: Record<string, string | number>): string {
  return tr(state.locale, key, vars);
}

function toggleLocale() {
  const prevLocale = state.locale;
  const nextLocale: Locale = prevLocale === 'en' ? 'zh' : 'en';
  // 若当前正在表单中且字段保持上一语言的默认值，切换语言时顺手替换为新语言默认值
  if (state.selectedRecipeId) {
    const recipe = getRecipeById(state.selectedRecipeId);
    if (recipe) {
      for (const f of recipe.fields) {
        const prevDefault = getLocalizedField(recipe.id, f, prevLocale).defaultValue;
        const nextDefault = getLocalizedField(recipe.id, f, nextLocale).defaultValue;
        if (prevDefault !== nextDefault && state.fieldValues[f.key] === prevDefault) {
          state.fieldValues[f.key] = nextDefault;
        }
      }
    }
  }
  state.locale = nextLocale;
  persistLocale(nextLocale);
  document.documentElement.lang = nextLocale === 'en' ? 'en' : 'zh-CN';
  syncStaticDialogsCopy();
  renderAccountDialogBody();
  render();
}

function formatPoints(val: number): string {
  return val.toLocaleString(state.locale === 'en' ? 'en-US' : 'zh-CN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatRemaining(seconds?: number): string {
  return formatRemainingI18n(seconds, state.locale);
}

function formatRelativeTime(iso?: string): string {
  return formatRelativeTimeI18n(iso, state.locale);
}

function basenameOf(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || p;
}

function showToast(msg: string) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 3600);
}

function getAvailableGpus(): string[] {
  const eligible = state.status?.eligibleGpus ?? [];
  if (eligible.length === 0) return ['T4', 'L4', 'A100', 'G4'];
  return [...eligible].sort((a, b) => {
    const ia = GPU_ORDER.indexOf(a.toUpperCase());
    const ib = GPU_ORDER.indexOf(b.toUpperCase());
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

function getActiveAccountLabel(): string {
  const accs = state.status?.accounts ?? [];
  const active = accs.find((a) => a.isActive) || accs[0];
  return active?.label || t('defaultAccount');
}

function syncRentGpu() {
  const avail = getAvailableGpus();
  if (!avail.includes(state.rentGpu)) {
    state.rentGpu = avail.includes('L4') ? 'L4' : avail[0] || 'T4';
  }
}

function handleBootFinished(status: JobRecord['status']) {
  if (status === 'done') {
    if (state.pendingDraftRecipeId) {
      state.selectedRecipeId = state.pendingDraftRecipeId;
      state.pendingDraftRecipeId = null;
      state.subView = 'task-form';
      state.activeTab = 'workspace';
      showToast(t('toastBootReadyDraft'));
      return;
    }
    state.subView = 'none';
    state.activeTab = 'workspace';
    showToast(t('toastBootReady'));
  } else if (status === 'cancelled') {
    state.subView = 'none';
    state.activeTab = 'workspace';
  }
  // status === 'failed' 时留在 machine-boot 视图显示 boot-error 卡片便于一键重试
}

function applyPayload(payload?: PanelPayload) {
  if (!payload) return;
  if (payload.status) {
    state.status = payload.status;
    syncRentGpu();
    if (payload.status.guard?.active && payload.status.guard.minutes) {
      state.autoStopMinutes = payload.status.guard.minutes;
    }
  }
  if (payload.outputs) state.outputs = payload.outputs;
  if (payload.activeJob !== undefined) {
    const prevWasBoot = state.subView === 'machine-boot';
    state.activeJob = payload.activeJob;
    if (
      prevWasBoot &&
      isRentJob(state.activeJob) &&
      state.activeJob &&
      (state.activeJob.status === 'done' || state.activeJob.status === 'cancelled')
    ) {
      handleBootFinished(state.activeJob.status);
    }
  }
  if (payload.queue !== undefined) state.queue = payload.queue;
  if (payload.message) showToast(payload.message);
  state.loading = false;
  clearLoadingTimeout();
  ensureJobPolling();
  render();
}

/* ---------------- MCP 工具调用 ---------------- */

async function refreshStatus(silent = false) {
  if (isPreviewMode) {
    showToast(t('toastPreviewLatest'));
    return;
  }
  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({ name: 'get_colab_status', arguments: {} });
    applyPayload(res.structuredContent as PanelPayload | undefined);
    if (!silent) showToast(t('toastStatusUpdated'));
  } catch (err) {
    showToast(t('errRefresh', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    state.loading = false;
    render();
  }
}

async function refreshOutputs() {
  if (isPreviewMode) {
    showToast(t('toastPreviewOutputs'));
    return;
  }
  try {
    const res = await app.callServerTool({ name: 'list_local_outputs', arguments: {} });
    const data = res.structuredContent as PanelPayload | undefined;
    if (data?.outputs) state.outputs = data.outputs;
    showToast(t('toastOutputsRefreshed', { count: state.outputs.length }));
    render();
  } catch (err) {
    showToast(t('errOutputs', { msg: err instanceof Error ? err.message : String(err) }));
  }
}

async function pollJobStatus() {
  try {
    const wasPolling = shouldPollJob(state.activeJob);
    const res = await app.callServerTool({ name: 'get_job_status', arguments: {} });
    const data = res.structuredContent as PanelPayload | undefined;
    if (data?.activeJob !== undefined) state.activeJob = data.activeJob;
    if (data?.queue !== undefined) state.queue = data.queue;
    if (data?.outputs) state.outputs = data.outputs;

    if (
      state.subView === 'machine-boot' &&
      isRentJob(state.activeJob) &&
      state.activeJob &&
      ['done', 'cancelled'].includes(state.activeJob.status)
    ) {
      handleBootFinished(state.activeJob.status);
    }

    ensureJobPolling();
    render();
    if (wasPolling && !shouldPollJob(state.activeJob)) {
      await refreshStatus(true);
    }
  } catch {
    // 忽略偶发轮询异常
  }
}

async function confirmAndRentMachine() {
  if (isPreviewMode) {
    const previewTier = getTierSpec(state.rentGpu);
    state.subView = 'machine-boot';
    state.activeJob = {
      id: 'preview-boot',
      recipeId: 'rent-machine',
      title: t('previewBootTitle', { tier: previewTier.name }),
      mode: 'job',
      gpu: state.rentGpu,
      sessionName: 'default',
      status: 'allocating',
      stageText: t('previewBootStage'),
      percent: 38,
      startedAt: new Date().toISOString(),
      logs: [t('previewBootLog1'), t('previewBootLog2', { gpu: previewTier.gpuName })],
    };
    render();
    setTimeout(() => {
      if (state.subView !== 'machine-boot') return;
      state.activeJob = null;
      if (state.status) {
        state.status.sessions = [
          {
            name: 'default',
            gpu: state.rentGpu,
            status: 'running',
            accountLabel: getActiveAccountLabel(),
          },
        ];
        if (state.autoStopMinutes > 0) {
          state.status.guard = {
            active: true,
            minutes: state.autoStopMinutes,
            remainingSeconds: state.autoStopMinutes * 60,
          };
        }
      }
      if (state.pendingDraftRecipeId) {
        state.selectedRecipeId = state.pendingDraftRecipeId;
        state.pendingDraftRecipeId = null;
        state.subView = 'task-form';
        state.activeTab = 'workspace';
        showToast(t('toastBootReadyDraft'));
      } else {
        state.subView = 'none';
        state.activeTab = 'workspace';
        showToast(t('toastBootReady'));
      }
      render();
    }, 1400);
    return;
  }

  if (state.busy || isJobBusy(state.activeJob)) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'rent_colab_machine',
      arguments: { gpu: state.rentGpu },
    });
    const data = res.structuredContent as (PanelPayload & { ok?: boolean }) | undefined;
    if (data?.activeJob !== undefined) state.activeJob = data.activeJob;
    if (data?.message) showToast(data.message);
    if (data?.ok) {
      state.subView = 'machine-boot';
      ensureJobPolling();
      if (state.autoStopMinutes > 0) {
        void app.callServerTool({
          name: 'set_auto_stop_guard',
          arguments: { minutes: state.autoStopMinutes },
        });
      }
    }
  } catch (err) {
    showToast(t('errRent', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

async function stopSession(sessionName?: string, accountId?: string) {
  if (isPreviewMode) {
    if (state.status) {
      state.status.sessions = [];
      state.status.guard = { active: false };
    }
    showToast(t('toastPreviewShutdown'));
    render();
    return;
  }
  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const args: Record<string, string> = {};
    if (sessionName) args.session = sessionName;
    if (accountId) args.accountId = accountId;
    const res = await app.callServerTool({ name: 'stop_colab_session', arguments: args });
    applyPayload(res.structuredContent as PanelPayload | undefined);
  } catch (err) {
    showToast(t('errShutdown', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

async function setGuard(minutes: number) {
  state.autoStopMinutes = minutes;
  if (isPreviewMode) {
    if (state.status) {
      state.status.guard =
        minutes > 0
          ? { active: true, minutes, remainingSeconds: minutes * 60 }
          : { active: false };
    }
    showToast(minutes > 0 ? t('toastPreviewGuardOn', { m: minutes }) : t('toastPreviewGuardOff'));
    render();
    return;
  }

  const hasSessions = (state.status?.sessions?.length ?? 0) > 0;
  if (!hasSessions && minutes > 0) {
    render();
    return;
  }

  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const firstSession = state.status?.sessions?.[0]?.name;
    const res = await app.callServerTool({
      name: 'set_auto_stop_guard',
      arguments: firstSession ? { minutes, session: firstSession } : { minutes },
    });
    applyPayload(res.structuredContent as PanelPayload | undefined);
  } catch (err) {
    showToast(t('errGuard', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

async function switchAccount(accountId: string) {
  if (isPreviewMode) {
    if (state.status) {
      state.status.activeAccountId = accountId;
      for (const a of state.status.accounts) a.isActive = a.id === accountId;
    }
    showToast(t('toastPreviewSwitched'));
    render();
    return;
  }
  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'switch_colab_account',
      arguments: { accountId },
    });
    applyPayload(res.structuredContent as PanelPayload | undefined);
  } catch (err) {
    showToast(t('errSwitch', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

function requestRemoveAccount(acc: ColabStatusPayload['accounts'][number]) {
  state.pendingRemoveAccount = acc;
  const copyEl = document.getElementById('remove-copy');
  const confirmBtn = document.getElementById('confirm-remove-btn') as HTMLButtonElement | null;
  const sessions = state.status?.sessions ?? [];
  const inUse = sessions.some(
    (sess) => sess.accountId === acc.id || (!sess.accountId && acc.isActive),
  );
  if (copyEl) {
    copyEl.textContent = `${t('removeCopy', { label: acc.label })}${
      inUse ? ` ${t('removeInUseWarn')}` : ''
    }`;
  }
  if (confirmBtn) {
    confirmBtn.disabled = inUse || state.busy;
  }
  openDialog('remove-dialog');
}

async function confirmRemoveAccount() {
  const acc = state.pendingRemoveAccount;
  if (!acc || state.busy) return;
  state.pendingRemoveAccount = null;
  closeDialog('remove-dialog');

  if (isPreviewMode) {
    if (state.status) {
      state.status.accounts = state.status.accounts.filter((a) => a.id !== acc.id);
      if (state.status.activeAccountId === acc.id) {
        const next = state.status.accounts[0];
        state.status.activeAccountId = next?.id ?? null;
        if (next) next.isActive = true;
      }
      const total = state.status.accounts.reduce((s, a) => s + (a.balance ?? 0), 0);
      state.status.totalBalance = total;
      state.status.balance = state.status.accounts.find((a) => a.isActive)?.balance ?? null;
      if (state.status.accounts.length === 0) state.status.authenticated = false;
    }
    closeDialog('account-dialog');
    showToast(t('toastAccountRemoved'));
    render();
    return;
  }

  state.busy = true;
  render();
  renderAccountDialogBody();
  try {
    const res = await app.callServerTool({
      name: 'remove_colab_account',
      arguments: { accountId: acc.id },
    });
    closeDialog('account-dialog');
    applyPayload(res.structuredContent as PanelPayload | undefined);
  } catch (err) {
    showToast(t('errRemove', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
    renderAccountDialogBody();
  }
}

async function beginLogin() {
  if (isPreviewMode) {
    state.awaitingAuthCode = true;
    state.pendingAuthUrl = 'https://accounts.google.com/';
    render();
    renderAccountDialogBody();
    showToast(t('toastPreviewAuth'));
    return;
  }
  if (state.busy) return;
  state.busy = true;
  render();
  renderAccountDialogBody();
  try {
    const res = await app.callServerTool({ name: 'start_colab_login', arguments: {} });
    const data = res.structuredContent as
      | { ok?: boolean; authUrl?: string | null; message?: string }
      | undefined;
    if (data?.ok && data.authUrl) {
      state.awaitingAuthCode = true;
      state.pendingAuthUrl = data.authUrl;
      state.authCodeDraft = '';
      if (state.canOpenLinks) {
        await app.openLink({ url: data.authUrl });
      }
      showToast(t('toastAuthOpened'));
    } else if (data?.message) {
      showToast(data.message);
      await refreshStatus(true);
    }
  } catch (err) {
    showToast(t('errLoginStart', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
    renderAccountDialogBody();
  }
}

async function submitLoginCode() {
  const code = state.authCodeDraft.trim();
  if (!code || state.busy) return;
  const wasOnboarding =
    !state.status?.authenticated && !state.skipOnboarding && Boolean(state.status?.cliInstalled);
  if (isPreviewMode) {
    state.awaitingAuthCode = false;
    state.authCodeDraft = '';
    if (wasOnboarding) state.justConnectedOnboarding = true;
    closeDialog('account-dialog');
    showToast(t('toastPreviewConnected'));
    render();
    return;
  }
  state.busy = true;
  render();
  renderAccountDialogBody();
  try {
    const res = await app.callServerTool({
      name: 'submit_colab_auth_code',
      arguments: { code },
    });
    const data = res.structuredContent as (PanelPayload & { ok?: boolean }) | undefined;
    if (data?.ok) {
      state.awaitingAuthCode = false;
      state.pendingAuthUrl = null;
      state.authCodeDraft = '';
      if (wasOnboarding) state.justConnectedOnboarding = true;
      closeDialog('account-dialog');
    }
    applyPayload(data);
  } catch (err) {
    showToast(t('errAuthSubmit', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
    renderAccountDialogBody();
  }
}

async function pickLocalPath(fieldKey: string, kind: 'file' | 'folder') {
  if (isPreviewMode) {
    state.fieldValues[fieldKey] =
      kind === 'folder' ? '/Users/demo/Pictures/style_refs' : '/Users/demo/Videos/sample_clip.mp4';
    showToast(t('toastPreviewDemoPath'));
    render();
    return;
  }
  if (state.busy) return;
  try {
    const res = await app.callServerTool({
      name: 'pick_local_path',
      arguments: { kind },
    });
    const data = res.structuredContent as { ok?: boolean; path?: string | null } | undefined;
    if (data?.ok && data.path) {
      state.fieldValues[fieldKey] = data.path;
      render();
    }
  } catch (err) {
    showToast(t('errPicker', { msg: err instanceof Error ? err.message : String(err) }));
  }
}

async function toggleVoiceRecording(fieldKey: string) {
  if (isPreviewMode) {
    showToast(t('toastPreviewNoMic'));
    return;
  }
  if (state.recordingFieldKey === fieldKey) {
    if (recTimer) {
      clearInterval(recTimer);
      recTimer = null;
    }
    state.recordingFieldKey = null;
    render();
    try {
      const res = await app.callServerTool({ name: 'stop_voice_recording', arguments: {} });
      const data = res.structuredContent as
        | { ok?: boolean; path?: string | null; message?: string }
        | undefined;
      if (data?.ok && data.path) state.fieldValues[fieldKey] = data.path;
      if (data?.message) showToast(data.message);
    } catch (err) {
      showToast(t('errMicStop', { msg: err instanceof Error ? err.message : String(err) }));
    }
    render();
    return;
  }

  try {
    const res = await app.callServerTool({ name: 'start_voice_recording', arguments: {} });
    const data = res.structuredContent as { ok?: boolean; message?: string } | undefined;
    if (data?.ok) {
      state.recordingFieldKey = fieldKey;
      state.recordingSeconds = 0;
      recTimer = setInterval(() => {
        state.recordingSeconds += 1;
        render();
      }, 1000);
    }
    if (data?.message) showToast(data.message);
  } catch (err) {
    showToast(t('errMicStart', { msg: err instanceof Error ? err.message : String(err) }));
  }
  render();
}

async function runDirectJob(recipeId: string) {
  const recipe = getRecipeById(recipeId);
  if (!recipe) return;
  const locRecipe = getLocalizedRecipeMeta(recipe, state.locale);

  if (isPreviewMode) {
    const gpuSpec = getTierSpec(state.selectedGpu);
    state.activeJob = {
      id: `preview-${Date.now()}`,
      recipeId: recipe.id,
      title: locRecipe.title,
      mode: recipe.mode,
      gpu: state.selectedGpu,
      sessionName: 'default',
      status: 'running',
      stageText: t('previewRunStage'),
      percent: 62,
      startedAt: new Date().toISOString(),
      logs: [
        t('previewRunLog1', { gpu: gpuSpec.gpuName }),
        t('previewRunLog2'),
        t('previewRunLog3'),
      ],
    };
    state.subView = 'none';
    state.selectedRecipeId = null;
    state.activeTab = 'tasks';
    showToast(t('toastPreviewJobSubmitted'));
    render();
    return;
  }

  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'start_recipe_job',
      arguments: {
        recipeId,
        gpu: state.selectedGpu,
        keepAlive: state.keepAliveAfterJob,
        values: state.fieldValues,
      },
    });
    const data = res.structuredContent as (PanelPayload & { ok?: boolean }) | undefined;
    if (data?.activeJob !== undefined) state.activeJob = data.activeJob;
    if (data?.queue !== undefined) state.queue = data.queue;
    if (data?.message) showToast(data.message);
    if (data?.ok) {
      state.selectedRecipeId = null;
      state.subView = 'none';
      state.activeTab = 'tasks';
      ensureJobPolling();
    }
  } catch (err) {
    showToast(t('errJobStart', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

async function cancelJob() {
  if (isPreviewMode) {
    state.activeJob = null;
    if (state.subView === 'machine-boot') state.subView = 'none';
    showToast(t('toastPreviewJobCancelled'));
    render();
    return;
  }
  if (state.busy) return;
  state.busy = true;
  render();
  try {
    const res = await app.callServerTool({ name: 'cancel_recipe_job', arguments: {} });
    if (state.subView === 'machine-boot') state.subView = 'none';
    applyPayload(res.structuredContent as PanelPayload | undefined);
  } catch (err) {
    showToast(t('errJobCancel', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.busy = false;
    render();
  }
}

async function dismissJob() {
  state.activeJob = null;
  render();
  if (!isPreviewMode) {
    void app.callServerTool({ name: 'dismiss_recipe_job', arguments: {} });
  }
}

async function removeFromQueue(jobId: string) {
  if (isPreviewMode) {
    state.queue = state.queue.filter((q) => q.id !== jobId);
    render();
    return;
  }
  try {
    const res = await app.callServerTool({
      name: 'remove_queued_job',
      arguments: { jobId },
    });
    const data = res.structuredContent as PanelPayload | undefined;
    if (data?.queue !== undefined) state.queue = data.queue;
    if (data?.message) showToast(data.message);
    render();
  } catch (err) {
    showToast(t('errQueueRemove', { msg: err instanceof Error ? err.message : String(err) }));
  }
}

async function openOutput(uri: string) {
  if (isPreviewMode) {
    showToast(t('toastPreviewOpenFile'));
    return;
  }
  try {
    const res = await app.request(
      {
        method: 'com.google.antigravity/toggle-aux-pane',
        params: { tabType: 'fileView', uri },
      } as unknown as Parameters<typeof app.request>[0],
      z.object({ isError: z.boolean().optional() }).passthrough(),
    );
    if (res.isError) showToast(t('toastCannotOpenFile'));
  } catch {
    showToast(t('toastPreviewUnsupported'));
  }
}

async function checkPluginUpdate(force = false) {
  if (isPreviewMode) return;
  try {
    const res = await app.callServerTool({
      name: 'check_plugin_update',
      arguments: force ? { force: true } : {},
    });
    const data = res.structuredContent as
      | {
          currentVersion?: string;
          latestVersion?: string | null;
          hasUpdate?: boolean;
          isDevWorkspace?: boolean;
        }
      | undefined;
    if (data?.currentVersion) {
      state.updateInfo = {
        currentVersion: data.currentVersion,
        latestVersion: data.latestVersion ?? null,
        hasUpdate: Boolean(data.hasUpdate),
        isDevWorkspace: Boolean(data.isDevWorkspace),
      };
      if (data.hasUpdate) render();
    }
  } catch {
    // 静默忽略网络探测异常
  }
}

async function applyPluginUpdate() {
  if (isPreviewMode || state.updatingPlugin) return;
  state.updatingPlugin = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'apply_plugin_update',
      arguments: {},
    });
    const data = res.structuredContent as
      | { ok?: boolean; message?: string; updatedVersion?: string; reloading?: boolean }
      | undefined;
    if (data?.message) showToast(data.message);
    if (data?.ok && data.reloading) {
      state.updateReadyReload = true;
      setTimeout(() => {
        try {
          window.location.reload();
        } catch {
          // ignore
        }
      }, 1500);
    }
  } catch (err) {
    showToast(t('errUpdate', { msg: err instanceof Error ? err.message : String(err) }));
  } finally {
    state.updatingPlugin = false;
    render();
  }
}

/* ---------------- 导航 & 弹窗辅助 ---------------- */

function openRecipeForm(recipeId: string) {
  const recipe = getRecipeById(recipeId);
  if (!recipe) return;
  state.selectedRecipeId = recipeId;
  const gpus = getAvailableGpus();
  state.selectedGpu = gpus.includes(recipe.defaultGpu)
    ? recipe.defaultGpu
    : gpus[0] || recipe.defaultGpu;
  const values: Record<string, string> = {};
  for (const f of recipe.fields) {
    values[f.key] = getLocalizedField(recipe.id, f, state.locale).defaultValue;
  }
  state.fieldValues = values;
  state.activeTab = 'workspace';
  state.subView = 'task-form';
  render();
  scrollToTop();
}

function goTab(tab: MainTab) {
  state.activeTab = tab;
  state.subView = 'none';
  render();
  scrollToTop();
}

function scrollToTop() {
  const scroll = document.querySelector('.panel-scroll');
  if (scroll) scroll.scrollTop = 0;
}

function openDialog(id: string) {
  const d = document.getElementById(id) as HTMLDialogElement | null;
  if (d && !d.open) d.showModal();
}

function closeDialog(id: string) {
  const d = document.getElementById(id) as HTMLDialogElement | null;
  if (d && d.open) d.close();
}

/* ---------------- DOM 构造工具 ---------------- */

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconEl(symbolId: string, extraClass = ''): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', extraClass ? `icon ${extraClass}` : 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.appendChild(use);
  return svg;
}

/* ---------------- 顶部栏 & Tab 栏 ---------------- */

function renderLangToggleButton(): HTMLButtonElement {
  const btn = el('button', 'lang-toggle', t('langToggleText'));
  btn.type = 'button';
  btn.setAttribute('aria-label', t('langToggleLabel'));
  btn.title = t('langToggleLabel');
  btn.onclick = () => toggleLocale();
  return btn;
}

function renderHeader(): HTMLElement {
  const header = el('header', 'panel-header');
  const brand = el('div', 'brand');
  const mark = el('span', 'brand-mark');
  mark.append(iconEl('i-logo'));
  brand.append(mark, document.createTextNode('Colab Studio'));

  const actions = el('div', 'panel-actions');

  const langBtn = renderLangToggleButton();

  const hasNotif = Boolean(
    state.activeJob && (isJobBusy(state.activeJob) || state.activeJob.status === 'done'),
  );
  const notifBtn = el('button', `icon-button notification${hasNotif ? ' has-dot' : ''}`);
  notifBtn.setAttribute('aria-label', t('notifLabel'));
  notifBtn.title = t('notifTitle');
  notifBtn.append(iconEl('i-bell'));
  notifBtn.onclick = () => {
    if (state.activeJob) {
      goTab('tasks');
    } else {
      showToast(t('noNotifToast'));
    }
  };

  const helpBtn = el('button', 'icon-button');
  helpBtn.setAttribute('aria-label', t('helpLabel'));
  helpBtn.title = t('helpLabel');
  helpBtn.append(iconEl('i-help'));
  helpBtn.onclick = () => openDialog('guide-dialog');

  actions.append(langBtn, notifBtn, helpBtn);
  header.append(brand, actions);
  return header;
}

function renderTabs(): HTMLElement {
  const nav = el('nav', 'panel-tabs');
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', t('navLabel'));

  const taskCount = (state.activeJob ? 1 : 0) + state.queue.length;
  const fileCount = state.outputs.length;

  const items: { id: MainTab; label: string; count?: number }[] = [
    { id: 'workspace', label: t('tabWorkspace') },
    { id: 'tasks', label: t('tabTasks'), count: taskCount > 0 ? taskCount : undefined },
    { id: 'files', label: t('tabFiles'), count: fileCount > 0 ? fileCount : undefined },
  ];

  for (const item of items) {
    const active = state.activeTab === item.id;
    const btn = el('button', `panel-tab${active ? ' active' : ''}`);
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(active));
    btn.append(document.createTextNode(item.label));
    if (item.count !== undefined) {
      btn.append(el('span', 'panel-tab-count', String(item.count)));
    }
    btn.onclick = () => goTab(item.id);
    nav.append(btn);
  }
  return nav;
}

/* ---------------- 欢迎语 & 控制中心卡片（算力 + 双列账号 + 运行时） ---------------- */

function renderWelcomeStrip(): HTMLElement {
  const strip = el('div', 'welcome-strip');
  const copy = el('div');
  copy.append(el('h1', undefined, t('welcomeTitle')), el('p', undefined, t('welcomeSub')));
  strip.append(copy);
  return strip;
}

function renderUpdateBanner(): HTMLElement | null {
  const info = state.updateInfo;
  if (!info?.hasUpdate || !info.latestVersion || state.updateDismissed) return null;

  const bar = el('div', 'update-banner');
  const left = el('div', 'update-banner-left');
  left.append(
    el('span', 'update-badge', `v${info.latestVersion}`),
    el(
      'span',
      undefined,
      state.updateReadyReload
        ? t('updateReady')
        : t('updateFound', { current: info.currentVersion }),
    ),
  );

  const actions = el('div', 'update-banner-actions');
  if (!state.updateReadyReload) {
    const updBtn = el(
      'button',
      'primary-btn btn-sm',
      state.updatingPlugin ? t('updating') : t('updateNow'),
    );
    updBtn.type = 'button';
    updBtn.disabled = state.updatingPlugin;
    updBtn.onclick = () => void applyPluginUpdate();
    actions.append(updBtn);
  }

  const closeBtn = el('button', 'update-dismiss');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', t('dismissUpdate'));
  closeBtn.append(iconEl('i-close'));
  closeBtn.onclick = () => {
    state.updateDismissed = true;
    render();
  };
  actions.append(closeBtn);

  bar.append(left, actions);
  return bar;
}

function renderControlCenter(): HTMLElement {
  const card = el('section', 'control-center');
  card.setAttribute('aria-label', t('controlCenterLabel'));
  const s = state.status;
  syncRentGpu();
  const selectedTier = getTierSpec(state.rentGpu);

  // 1. 渐变算力余额卡
  const balanceBox = el('div', 'balance');
  const balHeader = el('div', 'balance-header');
  const balLabel = el('span', 'balance-label');
  balLabel.append(iconEl('i-wallet'), document.createTextNode(t('availableCompute')));

  const refreshBtn = el('button', 'refresh');
  refreshBtn.setAttribute('aria-label', t('refreshBalance'));
  refreshBtn.title = t('refreshBalance');
  refreshBtn.disabled = state.busy;
  refreshBtn.append(iconEl('i-refresh', state.busy ? 'spin' : ''));
  refreshBtn.onclick = () => void refreshStatus();
  balHeader.append(balLabel, refreshBtn);
  balanceBox.append(balHeader);

  const balMain = el('div', 'balance-main');
  const pointsWrap = el('div', 'points');
  const estWrap = el('div', 'estimate');

  if (state.loading) {
    pointsWrap.classList.add('status-text-lg');
    pointsWrap.append(document.createTextNode(t('loadingShort')));
  } else if (!s || !s.cliInstalled) {
    pointsWrap.classList.add('status-text-lg');
    pointsWrap.append(document.createTextNode(t('cliNotInstalled')));
  } else if (!s.authenticated) {
    pointsWrap.classList.add('status-text-lg');
    pointsWrap.append(document.createTextNode(t('notConnected')));
    estWrap.textContent = t('authToRead');
  } else {
    const total = s.totalBalance ?? s.balance;
    const out = el('output', undefined, total !== null ? formatPoints(total) : '—');
    pointsWrap.append(out, el('span', undefined, t('unitPoints')));

    if (total !== null) {
      const activeRate = s.sessions?.[0]
        ? getTierSpec(s.sessions[0].gpu).rate
        : selectedTier.rate;
      const estHours = (total / activeRate).toFixed(1);
      estWrap.append(
        document.createTextNode(t('estPrefix')),
        el('b', undefined, t('estHours', { hours: estHours })),
      );
    }
  }
  balMain.append(pointsWrap, estWrap);
  balanceBox.append(balMain);

  if (!state.loading && s?.authenticated) {
    const summary = el('div', 'account-summary');
    const countText =
      s.accounts.length > 0
        ? t('accountsCount', { count: s.accounts.length })
        : t('connectedGoogle');
    summary.append(el('span', undefined, t('selectAccount')), el('span', undefined, countText));
    balanceBox.append(summary);
  }
  card.append(balanceBox);

  // 2. 双列直出账号选择卡片（对齐新版设计稿）
  if (!state.loading && s?.authenticated) {
    const details = el('div', 'account-details');
    const accounts = s.accounts;
    const hasRunningSession = (s.sessions?.length ?? 0) > 0;

    if (accounts.length > 0) {
      const cardsWrap = el('div', 'account-cards');
      cardsWrap.setAttribute('role', 'group');
      cardsWrap.setAttribute('aria-label', t('selectAccount'));

      for (const acc of accounts) {
        const cardBtn = el('button', `account-card${acc.isActive ? ' selected' : ''}`);
        cardBtn.type = 'button';
        cardBtn.setAttribute('aria-pressed', String(acc.isActive));
        cardBtn.disabled = state.busy;
        cardBtn.title = acc.email || acc.label;

        const head = el('span', 'account-card-head');
        const initialChar = (acc.label || 'C').trim().slice(0, 1).toUpperCase();
        head.append(
          el('span', 'account-initial', initialChar),
          el('span', 'account-card-name', acc.label),
          el('span', 'account-current', t('activeTag')),
        );

        const pts = el('span', 'account-points');
        pts.append(
          document.createTextNode(acc.balance !== null ? `${formatPoints(acc.balance)} ` : '— '),
          el('small', undefined, t('unitPoints')),
        );

        cardBtn.append(head, pts);
        cardBtn.onclick = () => {
          if (acc.isActive) return;
          if (hasRunningSession) {
            showToast(t('disconnectBeforeSwitch'));
            return;
          }
          void switchAccount(acc.id);
        };
        cardsWrap.append(cardBtn);
      }
      details.append(cardsWrap);
    }

    const addBtn = el('button', 'add-account');
    addBtn.type = 'button';
    addBtn.disabled = state.busy;
    addBtn.append(
      iconEl('i-plus'),
      document.createTextNode(t('addAccount')),
      el('span', undefined, t('addAccountHint')),
    );
    addBtn.onclick = () => openAccountDialog();
    details.append(addBtn);
    card.append(details);
  }

  // 3. 云端电脑运行时区域
  const sessions = s?.sessions ?? [];
  if (!state.loading && s && !s.cliInstalled) {
    const rt = el('div', 'runtime');
    const top = el('div', 'runtime-top');
    const st = el('div', 'status warn');
    st.append(el('span', 'status-dot'), el('span', undefined, t('installCliFirst')));
    top.append(st, el('span', 'runtime-title', t('envHint')));
    rt.append(top);
    const note = el('div', 'log-box standalone', 'uv tool install google-colab-cli');
    rt.append(note);
    card.append(rt);
    return card;
  }

  if (!state.loading && s && !s.authenticated) {
    const rt = el('div', 'runtime');
    const top = el('div', 'runtime-top');
    const st = el('div', 'status warn');
    st.append(el('span', 'status-dot'), el('span', undefined, t('unauthGoogle')));
    top.append(st, el('span', 'runtime-title', t('cloudComputer')));
    rt.append(top);

    const bottom = el('div', 'runtime-bottom');
    const loginBtn = el('button', 'launch');
    loginBtn.disabled = state.busy;
    loginBtn.append(iconEl('i-bolt'), el('span', undefined, t('loginGoogle')));
    loginBtn.onclick = () => {
      openAccountDialog();
      void beginLogin();
    };
    bottom.append(loginBtn);
    rt.append(bottom);
    card.append(rt);
    return card;
  }

  if (sessions.length > 0) {
    card.append(renderInlineRunningRuntime(sessions));
  } else if (isRentBooting()) {
    const rt = el('div', 'runtime');
    const top = el('div', 'runtime-top');
    const st = el('div', 'status warn');
    st.append(
      el('span', 'status-dot'),
      el('span', undefined, state.activeJob?.stageText || t('connectingRuntime')),
    );
    top.append(st, el('span', 'runtime-title', t('cloudComputer')));
    rt.append(top);

    const bottom = el('div', 'runtime-bottom');
    const viewBtn = el('button', 'launch');
    viewBtn.append(iconEl('i-refresh', 'spin'), el('span', undefined, t('viewBootProgress')));
    viewBtn.onclick = () => {
      state.subView = 'machine-boot';
      render();
    };
    const cancelBtn = el('button', 'secondary-btn', t('cancel'));
    cancelBtn.disabled = state.busy;
    cancelBtn.onclick = () => void cancelJob();
    bottom.append(viewBtn, cancelBtn);
    rt.append(bottom);
    card.append(rt);
  } else {
    card.append(renderIdleRuntime());
  }

  return card;
}

function renderIdleRuntime(): HTMLElement {
  const rt = el('div', 'runtime');
  const top = el('div', 'runtime-top');
  const st = el('div', 'status');
  st.append(el('span', 'status-dot'), el('span', undefined, t('idleStatus')));
  top.append(st, el('span', 'runtime-title', t('chooseGpu')));
  rt.append(top);

  const avail = getAvailableGpus();

  const tierGrid = el('div', 'tier-cards');
  tierGrid.setAttribute('role', 'group');
  tierGrid.setAttribute('aria-label', t('gpuConfigLabel'));
  for (const gpu of avail) {
    const spec = getTierSpec(gpu);
    const selected = gpu === state.rentGpu;
    const tCard = el('button', `tier-card${selected ? ' selected' : ''}`);
    tCard.type = 'button';
    tCard.setAttribute('aria-pressed', String(selected));

    const head = el('span', 'tier-card-top');
    head.append(el('b', undefined, spec.gpuName), el('small', undefined, t('rateShort', { rate: spec.rate })));
    tCard.append(head, el('strong', undefined, spec.cardDesc), el('span', 'tier-memory', spec.memory));

    tCard.onclick = () => {
      state.rentGpu = gpu;
      render();
    };
    tierGrid.append(tCard);
  }
  rt.append(tierGrid);

  const bottom = el('div', 'runtime-bottom');
  const launchBtn = el('button', 'launch');
  launchBtn.type = 'button';
  launchBtn.disabled = state.busy || isJobBusy(state.activeJob);
  launchBtn.append(iconEl('i-bolt'), el('span', undefined, t('launchCta')));
  launchBtn.onclick = () => {
    if (!isPreviewMode && !state.status?.authenticated) {
      state.skipOnboarding = false;
      render();
      showToast(t('connectFirstToast'));
      return;
    }
    state.pendingDraftRecipeId = null;
    state.subView = 'machine-confirm';
    render();
    scrollToTop();
  };

  const timerLabel = el('span', 'timer-label', t('autoStop'));
  bottom.append(launchBtn, timerLabel);

  for (const mins of [30, 60]) {
    const active = state.autoStopMinutes === mins;
    const tBtn = el('button', `timer${active ? ' active' : ''}`, t('minsOption', { m: mins }));
    tBtn.type = 'button';
    tBtn.setAttribute('aria-pressed', String(active));
    tBtn.onclick = () => {
      state.autoStopMinutes = state.autoStopMinutes === mins ? 0 : mins;
      render();
    };
    bottom.append(tBtn);
  }

  rt.append(bottom, el('p', 'hardware-note', t('hardwareNote')));
  return rt;
}

function renderInlineRunningRuntime(sessions: ColabSessionInfo[]): HTMLElement {
  const primary = sessions[0];
  const spec = getTierSpec(primary.gpu);
  const guard = state.status?.guard;
  const activeJob = state.activeJob;
  const busyJob = isJobBusy(activeJob) ? activeJob : null;

  const rt = el('div', 'runtime running');

  const head1 = el('div', 'inline-runtime-head');
  const st = el('div', 'status');
  st.append(el('span', 'status-dot'), el('span', undefined, t('runningStatus')));
  head1.append(
    st,
    el('span', 'runtime-title', `${spec.name} · ${t('ratePerHour', { rate: spec.rate })}`),
  );
  rt.append(head1);

  const head2 = el('div', 'inline-runtime-head sub');
  const hwLabel = primary.accountLabel
    ? `${spec.gpuName} · ${primary.name} (${primary.accountLabel})`
    : `${spec.gpuName} · ${t('sessionLabel', { name: primary.name })}`;
  head2.append(
    el('span', 'runtime-title', hwLabel),
    el('span', 'runtime-title', t('autoSyncLocal')),
  );
  rt.append(head2);

  // 三格运行时资源状态（对齐设计稿 v4 原位展示）
  const specs = el('div', 'inline-specs');

  const gpuCard = el('div', 'inline-spec');
  gpuCard.append(
    el('span', undefined, t('specGpu')),
    el('b', undefined, busyJob ? t('specGpuBusy') : t('specGpuIdle')),
  );
  const gpuTrack = el('div', 'resource-track');
  const gpuFill = el('i');
  gpuFill.style.width = busyJob ? `${Math.max(18, busyJob.percent)}%` : '6%';
  gpuTrack.append(gpuFill);
  gpuCard.append(gpuTrack);

  const memCard = el('div', 'inline-spec');
  memCard.append(el('span', undefined, t('specVram')), el('b', undefined, spec.memory));
  const memTrack = el('div', 'resource-track');
  const memFill = el('i');
  memFill.style.width = busyJob ? '54%' : '16%';
  memTrack.append(memFill);
  memCard.append(memTrack);

  const taskCard = el('div', 'inline-spec');
  taskCard.append(
    el('span', undefined, t('specTask')),
    el('b', undefined, busyJob ? `${busyJob.percent}% · ${busyJob.title}` : t('specTaskIdle')),
  );
  const taskTrack = el('div', 'resource-track');
  const taskFill = el('i');
  taskFill.style.width = busyJob ? `${Math.max(10, busyJob.percent)}%` : '0%';
  taskTrack.append(taskFill);
  taskCard.append(taskTrack);

  specs.append(gpuCard, memCard, taskCard);
  rt.append(specs);

  // 自动关机保险丝状态行
  const statusBar = el('div', 'inline-runtime-status');
  const left = el('div', 'inline-runtime-status-left');
  left.append(
    iconEl('i-check'),
    el(
      'span',
      undefined,
      guard?.active
        ? t('guardActiveText', { rem: formatRemaining(guard.remainingSeconds) })
        : t('guardInactiveText'),
    ),
  );
  const timerGroup = el('div', 'inline-timer-group');
  for (const mins of [30, 60]) {
    const active = Boolean(guard?.active && guard.minutes === mins);
    const btn = el('button', `timer${active ? ' active' : ''}`, t('minsOption', { m: mins }));
    btn.disabled = state.busy;
    btn.onclick = () => void setGuard(mins);
    timerGroup.append(btn);
  }
  if (guard?.active) {
    const offBtn = el('button', 'timer', t('turnOff'));
    offBtn.disabled = state.busy;
    offBtn.onclick = () => void setGuard(0);
    timerGroup.append(offBtn);
  }
  statusBar.append(left, timerGroup);
  rt.append(statusBar);

  // 操作按钮
  const actions = el('div', 'inline-runtime-actions');
  const filesBtn = el('button', 'secondary-btn', t('tabFiles'));
  filesBtn.onclick = () => goTab('files');

  const stopBtn = el('button', 'secondary-btn inline-shutdown', t('disconnectDelete'));
  stopBtn.disabled = state.busy;
  stopBtn.onclick = () => {
    state.pendingShutdownSession = primary;
    openDialog('shutdown-dialog');
  };
  actions.append(filesBtn, stopBtn);
  rt.append(actions);

  // 运行中卡片内嵌当前任务进度条（对齐新版设计稿 #active-task-slot）
  if (activeJob && !isRentJob(activeJob)) {
    const isDone = activeJob.status === 'done';
    const isFailed = activeJob.status === 'failed' || activeJob.status === 'cancelled';
    const taskBtn = el(
      'button',
      `inline-task${isDone ? ' complete' : isFailed ? ' failed' : ''}`,
    );
    taskBtn.type = 'button';

    const topRow = el('span', 'inline-task-top');
    const rightText = isDone
      ? t('inlineTaskDone')
      : isFailed
        ? statusLabel(activeJob.status)
        : activeJob.status === 'serving'
          ? t('inlineTaskServing')
          : t('inlineTaskRunning');
    topRow.append(el('b', undefined, activeJob.title), el('span', undefined, rightText));

    const stageP = el('p', undefined, isDone ? t('inlineTaskSaved') : activeJob.stageText);
    const track = el('div', 'task-track');
    const bar = el('i', isDone ? 'done' : isFailed ? 'failed' : undefined);
    bar.style.width = `${Math.max(5, Math.min(100, activeJob.percent))}%`;
    track.append(bar);

    taskBtn.append(topRow, stageP, track);
    taskBtn.onclick = () => goTab(isDone ? 'files' : 'tasks');
    rt.append(taskBtn);
  }

  // 如果存在多台额外运行中的实例，列出单独断开入口
  if (sessions.length > 1) {
    for (const extra of sessions.slice(1)) {
      const row = el('div', 'session-extra');
      const extraSpec = getTierSpec(extra.gpu);
      row.append(
        el(
          'span',
          undefined,
          `${t('extraSession', { name: extra.name, gpu: extraSpec.gpuName })}${
            extra.accountLabel ? ` (${extra.accountLabel})` : ''
          }`,
        ),
      );
      const rmBtn = el('button', 'secondary-btn btn-sm inline-shutdown', t('disconnect'));
      rmBtn.disabled = state.busy;
      rmBtn.onclick = () => {
        state.pendingShutdownSession = extra;
        openDialog('shutdown-dialog');
      };
      row.append(rmBtn);
      rt.append(row);
    }
  }

  return rt;
}

/* ---------------- 工作台活跃任务快捷横幅 ---------------- */

function renderActiveJobBanner(): HTMLElement | null {
  const job = state.activeJob;
  if (!job || isRentJob(job)) return null;
  // 运行中云端电脑已内嵌 .inline-task 卡片，避免重复显示
  if ((state.status?.sessions?.length ?? 0) > 0) return null;

  const banner = el('div', 'active-job-banner');
  const left = el('div', 'active-job-banner-left');
  const titleRow = el('div', 'active-job-banner-title');
  const dot = el('span', 'status-dot');
  if (job.status === 'failed' || job.status === 'cancelled') {
    dot.style.background = '#c77764';
    dot.style.boxShadow = '0 0 0 3px #fff6f3';
  } else if (isJobBusy(job) && job.status !== 'serving') {
    dot.style.background = '#7565cf';
    dot.style.boxShadow = '0 0 0 3px #f0edfb';
  }
  titleRow.append(dot, el('span', undefined, job.title));
  left.append(titleRow, el('div', 'active-job-banner-sub', `${job.stageText} · ${job.percent}%`));

  const badge = el(
    'span',
    `task-state${job.status === 'done' || job.status === 'serving' ? ' done' : job.status === 'failed' ? ' failed' : ''}`,
    statusLabel(job.status),
  );
  banner.append(left, badge);
  banner.onclick = () => goTab('tasks');
  return banner;
}

function statusLabel(status: JobRecord['status']): string {
  return getStatusLabel(status, state.locale);
}

/* ---------------- 创作场景网格 ---------------- */

function renderScenesSection(): HTMLElement {
  const sec = el('section');
  const list =
    state.activeCategory === 'all'
      ? RECIPES
      : RECIPES.filter((r) => r.category === state.activeCategory);

  const head = el('div', 'workspaces-header');
  const titleBox = el('div', 'workspaces-title');
  titleBox.append(
    el('h2', undefined, t('scenesTitle')),
    el('span', undefined, t('toolsCount', { count: list.length })),
  );

  const guideBtn = el('button', 'help-link', t('howToChoose'));
  guideBtn.onclick = () => openDialog('guide-dialog');
  head.append(titleBox, guideBtn);
  sec.append(head);

  const filters = el('div', 'filter-tabs');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', t('filterScenes'));

  for (const cat of CATEGORIES) {
    const count =
      cat.id === 'all'
        ? RECIPES.length
        : RECIPES.filter((r) => r.category === cat.id).length;
    const active = state.activeCategory === cat.id;
    const btn = el('button', `filter-tab${active ? ' active' : ''}`);
    btn.setAttribute('aria-pressed', String(active));
    btn.append(
      document.createTextNode(getCategoryLabel(cat.id, cat.label, state.locale)),
      el('span', undefined, String(count)),
    );
    btn.onclick = () => {
      state.activeCategory = cat.id;
      render();
    };
    filters.append(btn);
  }
  sec.append(filters);

  const grid = el('div', 'scene-grid');
  for (const recipe of list) {
    const disp = getLocalizedRecipeDisplay(recipe.id, getRecipeDisplay(recipe.id), state.locale);
    const loc = getLocalizedRecipeMeta(recipe, state.locale);
    const btn = el('button', 'scene');
    btn.type = 'button';

    const art = el('div', 'art');
    const par = recipe.id === 'minimax-h3' ? ' preserveAspectRatio="xMidYMid slice"' : '';
    art.innerHTML = `<svg viewBox="0 0 360 190"${par} aria-hidden="true">${disp.svg}</svg>`;
    const tag = el(
      'span',
      `scene-tag${recipe.mode === 'service' ? ' direct' : ''}`,
      disp.badge,
    );
    art.append(tag);

    const content = el('div', 'scene-content');
    const titleRow = el('div', 'scene-title-row');
    titleRow.append(el('h3', undefined, disp.shortTitle || loc.title), iconEl('i-chevron'));
    const desc = el('p', 'scene-description', loc.tag);

    const meta = el('div', 'scene-meta');
    const metaLeft = el('span');
    metaLeft.append(iconEl(disp.iconId), document.createTextNode(disp.label));
    const metaRight = el('span', 'tier-recommendation', disp.metaRight);
    meta.append(metaLeft, metaRight);

    content.append(titleRow, desc, meta);
    btn.append(art, content);
    btn.onclick = () => openRecipeForm(recipe.id);
    grid.append(btn);
  }
  sec.append(grid);
  return sec;
}

/* ---------------- 二级视图：租用云端电脑确认页 ---------------- */

function renderMachineConfirmView(): HTMLElement {
  const wrap = el('section');
  const backBtn = el('button', 'view-back');
  backBtn.type = 'button';
  backBtn.append(
    iconEl('i-chevron'),
    document.createTextNode(state.pendingDraftRecipeId ? t('backToDraft') : t('backToWorkspace')),
  );
  backBtn.onclick = () => {
    if (state.pendingDraftRecipeId) {
      state.selectedRecipeId = state.pendingDraftRecipeId;
      state.subView = 'task-form';
    } else {
      state.subView = 'none';
    }
    render();
  };
  wrap.append(backBtn);

  const heading = el('div', 'machine-heading');
  heading.append(el('h2', undefined, t('confirmHeading')), el('p', undefined, t('confirmSub')));
  wrap.append(heading);

  syncRentGpu();
  const tier = getTierSpec(state.rentGpu);
  const accLabel = getActiveAccountLabel();

  const card = el('div', 'machine-card');

  const visual = el('div', 'machine-visual');
  const illu = el('div', 'machine-illustration');
  illu.append(el('div', 'machine-screen'), el('div', 'machine-chip', 'GPU'));
  const copy = el('div', 'machine-copy');
  copy.append(
    el('h3', undefined, `${tier.name} · ${tier.gpuName}`),
    el('p', undefined, t('confirmAvailNote', { desc: tier.description })),
  );
  visual.append(illu, copy);
  card.append(visual);

  const specs = el('div', 'machine-specs');
  const sp1 = el('div', 'machine-spec');
  sp1.append(el('span', undefined, t('specMemory')), el('b', undefined, tier.memory));
  const sp2 = el('div', 'machine-spec');
  sp2.append(el('span', undefined, t('specAccount')), el('b', undefined, accLabel));
  const sp3 = el('div', 'machine-spec');
  sp3.append(
    el('span', undefined, t('specEstCost')),
    el('b', undefined, t('confirmRateShort', { rate: tier.rate })),
  );
  specs.append(sp1, sp2, sp3);
  card.append(specs);

  const secAuto = el('div', 'machine-card-section');
  secAuto.append(el('p', 'machine-label', t('autoCompleteLabel')));

  const f1 = el('div', 'confirm-feature');
  f1.append(iconEl('i-check'), el('span', undefined, t('featConnect')));
  const f2 = el('div', 'confirm-feature');
  f2.append(iconEl('i-check'), el('span', undefined, t('featDeps')));
  const f3 = el('label', 'confirm-feature');
  const keepCb = el('input');
  keepCb.type = 'checkbox';
  keepCb.checked = state.keepAliveAfterJob;
  keepCb.onchange = () => {
    state.keepAliveAfterJob = keepCb.checked;
  };
  f3.append(keepCb, el('span', undefined, t('featKeepAlive')));
  const f4 = el('div', 'confirm-feature');
  f4.append(iconEl('i-check'), el('span', undefined, t('featSaveLocal')));
  secAuto.append(f1, f2, f3, f4);
  card.append(secAuto);

  const secTimer = el('div', 'machine-card-section');
  const lblTimer = el('p', 'machine-label');
  lblTimer.append(document.createTextNode(t('idleAutoStop')), el('span', undefined, t('idleAutoStopHint')));
  secTimer.append(lblTimer);

  const timerControls = el('div', 'timer-controls');
  for (const mins of [30, 60, 0]) {
    const label = mins === 0 ? t('autoStopOff') : t('minsOption', { m: mins });
    const active = state.autoStopMinutes === mins;
    const btn = el('button', `timer${active ? ' active' : ''}`, label);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(active));
    btn.onclick = () => {
      state.autoStopMinutes = mins;
      render();
    };
    timerControls.append(btn);
  }
  secTimer.append(timerControls);
  card.append(secTimer);

  const cost = el('div', 'machine-cost');
  const costText = el('p');
  costText.append(
    document.createTextNode(t('usingAccount', { account: accLabel })),
    el('b', undefined, t('ratePointsPerHour', { rate: tier.rate })),
  );
  const confirmBtn = el('button', 'primary-btn');
  confirmBtn.type = 'button';
  confirmBtn.disabled = state.busy || isJobBusy(state.activeJob);
  confirmBtn.append(
    document.createTextNode(state.busy ? t('connectingBtn') : t('connectAndLaunch')),
    iconEl('i-chevron'),
  );
  confirmBtn.onclick = () => void confirmAndRentMachine();
  cost.append(costText, confirmBtn);
  card.append(cost);

  wrap.append(card);

  const note = el('p', 'availability-note');
  note.append(iconEl('i-help'), document.createTextNode(t('confirmFootNote')));
  wrap.append(note);
  return wrap;
}

/* ---------------- 二级视图：开机进度页 ---------------- */

function renderMachineBootView(): HTMLElement {
  const wrap = el('section');
  const backBtn = el('button', 'view-back');
  backBtn.append(iconEl('i-chevron'), document.createTextNode(t('backToWorkspace')));
  backBtn.onclick = () => {
    state.subView = 'none';
    render();
  };
  wrap.append(backBtn);

  const heading = el('div', 'machine-heading');
  heading.append(el('h2', undefined, t('bootHeading')), el('p', undefined, t('bootSub')));
  wrap.append(heading);

  const job = state.activeJob;
  const tier = getTierSpec(job?.gpu || state.rentGpu);
  const pct = job?.percent ?? 15;

  if (job && isRentJob(job) && job.status === 'failed') {
    const errBox = el('div', 'boot-error');
    errBox.append(
      iconEl('i-help'),
      el('h3', undefined, t('bootFailTitle')),
      el('p', undefined, job.error || job.stageText || t('bootFailDesc')),
    );
    const acts = el('div', 'modal-actions');
    const backAction = el('button', 'secondary-btn', t('backToWorkspace'));
    backAction.type = 'button';
    backAction.onclick = () => {
      state.subView = 'none';
      void dismissJob();
    };
    const retryAction = el('button', 'primary-btn', t('reconnect'));
    retryAction.type = 'button';
    retryAction.disabled = state.busy;
    retryAction.onclick = () => void confirmAndRentMachine();
    acts.append(backAction, retryAction);
    errBox.append(acts);
    wrap.append(errBox);
    return wrap;
  }

  const card = el('div', 'machine-card');
  const topBanner = el('div', 'runtime-connected');
  const iconBox = el('div', 'connected-check');
  iconBox.append(iconEl('i-bolt'));
  const topCopy = el('div');
  topCopy.append(
    el('h3', undefined, t('bootConnecting', { tier: tier.name })),
    el('p', undefined, t('bootViaAccount', { gpu: tier.gpuName, account: getActiveAccountLabel() })),
  );
  topBanner.append(iconBox, topCopy);
  card.append(topBanner);

  const stepsDef = [
    {
      title: t('bootStep1Title'),
      desc: t('bootStep1Desc'),
      done: pct >= 55,
      current: pct < 55,
    },
    {
      title: t('bootStep2Title'),
      desc: t('bootStep2Desc'),
      done: pct >= 85,
      current: pct >= 55 && pct < 85,
    },
    {
      title: t('bootStep3Title'),
      desc:
        state.autoStopMinutes > 0
          ? t('bootStep3DescOn', { m: state.autoStopMinutes })
          : t('bootStep3DescOff'),
      done: job?.status === 'done',
      current: pct >= 85 && job?.status !== 'done',
    },
  ];

  const stepsWrap = el('div', 'boot-progress');
  for (const step of stepsDef) {
    const cls = step.done ? 'boot-step done' : step.current ? 'boot-step current' : 'boot-step';
    const row = el('div', cls);
    const badge = el('span', 'step-status');
    badge.append(iconEl(step.current ? 'i-refresh' : 'i-check'));
    const txt = el('div');
    txt.append(el('b', undefined, step.title), el('p', undefined, step.desc));
    row.append(badge, txt);
    stepsWrap.append(row);
  }
  card.append(stepsWrap);

  const logs = job?.logs?.length ? job.logs.slice(-5).join('\n') : t('bootLogInit');
  card.append(el('div', 'log-box', logs));
  wrap.append(card);

  const cancelBtn = el('button', 'secondary-btn boot-cancel', t('cancelConnect'));
  cancelBtn.disabled = state.busy;
  cancelBtn.onclick = () => void cancelJob();
  wrap.append(cancelBtn);
  return wrap;
}

/* ---------------- 二级视图：创建任务表单页 ---------------- */

function renderTaskFormView(recipe: RecipeMeta): HTMLElement {
  const disp = getLocalizedRecipeDisplay(recipe.id, getRecipeDisplay(recipe.id), state.locale);
  const loc = getLocalizedRecipeMeta(recipe, state.locale);
  const existingSession = state.status?.sessions?.[0];
  const connected = Boolean(existingSession);
  const effectiveGpu = existingSession ? existingSession.gpu : state.selectedGpu;
  const effectiveTier = getTierSpec(effectiveGpu);

  const wrap = el('section');
  const backBtn = el('button', 'view-back');
  backBtn.type = 'button';
  backBtn.append(iconEl('i-chevron'), document.createTextNode(t('backToWorkspace')));
  backBtn.onclick = () => {
    state.subView = 'none';
    state.selectedRecipeId = null;
    state.pendingDraftRecipeId = null;
    render();
  };
  wrap.append(backBtn);

  const heading = el('div', 'machine-heading');
  heading.append(
    el('h2', undefined, disp.shortTitle || loc.title),
    el('p', undefined, connected ? t('formSubConnected') : t('formSubIdle')),
  );
  wrap.append(heading);

  const card = el('div', 'task-form-card');

  const toolHeader = el('div', 'selected-tool');
  const toolIcon = el('div', 'tool-icon');
  toolIcon.append(iconEl(disp.iconId));
  const toolText = el('div');
  toolText.append(
    el('h3', undefined, disp.shortTitle || loc.title),
    el('p', undefined, `${loc.tag} · ${loc.example}`),
  );
  toolHeader.append(toolIcon, toolText);
  card.append(toolHeader);

  // 动态字段渲染（相邻两个 select 自动双列排布）
  const fields = recipe.fields;
  let i = 0;
  while (i < fields.length) {
    const f = fields[i];
    const next = fields[i + 1];
    if (f.type === 'select' && next?.type === 'select') {
      const grid = el('div', 'form-grid');
      grid.append(renderFormField(recipe.id, f), renderFormField(recipe.id, next));
      card.append(grid);
      i += 2;
      continue;
    }
    card.append(renderFormField(recipe.id, f));
    i += 1;
  }

  // 若当前未开机，提供算力档位与跑完是否保活
  if (!connected) {
    const gpuGroup = el('div', 'field-group');
    const gpuLbl = el('label', 'field-label');
    gpuLbl.append(el('b', undefined, t('gpuTierLabel')), el('small', undefined, disp.badge));
    const gpuSelect = el('select', 'form-select');
    for (const gpu of getAvailableGpus()) {
      const spec = getTierSpec(gpu);
      const opt = el('option', undefined, t('selectOptionRate', { label: spec.selectLabel, rate: spec.rate }));
      opt.value = gpu;
      if (state.selectedGpu === gpu) opt.selected = true;
      gpuSelect.append(opt);
    }
    gpuSelect.onchange = () => {
      state.selectedGpu = gpuSelect.value;
      render();
    };
    gpuGroup.append(gpuLbl, gpuSelect);
    card.append(gpuGroup);

    if (recipe.mode === 'job') {
      const keepLbl = el('label', 'setup-option');
      keepLbl.style.marginTop = '10px';
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = state.keepAliveAfterJob;
      cb.onchange = () => {
        state.keepAliveAfterJob = cb.checked;
      };
      keepLbl.append(
        cb,
        document.createTextNode(t('keepAliveLabel')),
        el('small', undefined, t('keepAliveHint')),
      );
      card.append(keepLbl);
    }
  }

  const runtimeNote = el('div', 'form-runtime-note');
  const dot = el('span', 'status-dot');
  if (!connected) dot.style.background = '#9ca8c9';
  runtimeNote.append(
    dot,
    document.createTextNode(
      connected
        ? t('runtimeNoteConnected', { tier: effectiveTier.name, gpu: effectiveTier.gpuName })
        : t('runtimeNoteIdle', { tier: effectiveTier.name, gpu: effectiveTier.gpuName }),
    ),
  );
  card.append(runtimeNote);

  const summary = el('div', 'task-summary');
  summary.append(
    el('span', undefined, t('billingNote')),
    el('b', undefined, t('ratePerHourSpaced', { rate: effectiveTier.rate })),
  );
  card.append(summary);

  const jobRunning = isJobBusy(state.activeJob) && state.activeJob?.status !== 'serving';
  const submitLabel = jobRunning
    ? t('submitQueue')
    : connected
      ? recipe.mode === 'service'
        ? t('submitService')
        : t('submitStart')
      : t('submitConnectContinue');

  const submitBtn = el('button', 'primary-btn wide-action submit-task');
  submitBtn.type = 'button';
  submitBtn.disabled = state.busy || state.activeJob?.status === 'serving';
  submitBtn.append(iconEl('i-bolt'), document.createTextNode(state.busy ? t('submitting') : submitLabel));
  submitBtn.onclick = () => {
    if (!isPreviewMode && !state.status?.authenticated) {
      state.skipOnboarding = false;
      render();
      showToast(t('connectFirstToast'));
      return;
    }
    if (!connected && !jobRunning) {
      state.pendingDraftRecipeId = recipe.id;
      const avail = getAvailableGpus();
      if (avail.includes(state.selectedGpu)) {
        state.rentGpu = state.selectedGpu;
      }
      state.subView = 'machine-confirm';
      render();
      scrollToTop();
      showToast(t('draftSavedToast'));
      return;
    }
    state.pendingDraftRecipeId = null;
    void runDirectJob(recipe.id);
  };
  card.append(submitBtn);

  card.append(
    el('p', 'demo-hint', recipe.mode === 'service' ? t('formHintService') : t('formHintJob')),
  );

  wrap.append(card);
  return wrap;
}

function renderFormField(recipeId: string, rawField: RecipeField): HTMLElement {
  const field = getLocalizedField(recipeId, rawField, state.locale);
  const group = el('div', 'field-group');
  const label = el('label', 'field-label');
  const isOptional =
    rawField.label.includes('可选') ||
    rawField.label.includes('留空') ||
    field.label.toLowerCase().includes('optional') ||
    field.label.toLowerCase().includes('leave empty');
  label.append(
    el('b', undefined, field.label),
    el('small', undefined, isOptional ? t('fieldOptional') : t('fieldRequired')),
  );
  group.append(label);

  const currentVal = state.fieldValues[field.key] ?? field.defaultValue;

  if (field.type === 'textarea' || field.type === 'code') {
    const ta = el('textarea', field.type === 'code' ? 'task-textarea mono' : 'task-textarea');
    ta.value = currentVal;
    if (field.placeholder) ta.placeholder = field.placeholder;
    ta.oninput = () => {
      state.fieldValues[field.key] = ta.value;
    };
    group.append(ta);
    return group;
  }

  if (field.type === 'select' && field.options) {
    const sel = el('select', 'form-select');
    for (const opt of field.options) {
      const o = el('option', undefined, opt.label);
      o.value = opt.value;
      if (currentVal === opt.value) o.selected = true;
      sel.append(o);
    }
    sel.onchange = () => {
      state.fieldValues[field.key] = sel.value;
      render();
    };
    group.append(sel);
    return group;
  }

  if (field.type === 'file' || field.type === 'folder' || field.type === 'audio_input') {
    const dz = el('button', 'dropzone');
    dz.type = 'button';
    dz.append(
      iconEl(field.type === 'audio_input' ? 'i-mic' : 'i-upload'),
      el(
        'b',
        undefined,
        currentVal
          ? t('selectedFile', { name: basenameOf(currentVal) })
          : field.type === 'folder'
            ? t('pickFolder')
            : field.type === 'audio_input'
              ? t('pickAudio')
              : t('pickFile'),
      ),
      el('span', undefined, currentVal || field.placeholder || t('dropzonePrivacy')),
    );
    dz.onclick = () => void pickLocalPath(field.key, field.type === 'folder' ? 'folder' : 'file');
    group.append(dz);

    if (field.type === 'audio_input' || currentVal) {
      const actions = el('div', 'dropzone-actions');
      if (field.type === 'audio_input') {
        const isRec = state.recordingFieldKey === field.key;
        const recBtn = el(
          'button',
          isRec ? 'danger-btn btn-sm' : 'secondary-btn btn-sm',
          isRec ? t('stopRec', { s: state.recordingSeconds }) : t('startRec'),
        );
        recBtn.type = 'button';
        recBtn.onclick = () => void toggleVoiceRecording(field.key);
        actions.append(recBtn);
      }
      if (currentVal) {
        const clearBtn = el('button', 'secondary-btn btn-sm', t('clearSelected'));
        clearBtn.type = 'button';
        clearBtn.onclick = () => {
          state.fieldValues[field.key] = '';
          render();
        };
        actions.append(clearBtn);
      }
      group.append(actions);
    }
    return group;
  }

  const inp = el('input', 'text-input');
  inp.type = 'text';
  inp.value = currentVal;
  if (field.placeholder) inp.placeholder = field.placeholder;
  inp.oninput = () => {
    state.fieldValues[field.key] = inp.value;
  };
  group.append(inp);
  return group;
}

/* ---------------- Tab 2：我的任务 ---------------- */

function renderTasksView(): HTMLElement {
  const wrap = el('section');
  const head = el('div', 'subview-head');
  head.append(el('h2', undefined, t('tabTasks')));
  const backBtn = el('button', 'help-link', t('backToWorkspace'));
  backBtn.onclick = () => goTab('workspace');
  head.append(backBtn);
  wrap.append(head);

  const job = state.activeJob;
  if (!job && state.queue.length === 0) {
    const empty = el('div', 'empty-state');
    empty.append(
      iconEl('i-history'),
      el('h3', undefined, t('emptyTasksTitle')),
      el('p', undefined, t('emptyTasksDesc')),
    );
    const goBtn = el('button', 'primary-btn', t('chooseSceneCta'));
    goBtn.onclick = () => goTab('workspace');
    empty.append(goBtn);
    wrap.append(empty);
    return wrap;
  }

  if (job) {
    const card = el('article', 'task-card');
    const top = el('div', 'task-card-top');
    top.append(el('h3', undefined, job.title));

    const badgeCls =
      job.status === 'done' || job.status === 'serving'
        ? 'task-state done'
        : job.status === 'failed' || job.status === 'cancelled'
          ? 'task-state failed'
          : 'task-state';
    top.append(el('span', badgeCls, statusLabel(job.status)));
    card.append(top);

    const spec = getTierSpec(job.gpu);
    const subParts = [spec.name, spec.gpuName];
    const rel = formatRelativeTime(job.startedAt);
    if (rel) subParts.push(t('startedAt', { time: rel }));
    card.append(el('p', 'task-card-sub', subParts.join(' · ')));

    const track = el('div', 'task-track');
    const fill = el(
      'i',
      job.status === 'done' || job.status === 'serving'
        ? 'done'
        : job.status === 'failed' || job.status === 'cancelled'
          ? 'failed'
          : undefined,
    );
    fill.style.width = `${Math.max(4, Math.min(100, job.percent))}%`;
    track.append(fill);
    card.append(track);

    const prog = el('div', 'task-progress-label');
    prog.append(el('span', undefined, job.stageText), el('b', undefined, `${job.percent}%`));
    card.append(prog);

    if (job.status === 'serving' && job.serviceUrl) {
      const info = [t('directUrl', { url: job.serviceUrl })];
      if (job.apiKey) info.push(`API Key: ${job.apiKey}`);
      card.append(el('div', 'log-box standalone', info.join('\n')));
    } else if (job.logs.length > 0) {
      card.append(el('div', 'log-box standalone', job.logs.slice(-5).join('\n')));
    }

    const actions = el('div', 'task-actions-row');
    if (job.status === 'serving' && job.serviceUrl) {
      if (state.canOpenLinks || isPreviewMode) {
        const openBtn = el('button', 'primary-btn btn-sm', t('openWorkbench'));
        openBtn.onclick = () => {
          if (isPreviewMode) showToast(t('toastPreviewOpenUrl', { url: job.serviceUrl! }));
          else void app.openLink({ url: job.serviceUrl! });
        };
        actions.append(openBtn);
      }
      const stopBtn = el('button', 'secondary-btn btn-sm inline-shutdown', t('stopAndShutdown'));
      stopBtn.disabled = state.busy;
      stopBtn.onclick = () => void cancelJob();
      actions.append(stopBtn);
    } else if (isJobBusy(job)) {
      const stopBtn = el('button', 'secondary-btn btn-sm inline-shutdown', t('abortAndShutdown'));
      stopBtn.disabled = state.busy;
      stopBtn.onclick = () => void cancelJob();
      actions.append(stopBtn);
    } else {
      const clearBtn = el('button', 'secondary-btn btn-sm', t('clearRecord'));
      clearBtn.onclick = () => void dismissJob();
      actions.append(clearBtn);
    }
    if (actions.childNodes.length > 0) card.append(actions);

    if (job.status === 'done' && job.outputUri) {
      const resBox = el('div', 'task-result');
      const fileRow = el('div', 'result-file');
      const matched = state.outputs.find(
        (o) => o.uri === job.outputUri || (job.outputName && o.name === job.outputName),
      );
      if (matched?.thumbDataUrl) {
        const img = el('img', 'result-file-thumb');
        img.src = matched.thumbDataUrl;
        img.alt = job.outputName || t('generatedOutput');
        fileRow.append(img);
      } else {
        fileRow.append(iconEl('i-video'));
      }
      const meta = el('div');
      meta.append(
        el('b', undefined, job.outputName || t('generatedOutput')),
        el('small', undefined, t('savedToFiles')),
      );
      const openOutBtn = el('button', undefined, t('viewOutput'));
      openOutBtn.onclick = () => void openOutput(job.outputUri!);
      fileRow.append(meta, openOutBtn);
      resBox.append(fileRow);
      card.append(resBox);
    }

    wrap.append(card);
  }

  // 排队任务
  for (let i = 0; i < state.queue.length; i++) {
    const q = state.queue[i];
    const qCard = el('article', 'task-card');
    const top = el('div', 'task-card-top');
    top.append(el('h3', undefined, `#${i + 1} · ${q.title}`), el('span', 'task-state', statusLabel('queued')));
    qCard.append(top);
    qCard.append(
      el('p', 'task-card-sub', t('queueRelay', { tier: getTierSpec(q.gpu).name })),
    );
    const acts = el('div', 'task-actions-row');
    const rmBtn = el('button', 'secondary-btn btn-sm', t('removeFromQueue'));
    rmBtn.onclick = () => void removeFromQueue(q.id);
    acts.append(rmBtn);
    qCard.append(acts);
    wrap.append(qCard);
  }

  return wrap;
}

/* ---------------- Tab 3：文件管理（实景缩略图画廊） ---------------- */

function fileKindLabel(kind: OutputFileItem['kind']): string {
  return getFileKindLabel(kind, state.locale);
}

function buildFileFallbackSvg(kind: OutputFileItem['kind']): string {
  if (kind === 'audio') {
    const bars = Array.from({ length: 24 }, (_, i) => {
      const h = 10 + Math.sin(i * 0.85) ** 2 * 52;
      return `M${(116 + i * 6.5).toFixed(1)} ${(95 - h / 2).toFixed(1)}v${h.toFixed(1)}`;
    }).join(' ');
    return `<svg viewBox="0 0 360 225" aria-hidden="true"><rect x="44" y="48" width="272" height="114" rx="14" fill="#f7faf9" stroke="#bfd3ce"/><circle cx="78" cy="105" r="20" fill="#d3e6e2"/><path d="m74 96 12 9-12 9z" fill="#6f9ea8"/><path d="${bars}" stroke="#7ea9b5" stroke-width="3.2" stroke-linecap="round"/><path d="M68 180h224" stroke="#c3d7d3" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  if (kind === 'video') {
    return `<svg viewBox="0 0 360 225" aria-hidden="true"><rect x="64" y="42" width="232" height="134" rx="10" fill="#d3d9f0"/><rect x="80" y="56" width="200" height="104" rx="5" fill="#f3f5fc"/><path d="m80 160 56-52 40 38 30-32 74 46" fill="#a8b6d9"/><circle cx="236" cy="84" r="14" fill="#efd2a0"/></svg>`;
  }
  if (kind === 'image') {
    return `<svg viewBox="0 0 360 225" aria-hidden="true"><rect x="78" y="48" width="204" height="130" rx="10" fill="#e5e8f6" stroke="#b9c2e2"/><circle cx="234" cy="84" r="16" fill="#efd2a0"/><path d="m86 164 56-58 38 40 28-30 66 48v10H86z" fill="#a6b2d6"/></svg>`;
  }
  return `<svg viewBox="0 0 360 225" aria-hidden="true"><rect x="92" y="34" width="176" height="156" rx="12" fill="#fbfaff" stroke="#d5cee8"/><g fill="#dfd8f0"><rect x="116" y="64" width="84" height="9" rx="4"/><rect x="116" y="88" width="128" height="7" rx="3.5"/><rect x="116" y="106" width="116" height="7" rx="3.5"/><rect x="116" y="124" width="96" height="7" rx="3.5"/><rect x="116" y="148" width="62" height="7" rx="3.5"/></g></svg>`;
}

function renderFilesView(): HTMLElement {
  const wrap = el('section');
  const head = el('div', 'subview-head');
  head.append(el('h2', undefined, t('tabFiles')));
  const backBtn = el('button', 'help-link', t('backToWorkspace'));
  backBtn.onclick = () => goTab('workspace');
  head.append(backBtn);
  wrap.append(head);

  const banner = el('div', 'file-storage-card');
  const info = el('div');
  info.append(el('h3', undefined, t('localLibrary')), el('p', undefined, t('localLibraryDesc')));
  const refBtn = el('button', 'secondary-btn btn-sm', t('refreshList'));
  refBtn.onclick = () => void refreshOutputs();
  banner.append(info, refBtn);
  wrap.append(banner);

  if (state.outputs.length === 0) {
    const empty = el('div', 'empty-state');
    empty.append(
      iconEl('i-file'),
      el('h3', undefined, t('emptyFilesTitle')),
      el('p', undefined, t('emptyFilesDesc')),
    );
    wrap.append(empty);
    return wrap;
  }

  const grid = el('div', 'file-grid');
  for (const file of state.outputs) {
    const card = el('button', 'file-card');
    card.type = 'button';
    card.title = file.name;

    const thumbCls =
      file.kind === 'audio'
        ? 'file-thumb kind-audio'
        : file.kind === 'video' || file.kind === 'image'
          ? 'file-thumb'
          : 'file-thumb kind-doc';
    const thumb = el('div', thumbCls);

    if (file.thumbDataUrl) {
      const img = el('img');
      img.src = file.thumbDataUrl;
      img.alt = file.name;
      img.loading = 'lazy';
      thumb.append(img);
      if (file.kind === 'video') {
        thumb.append(el('span', 'file-play-badge'));
      }
    } else {
      const fb = el('div', 'file-thumb-fallback');
      fb.innerHTML = buildFileFallbackSvg(file.kind);
      thumb.append(fb);
      if (file.kind === 'video') {
        thumb.append(el('span', 'file-play-badge'));
      }
    }

    thumb.append(el('span', 'scene-tag', fileKindLabel(file.kind)));

    const body = el('div', 'file-card-body');
    const rel = formatRelativeTime(file.modifiedAt);
    const metaRow = el('div', 'file-card-meta');
    metaRow.append(
      el('span', undefined, `${formatBytes(file.sizeBytes)}${rel ? ` · ${rel}` : ''}`),
      el('span', 'file-row-action', t('viewFile')),
    );
    body.append(el('b', undefined, file.name), metaRow);

    card.append(thumb, body);
    card.onclick = () => void openOutput(file.uri);
    grid.append(card);
  }
  wrap.append(grid);

  return wrap;
}

/* ---------------- 持久化弹窗区 ---------------- */

function syncStaticDialogsCopy() {
  const setText = (id: string, text: string) => {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  };
  setText('guide-title', t('guideTitle'));
  setText('guide-copy', t('guideCopy'));
  setText('guide-step1-title', t('guideStep1Title'));
  setText('guide-step1-desc', t('guideStep1Desc'));
  setText('guide-step2-title', t('guideStep2Title'));
  setText('guide-step2-desc', t('guideStep2Desc'));
  setText('guide-step3-title', t('guideStep3Title'));
  setText('guide-step3-desc', t('guideStep3Desc'));
  setText('guide-ok-btn', t('gotIt'));

  setText('shutdown-title', t('shutdownTitle'));
  if (!state.shutdownDoubleConfirmed) {
    setText('shutdown-copy', t('shutdownCopy'));
    setText('confirm-shutdown-btn', t('disconnectDelete'));
  } else {
    setText('shutdown-copy', t('shutdownBusyCopy'));
    setText('confirm-shutdown-btn', t('forceShutdown'));
  }
  setText('shutdown-keep-btn', t('keepUsing'));

  setText('remove-title', t('removeTitle'));
  setText('remove-keep-btn', t('keepAccount'));
  setText('confirm-remove-btn', t('confirmRemoveAccount'));

  document.querySelectorAll('#dialogs-root .close').forEach((btn) => {
    btn.setAttribute('aria-label', t('close'));
  });
}

function ensureDialogsMounted() {
  if (document.getElementById('dialogs-root')) return;

  const symbolsWrap = document.createElement('div');
  symbolsWrap.innerHTML = ICON_SYMBOLS_SVG;
  document.body.prepend(symbolsWrap.firstElementChild!);

  const toastEl = el('div', 'toast');
  toastEl.id = 'toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  document.body.append(toastEl);

  const root = el('div');
  root.id = 'dialogs-root';
  root.innerHTML = `
    <dialog id="guide-dialog" aria-labelledby="guide-title">
      <div class="modal-content">
        <div class="modal-top">
          <h2 id="guide-title"></h2>
          <button type="button" class="close"><svg class="icon"><use href="#i-close"/></svg></button>
        </div>
        <p class="modal-copy" id="guide-copy"></p>
        <ol class="guide-steps">
          <li><span class="step-number">1</span><span><b id="guide-step1-title"></b><br><span id="guide-step1-desc"></span></span></li>
          <li><span class="step-number">2</span><span><b id="guide-step2-title"></b><br><span id="guide-step2-desc"></span></span></li>
          <li><span class="step-number">3</span><span><b id="guide-step3-title"></b><br><span id="guide-step3-desc"></span></span></li>
        </ol>
        <div class="modal-actions">
          <button type="button" class="primary-btn close-action" id="guide-ok-btn"></button>
        </div>
      </div>
    </dialog>

    <dialog id="shutdown-dialog" aria-labelledby="shutdown-title">
      <div class="modal-content">
        <div class="modal-top">
          <h2 id="shutdown-title"></h2>
          <button type="button" class="close"><svg class="icon"><use href="#i-close"/></svg></button>
        </div>
        <p class="confirm-copy" id="shutdown-copy"></p>
        <div class="modal-actions">
          <button type="button" class="secondary-btn close-action" id="shutdown-keep-btn"></button>
          <button type="button" class="danger-btn" id="confirm-shutdown-btn"></button>
        </div>
      </div>
    </dialog>

    <dialog id="account-dialog" aria-labelledby="account-title">
      <div class="modal-content" id="account-dialog-body"></div>
    </dialog>

    <dialog id="remove-dialog" aria-labelledby="remove-title">
      <div class="modal-content">
        <div class="modal-top">
          <h2 id="remove-title"></h2>
          <button type="button" class="close"><svg class="icon"><use href="#i-close"/></svg></button>
        </div>
        <p class="confirm-copy" id="remove-copy"></p>
        <div class="modal-actions">
          <button type="button" class="secondary-btn close-action" id="remove-keep-btn"></button>
          <button type="button" class="danger-btn" id="confirm-remove-btn"></button>
        </div>
      </div>
    </dialog>
  `;
  document.body.append(root);
  syncStaticDialogsCopy();

  root.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        ) {
          dialog.close();
        }
      }
    });
  });

  root.querySelectorAll('.close, .close-action').forEach((btn) => {
    btn.addEventListener('click', () => btn.closest('dialog')?.close());
  });

  const resetShutdownDialog = () => {
    state.shutdownDoubleConfirmed = false;
    const copy = document.getElementById('shutdown-copy');
    const btn = document.getElementById('confirm-shutdown-btn');
    if (copy) copy.textContent = t('shutdownCopy');
    if (btn) btn.textContent = t('disconnectDelete');
  };

  const shutdownDialog = document.getElementById('shutdown-dialog') as HTMLDialogElement | null;
  shutdownDialog?.addEventListener('close', resetShutdownDialog);

  const confirmShutdownBtn = document.getElementById('confirm-shutdown-btn');
  confirmShutdownBtn?.addEventListener('click', () => {
    const hasBusyTask = isJobBusy(state.activeJob) || state.queue.length > 0;
    if (hasBusyTask && !state.shutdownDoubleConfirmed) {
      state.shutdownDoubleConfirmed = true;
      const copy = document.getElementById('shutdown-copy');
      if (copy) copy.textContent = t('shutdownBusyCopy');
      confirmShutdownBtn.textContent = t('forceShutdown');
      return;
    }
    resetShutdownDialog();
    closeDialog('shutdown-dialog');
    const target = state.pendingShutdownSession;
    state.pendingShutdownSession = null;
    void stopSession(target?.name, target?.accountId);
  });

  const confirmRemoveBtn = document.getElementById('confirm-remove-btn');
  confirmRemoveBtn?.addEventListener('click', () => {
    void confirmRemoveAccount();
  });
}

function openAccountDialog() {
  renderAccountDialogBody();
  openDialog('account-dialog');
}

function renderAccountDialogBody() {
  const body = document.getElementById('account-dialog-body');
  if (!body) return;
  body.innerHTML = '';

  const top = el('div', 'modal-top');
  const h2 = el('h2', undefined, t('addAccountTitle'));
  h2.id = 'account-title';
  const closeBtn = el('button', 'close');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', t('close'));
  closeBtn.append(iconEl('i-close'));
  closeBtn.onclick = () => closeDialog('account-dialog');
  top.append(h2, closeBtn);
  body.append(top);

  body.append(el('p', 'modal-copy', t('addAccountCopy')));

  if (!state.awaitingAuthCode) {
    const startBtn = el('button', 'oauth-button');
    startBtn.type = 'button';
    startBtn.disabled = state.busy;
    if (state.busy) {
      startBtn.append(iconEl('i-refresh', 'oauth-spin'), el('span', undefined, t('waitingGoogleAuth')));
    } else {
      startBtn.append(
        el('span', 'g-mini', 'G'),
        el('span', undefined, t('oauthContinue')),
        iconEl('i-chevron'),
      );
    }
    startBtn.onclick = () => void beginLogin();
    body.append(startBtn);
    body.append(el('p', 'oauth-privacy', t('addAccountPrivacy')));
  } else {
    const authPanel = el('div', 'auth-code-panel');
    const statusLine = el('div', 'status warn');
    statusLine.append(el('span', 'status-dot'), el('span', undefined, t('authCodeHint')));
    authPanel.append(statusLine);

    const row = el('div', 'auth-code-row');
    const inp = el('input', 'text-input');
    inp.type = 'text';
    inp.placeholder = t('authCodePlaceholder');
    inp.value = state.authCodeDraft;
    inp.disabled = state.busy;
    inp.oninput = () => {
      state.authCodeDraft = inp.value;
    };
    inp.onkeydown = (e) => {
      if (e.key === 'Enter') void submitLoginCode();
    };
    const subBtn = el('button', 'primary-btn btn-sm', state.busy ? t('verifying') : t('completeConnect'));
    subBtn.type = 'button';
    subBtn.disabled = state.busy;
    subBtn.onclick = () => void submitLoginCode();
    row.append(inp, subBtn);
    authPanel.append(row);

    const subActions = el('div', 'dropzone-actions');
    if (state.pendingAuthUrl && state.canOpenLinks) {
      const reopen = el('button', 'secondary-btn btn-sm', t('reopenAuthPage'));
      reopen.type = 'button';
      reopen.onclick = () => void app.openLink({ url: state.pendingAuthUrl! });
      subActions.append(reopen);
    }
    const cancel = el('button', 'secondary-btn btn-sm', t('cancel'));
    cancel.type = 'button';
    cancel.onclick = () => {
      state.awaitingAuthCode = false;
      state.pendingAuthUrl = null;
      state.authCodeDraft = '';
      renderAccountDialogBody();
    };
    subActions.append(cancel);
    authPanel.append(subActions);
    body.append(authPanel);
  }

  const accounts = state.status?.accounts ?? [];
  if (accounts.length > 0) {
    const existing = el('div', 'existing-accounts');
    existing.append(el('span', 'overline', t('connectedAccounts')));
    for (const acc of accounts) {
      const row = el('div', 'existing-row');
      const balStr =
        acc.balance !== null ? t('accountRowPoints', { pts: formatPoints(acc.balance) }) : '—';
      row.append(
        el('span', undefined, `${acc.label} · ${balStr}${acc.isActive ? t('primarySuffix') : ''}`),
      );
      const right = el('div', 'inline-timer-group');
      if (!acc.isActive) {
        const sw = el('button', 'acc-inline-btn', t('setPrimary'));
        sw.type = 'button';
        sw.disabled = state.busy;
        sw.onclick = () => void switchAccount(acc.id);
        right.append(sw);
      }
      const rm = el('button', 'acc-inline-btn danger', t('remove'));
      rm.type = 'button';
      rm.disabled = state.busy;
      rm.onclick = () => requestRemoveAccount(acc);
      right.append(rm);
      row.append(right);
      existing.append(row);
    }
    body.append(existing);
  }
}

/* ---------------- 启动加载屏 & 首次连接引导页 ---------------- */

function renderAppStage(): HTMLElement | null {
  const showLoading = state.loading;
  const showOnboarding =
    !state.loading &&
    ((Boolean(state.status?.cliInstalled) && !state.status?.authenticated && !state.skipOnboarding) ||
      state.justConnectedOnboarding);

  if (!showLoading && !showOnboarding) return null;

  const stage = el('section', 'app-stage visible');
  stage.setAttribute('aria-label', t('stageAria'));

  if (showLoading) {
    const screen = el('div', 'loading-screen');
    screen.setAttribute('role', 'status');
    screen.setAttribute('aria-live', 'polite');

    const logo = el('div', 'loading-logo');
    logo.append(iconEl('i-logo'));
    const indicator = el('div', 'loading-indicator');
    indicator.setAttribute('aria-hidden', 'true');
    indicator.append(el('i'), el('i'), el('i'));

    screen.append(
      logo,
      el('h2', undefined, 'Colab Studio'),
      el('p', undefined, t('loadingSubtitle')),
      indicator,
      el(
        'div',
        'loading-status',
        state.loadingTimedOut ? t('loadingTimeout') : t('loadingStatus'),
      ),
    );
    if (state.loadingTimedOut) {
      const retryBtn = el('button', 'secondary-btn', t('reloadBtn'));
      retryBtn.type = 'button';
      retryBtn.style.marginTop = '20px';
      retryBtn.onclick = () => {
        armLoadingTimeout();
        render();
        void refreshStatus(true);
      };
      screen.append(retryBtn);
    }
    stage.append(screen);
    return stage;
  }

  const ob = el('div', 'onboarding-screen');
  const brand = el('div', 'onboarding-brand');
  const mark = el('span', 'brand-mark');
  mark.append(iconEl('i-logo'));
  const langBtn = renderLangToggleButton();
  langBtn.style.marginLeft = 'auto';
  brand.append(mark, document.createTextNode('Colab Studio'), langBtn);
  ob.append(brand);

  const content = el('div', 'onboarding-content');

  if (state.justConnectedOnboarding) {
    const kicker = el('span', 'onboarding-kicker');
    kicker.append(iconEl('i-check'), document.createTextNode(t('obConnectedKicker')));
    content.append(
      kicker,
      el('h1', undefined, t('obConnectedTitle')),
      el('p', undefined, t('obConnectedDesc')),
    );

    const card = el('div', 'account-connect-card');
    const acc = state.status?.accounts.find((a) => a.isActive) || state.status?.accounts[0];
    const label = acc?.label || t('googleColabAccount');
    const balText =
      acc?.balance !== null && acc?.balance !== undefined
        ? t('obPointsUnit', { pts: formatPoints(acc.balance) })
        : t('obSyncedBal');

    const intro = el('div', 'connect-intro no-border');
    intro.append(el('div', 'account-avatar', label.slice(0, 1).toUpperCase()));
    const meta = el('div');
    meta.append(el('b', undefined, label), el('p', undefined, t('obAccountBal', { bal: balText })));
    const check = iconEl('i-check');
    check.style.color = 'var(--green)';
    check.style.marginLeft = 'auto';
    intro.append(meta, check);
    card.append(intro);

    const enterBtn = el('button', 'primary-btn wide-action');
    enterBtn.type = 'button';
    enterBtn.style.marginTop = '20px';
    enterBtn.append(document.createTextNode(t('enterWorkspace')), iconEl('i-chevron'));
    enterBtn.onclick = () => {
      state.justConnectedOnboarding = false;
      render();
    };
    card.append(enterBtn);

    const note = el('p', 'success-note');
    note.append(iconEl('i-check'), document.createTextNode(t('obFirstComplete')));
    card.append(note);
    content.append(card);

    const sec = el('div', 'onboarding-secondary');
    const addAnother = el('button', undefined, t('obAddAnother'));
    addAnother.type = 'button';
    addAnother.onclick = () => {
      state.justConnectedOnboarding = false;
      render();
      openAccountDialog();
    };
    sec.append(addAnother);
    content.append(sec);
  } else {
    const kicker = el('span', 'onboarding-kicker');
    kicker.append(iconEl('i-bolt'), document.createTextNode(t('obKicker')));
    content.append(
      kicker,
      el('h1', undefined, t('obTitle')),
      el('p', undefined, t('obDesc')),
    );

    const card = el('div', 'account-connect-card');
    const intro = el('div', 'connect-intro');
    intro.append(el('div', 'google-logo'));
    const introCopy = el('div');
    introCopy.append(el('b', undefined, t('obCardTitle')), el('p', undefined, t('obCardDesc')));
    intro.append(introCopy);
    card.append(intro);

    const perms = el('ul', 'permission-list');
    const permItems: [string, string, string][] = [
      ['i-history', t('obPerm1Title'), t('obPerm1Desc')],
      ['i-bolt', t('obPerm2Title'), t('obPerm2Desc')],
      ['i-file', t('obPerm3Title'), t('obPerm3Desc')],
    ];
    for (const [iconId, title, desc] of permItems) {
      const li = el('li');
      const d = el('div');
      d.append(el('b', undefined, title), document.createTextNode(desc));
      li.append(iconEl(iconId), d);
      perms.append(li);
    }
    card.append(perms);

    if (!state.awaitingAuthCode) {
      const oauthBtn = el('button', 'oauth-button');
      oauthBtn.type = 'button';
      oauthBtn.disabled = state.busy;
      if (state.busy) {
        oauthBtn.append(iconEl('i-refresh', 'oauth-spin'), el('span', undefined, t('oauthPreparing')));
      } else {
        oauthBtn.append(
          el('span', 'g-mini', 'G'),
          el('span', undefined, t('oauthContinue')),
          iconEl('i-chevron'),
        );
      }
      oauthBtn.onclick = () => void beginLogin();
      card.append(oauthBtn);
    } else {
      const authPanel = el('div', 'auth-code-panel');
      const statusLine = el('div', 'status warn');
      statusLine.append(el('span', 'status-dot'), el('span', undefined, t('authCodeHint')));
      authPanel.append(statusLine);

      const row = el('div', 'auth-code-row');
      const inp = el('input', 'text-input');
      inp.type = 'text';
      inp.placeholder = t('authCodePlaceholder');
      inp.value = state.authCodeDraft;
      inp.disabled = state.busy;
      inp.oninput = () => {
        state.authCodeDraft = inp.value;
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Enter') void submitLoginCode();
      };
      const subBtn = el('button', 'primary-btn btn-sm', state.busy ? t('verifying') : t('completeConnect'));
      subBtn.type = 'button';
      subBtn.disabled = state.busy;
      subBtn.onclick = () => void submitLoginCode();
      row.append(inp, subBtn);
      authPanel.append(row);

      const subActions = el('div', 'dropzone-actions');
      if (state.pendingAuthUrl && state.canOpenLinks) {
        const reopen = el('button', 'secondary-btn btn-sm', t('reopenAuthPage'));
        reopen.type = 'button';
        reopen.onclick = () => void app.openLink({ url: state.pendingAuthUrl! });
        subActions.append(reopen);
      }
      const cancel = el('button', 'secondary-btn btn-sm', t('cancel'));
      cancel.type = 'button';
      cancel.onclick = () => {
        state.awaitingAuthCode = false;
        state.pendingAuthUrl = null;
        state.authCodeDraft = '';
        render();
      };
      subActions.append(cancel);
      authPanel.append(subActions);
      card.append(authPanel);
    }

    const privacy = el('p', 'oauth-privacy');
    privacy.append(
      document.createTextNode(t('oauthPrivacyLine1')),
      document.createElement('br'),
      document.createTextNode(t('oauthPrivacyLine2')),
    );
    card.append(privacy);
    content.append(card);

    const sec = el('div', 'onboarding-secondary');
    const laterBtn = el('button', undefined, t('browseFirst'));
    laterBtn.type = 'button';
    laterBtn.onclick = () => {
      state.skipOnboarding = true;
      render();
    };
    const recheckBtn = el('button', undefined, t('alreadyConnected'));
    recheckBtn.type = 'button';
    recheckBtn.onclick = () => void refreshStatus();
    sec.append(laterBtn, recheckBtn);
    content.append(sec);
  }

  ob.append(content);
  const footer = el('div', 'onboarding-footer');
  footer.append(el('span', undefined, t('obFooter')));
  ob.append(footer);

  stage.append(ob);
  return stage;
}

/* ---------------- 顶层渲染 ---------------- */

function render() {
  ensureDialogsMounted();
  const root = document.getElementById('app');
  if (!root) return;

  const prevScroll = root.querySelector('.panel-scroll')?.scrollTop ?? 0;
  root.innerHTML = '';

  const plugin = el('section', 'plugin');
  plugin.append(renderHeader(), renderTabs());

  const scroll = el('div', 'panel-scroll');
  const inner = el('div', 'panel-inner');

  if (state.subView === 'machine-confirm') {
    inner.append(renderMachineConfirmView());
  } else if (state.subView === 'machine-boot') {
    inner.append(renderMachineBootView());
  } else if (state.subView === 'task-form') {
    const recipe = state.selectedRecipeId ? getRecipeById(state.selectedRecipeId) : null;
    if (recipe) {
      inner.append(renderTaskFormView(recipe));
    } else {
      state.subView = 'none';
      inner.append(renderWelcomeStrip(), renderControlCenter(), renderScenesSection());
    }
  } else if (state.activeTab === 'tasks') {
    inner.append(renderTasksView());
  } else if (state.activeTab === 'files') {
    inner.append(renderFilesView());
  } else {
    inner.append(renderWelcomeStrip());
    const updBanner = renderUpdateBanner();
    if (updBanner) inner.append(updBanner);
    inner.append(renderControlCenter());
    const banner = renderActiveJobBanner();
    if (banner) inner.append(banner);
    inner.append(renderScenesSection());
    inner.append(el('p', 'bottom-note', t('bottomNote')));
  }

  scroll.append(inner);
  plugin.append(scroll);
  root.append(plugin);

  const stage = renderAppStage();
  if (stage) root.append(stage);

  if (prevScroll > 0) {
    scroll.scrollTop = prevScroll;
  }
}

/* ---------------- 预览模式种子数据（仅 ?preview=1 生效） ---------------- */

function initPreviewData() {
  const now = new Date().toISOString();
  state.status = {
    cliInstalled: true,
    cliPath: '/usr/local/bin/colab',
    authenticated: true,
    balance: 999.0,
    totalBalance: 1199.3,
    burnRate: 0,
    estimatedL4Hours: 521.4,
    eligibleGpus: ['T4', 'L4', 'A100', 'G4'],
    activeAccountId: 'acc-1',
    accounts: [
      {
        id: 'acc-1',
        label: 'studio-pro',
        email: 'studio-pro@example.com',
        isActive: true,
        authenticated: true,
        balance: 999.0,
        burnRate: 0,
        estimatedL4Hours: 428.8,
        eligibleGpus: ['T4', 'L4', 'A100', 'G4'],
        sessions: [],
      },
      {
        id: 'acc-2',
        label: 'studio-backup',
        email: 'studio-backup@example.com',
        isActive: false,
        authenticated: true,
        balance: 200.3,
        burnRate: 0,
        estimatedL4Hours: 86.0,
        eligibleGpus: ['T4', 'L4'],
        sessions: [],
      },
    ],
    sessions: [],
    guard: { active: false },
    checkedAt: now,
  };
  state.outputs = [
    {
      name: 'paper_boat_h3_demo.mp4',
      path: '/Users/demo/colab-studio/outputs/paper_boat_h3_demo.mp4',
      uri: 'file:///Users/demo/colab-studio/outputs/paper_boat_h3_demo.mp4',
      kind: 'video',
      sizeBytes: 26004684,
      modifiedAt: now,
    },
    {
      name: 'voice-clone_demo.wav',
      path: '/Users/demo/colab-studio/outputs/voice-clone_demo.wav',
      uri: 'file:///Users/demo/colab-studio/outputs/voice-clone_demo.wav',
      kind: 'audio',
      sizeBytes: 3421000,
      modifiedAt: now,
    },
  ];
}

/* ---------------- MCP App 生命周期 ---------------- */

app.ontoolinput = () => {
  if (isPreviewMode) return;
  state.loading = true;
  render();
};

app.ontoolresult = (result) => {
  if (isPreviewMode) return;
  applyPayload(result.structuredContent as PanelPayload | undefined);
};

async function boot() {
  document.documentElement.lang = state.locale === 'en' ? 'en' : 'zh-CN';
  if (isPreviewMode) {
    initPreviewData();
    render();
    return;
  }

  render();
  armLoadingTimeout();
  await app.connect();
  const caps = app.getHostCapabilities();
  state.canOpenLinks = Boolean(caps?.openLinks);
  render();

  if (!state.status) {
    await refreshStatus(true);
  }
  // 启动后后台静默检查一次新版本，不阻塞首屏渲染
  void checkPluginUpdate(false);
}

void boot();
