import { copyFile, mkdir, readFile } from 'node:fs/promises';

const html = await readFile('index.html', 'utf8');
await mkdir('dist/vendor', { recursive: true });
await copyFile('index.html', 'dist/index.html');
for (const [, asset] of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)) {
  await copyFile(asset, 'dist/' + asset);
}
await copyFile('node_modules/exceljs/dist/exceljs.min.js', 'dist/vendor/exceljs.min.js');
