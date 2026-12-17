import type { CategoryId, RecipeField, RecipeMeta } from '../recipes.js';
import type { OutputFileItem } from '../colab.js';
import type { JobRecord } from '../jobs.js';
import type { RecipeDisplayMeta } from './illustrations.js';

export type Locale = 'zh' | 'en';

const STORAGE_KEY = 'colab-studio-locale';

export function detectInitialLocale(): Locale {
  try {
    const q = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
    if (q === 'en' || q === 'zh') return q;
  } catch {
    // ignore
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // sandboxed iframe may block localStorage
  }
  const navLang = (navigator.language || '').toLowerCase();
  return navLang.startsWith('zh') ? 'zh' : 'en';
}

export function persistLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore
  }
}

export interface LocalizedTier {
  name: string;
  selectLabel: string;
  cardDesc: string;
  memory: string;
  description: string;
  shortNote: string;
}

const EN_TIERS: Record<string, LocalizedTier> = {
  T4: {
    name: 'Economy',
    selectLabel: 'Economy · Image & Audio',
    cardDesc: 'Economy · Image & Audio',
    memory: '15 GB VRAM',
    description: 'Ideal for subtitles, tagging, and lightweight media tasks',
    shortNote: 'Budget',
  },
  L4: {
    name: 'Standard',
    selectLabel: 'Standard · Everyday Creation',
    cardDesc: 'Standard · Everyday',
    memory: '24 GB VRAM',
    description: 'Balanced for video generation, upscaling, and image editing',
    shortNote: 'Recommended',
  },
  A100: {
    name: 'High-Speed',
    selectLabel: 'High-Speed · Faster Video & LLMs',
    cardDesc: 'High-Speed · Video',
    memory: '40 GB VRAM',
    description: 'Faster video generation and larger model inference',
    shortNote: 'Video Boost',
  },
  G4: {
    name: 'Large VRAM',
    selectLabel: 'Large VRAM · Heavy Training',
    cardDesc: 'Large VRAM · Training',
    memory: '96 GB VRAM',
    description: 'Built for large model training and heavy VRAM workloads',
    shortNote: 'Heavy Models',
  },
  H100: {
    name: 'Flagship',
    selectLabel: 'Flagship · Peak Performance',
    cardDesc: 'Flagship · Peak Speed',
    memory: '80 GB VRAM',
    description: 'Top-tier throughput for fine-tuning and fast inference',
    shortNote: 'Peak Speed',
  },
};

export function getEnTier(gpu: string): LocalizedTier {
  const key = gpu.toUpperCase();
  return (
    EN_TIERS[key] || {
      name: key,
      selectLabel: `${key} Cloud GPU`,
      cardDesc: `${key} · Cloud GPU`,
      memory: 'Assigned by Colab',
      description: 'Cloud GPU allocated based on Google Colab availability',
      shortNote: 'Cloud GPU',
    }
  );
}

const EN_CATEGORIES: Record<CategoryId, string> = {
  all: 'All',
  video: 'Video',
  image: 'Image',
  audio: 'Audio',
  llm: 'Tools',
};

export function getCategoryLabel(id: CategoryId, zhLabel: string, locale: Locale): string {
  return locale === 'en' ? EN_CATEGORIES[id] || zhLabel : zhLabel;
}

interface EnRecipeCopy {
  title: string;
  tag: string;
  example: string;
  badge: string;
  label: string;
  metaRight: string;
  fields: Record<
    string,
    {
      label: string;
      placeholder?: string;
      defaultValue?: string;
      options?: Record<string, string>;
    }
  >;
}

