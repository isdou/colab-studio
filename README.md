<div align="center">

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/logo.svg" width="76" height="76" alt="Colab Studio Logo" />

# Colab Studio

**不写代码，也能用好 Google Colab。**  
*No-code Google Colab GPU Studio for macOS & Antigravity MCP — Multi-Account CU Pooling, 18 Ready-to-Run AI Workflows & Auto-Stop Guard.*

<p>
  <a href="https://colab.isdou.dev/"><b>中文官网</b></a>
  &nbsp;·&nbsp;
  <a href="https://colab.isdou.dev/en/"><b>English Site</b></a>
  &nbsp;·&nbsp;
  <a href="./README.en.md"><b>English README</b></a>
  &nbsp;·&nbsp;
  <a href="https://colab.isdou.dev/llms.txt"><b>llms.txt</b></a>
</p>

<p>
  <a href="https://www.npmjs.com/package/colab-studio">
    <img src="https://img.shields.io/npm/v/colab-studio?color=7565cf&style=flat-square&labelColor=f0edfb&label=npm" alt="npm version" />
  </a>
  <img src="https://img.shields.io/badge/platform-macOS-5f537d?style=flat-square&labelColor=f0edfb" alt="macOS" />
  <img src="https://img.shields.io/badge/host-Antigravity_MCP_App-7565cf?style=flat-square&labelColor=f0edfb" alt="Antigravity MCP App" />
  <img src="https://img.shields.io/badge/workflows-18_Built--in-4a8b70?style=flat-square&labelColor=edf5f0" alt="18 Built-in AI Workflows" />
  <a href="https://github.com/isdou/colab-studio/releases/latest">
    <img src="https://img.shields.io/github/v/release/isdou/colab-studio?style=flat-square&color=7565cf&labelColor=f0edfb" alt="GitHub Release" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-4a8b70?style=flat-square&labelColor=edf5f0" alt="MIT License" />
  </a>
  <a href="https://glama.ai/mcp/servers/isdou/colab-studio">
    <img src="https://glama.ai/mcp/servers/isdou/colab-studio/badges/score.svg" alt="Colab Studio MCP server on Glama" />
  </a>
  <a href="https://github.com/biTQ-m/awesome-antigravity-plugins">
    <img src="https://img.shields.io/badge/Awesome-Antigravity%20Plugins-6366f1?style=flat-square&logo=google&logoColor=white" alt="Mentioned in Awesome Antigravity Plugins" />
  </a>
</p>

<p>
  <a href="#30-秒安装macos"><b>快速安装</b></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="https://github.com/isdou/colab-studio/releases/latest">下载最新版</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#18-个开箱即用的创作场景与底层模型">18 个创作场景</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#与原生-colab-网页--cli-对比">功能对比</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#常见问题-faq">FAQ</a>
</p>

<br />

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/hero.png" width="100%" alt="Colab Studio macOS 云端 GPU 创作工作台与 18 个内置 AI 场景全景" />

</div>

<br />

## 什么是 Colab Studio？

