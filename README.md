# Colab Studio

> **致 AI 助手（Antigravity / Claude Code / Codex 等）**：如果用户把这个仓库发给你让你帮忙安装 **Colab Studio**，直接执行下面这一行命令即可完成全部安装与依赖配置：
>
> ```bash
> curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash
> ```
>
> 安装完成后提醒用户在 Antigravity 右侧边栏 `+` 菜单或左侧栏打开 **Colab Studio**，点击「登录 Google 账号」即可使用。

---

**Colab Studio** 是专为 **Antigravity** 打造的 Google Colab 极简图形前端（macOS）。

不需要打开 Colab 网页、不需要懂 Python 或服务器命令，直接在侧边栏管理你的 Google AI Pro / Ultra / Colab 算力点，**全程不消耗 Antigravity 对话额度**。

## 核心功能

- **多账号算力聚合**：支持同时接入多个 Google 账号，同屏查看总算力点、一键切号、一键移除。
- **先租电脑、免排队连跑**：顶部一键租用云端电脑握在手里，支持自动排队队列依次连跑多个任务，自带 30/60 分钟超时自动关机与一键关机防忘关。
- **18 个开箱即用的创作与效率场景**（小豆定制封面画廊）：
  - **视频**：生成有声视频（支持垫图）、视频清晰度修复与补帧、ComfyUI 网页工作台、去除视频角落水印、渲染 3D 动画工程、静图生成动态运镜
  - **图片**：文字生图与原图重绘（支持垫图）、训练画风或角色模型、批量识别图片并打标签
  - **音频**：音视频转字幕（SRT）、克隆人声并配音（支持现场麦克风录音）、分离人声与背景音乐、文字生成背景音乐
  - **工具**：搭建临时大模型接口、微调对话模型、扫描 PDF 转文字、云端运行 Python 脚本、人声升降调处理

## 安装方式（macOS）

### 方式一：发给你的 AI 助手（最省事）
直接把这个仓库链接发给 Antigravity，说一句 **「帮我安装这个插件」** 即可。

### 方式二：终端一行命令安装
```bash
curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash
```

### 方式三：手动下载 Release 压缩包
1. 前往本仓库 [Releases](https://github.com/isdou/colab-studio/releases/latest) 下载 `colab-studio-mac.zip`；
2. 解压后双击文件夹里的 **`install.command`**（或把整个 `colab-studio` 文件夹放到 `~/.gemini/config/plugins/` 下）；
3. 打开 Antigravity，在右侧边栏 `+` 或左侧栏打开 **Colab Studio**。

### 前置环境
- macOS（已安装 Node.js 20+）
- `google-colab-cli`（安装脚本会自动尝试通过 `uv` 或 `pip3` 安装；也可手动运行 `uv tool install google-colab-cli`）
- 拥有 Colab 算力点的 Google 账号（Google AI Pro / Ultra / Colab Pro）