const EN_RECIPES: Record<string, EnRecipeCopy> = {
  'minimax-h3': {
    title: 'Generate Video with Audio',
    tag: 'Create a short video with synced sound from text or a reference image',
    example: 'e.g. 5s red paper boat on a rainy night with audio',
    badge: 'Standard',
    label: 'Video Gen',
    metaRight: '~5s clip',
    fields: {
      inputPath: {
        label: 'First-frame reference image (optional, leave empty for text-to-video)',
        placeholder: 'Choose a local image (optional)',
      },
      prompt: {
        label: 'Scene & audio prompt',
      },
      durationSec: {
        label: 'Duration',
        options: { '5': '5 sec', '10': '10 sec' },
      },
    },
  },
  upscale: {
    title: 'Video Upscale & 60fps',
    tag: 'Enhance low-resolution video clarity or interpolate to 60fps',
    example: 'e.g. Upscale 360p/720p footage to 1080p or 4K',
    badge: 'Standard',
    label: 'Enhance',
    metaRight: '1080p / 4K',
    fields: {
      inputPath: {
        label: 'Local video (leave empty for a demo run)',
        placeholder: 'Choose a local video (optional)',
      },
      targetRes: {
        label: 'Target resolution',
        options: { '1080p': '1080p', '4k': '4K' },
      },
      fpsMode: {
        label: 'Frame rate',
        options: { keep: 'Keep original', '60': 'Interpolate to 60fps' },
      },
    },
  },
  'comfyui-ssh': {
    title: 'ComfyUI Web Studio',
    tag: 'Run a node-based image and video workflow studio in your browser',
    example: 'e.g. Launch and build custom node graphs directly in Chrome',
    badge: 'Web Direct',
    label: 'Visual Graph',
    metaRight: 'Custom Nodes',
    fields: {
      preset: {
        label: 'Preinstalled models',
        options: {
          clean: 'Base studio (~2 min)',
          h3: 'Preload MiniMax-H3 (~5 min)',
        },
      },
    },
  },
  'video-inpaint': {
    title: 'Remove Corner Watermark',
    tag: 'Erase static corner watermarks or logos and rebuild the background',
    example: 'e.g. Clean a top-right corner badge from a clip',
    badge: 'Standard',
    label: 'Cleanup',
    metaRight: 'Auto inpaint',
    fields: {
      inputPath: {
        label: 'Local video (leave empty for a demo run)',
        placeholder: 'Choose a local video (optional)',
      },
      corner: {
        label: 'Watermark corner',
        options: {
          'top-right': 'Top right',
          'bottom-right': 'Bottom right',
          'top-left': 'Top left',
          'bottom-left': 'Bottom left',
        },
      },
    },
  },
  'blender-render': {
    title: 'Render 3D Animation',
    tag: 'Render Blender projects on a cloud GPU and export MP4 video',
    example: 'e.g. Render a .blend 3D scene to MP4',
    badge: 'Standard',
    label: '3D Render',
    metaRight: '.blend ready',
    fields: {
      inputPath: {
        label: 'Blender file (leave empty for built-in 3D demo)',
        placeholder: 'Choose a .blend file (optional)',
      },
      frames: {
        label: 'Render length',
        options: { '48': '2 sec (48 frames)', '120': '5 sec (120 frames)' },
      },
    },
  },
  'video-remix': {
    title: 'Image to Motion Video',
    tag: 'Add smooth camera push-in animation to a still image and export video',
    example: 'e.g. Turn a single photo into a 5s cinematic clip',
    badge: 'Standard',
    label: 'Img to Video',
    metaRight: '5s clip',
    fields: {
      inputPath: {
        label: 'Local image (leave empty for a demo image)',
        placeholder: 'Choose a local image (optional)',
      },
      prompt: {
        label: 'Camera & motion prompt',
      },
    },
  },
  'image-gen': {
    title: 'Text-to-Image & Img2Img',
    tag: 'Generate images from text, or restyle an uploaded image with prompts',
    example: 'e.g. Create poster art or restyle an existing photo',
    badge: 'Standard',
    label: 'Image Gen',
    metaRight: 'Ref image',
    fields: {
      inputPath: {
        label: 'Reference image (optional, leave empty for text-to-image)',
        placeholder: 'Choose a local image (optional)',
      },
      prompt: {
        label: 'Image prompt',
      },
      strength: {
        label: 'Denoise strength (Img2Img only)',
        options: {
          '0.35': 'Subtle edit (0.35)',
          '0.5': 'Balanced (0.5)',
          '0.75': 'Strong restyle (0.75)',
        },
      },
      aspect: {
        label: 'Aspect ratio (Text-to-Image)',
        options: {
          '16:9': '16:9 Landscape',
          '1:1': '1:1 Square',
          '9:16': '9:16 Portrait',
        },
      },
    },
  },
  'image-lora': {
    title: 'Train Style or Character LoRA',
    tag: 'Train a reusable style or character model from a set of reference images',
    example: 'e.g. Fine-tune a consistent visual style with 15–30 images',
    badge: 'Standard',
    label: 'Training',
    metaRight: '15–30 images',
    fields: {
      inputPath: {
        label: 'Reference image folder (leave empty for built-in demo)',
        placeholder: 'Choose an image folder (optional)',
      },
      triggerWord: {
        label: 'Trigger word',
        placeholder: 'sks_style',
      },
      steps: {
        label: 'Training steps',
        options: { '100': '100 steps (test)', '400': '400 steps (standard)' },
      },
    },
  },
  'image-tagger': {
    title: 'Batch Image Caption & Tag',
    tag: 'Read a folder of images and export a structured JSON description list',
    example: 'e.g. Generate a JSON caption manifest for your image folder',
    badge: 'Economy',
    label: 'Vision',
    metaRight: 'JSON export',
    fields: {
      inputPath: {
        label: 'Image folder (leave empty for test images)',
        placeholder: 'Choose an image folder (optional)',
      },
    },
  },
  whisper: {
    title: 'Audio & Video to Subtitles',
    tag: 'Transcribe speech from audio or video into timed SRT subtitle files',
    example: 'e.g. Convert podcasts or clips into timed SRT captions',
    badge: 'Economy',
    label: 'Speech-to-Text',
    metaRight: 'Auto SRT',
    fields: {
      inputPath: {
        label: 'Local audio/video (leave empty for demo audio)',
        placeholder: 'Choose an audio or video file (optional)',
      },
      modelSize: {
        label: 'Whisper model',
        options: {
          'large-v3-turbo': 'High accuracy (recommended)',
          medium: 'Lightweight & fast',
        },
      },
    },
  },
  'voice-clone': {
    title: 'Zero-Shot Voice Cloning',
    tag: 'Provide a short voice sample and synthesize natural narration in that voice',
    example: 'e.g. Record 10s of speech and generate matching voiceover',
    badge: 'Standard',
    label: 'Voice Clone',
    metaRight: 'Live mic',
    fields: {
      inputPath: {
        label: 'Reference voice (record 5–15s live or pick an audio file)',
        placeholder: 'Record with mic or choose a local audio file',
      },
      refText: {
        label: 'Transcript of reference clip (optional, auto-detected)',
        placeholder: 'Optional',
      },
      text: {
        label: 'Script to synthesize',
        defaultValue:
          "Hello everyone, welcome to today's episode. This narration was cloned from my own voice on a cloud GPU — how natural does it sound?",
      },
    },
  },
  'audio-stem': {
    title: 'Separate Vocals & Backing',
    tag: 'Extract clean vocals and backing tracks into separate audio stems',
    example: 'e.g. Isolate clean vocals from a song or video',
    badge: 'Economy',
    label: 'Stem Split',
    metaRight: 'Clean stems',
    fields: {
      inputPath: {
        label: 'Local audio/video (leave empty for demo mix)',
        placeholder: 'Choose an audio or video file (optional)',
      },
    },
  },
  'ai-music': {
    title: 'Text-to-Music Generator',
    tag: 'Compose instrumental background music from mood and genre prompts',
    example: 'e.g. Generate a 15s cozy lo-fi coffee shop track',
    badge: 'Standard',
    label: 'Music Gen',
    metaRight: '15–30s track',
    fields: {
      prompt: {
        label: 'Style & mood prompt',
      },
      durationSec: {
        label: 'Duration',
        options: { '15': '15 sec', '30': '30 sec' },
      },
    },
  },
  'llm-api': {
    title: 'Temporary OpenAI-Compatible API',
    tag: 'Host an open-source LLM on Colab and expose a local API endpoint',
    example: 'e.g. Connect local apps or scripts to Qwen on cloud GPU',
    badge: 'Web Direct',
    label: 'API Server',
    metaRight: 'OpenAI API',
    fields: {
      modelPreset: {
        label: 'Open-source model',
        options: {
          'qwen2.5-7b': 'Qwen 2.5 7B (lightweight)',
          'qwen2.5-coder-14b': 'Qwen 2.5 Coder 14B',
          'qwen2.5-32b': 'Qwen 2.5 32B (large VRAM)',
        },
      },
    },
  },
  'llm-finetune': {
    title: 'Fine-Tune Chat Model',
    tag: 'Fine-tune a compact open-source LLM on your custom JSONL dataset',
    example: 'e.g. Train with a JSONL Q&A file on cloud GPU',
    badge: 'Standard',
    label: 'Fine-Tuning',
    metaRight: 'JSONL data',
    fields: {
      baseModel: {
        label: 'Base model',
        options: {
          'Qwen/Qwen2.5-0.5B-Instruct': '0.5B (quick test)',
          'Qwen/Qwen2.5-3B-Instruct': '3B (standard)',
        },
      },
      inputPath: {
        label: 'Local JSONL dataset (leave empty for sample data)',
        placeholder: 'Choose a .jsonl file (optional)',
      },
      steps: {
        label: 'Training steps',
        options: { '20': '20 steps (test)', '100': '100 steps (standard)' },
      },
    },
  },
  'doc-ocr': {
    title: 'Scanned PDF to Markdown',
    tag: 'Extract text from scanned PDFs or images and export clean Markdown',
    example: 'e.g. Convert non-selectable scans into editable Markdown',
    badge: 'Economy',
    label: 'Doc OCR',
    metaRight: 'Markdown',
    fields: {
      inputPath: {
        label: 'Local PDF or image (leave empty for demo doc)',
        placeholder: 'Choose a PDF or image (optional)',
      },
    },
  },
  'cuda-sandbox': {
    title: 'Run Python on Cloud GPU',
    tag: 'Execute custom GPU-accelerated Python scripts and collect logs',
    example: 'e.g. Run PyTorch benchmarks or scripts on Colab GPU',
    badge: 'Economy',
    label: 'Sandbox',
    metaRight: 'CUDA ready',
    fields: {
      code: {
        label: 'Python code to execute',
      },
    },
  },
  'rvc-train': {
    title: 'Vocal Pitch Shift',
    tag: 'Adjust dry vocal pitch up or down by semitones and export audio',
    example: 'e.g. Shift vocal audio by ±4 semitones cleanly',
    badge: 'Standard',
    label: 'Audio FX',
    metaRight: 'Pitch shift',
    fields: {
      inputPath: {
        label: 'Local vocal audio (leave empty for demo audio)',
        placeholder: 'Choose an audio file (optional)',
      },
      pitchShift: {
        label: 'Pitch adjustment',
        options: {
          '0': 'Original key',
          '4': 'Up +4 semitones',
          '-4': 'Down -4 semitones',
        },
      },
    },
  },
};

