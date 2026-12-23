import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const base = 'https://fitcalcify.com';
export const locales = ['zh', 'zh-Hans', 'es', 'fr', 'de', 'ja', 'ar', 'pt', 'ru', 'hi'];
export const indexRobots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const featured = [
  '/en/calculators/glp1-protein-calculator.html',
  '/en/calculators/homa-ir-calculator.html',
  '/en/calculators/a1c-to-eag-calculator.html',
  '/en/calculators/glycemic-load-calculator.html',
];

export function walkHtml(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('._') || entry.name === '.git' || entry.name === 'node_modules') continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkHtml(file));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(file);
  }
  return files.sort();
}

export function pagePath(file) {
  return '/' + path.relative(root, file).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1');
}
