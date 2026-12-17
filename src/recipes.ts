export type CategoryId = 'all' | 'video' | 'image' | 'audio' | 'llm';

export interface RecipeField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'code' | 'select' | 'file' | 'folder' | 'audio_input';
  placeholder?: string;
  defaultValue: string;
  options?: { label: string; value: string }[];
}

export interface RecipeMeta {
  id: string;
  category: Exclude<CategoryId, 'all'>;
  icon: string;
  title: string;
  tag: string;
  example: string;
  defaultGpu: string;
  gpuHint: string;
  mode: 'job' | 'service';
  fields: RecipeField[];
}

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'video', label: '视频' },
  { id: 'image', label: '图片' },
  { id: 'audio', label: '音频' },
  { id: 'llm', label: '工具' },
];

export const RECIPES: RecipeMeta[] = [
  // 一、视频（6）
  {
    id: 'minimax-h3',
    category: 'video',
    icon: '🎥',
    title: '生成有声视频',
    tag: '输入描述或参考图，生成带声音的短视频',
    example: '例：雨夜红纸船 5 秒有声视频',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '首帧参考图（可选，留空为文字生成视频）',
        type: 'file',
        placeholder: '选择一张本地图片（可留空）',
        defaultValue: '',
      },
      {
        key: 'prompt',
        label: '画面与声音描述（英文效果更好）',
        type: 'textarea',
        defaultValue:
          'A tiny bright red origami paper boat drifts across a rain puddle at dusk. One low tracking shot follows the boat and concentric ripples. Wet pavement reflects warm streetlights. Gentle, realistic motion. Soft synchronized rain and water sounds. No speech or music.',
      },
      {
        key: 'durationSec',
        label: '视频时长',
        type: 'select',
        defaultValue: '5',
        options: [
          { label: '5 秒', value: '5' },
          { label: '10 秒', value: '10' },
        ],
      },
    ],
  },
  {
    id: 'upscale',
    category: 'video',
    icon: '🎬',
    title: '视频清晰度修复与补帧',
    tag: '提高低清视频分辨率，或补帧至 60fps',
    example: '例：360p/720p 视频升至 1080p 或 4K',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地视频文件（留空则生成演示视频试跑）',
        type: 'file',
        placeholder: '选择本地视频（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'targetRes',
        label: '目标分辨率',
        type: 'select',
        defaultValue: '1080p',
        options: [
          { label: '1080p', value: '1080p' },
          { label: '4K', value: '4k' },
        ],
      },
      {
        key: 'fpsMode',
        label: '帧率设置',
        type: 'select',
        defaultValue: 'keep',
        options: [
          { label: '保持原帧率', value: 'keep' },
          { label: '补帧至 60fps', value: '60' },
        ],
      },
    ],
  },
  {
    id: 'comfyui-ssh',
    category: 'video',
    icon: '🧩',
    title: '打开 ComfyUI 网页工作台',
    tag: '在浏览器中使用节点式画图和视频工作台',
    example: '例：启动后在浏览器里自行搭建工作流',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'service',
    fields: [
      {
        key: 'preset',
        label: '预装内容',
        type: 'select',
        defaultValue: 'clean',
        options: [
          { label: '基础工作台（约 2 分钟）', value: 'clean' },
          { label: '预装 MiniMax-H3 模型（约 5 分钟）', value: 'h3' },
        ],
      },
    ],
  },
  {
    id: 'video-inpaint',
    category: 'video',
    icon: '✂️',
    title: '去除视频角落水印',
    tag: '擦除视频四角位置的静态水印或台标',
    example: '例：消除视频右上角角标',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地视频文件（留空则生成带水印演示视频）',
        type: 'file',
        placeholder: '选择本地视频（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'corner',
        label: '水印所在位置',
        type: 'select',
        defaultValue: 'top-right',
        options: [
          { label: '右上角', value: 'top-right' },
          { label: '右下角', value: 'bottom-right' },
          { label: '左上角', value: 'top-left' },
          { label: '左下角', value: 'bottom-left' },
        ],
      },
    ],
  },
  {
    id: 'blender-render',
    category: 'video',
    icon: '🧊',
    title: '渲染 3D 动画工程',
    tag: '用云端显卡渲染 Blender 工程并导出视频',
    example: '例：渲染 .blend 3D 场景为 MP4',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: 'Blender 工程文件（留空则渲染内置 3D 场景）',
        type: 'file',
        placeholder: '选择 .blend 文件（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'frames',
        label: '渲染长度',
        type: 'select',
        defaultValue: '48',
        options: [
          { label: '2 秒（48 帧）', value: '48' },
          { label: '5 秒（120 帧）', value: '120' },
        ],
      },
    ],
  },
  {
    id: 'video-remix',
    category: 'video',
    icon: '🎭',
    title: '静图生成动态运镜',
    tag: '给静态图片添加缓慢推拉镜头动画并导出视频',
    example: '例：单张图片生成 5 秒运镜短片',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地图片（留空则生成演示图片）',
        type: 'file',
        placeholder: '选择本地图片（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'prompt',
        label: '镜头与画面说明',
        type: 'textarea',
        defaultValue:
          'Smooth cinematic camera push-in, gentle breeze moving light reflections, warm ambient mood.',
      },
    ],
  },

  // 二、图片（3）
  {
    id: 'image-gen',
    category: 'image',
    icon: '🖼️',
    title: '文字生图与原图重绘',
    tag: '根据文字生成图片，或上传原图按提示重绘',
    example: '例：生成海报配图，或修改原图风格',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '参考原图（可选，选了为原图重绘，留空为文字生图）',
        type: 'file',
        placeholder: '选择本地图片（可留空）',
        defaultValue: '',
      },
      {
        key: 'prompt',
        label: '画面描述',
        type: 'textarea',
        defaultValue:
          'Minimalist luxury tech product poster on matte dark slate, warm amber rim lighting, crisp architectural shadows, ultra clean studio photography, 8k',
      },
      {
        key: 'strength',
        label: '重绘幅度（仅上传原图时生效）',
        type: 'select',
        defaultValue: '0.5',
        options: [
          { label: '轻度修改 (0.35)', value: '0.35' },
          { label: '适中重绘 (0.5)', value: '0.5' },
          { label: '大幅重绘 (0.75)', value: '0.75' },
        ],
      },
      {
        key: 'aspect',
        label: '图片比例（文字生图时生效）',
        type: 'select',
        defaultValue: '16:9',
        options: [
          { label: '16:9 横图', value: '16:9' },
          { label: '1:1 方图', value: '1:1' },
          { label: '9:16 竖图', value: '9:16' },
        ],
      },
    ],
  },
  {
    id: 'image-lora',
    category: 'image',
    icon: '🎨',
    title: '训练画风或角色模型',
    tag: '用一组参考图训练固定画风或人物特征',
    example: '例：用 15～30 张参考图训练固定风格',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '参考图文件夹（留空则使用内置样图试跑）',
        type: 'folder',
        placeholder: '选择图片文件夹（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'triggerWord',
        label: '风格触发词',
        type: 'text',
        placeholder: 'sks_style',
        defaultValue: 'sks_style',
      },
      {
        key: 'steps',
        label: '训练步数',
        type: 'select',
        defaultValue: '100',
        options: [
          { label: '100 步（试跑）', value: '100' },
          { label: '400 步（标准）', value: '400' },
        ],
      },
    ],
  },
  {
    id: 'image-tagger',
    category: 'image',
    icon: '🏷️',
    title: '批量识别图片并打标签',
    tag: '自动读取文件夹里的图片并输出文字描述清单',
    example: '例：为图片文件夹生成 JSON 描述目录',
    defaultGpu: 'T4',
    gpuHint: '省钱入门',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '图片文件夹（留空则使用测试图片）',
        type: 'folder',
        placeholder: '选择图片文件夹（留空即试跑）',
        defaultValue: '',
      },
    ],
  },

  // 三、音频（4）
  {
    id: 'whisper',
    category: 'audio',
    icon: '🎙️',
    title: '音视频转字幕',
    tag: '自动识别音视频中的语音，导出 SRT 字幕文件',
    example: '例：播客或视频音频转时间轴字幕',
    defaultGpu: 'T4',
    gpuHint: '省钱入门',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地音视频文件（留空则生成演示音频）',
        type: 'file',
        placeholder: '选择音频或视频文件（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'modelSize',
        label: '识别模型',
        type: 'select',
        defaultValue: 'large-v3-turbo',
        options: [
          { label: '高精度版（推荐）', value: 'large-v3-turbo' },
          { label: '轻量快速版', value: 'medium' },
        ],
      },
    ],
  },
  {
    id: 'voice-clone',
    category: 'audio',
    icon: '🗣️',
    title: '克隆人声并配音',
    tag: '提供一段参考人声，用同一声线朗读指定文稿',
    example: '例：录 10 秒人声，生成同声线配音',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '参考人声（现场录 5～15 秒，或选择本地音频）',
        type: 'audio_input',
        placeholder: '点「🎙️ 录音」或「选择文件」提供参考声音',
        defaultValue: '',
      },
      {
        key: 'refText',
        label: '参考录音对应的文字（可选，留空自动识别）',
        type: 'text',
        placeholder: '可留空',
        defaultValue: '',
      },
      {
        key: 'text',
        label: '需要朗读的配音文稿',
        type: 'textarea',
        defaultValue:
          '大家好，欢迎收听今天的节目。这段配音是用我自己的声音在云端克隆出来的，听起来是不是很自然？',
      },
    ],
  },
  {
    id: 'audio-stem',
    category: 'audio',
    icon: '🎚️',
    title: '分离人声与背景音乐',
    tag: '从混合音轨中提取纯人声，去除背景音乐',
    example: '例：从视频或歌曲中导出干净人声',
    defaultGpu: 'T4',
    gpuHint: '省钱入门',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地音视频文件（留空则生成测试混音）',
        type: 'file',
        placeholder: '选择音频或视频文件（留空即试跑）',
        defaultValue: '',
      },
    ],
  },
  {
    id: 'ai-music',
    category: 'audio',
    icon: '🎵',
    title: '文字生成背景音乐',
    tag: '根据风格和情绪描述生成纯音乐音频',
    example: '例：生成 15 秒舒缓咖啡馆背景音乐',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'prompt',
        label: '音乐风格与情绪描述（英文效果更好）',
        type: 'textarea',
        defaultValue:
          'Warm chill lo-fi hip hop beat with soft Rhodes piano, gentle rain ambience, cozy coffee shop vibe, smooth bassline',
      },
      {
        key: 'durationSec',
        label: '音频时长',
        type: 'select',
        defaultValue: '15',
        options: [
          { label: '15 秒', value: '15' },
          { label: '30 秒', value: '30' },
        ],
      },
    ],
  },

  // 四、工具（5）
  {
    id: 'llm-api',
    category: 'llm',
    icon: '⚡',
    title: '搭建临时大模型接口',
    tag: '在云端运行开源大模型，向本机提供兼容接口',
    example: '例：供本地软件或脚本调用开源模型',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'service',
    fields: [
      {
        key: 'modelPreset',
        label: '选择开源模型',
        type: 'select',
        defaultValue: 'qwen2.5-7b',
        options: [
          { label: '通义千问 7B（轻量）', value: 'qwen2.5-7b' },
          { label: '通义千问 14B 编程版', value: 'qwen2.5-coder-14b' },
          { label: '通义千问 32B（需大显存）', value: 'qwen2.5-32b' },
        ],
      },
    ],
  },
  {
    id: 'llm-finetune',
    category: 'llm',
    icon: '🧠',
    title: '微调对话模型',
    tag: '用自定义问答语料对开源小模型进行微调训练',
    example: '例：导入 JSONL 问答数据进行微调',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'baseModel',
        label: '基座模型',
        type: 'select',
        defaultValue: 'Qwen/Qwen2.5-0.5B-Instruct',
        options: [
          { label: '0.5B（快速验证）', value: 'Qwen/Qwen2.5-0.5B-Instruct' },
          { label: '3B（标准微调）', value: 'Qwen/Qwen2.5-3B-Instruct' },
        ],
      },
      {
        key: 'inputPath',
        label: '本地 JSONL 语料文件（留空使用示例数据）',
        type: 'file',
        placeholder: '选择 .jsonl 文件（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'steps',
        label: '训练步数',
        type: 'select',
        defaultValue: '20',
        options: [
          { label: '20 步（试跑）', value: '20' },
          { label: '100 步（标准）', value: '100' },
        ],
      },
    ],
  },
  {
    id: 'doc-ocr',
    category: 'llm',
    icon: '📄',
    title: '扫描 PDF 转文字',
    tag: '识别扫描版 PDF 或图片中的文字，导出 Markdown',
    example: '例：不可复制的扫描文档转为纯文本',
    defaultGpu: 'T4',
    gpuHint: '省钱入门',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地 PDF 或图片（留空则生成演示文件）',
        type: 'file',
        placeholder: '选择 PDF 或图片（留空即试跑）',
        defaultValue: '',
      },
    ],
  },
  {
    id: 'cuda-sandbox',
    category: 'llm',
    icon: '🧪',
    title: '云端运行 Python 脚本',
    tag: '将需要显卡计算的 Python 脚本放到云端执行',
    example: '例：在云端运行 PyTorch 脚本并回收日志',
    defaultGpu: 'T4',
    gpuHint: '省钱入门',
    mode: 'job',
    fields: [
      {
        key: 'code',
        label: '要执行的 Python 代码',
        type: 'code',
        defaultValue: `import time, torch\nprint("GPU:", torch.cuda.get_device_name(0))\nx = torch.randn(4096, 4096, device="cuda", dtype=torch.float16)\ntorch.cuda.synchronize()\nt0 = time.time()\nfor _ in range(20):\n    y = x @ x\ntorch.cuda.synchronize()\ndt = time.time() - t0\ntflops = (2 * 4096**3 * 20) / dt / 1e12\nprint(f"FP16 MatMul 20x: {dt:.3f}s, {tflops:.2f} TFLOPS")`,
      },
    ],
  },
  {
    id: 'rvc-train',
    category: 'llm',
    icon: '🎤',
    title: '人声升降调处理',
    tag: '调整清唱干声的音高，导出处理后的音频',
    example: '例：将干声音频升高或降低半音',
    defaultGpu: 'L4',
    gpuHint: '推荐中配',
    mode: 'job',
    fields: [
      {
        key: 'inputPath',
        label: '本地人声音频（留空则生成演示音频）',
        type: 'file',
        placeholder: '选择音频文件（留空即试跑）',
        defaultValue: '',
      },
      {
        key: 'pitchShift',
        label: '音高调整',
        type: 'select',
        defaultValue: '0',
        options: [
          { label: '保持原调', value: '0' },
          { label: '升高 4 个半音', value: '4' },
          { label: '降低 4 个半音', value: '-4' },
        ],
      },
    ],
  },
];

export function getRecipeById(id: string): RecipeMeta | undefined {
  return RECIPES.find((r) => r.id === id);
}
