// Colab Studio 统一图标集与 18 个创作场景矢量插画（对齐设计稿浅蓝灰/薄荷/暖杏低饱和视觉体系）

export const ICON_SYMBOLS_SVG = `<svg class="defs" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<symbol id="i-logo" viewBox="0 0 24 24"><path d="M7 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2M17 4h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2M9 9l-3 3 3 3M15 9l3 3-3 3"/></symbol>
<symbol id="i-history" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></symbol>
<symbol id="i-file" viewBox="0 0 24 24"><path d="M14 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9z"/><path d="M14 3v6h6M8 14h8M8 17h5"/></symbol>
<symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.2 1c0 2-2.6 2-2.6 4M12 17h.01"/></symbol>
<symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></symbol>
<symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1"/></symbol>
<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="i-bolt" viewBox="0 0 24 24"><path d="m13 2-9 12h7l-1 8 10-13h-8z"/></symbol>
<symbol id="i-chevron" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></symbol>
<symbol id="i-video" viewBox="0 0 24 24"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/></symbol>
<symbol id="i-image" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/></symbol>
<symbol id="i-audio" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></symbol>
<symbol id="i-mic" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></symbol>
<symbol id="i-terminal" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/></symbol>
<symbol id="i-external" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M19 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></symbol>
<symbol id="i-chevron-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></symbol>
<symbol id="i-upload" viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></symbol>
<symbol id="i-wallet" viewBox="0 0 24 24"><path d="M4 6h14a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12"/><path d="M15 11h6v5h-6a2.5 2.5 0 0 1 0-5"/></symbol>
</defs></svg>`;

export interface RecipeDisplayMeta {
  shortTitle?: string;
  badge: string;
  label: string;
  metaRight: string;
  iconId: string;
  svg: string;
}

const WAVE_BARS = Array.from({ length: 25 }, (_, i) => {
  const h = 8 + Math.sin(i * 0.87) ** 2 * 49;
  return `M${(121 + i * 6.2).toFixed(1)} ${(96 - h / 2).toFixed(1)}v${h.toFixed(1)}`;
}).join(' ');

