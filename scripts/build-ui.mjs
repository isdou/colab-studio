import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

async function main() {
  mkdirSync(resolve(root, 'dist'), { recursive: true });

  const jsResult = await build({
    entryPoints: [resolve(root, 'src/ui/app.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    minify: true,
  });

  const jsCode = jsResult.outputFiles[0].text;
  const cssCode = readFileSync(resolve(root, 'src/ui/styles.css'), 'utf8');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>Colab Studio</title>
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script type="module">${jsCode}</script>
</body>
</html>`;

  writeFileSync(resolve(root, 'dist/app.html'), html, 'utf8');
  console.log(
    `Built dist/app.html (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