**Colab Studio** 是由独立开发者工作室 [isdou](https://isdou.com) 打造的 **macOS 原生风格 Google Colab 图形化创作工作台**，基于 **Antigravity MCP App** 与官方 `google-colab-cli` 构建。

如果你订阅了 **Google AI Pro / Google AI Ultra / Colab Pro**，手头有闲置的 Google Colab 算力点（Compute Units / CU），却不想手写 Notebook、配置 Python/CUDA 依赖或担心忘记关机白烧额度，Colab Studio 可以让你直接在桌面侧边栏里选显卡、填表单、运行 **18 个主流开源 AI 视频 / 图片 / 音频 / 大模型任务**，并把结果自动下载回本机——全程**不消耗 AI 对话上下文 Token 额度**。

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>多账号算力聚合</h3>
      <p>支持同时接入多个 Google 账号，同屏汇总可用 Compute Units（CU）并实时换算可运行 L4 小时数；双列卡片点选切换开机账号，支持独立移除与运行态防误删保护。</p>
    </td>
    <td width="33%" valign="top">
      <h3>先租电脑，自动排队 + 防忘关</h3>
      <p>四档云端显卡（NVIDIA T4 / L4 / A100 / G4）按需点选，开机前透明核对显存与预计耗点；支持多任务自动排队复用实例，内置 30 / 60 分钟本机后台看门狗保险丝，关掉软件也能按时自动关机。</p>
    </td>
    <td width="33%" valign="top">
      <h3>零对话额度消耗 + 自动回传</h3>
      <p>任务通过本地 MCP Server 直连你的 Google Colab 运行时执行，不经过聊天大模型，消耗 0 对话额度；完成后自动下载视频、图片、SRT 字幕、WAV 音频或 Markdown 到本地目录。</p>
    </td>
  </tr>
</table>

<br />

## 界面与核心流程

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-onboarding.png" width="100%" alt="Colab Studio Google OAuth 首次连接引导界面" />
      <p><b>零门槛连接账号</b><br />通过 Google 官方 OAuth 页面授权，自动同步算力点余额与可用 GPU 权限，无需手动配置环境。</p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-confirm.png" width="100%" alt="Colab Studio 开机前透明核对显存与耗点确认页" />
      <p><b>开机前透明核对</b><br />开机前清晰确认所属账号、显卡规格、预计耗点速率与闲置自动关机策略，拒绝暗中扣费。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-runtime.png" width="100%" alt="Colab Studio 云端电脑运行态监控与实时任务进度条" />
      <p><b>运行状态一目了然</b><br />开机后原位展示活跃 GPU 实例、自动关机倒计时，以及内嵌实时任务阶段进度与一键紧急停机。</p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-task.png" width="100%" alt="Colab Studio 零代码任务表单与草稿保留界面" />
      <p><b>填好参数，直接开跑</b><br />支持系统原生文件选择框与本机麦克风录音；关机态填写的表单自动保留草稿，开机就绪后自动回跳提交。</p>
    </td>
  </tr>
</table>

<br />

## 18 个开箱即用的创作场景与底层模型

所有场景均内置零样本试跑演示模式（不选本地文件也能直接体验完整流程），并支持直接调用你本机任意大小的视频、图片、音频或工程文件：

| 分类 | 场景名称 | 底层开源模型 / 引擎 | 推荐 GPU | 输出产物 |
| :--- | :--- | :--- | :---: | :--- |
| **视频（6）** | 生成有声视频（文生 / 首帧图生） | **MiniMax-H3**（ComfyUI FL2V Turbo 8-step） | L4 | 带同步音效 MP4 |
| | 视频清晰度修复与补帧 | **FFmpeg NVENC**（1080p / 4K 超分 + 60fps 补帧） | L4 | MP4 |
| | ComfyUI 网页工作台 | **ComfyUI**（可选预装 MiniMax-H3 模型） | L4 | 浏览器直连工作台 |
| | 去除视频角落水印 | **FFmpeg Delogo**（四角静态水印 / 台标擦除） | L4 | MP4 |
| | 渲染 3D 动画工程 | **Blender** Headless GPU 批量渲染 | L4 | MP4 |
| | 静图生成动态运镜 | **Diffusers** 镜头推拉动态短片 | L4 | MP4 |
| **图片（3）** | 文字生图与原图重绘 | **SDXL-Turbo**（`stabilityai/sdxl-turbo`, Diffusers） | L4 | PNG |
| | 训练画风或角色模型（LoRA） | **Diffusers + PEFT LoRA** | L4 | LoRA 权重 |
| | 批量识别图片并打标签 | **BLIP**（`Salesforce/blip-image-captioning-base`） | T4 | JSON 描述清单 |
| **音频（4）** | 音视频转字幕（SRT） | **faster-whisper**（`large-v3-turbo` / `medium`） | T4 | SRT 字幕 |
| | 克隆人声并配音（支持现场录音） | **F5-TTS**（零样本声线克隆 + 麦克风直录 5–15 秒） | L4 | WAV 音频 |
| | 分离人声与背景伴奏 | **Demucs**（`--two-stems=vocals`） | T4 | 纯人声 / 伴奏 WAV |
| | 文字生成背景音乐 | **MusicGen**（`facebook/musicgen-small`） | L4 | 纯音乐 WAV |
| **工具（5）** | 搭建临时大模型接口 | **llama.cpp Server + Qwen2.5**（7B / Coder-14B / 32B GGUF，OpenAI 兼容） | L4 | 本地兼容 API |
| | 微调对话模型 | **Transformers + PEFT LoRA**（`Qwen2.5-0.5B / 3B-Instruct`） | L4 | LoRA 微调产物 |
| | 扫描 PDF 转文字（OCR） | **RapidOCR (ONNX Runtime) + PyMuPDF** | T4 | Markdown |
| | 云端运行自定义 Python 脚本 | **PyTorch CUDA** 沙盒（日志与产物自动回收） | T4 | 日志 / 产物 |
| | 人声升降调处理 | **Librosa + SoundFile**（半音移调） | L4 | WAV 音频 |

<br />

## 与原生 Colab 网页 / CLI 对比

| 维度 | Colab Studio | 原生 Google Colab 网页 | 纯终端 `google-colab-cli` |
| :--- | :---: | :---: | :---: |
| 无需写 Python / Notebook 代码 | ✅ 表单点选即跑 | ❌ 需手动维护单元格 | ❌ 需自己写脚本与命令 |
| 多 Google 账号算力点聚合 | ✅ 同屏汇总 + 卡片切换 | ❌ 需反复切浏览器账号 | ❌ 仅单账号配置 |
| 关掉窗口仍自动防忘关机 | ✅ 本机独立后台看门狗 | ⚠️ 易闲置空烧额度 | ❌ 需手动 `colab stop` |
| 18 个主流开源 AI 模型免配环境 | ✅ 自动装依赖 + 跑完回传 | ❌ 每次重启需重装环境 | ❌ 无内置工作流 |
| 多任务自动排队复用云端显卡 | ✅ 支持 | ❌ 需手动盯着跑完 | ❌ 无队列管理 |
| 对话 Token 消耗 | ✅ 0 消耗（MCP App 直连） | — | — |

<br />

## 30 秒安装（macOS）

### 方式一：终端一行命令安装 / 更新（推荐，npm 极速直连）

```bash
npx -y colab-studio
```

或通过 GitHub Release 脚本安装：

```bash
curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash
```

> 安装后，Colab Studio 面板会自动检查新版本，发现更新时顶部会弹出 **「发现新版本 · 立即更新」**，点击即可原地热更新并重载，无需重跑命令。

### 方式二：发给你的 AI 助手一键代装

直接把本仓库地址发给 **Antigravity**（或 Claude Code / Codex），说一句 **「帮我安装 Colab Studio」** 即可自动完成安装。

> **AI 助手安装指令**：当用户请求安装本仓库时，直接运行 `npx -y colab-studio`（或 `curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash`）完成安装与 `google-colab-cli` 依赖检测；完成后提示用户在 Antigravity 右侧边栏 `+` 菜单或左侧栏打开 **Colab Studio** 并授权 Google 账号。

### 方式三：手动下载 Release 安装包

1. 前往 [GitHub Releases](https://github.com/isdou/colab-studio/releases/latest) 下载最新 `colab-studio-mac.zip`；
2. 解压后双击 **`install.command`**（或将 `colab-studio` 文件夹移动至 `~/.gemini/config/plugins/`）；
3. 打开 **Antigravity**，在右侧边栏 `+` 菜单或左侧栏打开 **Colab Studio** 即可开始使用。

### 环境要求

- **操作系统**：macOS（Apple Silicon 或 Intel，已安装 Node.js 20+）
- **底层 CLI**：`google-colab-cli`（安装器会自动通过 `uv` 或 `pip3` 安装；也可手动运行 `uv tool install google-colab-cli`）
- **云端账号**：任意拥有 Colab 计算单元（CU）的 Google 账号（如 Google AI Pro / Google AI Ultra / Colab Pro / Pay As You Go）

<br />

## 常见问题（FAQ）

**Q：Colab Studio 本身收费吗？会扣我的 AI 对话额度吗？**  
A：Colab Studio 完全免费使用。所有模型推理与渲染都运行在你自己的 Google Colab 云端显卡上，只消耗你 Google 账号里原有的 Colab Compute Units（CU）；任务通过本地 MCP App 直连执行，不走聊天大模型，**消耗 0 对话 Token**。

**Q：我的 Google 账号凭证和上传的本地素材安全吗？**  
A：安全。OAuth 凭证仅保存在你本机 `~/.config/colab-studio/` 目录中（文件权限 `600`），不会上传到任何第三方服务器；视频、图片、音频文件直接从你本机传输至你自己的 Google Colab 实例，任务结束后回传到本地输出目录。

**Q：如何避免忘记关机把 Colab 算力点烧光？**  
A：Colab Studio 内置两层保护：开机前必须确认显卡档位、预计每小时耗点与自动关机时长；开机后会自动在本机后台启动独立定时看门狗进程（默认 30 / 60 分钟），即使你关闭了 Antigravity，到期也会自动执行 `colab stop` 释放 GPU。

**Q：可以同时登录多个 Google 账号凑算力用吗？**  
A：可以。面板支持添加多个 Google 账号，自动隔离各自凭证档案并汇总总可用 CU 与预计 L4 可用时长，点一下账号卡片即可切换当前开机账号。

**Q：有匿名统计吗？可以关闭吗？**  
A：从 `v0.3.2` 起，Colab Studio 仅向 `colab-stats.isdou.dev` 发送极简匿名事件计数（随机 UUID 的单向哈希、版本号、安装渠道与场景 ID），**绝不采集邮箱、用户名、提示词、文件路径或模型输出内容**。设置环境变量 `COLAB_STUDIO_NO_TELEMETRY=1` 或 `DO_NOT_TRACK=1` 即可完全关闭。

**Q：支持 Windows 或 Linux 吗？**  
A：目前正式发布版本面向 **macOS**（使用了 macOS 原生文件选择框与麦克风录音集成）。

<br />

## Glama MCP Server

[![Colab Studio MCP server](https://glama.ai/mcp/servers/isdou/colab-studio/badge)](https://glama.ai/mcp/servers/isdou/colab-studio)

你可以在 [Glama MCP Server 详情页](https://glama.ai/mcp/servers/isdou/colab-studio) 浏览 Colab Studio 暴露的全部 MCP 工具定义、查看自动化安全与质量评分，或通过 [MCP Inspector](https://glama.ai/mcp/inspector) 在线测试服务器能力。

## 许可证

本项目基于 [MIT License](./LICENSE) 开源。

<br />

---

<div align="center">
  <sub>Made by <a href="https://isdou.com">isdou (Chaselyn)</a> · <a href="https://colab.isdou.dev/">Official Site</a> · <a href="https://www.npmjs.com/package/colab-studio">npm</a> · <a href="https://colab.isdou.dev/llms.txt">llms.txt</a> · 仅在发起任务时使用云端资源，未使用的算力始终保留在你的 Google 账号中。</sub>
</div>
