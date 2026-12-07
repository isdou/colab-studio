#!/usr/bin/env bash
set -euo pipefail

REPO="${COLAB_STUDIO_REPO:-isdou/colab-studio}"
ASSET="colab-studio-mac.zip"
DOWNLOAD_URL="https://github.com/${REPO}/releases/latest/download/${ASSET}"
TARGET_DIR="${HOME}/.gemini/config/plugins/colab-studio"
TMP_DIR="$(mktemp -d)"

cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

echo ">>> 正在下载 Colab Studio 最新版本 (${REPO}) ..."
curl -fsSL "${DOWNLOAD_URL}" -o "${TMP_DIR}/${ASSET}"

echo ">>> 正在解压并安装到 ${TARGET_DIR} ..."
unzip -qo "${TMP_DIR}/${ASSET}" -d "${TMP_DIR}"
mkdir -p "${HOME}/.gemini/config/plugins"
rm -rf "${TARGET_DIR}"
mv "${TMP_DIR}/colab-studio" "${TARGET_DIR}"
chmod +x "${TARGET_DIR}/scripts/run-mcp.sh"

export PATH="/opt/homebrew/bin:/usr/local/bin:${HOME}/.local/bin:${PATH}"
if ! command -v colab >/dev/null 2>&1; then
  echo ">>> 未检测到 google-colab-cli，正在自动安装 ..."
  if command -v uv >/dev/null 2>&1; then
    uv tool install google-colab-cli
  elif command -v pip3 >/dev/null 2>&1; then
    pip3 install --user google-colab-cli
  else
    echo "⚠️ 未找到 uv 或 pip3，请手动执行：uv tool install google-colab-cli"
  fi
fi

# 若之前已运行旧版 MCP 进程，自动触发热重载（或清理旧进程以便下次打开即用新版）
REFRESHED=0
if [[ -n "${ANTIGRAVITY_CSRF_TOKEN:-}" ]]; then
  LS_ADDR="${ANTIGRAVITY_LS_ADDRESS:-localhost:5387}"
  if curl -sf -H "Content-Type: application/json" \
    -H "x-codeium-csrf-token: ${ANTIGRAVITY_CSRF_TOKEN}" \
    -d '{"serverName": "colab-studio_colab-studio"}' \
    "http://${LS_ADDR}/exa.language_server_pb.LanguageServerService/RefreshMcpServers" >/dev/null 2>&1; then
    REFRESHED=1
    echo ">>> 已自动热重载 Colab Studio MCP 服务。"
  fi
fi
if [[ "${REFRESHED}" != "1" ]]; then
  pkill -f "plugins/colab-studio/dist/server.mjs" >/dev/null 2>&1 || true
fi

echo ""
echo "✅ Colab Studio 安装 / 更新完成！"
echo "打开 Antigravity → 右侧边栏「+」或左侧栏找到「Colab Studio」即可使用（若面板已打开请关闭重开一次）。"
