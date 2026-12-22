import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const outputDirectory = resolve(process.cwd(), 'dist');
const html = await readFile(resolve(outputDirectory, 'index.html'), 'utf8');
const assetPaths = new Set();

for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const value = match[1];
  if (!value.startsWith('/assets/')) continue;
  if (!/\.(?:js|css)(?:\?.*)?$/.test(value)) continue;
  assetPaths.add(value.split('?')[0]);
}

let initialJavaScriptBytes = 0;
let initialCssBytes = 0;
const measured = [];

for (const assetPath of assetPaths) {
  const filePath = resolve(outputDirectory, assetPath.slice(1));
  const bytes = (await stat(filePath)).size;
  if (assetPath.endsWith('.js')) initialJavaScriptBytes += bytes;
  if (assetPath.endsWith('.css')) initialCssBytes += bytes;
  measured.push({ assetPath, bytes });
}

// Keep the initial JavaScript budget tight while allowing the small Workspace breadcrumb navigation control.
const maxInitialJavaScriptBytes = 500 * 1024 + 192;
// The shared Tailwind + studio shell currently measures 95,910 bytes minified.
// Keep a 96 KiB ceiling with a narrow regression margin for the shipped CSS.
const maxInitialCssBytes = 96 * 1024;
console.log('Initial application assets:');
for (const asset of measured) console.log(' - ' + asset.assetPath + ': ' + asset.bytes + ' bytes');
console.log('Initial JavaScript: ' + initialJavaScriptBytes + ' / ' + maxInitialJavaScriptBytes + ' bytes');
console.log('Initial CSS: ' + initialCssBytes + ' / ' + maxInitialCssBytes + ' bytes');

if (initialJavaScriptBytes > maxInitialJavaScriptBytes || initialCssBytes > maxInitialCssBytes) {
  console.error('Initial asset budget exceeded. Keep heavy renderers and optional features behind dynamic imports.');
  process.exitCode = 1;
}
