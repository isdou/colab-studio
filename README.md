<div align="center">

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/logo.svg" width="76" height="76" alt="Colab Studio Logo" />

# Colab Studio

**不写代码，也能用好 Google Colab。**

专为 **Antigravity** 打造的云端创作工作台 · 多账号算力聚合 · 18 个开箱即用场景 · 全程零对话额度消耗

<p>
  <a href="https://www.npmjs.com/package/colab-studio">
    <img src="https://img.shields.io/badge/npm-v0.3.0-7565cf?style=flat-square&labelColor=f0edfb" alt="npm v0.3.0" />
  </a>
  <img src="https://img.shields.io/badge/platform-macOS-5f537d?style=flat-square&labelColor=f0edfb" alt="macOS" />
  <img src="https://img.shields.io/badge/host-Antigravity_Plugin-7565cf?style=flat-square&labelColor=f0edfb" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/scenes-18_内置创作工具-4a8b70?style=flat-square&labelColor=edf5f0" alt="18 Scenarios" />
</p>

<p>
  <a href="#30-秒安装macos"><b>快速安装</b></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="https://github.com/isdou/colab-studio/releases/latest">下载最新版</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#界面与核心流程">界面预览</a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#18-个开箱即用的创作场景">创作场景</a>
</p>

<br />

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/hero.png" width="100%" alt="Colab Studio 工作台与创作场景全景" />

</div>

<br />

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>多账号算力聚合</h3>
      <p>支持同时接入多个 Google 账号，同屏汇总可用算力点并实时换算可用时长；双列卡片点选切换开机账号，支持独立移除与运行态拦截保护。</p>
    </td>
    <td width="33%" valign="top">
      <h3>先租电脑，自动排队</h3>
      <p>四档显卡（T4 / L4 / A100 / G4）按需点选，支持多任务自动接力连跑；内置 30 / 60 分钟闲置自动关机保险丝，运行中关机自动触发二次确认。</p>
    </td>
    <td width="33%" valign="top">
      <h3>零对话额度消耗</h3>
      <p>基于 Antigravity MCP App 直连执行，全程在你的 Google Colab 云端运行，不消耗对话上下文额度；作品完成后自动回传至本地文件管理。</p>
    </td>
  </tr>
</table>

<br />

## 界面与核心流程

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-onboarding.png" width="100%" alt="Google OAuth 首次连接引导" />
      <p><b>零门槛连接账号</b><br />通过 Google 官方页面授权，自动同步算力与可用配置，无需手动搭建环境。</p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-confirm.png" width="100%" alt="准备开始创作确认页" />
      <p><b>开机前透明核对</b><br />清晰确认开机账号、显存规格、预计耗点与闲置自动关机策略，拒绝暗中扣费。</p>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-runtime.png" width="100%" alt="云端电脑运行态与内嵌任务进度" />
      <p><b>运行状态一目了然</b><br />云端电脑开机后原位展示显卡负载、自动关机倒计时，以及内嵌实时任务进度条。</p>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/preview-task.png" width="100%" alt="任务表单与草稿保留流程" />
      <p><b>填好参数，直接开跑</b><br />关机态填写的需求会自动保留草稿，开机就绪后自动回跳表单继续提交。</p>
    </td>
  </tr>
</table>

<br />

## 18 个开箱即用的创作场景

| 分类 | 内置工具 |
| :--- | :--- |
| **视频（6）** | 生成有声视频（支持首帧参考图） · 视频清晰度修复与补帧 · 去除视频角落水印 · 静图生成动态运镜 · 渲染 3D 动画工程（Blender） · ComfyUI 网页工作台 |
| **图片（3）** | 文字生图与原图重绘（支持参考图） · 训练画风或角色模型（LoRA） · 批量识别图片并打标签 |
| **音频（4）** | 音视频转字幕（SRT） · 克隆人声并配音（支持现场麦克风录音） · 分离人声与背景伴奏 · 文字生成背景音乐 |
| **工具（5）** | 搭建临时大模型接口（OpenAI 兼容） · 微调对话模型 · 扫描 PDF 转文字（OCR） · 云端运行自定义 Python 脚本 · 人声升降调处理 |

<br />

## 30 秒安装（macOS）

### 方式一：发给你的 AI 助手（推荐）

直接把本仓库地址发给 **Antigravity**（或 Claude Code / Codex），说一句 **「帮我安装 Colab Studio」** 即可自动完成安装。

> **AI 助手安装指令**：当用户请求安装本仓库时，直接运行下方一行脚本即可完成下载、安装与 CLI 依赖检测；完成后提示用户在 Antigravity 右侧边栏 `+` 菜单或左侧栏打开 **Colab Studio** 并授权 Google 账号。

### 方式二：终端一行命令安装 / 更新（支持 npm 极速直连）

```bash
npx -y colab-studio
```

或通过 GitHub Release 脚本安装：

```bash
curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash
```

> 安装后，Colab Studio 面板会自动检测新版本，发现更新时顶部会弹出 **「发现新版本 · 立即更新」**，点击即可原地热更新，无需重跑命令。

### 方式三：手动下载 Release 安装包

1. 前往 [Releases](https://github.com/isdou/colab-studio/releases/latest) 下载最新 `colab-studio-mac.zip`；
2. 解压后双击 **`install.command`**（或将 `colab-studio` 文件夹移动至 `~/.gemini/config/plugins/`）；
3. 打开 **Antigravity**，在右侧边栏 `+` 菜单或左侧栏打开 **Colab Studio** 即可开始使用。

---

### 环境要求

- **系统**：macOS（已安装 Node.js 20+）
- **依赖**：`google-colab-cli`（安装脚本会优先通过 `uv` 或 `pip3` 自动安装；也可手动执行 `uv tool install google-colab-cli`）
- **账号**：拥有 Colab 算力点的 Google 账号（Google AI Pro / Ultra / Colab Pro）

<br />

<div align="center">
  <sub>Made by <a href="https://isdou.com">isdou</a> · 仅在发起任务时使用云端资源，未使用的算力始终保留在你的 Google 账号中。</sub>
</div>
