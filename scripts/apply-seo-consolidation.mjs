import fs from 'node:fs';
import path from 'node:path';
import { base, root, locales, indexRobots, pagePath, walkHtml } from './site-paths.mjs';

const robotsTag = /<meta\b(?=[^>]*\sname\s*=\s*(?:"robots"|'robots'|robots(?=[\s/>])))[^>]*>/gi;
const canonicalTag = /<link\b(?=[^>]*\srel\s*=\s*(?:"canonical"|'canonical'|canonical(?=[\s/>])))[^>]*>/gi;

function setOnce(head, pattern, tag) {
  let found = false;
  const result = head.replace(pattern, () => {
    if (found) return '';
    found = true;
    return tag;
  });
  return found ? result : result.replace(/<\/head>$/i, `  ${tag}\n  </head>`);
}

for (const lang of ['en', ...locales]) {
  const dir = path.join(root, lang);
  if (lang === 'zh-Hans' && !fs.existsSync(dir)) continue;
  const files = walkHtml(dir);
  const english = lang === 'en';
  const robots = `<meta name="robots" content="${english ? indexRobots : 'noindex, follow'}">`;
  let changed = 0;
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0];
    if (!head) throw new Error(`Missing head in ${file}`);
    let next = setOnce(head, robotsTag, robots);
    if (english) {
      next = setOnce(next, canonicalTag, `<link rel="canonical" href="${base + pagePath(file)}">`);
    }
    let output = html.replace(head, () => next);
    if (english) {
      output = output.replace(/(src=["']\/assets\/site\.js)(?:\?[^"']*)?(?=["'])/gi, '$1?v=20261224-en2');
    }
    if (output !== html) {
      fs.writeFileSync(file, output);
      changed++;
    }
  }
  console.log(`${lang}: ${files.length} pages, ${changed} updated`);
}