export function getLocalizedRecipeMeta(recipe: RecipeMeta, locale: Locale): {
  title: string;
  tag: string;
  example: string;
} {
  if (locale === 'zh') {
    return { title: recipe.title, tag: recipe.tag, example: recipe.example };
  }
  const en = EN_RECIPES[recipe.id];
  if (!en) return { title: recipe.title, tag: recipe.tag, example: recipe.example };
  return { title: en.title, tag: en.tag, example: en.example };
}

export function getLocalizedRecipeDisplay(
  recipeId: string,
  base: RecipeDisplayMeta,
  locale: Locale,
): RecipeDisplayMeta {
  if (locale === 'zh') return base;
  const en = EN_RECIPES[recipeId];
  const svg = localizeSvgText(base.svg, locale);
  if (!en) return { ...base, svg };
  return {
    ...base,
    shortTitle: en.title,
    badge: en.badge,
    label: en.label,
    metaRight: en.metaRight,
    svg,
  };
}

export function getLocalizedField(
  recipeId: string,
  field: RecipeField,
  locale: Locale,
): RecipeField {
  if (locale === 'zh') return field;
  const enField = EN_RECIPES[recipeId]?.fields?.[field.key];
  if (!enField) return field;
  return {
    ...field,
    label: enField.label || field.label,
    placeholder: enField.placeholder ?? field.placeholder,
    defaultValue: enField.defaultValue ?? field.defaultValue,
    options: field.options?.map((opt) => ({
      value: opt.value,
      label: enField.options?.[opt.value] || opt.label,
    })),
  };
}

export function localizeSvgText(svg: string, locale: Locale): string {
  if (locale === 'zh') return svg;
  return svg
    .replace(/模型加载/g, 'Load')
    .replace(/提示词/g, 'Prompt')
    .replace(/采样生成/g, 'Sample')
    .replace(/预览/g, 'Out')
    .replace(/自动擦除修复/g, 'Auto Inpaint')
    .replace(/>人声</g, '>Vocals<')
    .replace(/>伴奏</g, '>Music<')
    .replace(/\+4 半音调整/g, '+4 Semitones');
}

