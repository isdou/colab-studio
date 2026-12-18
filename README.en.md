<div align="center">

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/logo.svg" width="76" height="76" alt="Colab Studio Logo" />

# Colab Studio

**Use Google Colab GPUs without writing a single line of code.**  
A visual macOS & Antigravity MCP App studio for Google Colab — multi-account Compute Units (CU) pooling, 18 ready-to-run open-source AI workflows, automatic local file sync, and an auto-stop watchdog guard.

<p>
  <a href="https://colab.isdou.dev/en/"><b>Official Site (EN)</b></a>
  &nbsp;·&nbsp;
  <a href="https://colab.isdou.dev/"><b>中文官网</b></a>
  &nbsp;·&nbsp;
  <a href="./README.md"><b>中文 README</b></a>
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

<br />

<img src="https://raw.githubusercontent.com/isdou/colab-studio/main/docs/hero.png" width="100%" alt="Colab Studio macOS cloud GPU workspace and 18 built-in AI workflows" />

</div>

<br />

## What is Colab Studio?

**Colab Studio** is a free macOS **Antigravity MCP App plugin** built by [isdou](https://isdou.com) on top of Google's official `google-colab-cli`. It turns idle **Google AI Pro, Google AI Ultra, or Colab Pro Compute Units (CU)** into a one-click visual GPU studio — no Jupyter notebooks, no manual Python/CUDA setup, and **zero LLM chat token consumption**.

- **Multi-Account CU Pooling**: Connect multiple Google accounts, view combined Compute Units and estimated NVIDIA L4 hours in one place, and switch active accounts in one click.
- **Rent-First GPU & Auto-Queue**: Pick between **T4, L4, A100, and G4** GPUs with upfront burn-rate preview; queue multiple jobs to reuse a warm runtime automatically.
- **Local Auto-Stop Guard**: Independent macOS background watchdog (30 / 60 min default) automatically runs `colab stop` even if Antigravity is closed, preventing accidental credit burn.
- **Zero Chat Token Usage**: Jobs run via a local MCP server straight against your Google Colab runtime and download finished videos, images, SRT subtitles, WAV audio, or Markdown directly to your Mac.

## 18 Built-In AI Workflows

Every workflow supports zero-config demo runs as well as local files of any size via native macOS file pickers and built-in microphone recording:

| Category | Workflow | Powered By | Default GPU | Output |
| :--- | :--- | :--- | :---: | :--- |
| **Video (6)** | Synchronized Audio-Video Generation (T2V / I2V) | **MiniMax-H3** (ComfyUI FL2V Turbo 8-step) | L4 | MP4 with audio |
| | Video Upscaling & 60fps Interpolation | **FFmpeg NVENC** (1080p / 4K + 60fps) | L4 | MP4 |
| | ComfyUI Web Workbench | **ComfyUI** (optional MiniMax-H3 preset) | L4 | Browser UI |
| | Corner Watermark Removal | **FFmpeg Delogo** | L4 | MP4 |
| | 3D Scene Rendering | **Blender** Headless GPU | L4 | MP4 |
| | Still Image Camera Motion | **Diffusers** image-to-motion | L4 | MP4 |
| **Image (3)** | Text-to-Image & Image-to-Image | **SDXL-Turbo** (`stabilityai/sdxl-turbo`) | L4 | PNG |
| | Style / Character LoRA Training | **Diffusers + PEFT LoRA** | L4 | LoRA weights |
| | Batch Image Captioning & Tagging | **BLIP** (`Salesforce/blip-image-captioning-base`) | T4 | JSON manifest |
| **Audio (4)** | Speech-to-Subtitle Transcription | **faster-whisper** (`large-v3-turbo` / `medium`) | T4 | SRT subtitles |
| | Zero-Shot Voice Cloning (with Mic Recording) | **F5-TTS** | L4 | WAV audio |
| | Vocal & Accompaniment Stem Separation | **Demucs** (`--two-stems=vocals`) | T4 | WAV stems |
| | Text-to-Background Music | **MusicGen** (`facebook/musicgen-small`) | L4 | WAV music |
| **Tools (5)** | Temporary OpenAI-Compatible LLM API | **llama.cpp Server + Qwen2.5** (7B / Coder-14B / 32B GGUF) | L4 | Local API endpoint |
| | Conversational Model Fine-Tuning | **Transformers + PEFT LoRA** (`Qwen2.5-0.5B / 3B`) | L4 | LoRA adapter |
| | Scanned PDF / Image OCR | **RapidOCR (ONNX Runtime) + PyMuPDF** | T4 | Markdown |
| | Cloud PyTorch / CUDA Script Sandbox | **PyTorch CUDA** | T4 | Logs & artifacts |
| | Vocal Pitch Shifting | **Librosa + SoundFile** | L4 | WAV audio |

## Quick Install (macOS)

Install or update in one command via npm:

```bash
npx -y colab-studio
```

Or via the GitHub Release installer script:

```bash
curl -fsSL https://raw.githubusercontent.com/isdou/colab-studio/main/install.sh | bash
```

Requirements: **macOS** (Apple Silicon or Intel), **Node.js 20+**, `google-colab-cli` (auto-installed via `uv` or `pip3`), and a Google account with Colab Compute Units.

After installing, open **Antigravity** → side pane `+` menu or sidebar → **Colab Studio**. Future releases support one-click in-app hot updates.

## Privacy & Anonymous Telemetry

- Google OAuth tokens stay strictly on your Mac inside `~/.config/colab-studio/` (`chmod 600`) and are never sent to any third-party server.
- Media files transfer directly between your Mac and your own Google Colab runtime.
- Starting in `v0.3.2`, minimal anonymous event counts (one-way hashed random UUID, version, install channel, and workflow ID — never emails, prompts, or file paths) are sent to `colab-stats.isdou.dev`. Set `COLAB_STUDIO_NO_TELEMETRY=1` or `DO_NOT_TRACK=1` to opt out completely.

## FAQ

- **Does Colab Studio cost extra or spend AI chat tokens?** No. Colab Studio is free and runs tasks directly through your own Google Colab Compute Units with zero LLM chat token usage.
- **How does Colab Studio prevent burning Colab credits by accident?** Before booting a GPU, you confirm account, GPU tier, burn rate, and auto-stop timeout. An independent macOS background watchdog calls `colab stop` on schedule even if you quit Antigravity.
- **Can I pool Compute Units across multiple Google accounts?** Yes. Add multiple Google accounts to view total CU, estimated L4 runtime hours, and switch the active compute account in one click.

## Glama MCP Server

[![Colab Studio MCP server](https://glama.ai/mcp/servers/isdou/colab-studio/badge)](https://glama.ai/mcp/servers/isdou/colab-studio)

Visit the [Glama MCP server listing](https://glama.ai/mcp/servers/isdou/colab-studio) to browse Colab Studio's tools, inspect its quality and security scores, or test the server online with [MCP Inspector](https://glama.ai/mcp/inspector).

## License

Released under the [MIT License](./LICENSE).

---

<div align="center">
  <sub>Made by <a href="https://isdou.com">isdou (Chaselyn)</a> · <a href="https://colab.isdou.dev/en/">Official Site</a> · <a href="https://www.npmjs.com/package/colab-studio">npm</a> · <a href="https://github.com/isdou/colab-studio/releases">Releases</a></sub>
</div>