export const RECIPE_DISPLAY: Record<string, RecipeDisplayMeta> = {
  'minimax-h3': {
    badge: '推荐标准档',
    label: '视频生成',
    metaRight: '约 5 秒 / 次',
    iconId: 'i-video',
    svg: `<defs><linearGradient id="sky-h3" x2="0" y2="1"><stop stop-color="#dce5f7"/><stop offset="1" stop-color="#b6c9e4"/></linearGradient><linearGradient id="water-h3" x2="0" y2="1"><stop stop-color="#829fbd"/><stop offset="1" stop-color="#b7cbdf"/></linearGradient></defs><rect width="360" height="190" fill="url(#sky-h3)"/><circle cx="260" cy="47" r="23" fill="#f7dfad"/><path d="M0 91 63 54 112 85 169 36 240 86 303 58 360 90V190H0Z" fill="#a8bdd5"/><path d="M0 108 75 83 132 104 206 72 290 99 360 78V190H0Z" fill="#90acc7"/><path d="M0 109h360v81H0z" fill="url(#water-h3)"/><g fill="none" stroke="#dce6f2" opacity=".65"><path d="M24 127h81m101-11h114M9 165h141m66-20h117M200 177h143"/></g><path d="m119 120 42-24 46 23-46 17z" fill="#dc8f80"/><path d="m119 120 42 16 46-17-24 30h-43z" fill="#c67e75"/><path d="m161 96v40l-42-16z" fill="#efc3ac"/><path d="m161 96 46 23-46 17z" fill="#e6aa94"/><ellipse cx="161" cy="157" rx="64" ry="5" fill="none" stroke="#d4e0ec"/><ellipse cx="161" cy="158" rx="88" ry="10" fill="none" stroke="#c4d6e6"/><rect x="290" y="149" width="46" height="20" rx="10" fill="#fff" fill-opacity=".8"/><path d="m303 155 8 4-8 4z" fill="#657a9b"/><path d="M316 160v-6m5 9v-12m5 9v-6" stroke="#657a9b" stroke-width="1.5"/>`,
  },
  upscale: {
    badge: '推荐标准档',
    label: '画质增强',
    metaRight: '支持 1080p / 4K',
    iconId: 'i-video',
    svg: `<rect x="38" y="34" width="126" height="116" rx="6" fill="#c8d2e7" stroke="#b0bed8"/><rect x="196" y="21" width="126" height="142" rx="6" fill="#d5ddf5" stroke="#899edc"/><path d="M48 115 81 81l24 26 22-24 27 32v25H48z" fill="#97a9c8"/><path d="M207 127 239 76l22 25 20-32 31 44v39h-105z" fill="#7d91bd"/><circle cx="75" cy="60" r="10" fill="#a8b5ce"/><circle cx="245" cy="50" r="12" fill="#f0d39a"/><path d="M179 41v108" stroke="#a0aed2" stroke-dasharray="3 4"/><rect x="170" y="83" width="20" height="25" rx="10" fill="#fff" stroke="#b2bfdf"/><path d="m176 94 3 3-3 3m8-6-3 3 3 3" fill="none" stroke="#6b7cac" stroke-width="1.5"/><text x="49" y="139" font-size="8" fill="#637493" font-family="sans-serif">360p</text><text x="207" y="152" font-size="9" fill="#53699a" font-family="sans-serif">4K · 60fps</text><path d="M47 44h12m-12 0v12m96-12h12m0 0v12M47 139v2m0 0h12m84-2h12m0 0v2" stroke="#edf2fb" fill="none"/>`,
  },
  'comfyui-ssh': {
    shortTitle: 'ComfyUI 网页工作台',
    badge: '网页直连',
    label: '可视化工作流',
    metaRight: '自由搭建',
    iconId: 'i-external',
    svg: `<g fill="#f8fafb" stroke="#b8cbd1"><rect x="38" y="41" width="78" height="46" rx="7"/><rect x="38" y="108" width="78" height="39" rx="7"/><rect x="159" y="59" width="90" height="64" rx="7"/><rect x="286" y="71" width="47" height="51" rx="7"/></g><path d="M116 59c25 0 18 30 43 30M116 127c24 0 20-28 43-28M249 99h37" stroke="#82a9b5" stroke-width="2" fill="none"/><circle cx="116" cy="59" r="3" fill="#82a9b5"/><circle cx="116" cy="127" r="3" fill="#82a9b5"/><circle cx="249" cy="99" r="3" fill="#82a9b5"/><g fill="#69818f" font-family="sans-serif" font-size="8"><text x="49" y="58">模型加载</text><text x="49" y="124">提示词</text><text x="171" y="77">采样生成</text><text x="295" y="87">预览</text></g><g fill="#dae6e9"><rect x="49" y="66" width="50" height="4" rx="2"/><rect x="49" y="74" width="33" height="4" rx="2"/><rect x="49" y="132" width="56" height="3" rx="2"/><rect x="171" y="85" width="64" height="4" rx="2"/><rect x="171" y="94" width="46" height="4" rx="2"/></g><rect x="296" y="94" width="27" height="18" rx="3" fill="#adc8ce"/><path d="m296 112 9-10 6 5 5-6 7 7" fill="#91b4b6"/>`,
  },
  'video-inpaint': {
    badge: '推荐标准档',
    label: '视频清理',
    metaRight: '自动修复背景',
    iconId: 'i-video',
    svg: `<defs><linearGradient id="dusk-inpaint" x2="0" y2="1"><stop stop-color="#cbd5e9"/><stop offset="1" stop-color="#e3c9c0"/></linearGradient></defs><rect x="40" y="25" width="280" height="140" rx="7" fill="url(#dusk-inpaint)"/><circle cx="246" cy="65" r="20" fill="#f6d4a2"/><path d="M40 135 114 94l52 36 48-22 106 40v17H40z" fill="#8b9bb7"/><path d="M40 149 132 113l67 42 59-30 62 34v6H40z" fill="#798cae"/><rect x="249" y="35" width="58" height="18" rx="3" fill="none" stroke="#c68e8e" stroke-dasharray="3 3"/><path d="m258 41 3 3m0-3-3 3" stroke="#c68e8e"/><rect x="245" y="62" width="67" height="18" rx="9" fill="#f7f9ff" fill-opacity=".94"/><path d="m254 69 3 3 5-6" stroke="#72958e" stroke-width="1.5" fill="none"/><text x="267" y="73" font-size="7" fill="#718594" font-family="sans-serif">自动擦除修复</text><path d="M50 37h14M50 37v12m260 104h-14m14 0v-12" stroke="#fff" stroke-opacity=".65" fill="none"/>`,
  },
  'blender-render': {
    badge: '推荐标准档',
    label: '3D 渲染',
    metaRight: '支持 .blend 工程',
    iconId: 'i-video',
    svg: `<g fill="none" stroke="#9aabd0" stroke-width="1.3"><path d="m97 51 40-20 39 20v47l-39 21-40-21z"/><path d="m97 51 40 20 39-20m-39 20v48m-40-21 40-20 39 20"/><path d="m186 73 36-18 36 18v42l-36 19-36-19z"/><path d="m186 73 36 18 36-18m-36 18v43m-36-19 36-18 36 18"/></g><g fill="#8e9fc5" fill-opacity=".18"><path d="m97 51 40 20v48l-40-21z"/><path d="m137 71 39-20v47l-39 21z"/><path d="m186 73 36 18v43l-36-19z"/><path d="m222 91 36-18v42l-36 19z"/></g><g stroke="#b4c1dd" stroke-width=".7" opacity=".55"><path d="m65 140 165-86M93 154l165-86m-103 98 165-86M64 109l178 38M86 84l186 40m-165-63 188 39"/></g><circle cx="137" cy="71" r="4" fill="#6c81b0"/><circle cx="222" cy="91" r="4" fill="#6c81b0"/><circle cx="137" cy="31" r="3" fill="#a5b6d7"/><circle cx="258" cy="73" r="3" fill="#a5b6d7"/>`,
  },
  'video-remix': {
    badge: '推荐标准档',
    label: '图片转视频',
    metaRight: '生成 5 秒短片',
    iconId: 'i-video',
    svg: `<rect x="72" y="26" width="216" height="138" rx="4" fill="#d4e3e6"/><path d="m72 146 76-77 41 44 29-28 70 58v21H72z" fill="#9ababc"/><circle cx="226" cy="62" r="23" fill="#edc990"/><path d="m72 146 48-24 50 33 37-27 81 30v6H72z" fill="#81a6ac"/><rect x="94" y="45" width="171" height="101" rx="2" fill="none" stroke="#6f959f" stroke-dasharray="4 4"/><g stroke="#6f959f" fill="#e5f0ef"><path d="M60 26h13m-13 0v13m240-13h-13m13 0v13M60 164h13m-13 0v-13m240 13h-13m13 0v-13"/><path d="m76 65 7-6-7-6m207 87-7 6 7 6" fill="none"/></g><rect x="143" y="159" width="74" height="17" rx="8.5" fill="#f8fbfb"/><path d="m154 165 6 3-6 3" fill="#789ba2"/><path d="M170 167h33" stroke="#9eb9be" stroke-width="2" stroke-linecap="round"/>`,
  },
  'image-gen': {
    badge: '推荐标准档',
    label: '图片生成',
    metaRight: '支持参考图',
    iconId: 'i-image',
    svg: `<rect x="75" y="48" width="135" height="100" rx="7" transform="rotate(-8 75 48)" fill="#ccd5e8" stroke="#adbbd5"/><rect x="150" y="42" width="135" height="107" rx="7" fill="#e4e9f5" stroke="#9eafd3"/><circle cx="240" cy="73" r="15" fill="#edcd9f"/><path d="m159 133 40-45 28 31 21-23 28 31v14H159z" fill="#9eafd0"/>`,
  },
  'image-lora': {
    badge: '推荐标准档',
    label: '模型训练',
    metaRight: '15–30 张参考图',
    iconId: 'i-image',
    svg: `<g fill="#f7f9fd" stroke="#b5c4dd"><rect x="44" y="38" width="54" height="50" rx="6"/><rect x="108" y="38" width="54" height="50" rx="6"/><rect x="44" y="98" width="54" height="50" rx="6"/><rect x="108" y="98" width="54" height="50" rx="6"/></g><circle cx="62" cy="56" r="6" fill="#eccb9b"/><path d="m50 82 14-16 12 11 10-8 6 13z" fill="#a2b4d4"/><circle cx="126" cy="56" r="6" fill="#b7cae3"/><path d="m114 82 15-14 10 9 11-11 6 16z" fill="#90a8cc"/><rect x="54" y="114" width="34" height="22" rx="4" fill="#d3dff2"/><rect x="118" y="114" width="34" height="22" rx="4" fill="#c7d5ec"/><path d="M174 93h32" stroke="#859bc4" stroke-width="2" stroke-dasharray="3 3"/><rect x="216" y="44" width="102" height="102" rx="10" fill="#eef2fc" stroke="#97aadb"/><path d="M232 126c16-4 28-44 46-48 11-2 17-12 24-18" fill="none" stroke="#667bc2" stroke-width="2.5" stroke-linecap="round"/><circle cx="232" cy="126" r="3" fill="#667bc2"/><circle cx="302" cy="60" r="3.5" fill="#e8be84"/>`,
  },
  'image-tagger': {
    badge: '省钱入门',
    label: '图片理解',
    metaRight: '导出 JSON 清单',
    iconId: 'i-image',
    svg: `<rect x="52" y="38" width="136" height="114" rx="8" fill="#e4eaf7" stroke="#a6b7d9"/><circle cx="92" cy="70" r="13" fill="#efd09f"/><path d="m62 138 38-42 26 28 20-20 32 34z" fill="#95a8cd"/><g fill="#f8fafe" stroke="#b9c8e1"><rect x="206" y="46" width="102" height="24" rx="12"/><rect x="206" y="82" width="84" height="24" rx="12"/><rect x="206" y="118" width="96" height="24" rx="12"/></g><circle cx="221" cy="58" r="4" fill="#829bd0"/><rect x="232" y="55" width="60" height="6" rx="3" fill="#c9d5ea"/><circle cx="221" cy="94" r="4" fill="#8bb7b2"/><rect x="232" y="91" width="44" height="6" rx="3" fill="#c9d5ea"/><circle cx="221" cy="130" r="4" fill="#e3be8e"/><rect x="232" y="127" width="54" height="6" rx="3" fill="#c9d5ea"/>`,
  },
  whisper: {
    badge: '省钱入门',
    label: '语音识别',
    metaRight: '自动时间轴',
    iconId: 'i-audio',
    svg: `<rect x="52" y="34" width="256" height="58" rx="9" fill="#f7f9fc" stroke="#bdced6"/><path d="M74 63h212" stroke="#dce6ea" stroke-width="2"/><path d="M84 63v-12m10 18v-24m10 19v-14m10 22v-30m10 20v-10m10 25v-34m10 18v-14m10 21v-26m10 15v-10m10 23v-30m10 18v-14m10 20v-24m10 16v-12m10 19v-22m10 14v-10m10 18v-20m10 12v-8" stroke="#7ea2b3" stroke-width="3" stroke-linecap="round"/><g fill="#f8fafd" stroke="#c3d0e3"><rect x="52" y="106" width="256" height="22" rx="6"/><rect x="52" y="136" width="210" height="22" rx="6"/></g><rect x="64" y="113" width="38" height="8" rx="4" fill="#9fb6d8"/><rect x="112" y="114" width="160" height="6" rx="3" fill="#d3dceb"/><rect x="64" y="143" width="38" height="8" rx="4" fill="#9bc0bd"/><rect x="112" y="144" width="124" height="6" rx="3" fill="#d3dceb"/>`,
  },
  'voice-clone': {
    badge: '推荐标准档',
    label: '人声克隆',
    metaRight: '支持现场录音',
    iconId: 'i-mic',
    svg: `<rect x="53" y="47" width="254" height="98" rx="12" fill="#f7f9fb" stroke="#bdced4"/><circle cx="84" cy="96" r="19" fill="#d2e3e5"/><path d="m80 87 12 9-12 9z" fill="#7ca3ad"/><path d="${WAVE_BARS}" stroke="#89aebb" stroke-width="3" stroke-linecap="round"/><path d="M77 155h206" stroke="#c0d3d8" stroke-width="3" stroke-linecap="round"/>`,
  },
  'audio-stem': {
    badge: '省钱入门',
    label: '音频分离',
    metaRight: '保留独立音轨',
    iconId: 'i-audio',
    svg: `<rect x="48" y="34" width="264" height="52" rx="9" fill="#f7f9fd" stroke="#b6c6e0"/><rect x="48" y="102" width="264" height="52" rx="9" fill="#f6faf9" stroke="#b3cfd0"/><rect x="62" y="49" width="44" height="22" rx="6" fill="#dfe6f7"/><text x="72" y="63" font-size="9" fill="#5e72a3" font-family="sans-serif">人声</text><path d="M124 60c14-14 22 14 36 0s22-16 36 0 22 14 36 0 22-12 36 0 18 10 28 0" fill="none" stroke="#7b91c4" stroke-width="2.4" stroke-linecap="round"/><rect x="62" y="117" width="44" height="22" rx="6" fill="#d8ecea"/><text x="72" y="131" font-size="9" fill="#528482" font-family="sans-serif">伴奏</text><path d="M124 128c18-8 26 8 44 0s26-10 44 0 26 8 44 0 22-6 40 0" fill="none" stroke="#75a7a6" stroke-width="2.4" stroke-linecap="round"/>`,
  },
  'ai-music': {
    badge: '推荐标准档',
    label: '音乐生成',
    metaRight: '15–30 秒纯音乐',
    iconId: 'i-audio',
    svg: `<g stroke="#c7d3e6" stroke-width="1.2"><path d="M46 62h268M46 84h268M46 106h268M46 128h268"/></g><path d="M46 112c34-36 62 24 98-18s68-30 104 6 44 10 66-20" fill="none" stroke="#8097c9" stroke-width="2.5" stroke-linecap="round"/><circle cx="116" cy="96" r="11" fill="#e9c896"/><circle cx="192" cy="78" r="10" fill="#8ea7d8"/><circle cx="264" cy="108" r="11" fill="#8cb9b5"/><path d="M127 96V50l42-8v46" fill="none" stroke="#6f84b4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  'llm-api': {
    badge: '网页直连',
    label: 'API 接口',
    metaRight: '兼容 OpenAI',
    iconId: 'i-external',
    svg: `<rect x="46" y="40" width="102" height="110" rx="8" fill="#f7f9fd" stroke="#b5c4dd"/><path d="M46 64h102" stroke="#c7d3e6"/><circle cx="60" cy="52" r="3" fill="#9fb2d1"/><circle cx="70" cy="52" r="3" fill="#bcc9e0"/><rect x="60" y="78" width="68" height="7" rx="3.5" fill="#d1dced"/><rect x="60" y="94" width="52" height="7" rx="3.5" fill="#d1dced"/><rect x="60" y="114" width="74" height="18" rx="6" fill="#dfe7f8"/><path d="M148 95h64" stroke="#7c93c4" stroke-width="2" stroke-dasharray="4 3"/><circle cx="180" cy="95" r="12" fill="#fff" stroke="#a8bae0"/><path d="m177 90 6 5-6 5" fill="none" stroke="#677cb3" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="212" y="54" width="102" height="82" rx="9" fill="#eef3fc" stroke="#98abd9"/><rect x="228" y="74" width="70" height="8" rx="4" fill="#8ca2d4"/><rect x="228" y="92" width="54" height="6" rx="3" fill="#c2cfe8"/><rect x="228" y="106" width="64" height="6" rx="3" fill="#c2cfe8"/>`,
  },
  'llm-finetune': {
    badge: '推荐标准档',
    label: '模型微调',
    metaRight: '支持 JSONL 语料',
    iconId: 'i-terminal',
    svg: `<rect x="46" y="34" width="268" height="122" rx="9" fill="#f8fafd" stroke="#b8c7df"/><path d="M74 134V54M74 134h212" stroke="#c3d0e3" stroke-width="1.5"/><path d="M84 64c24 38 56 50 96 56s64 6 98 7" fill="none" stroke="#6d82c5" stroke-width="2.5" stroke-linecap="round"/><path d="M84 64c24 38 56 50 96 56s64 6 98 7v7H84z" fill="#889cd6" fill-opacity=".14"/><circle cx="122" cy="100" r="4" fill="#fff" stroke="#6d82c5" stroke-width="2"/><circle cx="196" cy="121" r="4" fill="#fff" stroke="#6d82c5" stroke-width="2"/><circle cx="272" cy="127" r="4.5" fill="#e6be86"/><rect x="214" y="48" width="80" height="22" rx="6" fill="#edf2fc"/><text x="226" y="62" font-size="8" fill="#5e72a8" font-family="sans-serif">Loss ↓ 0.18</text>`,
  },
  'doc-ocr': {
    badge: '省钱入门',
    label: '文档识别',
    metaRight: '导出 Markdown',
    iconId: 'i-file',
    svg: `<rect x="74" y="24" width="102" height="142" rx="7" fill="#fff" stroke="#b8c6de"/><rect x="184" y="24" width="102" height="142" rx="7" fill="#f4f7fc" stroke="#a5b7da"/><g fill="#d2dced"><rect x="90" y="46" width="66" height="6" rx="3"/><rect x="90" y="60" width="54" height="6" rx="3"/><rect x="90" y="74" width="70" height="6" rx="3"/><rect x="90" y="106" width="60" height="6" rx="3"/><rect x="90" y="120" width="46" height="6" rx="3"/></g><path d="M64 92h122" stroke="#768cc8" stroke-width="2"/><rect x="74" y="84" width="102" height="16" fill="#768cc8" fill-opacity=".14"/><rect x="200" y="46" width="40" height="8" rx="4" fill="#8ca2d4"/><g fill="#c2cfe6"><rect x="200" y="64" width="70" height="6" rx="3"/><rect x="200" y="78" width="62" height="6" rx="3"/><rect x="200" y="92" width="66" height="6" rx="3"/><rect x="200" y="114" width="54" height="6" rx="3"/><rect x="200" y="128" width="44" height="6" rx="3"/></g>`,
  },
  'cuda-sandbox': {
    badge: '省钱入门',
    label: '代码沙盒',
    metaRight: 'GPU 加速执行',
    iconId: 'i-terminal',
    svg: `<rect x="68" y="32" width="224" height="128" rx="8" fill="#f7f9fd" stroke="#b5c4dd"/><path d="M68 57h224" stroke="#c1cde0"/><circle cx="84" cy="45" r="3" fill="#a0b2d0"/><circle cx="95" cy="45" r="3" fill="#b5c3db"/><path d="m90 79 10 9-10 9m21 0h21" fill="none" stroke="#7e94bd" stroke-width="2"/><g fill="#d4deee"><rect x="160" y="76" width="104" height="7" rx="3"/><rect x="160" y="93" width="76" height="7" rx="3"/><rect x="90" y="122" width="174" height="7" rx="3"/></g>`,
  },
  'rvc-train': {
    badge: '推荐标准档',
    label: '音频处理',
    metaRight: '半音高精调整',
    iconId: 'i-audio',
    svg: `<rect x="52" y="38" width="256" height="114" rx="10" fill="#f7fafb" stroke="#b8ced4"/><path d="M74 114c34 0 46-48 82-48s50 32 82 32 34-26 48-26" fill="none" stroke="#c8dbe0" stroke-width="2" stroke-dasharray="4 4"/><path d="M74 100c34 0 46-48 82-48s50 32 82 32 34-26 48-26" fill="none" stroke="#6f9aa8" stroke-width="2.6" stroke-linecap="round"/><circle cx="156" cy="52" r="6" fill="#fff" stroke="#6f9aa8" stroke-width="2.2"/><circle cx="238" cy="84" r="6" fill="#ecc896" stroke="#fff" stroke-width="2"/><rect x="132" y="122" width="96" height="18" rx="9" fill="#e6f1f2"/><text x="152" y="134" font-size="8" fill="#567d87" font-family="sans-serif">+4 半音调整</text>`,
  },
};

export function getRecipeDisplay(id: string): RecipeDisplayMeta {
  return (
    RECIPE_DISPLAY[id] || {
      badge: '推荐标准档',
      label: '云端工具',
      metaRight: '自动运行',
      iconId: 'i-terminal',
      svg: RECIPE_DISPLAY['cuda-sandbox'].svg,
    }
  );
}
