---
name: colab-studio
description: 使用 Google Colab 算力额度执行多模态与 AI 任务的极简代驾技能：打开 Colab Studio 侧边栏面板、查询 CU 余额与可用显卡权限、防烧钱自动开关机，内置视频/图像/音频/大模型四大类共 8 个主配方及全套扩展配方库。
---

# Colab Studio — 全场景配方与代驾规范

本技能与 `colab-studio` MCP Server 配合使用，让用户无需打开 Colab 网页、无需记忆运维命令，即可安全高效地消耗 Google AI Pro / Ultra / Colab Pro 赠送的计算单元（CU）。

## 标准执行闭环

1. **查状态与面板同步**：先调用 `get_colab_status`（或 `open_colab_studio` 刷新侧边栏）确认登录态、CU 余额、可用显卡（`eligibleGpus`）与活跃实例。
2. **明确输入再开机**：只问最少的必要信息（素材路径、提示词或目标规格），不要抛出冗长配置表。
3. **按需选卡 + 挂保险丝**：
   - 使用独立会话名 `-s <task-name>` 避免多任务互相覆盖；
   - 开机后立即调用 `set_auto_stop_guard`（默认 60 分钟，长任务 120 分钟）；
   - 开机后先跑 `nvidia-smi` 验证卡型与显存。
4. **先试跑、后全量**：视频/渲染/超分等耗时任务先跑 1 帧或短样片确认效果再跑全量。
5. **回传产物并立刻关机**：
   - 将成片下载到用户指定目录，或默认保存到当前工作区 `outputs/` 目录（面板「最近产物」自动列出）；
   - 立即调用 `stop_colab_session` 释放实例，并再次调用 `open_colab_studio` 更新侧边栏状态。

---

## 抢卡与省钱策略

- **选卡优先级**：轻活选 `T4`（15GB，≈1.24 CU/h，秒出）；重活主力选 `L4`（24GB，≈2.33 CU/h，常比 T4 总花费更低）；大显存任务经用户确认后申请 `A100`（40/80GB）、`G4`（96GB）或 `H100`（80GB）。
- **遇 503 轮询**：使用 `COLAB_CLI_ASSIGN_RETRIES=0 colab new --gpu L4 -s <session>`，失败后每 30 秒重试，最多 10～15 轮。
- **T4 硬性避坑**：在 T4 上严禁开启 `bfloat16`（软件模拟慢 8～10 倍），必须强制走 `float16`。

---

## 八大面板主配方（4 大类 × 每类 2 个）

### 一、视频创作与后期

#### 1. AI 有声短片（MiniMax-H3 / Wan2.2 · `L4 / A100`）
- 克隆 ComfyUI，使用 `aria2c` 多线程直下 `Comfy-Org/MiniMax-H3` 权重（下载清单写死目标文件名，防 HF 重定向乱码）。
- L4 启动加 `--lowvram`，先跑 2～5 秒 / 480p 试样，确认后再跑正片（8 步 Turbo LoRA）；同一台机器可连抽多条免重下权重。

#### 2. 视频超分与补帧修复（Real-ESRGAN + RIFE · `L4`）
- 适用于非 Flow 原片（剪映/即梦/可灵/老素材）升 1080p/4K 或 60fps 补帧。
- 精简脚本加载 `realesr-general-x4v3`（降噪 0.5），经 `ffmpeg` 管道直送 `h264_nvenc` 硬编，避免中间帧爆盘；720p 升 4 倍时单批处理 1 帧防 L4 OOM；有人脸勿从 360p 起步。

---

### 二、图像与视觉创作

#### 3. 2K 生图与多图修图（Qwen-Image / FLUX.1 · `L4 / A100`）
- 批量生成高质感中英文排版海报、App 宣传图或自然语言指令修图。
- 优先使用 `diffusers` / 量化权重加速抽卡，所有成图自动回传本地 `outputs/` 供侧边栏预览。

#### 4. ComfyUI 本地加密画布（`L4 / A100 / G4`）
- 启动 ComfyUI + ComfyUI-Manager（可选挂载 Google Drive 持久化 `models/` 与 `workflows/`）。
- **优先走本地加密 SSH 隧道**（`colab ssh` 将远端 `8188` 映射至 `127.0.0.1:8188`），不暴露无鉴权公网 URL，避免 WebSocket 黑屏与算力被蹭。

---

### 三、音频与字幕

#### 5. 批量转字幕（Faster-Whisper `large-v3-turbo` · `T4`）
- `pip install -q faster-whisper`，强制 `compute_type="float16"`；约 10 倍速批量转写长视频/播客并导出标准 `.srt` 回传。

#### 6. 零样本声音克隆与配音（Fish Speech / CosyVoice · `T4 / L4`）
- 上传 10～30 秒参考干声与配音文稿，批量合成高拟真口播/播客音轨（`.wav`/`.mp3`）并回传本地。

---

### 四、大模型与开发算力

#### 7. 临时大模型 API 网关（`llama.cpp` / `vLLM` · `G4 / A100`，需先确认）
- 开机前明确告知费率并征得用户同意；拉起兼容 OpenAI (`/v1/chat/completions`) 或 Anthropic (`/v1/messages`) 协议的推理服务，配置随机 Bearer API Key 鉴权并强制挂上防忘关保险丝。

#### 8. PDF / 文档高精度 OCR（MinerU / DeepSeek-OCR · `T4 / L4`）
- 批量把扫描版 PDF、财报、论文、截图高保真转为带表格与 LaTeX 公式的 Markdown 文件并回传本地。

---

## 扩展配方库（对话直接触发，不占侧边栏）

用户通过对话直接提以下需求时，同样按上述防烧钱闭环自动执行：
- **视频抠像 / 去水印 / 擦路人**：`SAM2 + ProPainter`（`L4`）
- **Blender 云端快速渲染**：无界面 Blender 脚本渲染 3D 镜头毛坯，可衔接 v2v 重绘（`L4 / A100`，勿用 T4）
- **爆款视频二创 / 关键帧桥接**：三张关键帧 + MiniMax-H3 首尾帧桥接（`L4 / A100`）
- **角色 / 画风 LoRA 训练**：Kohya / Flux LoRA（`L4 / A100`）
- **批量图库自动打标分类**：视觉模型批量生成描述与标签（`T4 / L4`）
- **人声伴奏分离 / 播客降噪**：`Demucs` / UVR（`T4`）
- **AI 音乐生成**：`ACE-Step` 生成无版权短视频 BGM（`L4`）
- **大模型 LoRA 微调**：`Unsloth` 微调 8B～32B 模型（`L4 / A100 / H100`，需确认）
- **云端重型 PyTorch / CUDA 脚本沙盒**：一键上传运行并拉回产物
