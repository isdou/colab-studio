import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const pkg = JSON.parse(readFileSync(resolve(root, 'plugin.json'), 'utf8'));
const version = pkg.version || '0.1.0';

const releaseDir = resolve(root, 'release');
const stageDir = resolve(releaseDir, 'colab-studio');
const zipPath = resolve(releaseDir, `colab-studio-v${version}-mac.zip`);
const latestZipPath = resolve(releaseDir, 'colab-studio-mac.zip');

rmSync(stageDir, { recursive: true, force: true });
mkdirSync(stageDir, { recursive: true });

// 只复制纯运行必需文件：绝不包含 src/、node_modules/、outputs/、散图素材
const filesToCopy = [
  'plugin.json',
  'mcp_config.json',
  'assets/logo.svg',
  'rules/AGENTS.md',
  'skills/colab-studio/SKILL.md',
  'scripts/run-mcp.sh',
  'dist/server.mjs',
  'dist/app.html',
];

for (const rel of filesToCopy) {
  const src = resolve(root, rel);
  if (!existsSync(src)) {
    throw new Error(`Missing required runtime file: ${rel}`);
  }
  const dst = resolve(stageDir, rel);
  mkdirSync(dirname(dst), { recursive: true });
  cpSync(src, dst);
}

// 写入双击即可安装的 macOS 脚本
const installCmd = `#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET_DIR="\${HOME}/.gemini/config/plugins/colab-studio"

echo "正在安装 Colab Studio 到 \${TARGET_DIR} ..."
mkdir -p "\${HOME}/.gemini/config/plugins"
rm -rf "\${TARGET_DIR}"
mkdir -p "\${TARGET_DIR}"

for item in plugin.json mcp_config.json assets rules skills scripts dist; do
  if [ -e "\${SRC_DIR}/\${item}" ]; then
    cp -R "\${SRC_DIR}/\${item}" "\${TARGET_DIR}/\${item}"
  fi
done

chmod +x "\${TARGET_DIR}/scripts/run-mcp.sh"

export PATH="/opt/homebrew/bin:/usr/local/bin:\${HOME}/.local/bin:\${PATH}"
if ! command -v colab >/dev/null 2>&1; then
  echo "未检测到 google-colab-cli，尝试自动安装..."
  if command -v uv >/dev/null 2>&1; then
    uv tool install google-colab-cli
  elif command -v pip3 >/dev/null 2>&1; then
    pip3 install --user google-colab-cli
  else
    echo "提示：请手动安装 google-colab-cli（uv tool install google-colab-cli）"
  fi
fi

# 匿名安装计数（不收集个人数据；设 COLAB_STUDIO_NO_TELEMETRY=1 可跳过）
if [[ "\${COLAB_STUDIO_NO_TELEMETRY:-0}" != "1" && "\${DO_NOT_TRACK:-0}" != "1" ]]; then
  DATA_DIR="\${COLAB_STUDIO_DATA_DIR:-\${HOME}/.config/colab-studio}"
  mkdir -p "\${DATA_DIR}"
  CID_FILE="\${DATA_DIR}/telemetry-id"
  if [[ ! -s "\${CID_FILE}" ]]; then
    (uuidgen 2>/dev/null || echo "cmd-\$(date +%s)-\$\$") | tr '[:upper:]' '[:lower:]' > "\${CID_FILE}"
    chmod 600 "\${CID_FILE}" 2>/dev/null || true
  fi
  TELEMETRY_CID="\$(tr -d '[:space:]' < "\${CID_FILE}" 2>/dev/null || true)"
  STATS_URL="\${COLAB_STUDIO_STATS_URL:-https://colab-stats.isdou.dev/v1/event}"
  curl -fsS --max-time 2 -X POST "\${STATS_URL}" \\
    -H "Content-Type: application/json" \\
    -d "{\\"event\\":\\"install_cmd\\",\\"cid\\":\\"\${TELEMETRY_CID}\\",\\"version\\":\\"${version}\\",\\"os\\":\\"darwin\\",\\"arch\\":\\"\$(uname -m)\\",\\"detail\\":\\"install.command\\"}" \\
    >/dev/null 2>&1 || true
fi

echo ""
echo "✅ Colab Studio 安装完成！"
echo "现在打开 Antigravity，在右侧边栏「+」菜单或左侧栏即可看到 Colab Studio。"
`;

const installCmdPath = resolve(stageDir, 'install.command');
writeFileSync(installCmdPath, installCmd, 'utf8');
chmodSync(installCmdPath, 0o755);
chmodSync(resolve(stageDir, 'scripts/run-mcp.sh'), 0o755);

// 打包成 zip
rmSync(zipPath, { force: true });
rmSync(latestZipPath, { force: true });
execFileSync('zip', ['-qr', zipPath, 'colab-studio'], { cwd: releaseDir });
cpSync(zipPath, latestZipPath);
rmSync(stageDir, { recursive: true, force: true });

const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
console.log(`Packaged: ${zipPath} (${sizeKb} KB)`);
console.log(`Latest:   ${latestZipPath}`);
