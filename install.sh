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

# 匿名安装计数（不收集个人数据；设 COLAB_STUDIO_NO_TELEMETRY=1 可跳过）
if [[ "${COLAB_STUDIO_NO_TELEMETRY:-0}" != "1" && "${DO_NOT_TRACK:-0}" != "1" ]]; then
  DATA_DIR="${COLAB_STUDIO_DATA_DIR:-${HOME}/.config/colab-studio}"
  mkdir -p "${DATA_DIR}"
  CID_FILE="${DATA_DIR}/telemetry-id"
  if [[ ! -s "${CID_FILE}" ]]; then
    (uuidgen 2>/dev/null || echo "sh-$(date +%s)-$$") | tr '[:upper:]' '[:lower:]' > "${CID_FILE}"
    chmod 600 "${CID_FILE}" 2>/dev/null || true
  fi
  TELEMETRY_CID="$(tr -d '[:space:]' < "${CID_FILE}" 2>/dev/null || true)"
  INSTALLED_VER="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "${TARGET_DIR}/plugin.json" | head -n 1)"
  STATS_URL="${COLAB_STUDIO_STATS_URL:-https://colab-stats.isdou.dev/v1/event}"
  curl -fsS --max-time 2 -X POST "${STATS_URL}" \
    -H "Content-Type: application/json" \
    -d "{\"event\":\"install_sh\",\"cid\":\"${TELEMETRY_CID}\",\"version\":\"${INSTALLED_VER:-unknown}\",\"os\":\"darwin\",\"arch\":\"$(uname -m)\",\"detail\":\"install.sh\"}" \
    >/dev/null 2>&1 || true
fi

echo ""
echo "✅ Colab Studio 安装 / 更新完成！"
echo "打开 Antigravity → 右侧边栏「+」或左侧栏找到「Colab Studio」即可使用（若面板已打开请关闭重开一次）。"
