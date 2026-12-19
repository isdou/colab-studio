#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-}"
if [[ -z "${VERSION}" ]]; then
  echo "用法: bash scripts/publish-release.sh v0.3.4"
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "${ROOT}"

npm run typecheck
npm run package

# 同步完整开源源码、MIT LICENSE、Dockerfile、文档与落地页到公开仓库 main 分支
# 绝不传 .env.stats、worker/、promo/、outputs/、release/、node_modules/、dist/
PUB_TMP="$(mktemp -d)"
trap 'rm -rf "${PUB_TMP}"' EXIT
git clone --depth 1 https://github.com/isdou/colab-studio.git "${PUB_TMP}"

sync_item() {
  local rel="$1"
  if [[ -e "${ROOT}/${rel}" ]]; then
    rm -rf "${PUB_TMP}/${rel}"
    mkdir -p "$(dirname "${PUB_TMP}/${rel}")"
    cp -R "${ROOT}/${rel}" "${PUB_TMP}/${rel}"
  fi
}

for item in \
  .github \
  .gitignore \
  Dockerfile \
  LICENSE \
  README.md \
  README.en.md \
  glama.json \
  install.sh \
  llms.txt \
  mcp_config.json \
  package.json \
  package-lock.json \
  plugin.json \
  tsconfig.json \
  assets/logo.svg \
  bin \
  docs \
  rules \
  scripts/build-ui.mjs \
  scripts/package.mjs \
  scripts/publish-release.sh \
  scripts/run-mcp.sh \
  skills \
  src
do
  sync_item "${item}"
done

chmod +x "${PUB_TMP}/install.sh" "${PUB_TMP}/scripts/run-mcp.sh" "${PUB_TMP}/bin/cli.mjs"

(
  cd "${PUB_TMP}"
  git add -A
  if ! git diff --cached --quiet; then
    git commit -m "chore: sync open-source code, MIT license, docs and installer for ${VERSION}"
    git push origin main
  fi
)

gh release create "${VERSION}" \
  "${ROOT}/release/colab-studio-mac.zip" \
  --repo isdou/colab-studio \
  --title "Colab Studio ${VERSION}" \
  --notes "Colab Studio ${VERSION} (macOS) 更新。执行 \`npx -y colab-studio\` 或在面板内点击「立即更新」即可升级。"

echo ">>> 正在发布到 npm (colab-studio) ..."
npm publish --access public

echo "✅ 已双渠道发布：GitHub Release (${VERSION}) + npm (https://www.npmjs.com/package/colab-studio)"
