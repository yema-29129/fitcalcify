import fs from 'node:fs';
import path from 'node:path';
import { base, root, featured, pagePath, walkHtml } from './site-paths.mjs';

const HIGH_PRIORITY_PATHS = new Set(['/en/', ...featured]);
const paths = walkHtml(path.join(root, 'en')).map(pagePath).sort();
for (const url of HIGH_PRIORITY_PATHS) {
  if (!paths.includes(url)) throw new Error(`Missing high-priority page ${url}`);
}
paths.sort((a, b) => Number(HIGH_PRIORITY_PATHS.has(b)) - Number(HIGH_PRIORITY_PATHS.has(a)));
const today = new Date().toISOString().slice(0, 10);
const urls = paths.map(rel => {
  const priority = HIGH_PRIORITY_PATHS.has(rel) ? '1.0' : '0.6';
  return `  <url>
    <loc>${base}${rel}</loc>
    <lastmod>${today}</lastmod>
    <priority>${priority}</priority>
  </url>`;
});
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(root, 'sitemap.xml'), xml, 'utf8');
console.log(`Updated sitemap.xml with ${urls.length} English URLs.`);