export function getStatusLabel(status: JobRecord['status'], locale: Locale): string {
  if (locale === 'zh') {
    switch (status) {
      case 'queued':
        return '排队中';
      case 'allocating':
        return '申请显卡';
      case 'deploying':
        return '准备环境';
      case 'running':
        return '运行中';
      case 'serving':
        return '服务运行中';
      case 'downloading':
        return '回传作品';
      case 'stopping':
        return '关机中';
      case 'done':
        return '已完成';
      case 'failed':
        return '执行失败';
      case 'cancelled':
        return '已中止';
      default:
        return status;
    }
  }
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'allocating':
      return 'Allocating';
    case 'deploying':
      return 'Preparing';
    case 'running':
      return 'Running';
    case 'serving':
      return 'Live';
    case 'downloading':
      return 'Saving';
    case 'stopping':
      return 'Stopping';
    case 'done':
      return 'Done';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function getFileKindLabel(kind: OutputFileItem['kind'], locale: Locale): string {
  if (locale === 'zh') {
    switch (kind) {
      case 'video':
        return '视频';
      case 'image':
        return '图片';
      case 'audio':
        return '音频';
      case 'subtitle':
        return '字幕';
      case 'notebook':
        return 'Notebook';
      default:
        return '文件';
    }
  }
  switch (kind) {
    case 'video':
      return 'Video';
    case 'image':
      return 'Image';
    case 'audio':
      return 'Audio';
    case 'subtitle':
      return 'Subtitles';
    case 'notebook':
      return 'Notebook';
    default:
      return 'File';
  }
}

export function formatRelativeTimeI18n(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (locale === 'en') {
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} 小时前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatRemainingI18n(seconds: number | undefined, locale: Locale): string {
  if (!seconds || seconds <= 0) return locale === 'en' ? 'soon' : '即将关机';
  const m = Math.ceil(seconds / 60);
  if (locale === 'en') {
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const rem = m % 60;
      return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
    }
    return `${m}m`;
  }
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h} 小时 ${rem} 分钟` : `${h} 小时`;
  }
  return `${m} 分钟`;
}

type Dict = Record<string, string>;

const ZH: Dict = {
  // Header & Nav
  notifLabel: '查看通知',
  notifTitle: '通知',
  noNotifToast: '暂无新通知。任务完成后，你会在这里收到提醒。',
  helpLabel: '使用帮助',
  langToggleLabel: 'Switch to English',
  langToggleText: 'EN',
  navLabel: '插件导航',
  tabWorkspace: '工作台',
  tabTasks: '我的任务',
  tabFiles: '文件管理',

  // Welcome & Update Banner
  welcomeTitle: '今天，想做点什么？',
  welcomeSub: '一个想法、一张照片，就能开始创作。',
  updateFound: '发现新版本（当前 v{current}）',
  updateReady: '已更新完成，请关闭并重开面板体验新版',
  updateNow: '立即更新',
  updating: '更新中…',
  dismissUpdate: '暂不更新',

  // Balance & Accounts
  controlCenterLabel: '算力与云端电脑',
  availableCompute: '可用算力',
  refreshBalance: '刷新算力余额',
  loadingShort: '读取中…',
  cliNotInstalled: '未安装 CLI',
  notConnected: '未连接账号',
  authToRead: '授权后即可读取额度',
  unitPoints: '点',
  estPrefix: '约可用 ',
  estHours: '{hours} 小时',
  selectAccount: '选择开机账号',
  connectedGoogle: '已连接 Google 账号',
  accountsCount: '{count} 个 Colab 账号',
  activeTag: '当前使用',
  addAccount: '添加 Colab 账号',
  addAccountHint: '多个账号合计算力，每次开机使用一个账号',
  disconnectBeforeSwitch: '请先断开当前运行时，再切换开机账号。',
  defaultAccount: '默认账号',

  // Runtime Idle / Running / Booting
  installCliFirst: '请先安装 colab CLI',
  envHint: '环境提示',
  unauthGoogle: '未授权 Google 账号',
  cloudComputer: '云端电脑',
  loginGoogle: '登录 Google 账号',
  connectingRuntime: '正在连接 Colab 运行时…',
  viewBootProgress: '查看开机进度',
  cancel: '取消',
  idleStatus: '已关机 · 不消耗算力',
  chooseGpu: '选择云端电脑',
  gpuConfigLabel: '电脑配置',
  rateShort: '{rate} 点/h',
  ratePerHour: '约 {rate} 点/小时',
  ratePerHourSpaced: '约 {rate} 点 / 小时',
  ratePointsPerHour: '{rate} 算力点 / 小时',
  launchCta: '开始创作',
  connectFirstToast: '先连接一个 Colab 账号，再开始创作。',
  autoStop: '自动关机',
  minsOption: '{m} 分钟',
  autoStopOff: '暂不开启',
  hardwareNote: '实际型号与库存以 Colab 分配为准',

  runningStatus: '已连接 · 云端电脑运行中',
  sessionLabel: '会话 {name}',
  autoSyncLocal: '作品自动回传本地',
  specGpu: 'GPU',
  specGpuBusy: '运行任务中',
  specGpuIdle: '空闲待命',
  specVram: '显存规格',
  specTask: '当前任务',
  specTaskIdle: '无排队任务',
  guardActiveText: '已设自动关机：约 {rem} 后自动释放',
  guardInactiveText: '未开启超时自动关机（防忘关建议开启）',
  turnOff: '关闭',
  disconnectDelete: '断开并删除',
  extraSession: '其他实例：{name} · {gpu}',
  disconnect: '断开',
  inlineTaskDone: '已完成 · 查看作品',
  inlineTaskServing: '服务运行中 · 查看地址',
  inlineTaskRunning: '正在创作',
  inlineTaskSaved: '作品已保存，点击即可查看。',

  // Scenes
  scenesTitle: '创作场景',
  toolsCount: '{count} 个工具',
  howToChoose: '如何选择？',
  filterScenes: '筛选场景',
  bottomNote: '任务完成后请及时关机，未使用的算力会保留在账号中。',

  // Machine Confirm & Boot
  backToDraft: '返回刚才的任务',
  backToWorkspace: '返回工作台',
  confirmHeading: '准备开始创作',
  confirmSub: '确认这次使用的账号和电脑，其他交给我们。',
  confirmAvailNote: '{desc}，实际可用型号以 Colab 分配为准。',
  specMemory: '显存 / 内存',
  specAccount: '本次开机账号',
  specEstCost: '预计消耗',
  autoCompleteLabel: '为你自动完成',
  featConnect: '连接 Colab 运行时并校验显卡环境',
  featDeps: '自动准备所选场景需要的 Python 依赖',
  featKeepAlive: '任务跑完后保持云端电脑开机，方便连续创作',
  featSaveLocal: '完成后作品自动回传到本地文件管理',
  idleAutoStop: '闲置后自动关机',
  idleAutoStopHint: '任务运行时不会自动关闭',
  usingAccount: '使用 {account}',
  connectingBtn: '连接中…',
  connectAndLaunch: '连接并开机',
  confirmFootNote: '需要其他配置？返回工作台重新选择。GPU 型号与可用时长取决于 Google Colab 实时库存。',

  bootHeading: '正在准备云端电脑',
  bootSub: '首次分配虚拟机通常需要 20～60 秒，进度会自动同步。',
  bootFailTitle: '这次没能分配到云端电脑',
  bootFailDesc: '当前时段该档位显卡库存紧张，建议切换其他档位或稍后重试。',
  reconnect: '重新连接',
  bootConnecting: '正在连接 {tier}',
  bootViaAccount: '{gpu} · 通过 {account} 连接 Colab',
  bootStep1Title: '分配并连接 Colab 运行时',
  bootStep1Desc: '请求云端 GPU 虚拟机并建立连接',
  bootStep2Title: '校验显卡与基础运行环境',
  bootStep2Desc: '确认 CUDA 显卡型号与可用显存',
  bootStep3Title: '挂载防忘关自动关机保险丝',
  bootStep3DescOn: '已配置 {m} 分钟本机自动停机保护',
  bootStep3DescOff: '未启用定时保险丝，请记得手动关机',
  bootLogInit: '正在请求 Colab 运行时…',
  cancelConnect: '取消连接',

  // Task Form
  formSubConnected: '填好参数，剩下的交给 Colab。',
  formSubIdle: '先填写需求，开机后会回到这里继续。',
  fieldOptional: '可选',
  fieldRequired: '必填',
  selectedFile: '已选择：{name}',
  pickFolder: '点击选择本地文件夹',
  pickAudio: '点击选择本地音频文件',
  pickFile: '点击选择本地素材文件',
  dropzonePrivacy: '只上传你选择的文件，不会读取其他本地内容',
  stopRec: '停止录音 ({s}s)',
  startRec: '现场麦克风录音',
  clearSelected: '清除已选',
  gpuTierLabel: '云端算力档位',
  keepAliveLabel: '跑完后保持云端电脑开机',
  keepAliveHint: '方便连续多跑，配合自动关机',
  runtimeNoteConnected: '{tier}已连接（{gpu}）· 直接复用免排队',
  runtimeNoteIdle: '尚未开机，提交后将自动连接 {tier}（{gpu}）',
  billingNote: '按云端运行时长计费',
  submitQueue: '加入排队队列',
  submitService: '启动云端工作台',
  submitStart: '开始生成',
  submitConnectContinue: '连接电脑并继续',
  submitting: '提交中…',
  draftSavedToast: '确认配置并开机，刚才填写的内容会保留。',
  formHintService: '启动约需 2 分钟，完成后将在「我的任务」提供直连地址；用完请及时关机。',
  formHintJob: '直接在你的 Google Colab 云端运行，不消耗对话额度，作品完成后自动保存至文件管理。',

  // Tasks View
  emptyTasksTitle: '还没有进行中的任务',
  emptyTasksDesc: '从工作台选择一个创作场景，提交后可在这里查看实时进度和成品。',
  chooseSceneCta: '选择创作场景',
  startedAt: '开始于 {time}',
  directUrl: '直连地址：{url}',
  openWorkbench: '打开工作台 ↗',
  stopAndShutdown: '停止并关机',
  abortAndShutdown: '中止并关机',
  clearRecord: '清除记录',
  generatedOutput: '生成作品',
  savedToFiles: '已自动保存到本地文件管理',
  viewOutput: '查看作品',
  queueRelay: '{tier} · 前一个任务完成后自动接力执行',
  removeFromQueue: '移出队列',

  // Files View
  localLibrary: '本地作品库',
  localLibraryDesc: '云端生成的作品会自动回传至本机保存，关机后不受影响。',
  refreshList: '刷新列表',
  emptyFilesTitle: '还没有保存的作品',
  emptyFilesDesc: '在工作台完成任意创作任务后，视频、图片和音频会自动出现在这里。',
  viewFile: '查看',

  // Loading & Onboarding
  stageAria: 'Colab Studio 初始化',
  loadingSubtitle: '你的云端创作空间',
  loadingStatus: '正在读取账号与算力信息…',
  loadingTimeout: '暂时没有响应，请检查网络后重试。',
  reloadBtn: '重新加载',
  obConnectedKicker: '账号连接成功',
  obConnectedTitle: '准备好了，开始创作吧。',
  obConnectedDesc: '算力已同步。之后可以从工作台选择云端电脑与场景，直接生成你的作品。',
  obSyncedBal: '已同步额度',
  obAccountBal: 'Google Colab 账号 · {bal}',
  obPointsUnit: '{pts} 算力点',
  enterWorkspace: '进入工作台',
  obFirstComplete: '首次连接完成，下次打开将直接进入工作台。',
  obAddAnother: '继续添加其他账号',
  obKicker: '开始前，先连接一个账号',
  obTitle: '不写代码，也能用好 Colab。',
  obDesc: '连接你的 Google 账号后，就可以用简单的界面运行云端任务、生成作品并管理算力。',
  obCardTitle: '连接 Google Colab',
  obCardDesc: '使用已有的 Colab 账号，无需重新注册。',
  obPerm1Title: '查看运行时与算力',
  obPerm1Desc: '读取账号状态，展示可用配置和余额。',
  obPerm2Title: '运行你提交的任务',
  obPerm2Desc: '自动准备环境、执行场景并在完成后回传成品。',
  obPerm3Title: '本地安全保存作品',
  obPerm3Desc: '任务完成后自动拉回本地文件管理，关机不丢失。',
  oauthPreparing: '正在准备 Google 授权…',
  oauthContinue: '使用 Google 账号继续',
  authCodeHint: '复制浏览器中的 Google 授权码粘贴到下方',
  authCodePlaceholder: '粘贴 4/0A... 授权码',
  verifying: '验证中…',
  completeConnect: '完成接入',
  reopenAuthPage: '重新打开授权页 ↗',
  oauthPrivacyLine1: '在 Google 官方页面完成授权，不会在这里输入密码。',
  oauthPrivacyLine2: '你可以随时移除账号。',
  browseFirst: '先看看工作台',
  alreadyConnected: '已经连接过？重新检查',
  obFooter: '只会在你发起任务时使用云端资源',

  // Dialogs
  close: '关闭',
  guideTitle: '三步开始你的第一个作品',
  guideCopy: '不用安装环境，也不用写代码。Colab Studio 会帮你自动调度云端显卡并回收成品。',
  guideStep1Title: '选择电脑配置',
  guideStep1Desc: '日常创作选标准档（L4）即可，高难度视频或训练任务再切换高速档。',
  guideStep2Title: '开机或直接选场景',
  guideStep2Desc: '可以先点击「开始创作」开机复用，也可以直接点场景填完需求后自动衔接开机。',
  guideStep3Title: '完成作品并关机',
  guideStep3Desc: '成品自动保存到文件管理。用完及时断开，或开启自动关机避免空烧算力。',
  gotIt: '知道了',

  shutdownTitle: '断开并删除云端电脑？',
  shutdownCopy: '这会立即停止云端运行的任务并释放 Colab GPU 运行时，之后不再消耗算力。已保存到本地文件管理的作品不受影响。',
  shutdownBusyCopy: '仍有任务正在运行或排队中。继续删除会立即中断任务，未保存到文件管理的结果可能丢失。请确认后再点击一次。',
  keepUsing: '继续使用',
  forceShutdown: '仍要中断并删除',

  addAccountTitle: '添加 Colab 账号',
  addAccountCopy: '在 Google 官方页面授权后，账号和实际余额会自动出现在工作台。不会在这里收集密码或手动填写算力。',
  addAccountPrivacy: '新账号仅用于你发起的任务，可随时移除。',
  waitingGoogleAuth: '等待 Google 授权…',
  connectedAccounts: '已连接账号',
  primarySuffix: '（主力）',
  setPrimary: '设为主力',
  remove: '移除',

  removeTitle: '移除这个账号？',
  removeCopy: '将停止在插件中使用 {label}。不会删除你的 Google 账号或 Google Drive 文件。',
  removeInUseWarn: '当前运行时正在使用此账号，需要先断开并删除运行时。',
  keepAccount: '保留账号',
  confirmRemoveAccount: '移除账号',

  // Toasts
  toastBootReadyDraft: '云端电脑已就绪，继续提交刚才的任务。',
  toastBootReady: '云端电脑已开机就绪。',
  toastStatusUpdated: '算力余额与实例状态已更新。',
  toastOutputsRefreshed: '已刷新，共 {count} 个本地作品。',
  toastAuthOpened: '已打开授权页，复制授权码粘贴到下方即可接入账号。',
  toastAccountRemoved: '账号已从插件移除。',
  toastCannotOpenFile: '无法在当前视图打开此文件。',
  toastPreviewUnsupported: '当前视图不支持直接预览该文件。',
  toastPreviewLatest: '算力余额已是最新。',
  toastPreviewOutputs: '作品列表已是最新。',
  toastPreviewShutdown: 'Colab 运行时已断开并删除。',
  toastPreviewGuardOn: '已设置 {m} 分钟后自动关机。',
  toastPreviewGuardOff: '已关闭超时自动关机。',
  toastPreviewSwitched: '已切换当前主力账号。',
  toastPreviewAuth: '预览模式：实际接入将打开 Google 授权页。',
  toastPreviewConnected: '预览模式：已模拟完成账号接入。',
  toastPreviewDemoPath: '已选择演示路径。',
  toastPreviewNoMic: '预览模式不调用本机麦克风。',
  toastPreviewJobSubmitted: '预览模式：任务已提交。',
  toastPreviewJobCancelled: '已中止任务并释放云端算力。',
  toastPreviewOpenFile: '预览模式：实际接入将在侧栏打开此文件。',
  toastPreviewOpenUrl: '预览模式：将打开 {url}',
  errRefresh: '刷新失败：{msg}',
  errOutputs: '刷新文件列表失败：{msg}',
  errRent: '租用失败：{msg}',
  errShutdown: '关机失败：{msg}',
  errGuard: '设置自动关机失败：{msg}',
  errSwitch: '切换失败：{msg}',
  errRemove: '移除失败：{msg}',
  errLoginStart: '发起登录失败：{msg}',
  errAuthSubmit: '提交授权码失败：{msg}',
  errPicker: '打开文件选择器失败：{msg}',
  errMicStop: '停止录音失败：{msg}',
  errMicStart: '启动录音失败：{msg}',
  errJobStart: '启动失败：{msg}',
  errJobCancel: '停止失败：{msg}',
  errQueueRemove: '移除失败：{msg}',
  errUpdate: '更新失败：{msg}',
  selectOptionRate: '{label}（约 {rate} 点/h）',
  confirmRateShort: '{rate} 点/小时',
  accountRowPoints: '{pts} 点',
  previewBootTitle: '租用 {tier}',
  previewBootStage: '正在分配 Colab 运行时…',
  previewBootLog1: '正在请求 Google Colab 虚拟机…',
  previewBootLog2: '目标显卡：{gpu}',
  previewRunStage: '正在云端生成作品…',
  previewRunLog1: '已连接 {gpu}',
  previewRunLog2: '加载场景依赖完成',
  previewRunLog3: '正在执行推理…',
  googleColabAccount: 'Google Colab 账号',
};

const EN: Dict = {
  // Header & Nav
  notifLabel: 'Notifications',
  notifTitle: 'Notifications',
  noNotifToast: 'No new notifications. You will be alerted when a task finishes.',
  helpLabel: 'Help',
  langToggleLabel: '切换为中文',
  langToggleText: '中',
  navLabel: 'Plugin navigation',
  tabWorkspace: 'Workspace',
  tabTasks: 'Tasks',
  tabFiles: 'Files',

  // Welcome & Update Banner
  welcomeTitle: 'What will you create today?',
  welcomeSub: 'Start with an idea or a single image.',
  updateFound: 'Update available (current v{current})',
  updateReady: 'Updated — reopen panel to load the new version',
  updateNow: 'Update now',
  updating: 'Updating…',
  dismissUpdate: 'Dismiss',

  // Balance & Accounts
  controlCenterLabel: 'Compute & Cloud GPU',
  availableCompute: 'Available Compute',
  refreshBalance: 'Refresh compute balance',
  loadingShort: 'Loading…',
  cliNotInstalled: 'CLI not installed',
  notConnected: 'Not connected',
  authToRead: 'Sign in to view compute balance',
  unitPoints: 'CU',
  estPrefix: '~',
  estHours: '{hours} hrs',
  selectAccount: 'Select account',
  connectedGoogle: 'Google account connected',
  accountsCount: '{count} Colab accounts',
  activeTag: 'Active',
  addAccount: 'Add Colab account',
  addAccountHint: 'Pool credits across accounts; one active per runtime',
  disconnectBeforeSwitch: 'Disconnect the running GPU before switching accounts.',
  defaultAccount: 'Default account',

  // Runtime Idle / Running / Booting
  installCliFirst: 'Install colab CLI first',
  envHint: 'Setup',
  unauthGoogle: 'Google account not connected',
  cloudComputer: 'Cloud GPU',
  loginGoogle: 'Sign in with Google',
  connectingRuntime: 'Connecting Colab runtime…',
  viewBootProgress: 'View progress',
  cancel: 'Cancel',
  idleStatus: 'Stopped · No credits used',
  chooseGpu: 'Choose Cloud GPU',
  gpuConfigLabel: 'GPU tier',
  rateShort: '{rate} CU/h',
  ratePerHour: '~{rate} CU/h',
  ratePerHourSpaced: '~{rate} CU / hr',
  ratePointsPerHour: '{rate} CU / hr',
  launchCta: 'Launch GPU',
  connectFirstToast: 'Connect a Colab account before launching.',
  autoStop: 'Auto-stop',
  minsOption: '{m}m',
  autoStopOff: 'Off',
  hardwareNote: 'Actual GPU model depends on live Colab availability',

  runningStatus: 'Connected · Cloud GPU running',
  sessionLabel: 'Session {name}',
  autoSyncLocal: 'Auto-saved locally',
  specGpu: 'GPU',
  specGpuBusy: 'Busy',
  specGpuIdle: 'Idle',
  specVram: 'VRAM',
  specTask: 'Active Task',
  specTaskIdle: 'No active tasks',
  guardActiveText: 'Auto-stop armed: releases in ~{rem}',
  guardInactiveText: 'Auto-stop off (recommended to prevent idle burn)',
  turnOff: 'Off',
  disconnectDelete: 'Disconnect & Delete',
  extraSession: 'Other runtime: {name} · {gpu}',
  disconnect: 'Stop',
  inlineTaskDone: 'Done · Open file',
  inlineTaskServing: 'Live · View URL',
  inlineTaskRunning: 'Running',
  inlineTaskSaved: 'Output saved locally. Click to view.',

  // Scenes
  scenesTitle: 'Scenarios',
  toolsCount: '{count} tools',
  howToChoose: 'How to choose?',
  filterScenes: 'Filter scenarios',
  bottomNote: 'Disconnect when done — unused compute units remain in your Google account.',

  // Machine Confirm & Boot
  backToDraft: 'Back to task draft',
  backToWorkspace: 'Back to Workspace',
  confirmHeading: 'Ready to launch',
  confirmSub: 'Confirm your account and GPU tier — we handle the rest.',
  confirmAvailNote: '{desc}. Actual hardware depends on Colab availability.',
  specMemory: 'VRAM / Memory',
  specAccount: 'Account',
  specEstCost: 'Est. burn rate',
  autoCompleteLabel: 'Handled automatically',
  featConnect: 'Allocate & verify Colab GPU runtime',
  featDeps: 'Prepare required Python dependencies',
  featKeepAlive: 'Keep cloud GPU alive after task finishes for chained runs',
  featSaveLocal: 'Download finished outputs to Local Files automatically',
  idleAutoStop: 'Idle auto-stop',
  idleAutoStopHint: 'Paused while a task is running',
  usingAccount: 'Using {account}',
  connectingBtn: 'Connecting…',
  connectAndLaunch: 'Connect & Launch',
  confirmFootNote: 'Need another tier? Go back to Workspace to switch. Hardware depends on live Colab inventory.',

  bootHeading: 'Preparing Cloud GPU',
  bootSub: 'First-time allocation takes 20–60s. Progress syncs automatically.',
  bootFailTitle: 'Could not allocate Cloud GPU',
  bootFailDesc: 'This tier may be temporarily out of stock on Colab. Try another GPU or retry shortly.',
  reconnect: 'Retry',
  bootConnecting: 'Connecting {tier}',
  bootViaAccount: '{gpu} · via {account}',
  bootStep1Title: 'Allocate Colab runtime',
  bootStep1Desc: 'Requesting cloud GPU VM and establishing connection',
  bootStep2Title: 'Verify GPU & CUDA environment',
  bootStep2Desc: 'Checking allocated GPU model and available VRAM',
  bootStep3Title: 'Arm auto-stop safeguard',
  bootStep3DescOn: '{m}-minute local auto-stop guard configured',
  bootStep3DescOff: 'Auto-stop disabled — remember to disconnect manually',
  bootLogInit: 'Requesting Colab runtime…',
  cancelConnect: 'Cancel',

  // Task Form
  formSubConnected: 'Fill in the details — Colab handles the rest.',
  formSubIdle: 'Fill in your parameters first; you will return here after launch.',
  fieldOptional: 'Optional',
  fieldRequired: 'Required',
  selectedFile: 'Selected: {name}',
  pickFolder: 'Choose a local folder',
  pickAudio: 'Choose a local audio file',
  pickFile: 'Choose a local file',
  dropzonePrivacy: 'Only your selected file is uploaded — nothing else is accessed',
  stopRec: 'Stop recording ({s}s)',
  startRec: 'Record with mic',
  clearSelected: 'Clear',
  gpuTierLabel: 'Cloud GPU tier',
  keepAliveLabel: 'Keep GPU running after completion',
  keepAliveHint: 'Great for back-to-back runs with auto-stop',
  runtimeNoteConnected: '{tier} connected ({gpu}) · Reusing immediately',
  runtimeNoteIdle: 'Stopped · Will connect {tier} ({gpu}) on submit',
  billingNote: 'Billed by runtime duration',
  submitQueue: 'Add to Queue',
  submitService: 'Launch Web Studio',
  submitStart: 'Start Generation',
  submitConnectContinue: 'Connect GPU & Continue',
  submitting: 'Submitting…',
  draftSavedToast: 'Confirm GPU setup to launch — your form inputs are preserved.',
  formHintService: 'Takes ~2 min to start. Direct URL will appear in Tasks; stop when finished.',
  formHintJob: 'Runs directly on your Google Colab with zero chat tokens used. Outputs auto-save to Files.',

  // Tasks View
  emptyTasksTitle: 'No active tasks yet',
  emptyTasksDesc: 'Pick a scenario from Workspace to track live progress and results here.',
  chooseSceneCta: 'Browse Scenarios',
  startedAt: 'Started {time}',
  directUrl: 'URL: {url}',
  openWorkbench: 'Open Studio ↗',
  stopAndShutdown: 'Stop & Disconnect',
  abortAndShutdown: 'Abort & Disconnect',
  clearRecord: 'Dismiss',
  generatedOutput: 'Output file',
  savedToFiles: 'Saved to Local Files',
  viewOutput: 'Open',
  queueRelay: '{tier} · Starts automatically after current task finishes',
  removeFromQueue: 'Remove',

  // Files View
  localLibrary: 'Local Library',
  localLibraryDesc: 'Finished outputs are downloaded locally and stay safe after shutdown.',
  refreshList: 'Refresh',
  emptyFilesTitle: 'No saved outputs yet',
  emptyFilesDesc: 'Videos, images, and audio generated in Workspace will appear here automatically.',
  viewFile: 'Open',

  // Loading & Onboarding
  stageAria: 'Colab Studio setup',
  loadingSubtitle: 'Your cloud creative studio',
  loadingStatus: 'Loading accounts & compute…',
  loadingTimeout: 'No response yet. Check your connection and retry.',
  reloadBtn: 'Reload',
  obConnectedKicker: 'Account connected',
  obConnectedTitle: 'You are ready to create.',
  obConnectedDesc: 'Compute balance synced. Pick a GPU tier and scenario in Workspace to start.',
  obSyncedBal: 'Balance synced',
  obAccountBal: 'Google Colab · {bal}',
  obPointsUnit: '{pts} CU',
  enterWorkspace: 'Enter Workspace',
  obFirstComplete: 'Setup complete — next time you will open directly into Workspace.',
  obAddAnother: 'Add another account',
  obKicker: 'Connect an account to begin',
  obTitle: 'Use Google Colab without writing code.',
  obDesc: 'Connect your Google account to run GPU tasks, generate media, and manage compute visually.',
  obCardTitle: 'Connect Google Colab',
  obCardDesc: 'Use your existing Colab account — no new signup required.',
  obPerm1Title: 'Read runtime & compute balance',
  obPerm1Desc: 'Check account status, eligible GPUs, and remaining compute units.',
  obPerm2Title: 'Run tasks you submit',
  obPerm2Desc: 'Prepare environments, run workflows, and download outputs automatically.',
  obPerm3Title: 'Save outputs locally',
  obPerm3Desc: 'Finished files sync to Local Files so nothing is lost when you disconnect.',
  oauthPreparing: 'Preparing Google sign-in…',
  oauthContinue: 'Continue with Google',
  authCodeHint: 'Paste the Google authorization code from your browser below',
  authCodePlaceholder: 'Paste 4/0A... authorization code',
  verifying: 'Verifying…',
  completeConnect: 'Connect',
  reopenAuthPage: 'Reopen sign-in page ↗',
  oauthPrivacyLine1: 'Authorized directly on Google — we never ask for your password.',
  oauthPrivacyLine2: 'You can remove any account anytime.',
  browseFirst: 'Explore Workspace first',
  alreadyConnected: 'Already connected? Recheck',
  obFooter: 'Cloud resources are only used when you launch or run a task',

  // Dialogs
  close: 'Close',
  guideTitle: 'Create in 3 simple steps',
  guideCopy: 'No setup, no Python scripts. Colab Studio manages cloud GPUs and saves finished outputs locally.',
  guideStep1Title: 'Pick a GPU tier',
  guideStep1Desc: 'Standard (L4) handles most tasks. Switch to High-Speed or Large VRAM for heavy video or training.',
  guideStep2Title: 'Launch or pick a scenario',
  guideStep2Desc: 'Launch a cloud GPU to reuse across runs, or pick a scenario first and connect seamlessly.',
  guideStep3Title: 'Save & disconnect',
  guideStep3Desc: 'Outputs auto-save to Files. Disconnect when done or arm Auto-stop to prevent idle burn.',
  gotIt: 'Got it',

  shutdownTitle: 'Disconnect & delete cloud GPU?',
  shutdownCopy: 'This stops running code and deletes the Colab runtime so no more compute units are billed. Files saved in Local Files remain safe.',
  shutdownBusyCopy: 'A task is still running or queued. Disconnecting now will abort it and unsaved results may be lost. Click again to confirm.',
  keepUsing: 'Keep running',
  forceShutdown: 'Abort & Delete anyway',

  addAccountTitle: 'Add Colab Account',
  addAccountCopy: 'Authorize on Google to sync your account and live compute balance automatically.',
  addAccountPrivacy: 'Accounts are only used for tasks you start and can be removed anytime.',
  waitingGoogleAuth: 'Waiting for Google sign-in…',
  connectedAccounts: 'Connected accounts',
  primarySuffix: ' (Primary)',
  setPrimary: 'Set primary',
  remove: 'Remove',

  removeTitle: 'Remove this account?',
  removeCopy: 'Stops using {label} in Colab Studio. Your Google account and Drive files will not be deleted.',
  removeInUseWarn: 'This account has an active runtime. Disconnect the runtime first.',
  keepAccount: 'Keep account',
  confirmRemoveAccount: 'Remove account',

  // Toasts
  toastBootReadyDraft: 'Cloud GPU is ready — continue submitting your task.',
  toastBootReady: 'Cloud GPU is connected and ready.',
  toastStatusUpdated: 'Compute balance and runtimes updated.',
  toastOutputsRefreshed: 'Refreshed: {count} local outputs.',
  toastAuthOpened: 'Sign-in page opened. Paste the authorization code below.',
  toastAccountRemoved: 'Account removed from Colab Studio.',
  toastCannotOpenFile: 'Unable to open this file in the current view.',
  toastPreviewUnsupported: 'Direct file preview is not supported in this host view.',
  toastPreviewLatest: 'Compute balance is up to date.',
  toastPreviewOutputs: 'Output library is up to date.',
  toastPreviewShutdown: 'Colab runtime disconnected and deleted.',
  toastPreviewGuardOn: 'Auto-stop armed for {m} minutes.',
  toastPreviewGuardOff: 'Auto-stop disabled.',
  toastPreviewSwitched: 'Switched primary account.',
  toastPreviewAuth: 'Preview mode: opens Google sign-in page in live sessions.',
  toastPreviewConnected: 'Preview mode: simulated account connection.',
  toastPreviewDemoPath: 'Selected sample path.',
  toastPreviewNoMic: 'Preview mode does not access your microphone.',
  toastPreviewJobSubmitted: 'Preview mode: task submitted.',
  toastPreviewJobCancelled: 'Task aborted and cloud GPU released.',
  toastPreviewOpenFile: 'Preview mode: opens this file in the sidebar when live.',
  toastPreviewOpenUrl: 'Preview mode: would open {url}',
  errRefresh: 'Refresh failed: {msg}',
  errOutputs: 'Failed to refresh files: {msg}',
  errRent: 'Launch failed: {msg}',
  errShutdown: 'Disconnect failed: {msg}',
  errGuard: 'Failed to set auto-stop: {msg}',
  errSwitch: 'Switch failed: {msg}',
  errRemove: 'Remove failed: {msg}',
  errLoginStart: 'Sign-in failed: {msg}',
  errAuthSubmit: 'Authorization failed: {msg}',
  errPicker: 'Could not open file picker: {msg}',
  errMicStop: 'Could not stop recording: {msg}',
  errMicStart: 'Could not start recording: {msg}',
  errJobStart: 'Failed to start task: {msg}',
  errJobCancel: 'Failed to stop task: {msg}',
  errQueueRemove: 'Failed to remove from queue: {msg}',
  errUpdate: 'Update failed: {msg}',
  selectOptionRate: '{label} (~{rate} CU/h)',
  confirmRateShort: '{rate} CU/hr',
  accountRowPoints: '{pts} CU',
  previewBootTitle: 'Launch {tier}',
  previewBootStage: 'Allocating Colab runtime…',
  previewBootLog1: 'Requesting Google Colab VM…',
  previewBootLog2: 'Target GPU: {gpu}',
  previewRunStage: 'Generating output on cloud GPU…',
  previewRunLog1: 'Connected to {gpu}',
  previewRunLog2: 'Dependencies ready',
  previewRunLog3: 'Running inference…',
  googleColabAccount: 'Google Colab Account',
};

export function tr(
  locale: Locale,
  key: keyof typeof ZH,
  vars?: Record<string, string | number>,
): string {
  let str = (locale === 'en' ? EN[key] : ZH[key]) ?? ZH[key] ?? String(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}
