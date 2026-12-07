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

echo ""
echo "✅ Colab Studio 安装完成！"
echo "打开 Antigravity → 右侧边栏「+」或左侧栏找到「Colab Studio」即可使用。"
