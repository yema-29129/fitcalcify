// Offline acceptance checks. Run with Node 22.12+ from any working directory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { base, root, locales, indexRobots, featured, pagePath, walkHtml } from './site-paths.mjs';
import { a1cToEag, computeFoodGl } from '../en/assets/js/formulas.js';
import { PRESET_FOODS } from '../en/assets/js/calc-glycemic-load.js';
import './verify-formulas.mjs';

const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const matches = (html, regex) => Array.from(html.matchAll(regex), m => m[1]);
const visible = html => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'");
const blocked = ['天马' + '黑珍珠', 'HAI' + 'MA', 'tmh' + 'zz.com', 'voo' + 'qqqm.com', 'calcwise' + 'hub'];
function checkLinks(html, name) {
  for (const token of blocked) assert.ok(!html.toLowerCase().includes(token.toLowerCase()), `Removed link found in ${name}`);
}

const site = read('assets/site.js');
checkLinks(site, 'assets/site.js');
for (const name of ['about', 'terms', 'privacy', 'disclaimer', 'contact']) {
  assert.ok(site.includes(`legalPath(lang, "${name}.html")`), `Footer missing ${name}`);
}
assert.match(site, /function injectMealPlanner\(lang\)\s*\{\s*if \(lang === "en"\) return;/);
for (const name of fs.readdirSync(path.join(root, 'scripts'))) {
  if (!name.startsWith('._') && /\.(py|mjs|js)$/.test(name)) checkLinks(read('scripts/' + name), name);
}

const english = new Map();
const counts = Object.fromEntries(['en', ...locales].map(lang => [lang, 0]));
for (const file of walkHtml(root)) {
  const rel = pagePath(file);
  const html = fs.readFileSync(file, 'utf8');
  checkLinks(html, rel);
  const lang = rel.split('/')[1];
  if (!Object.hasOwn(counts, lang)) continue;
  counts[lang]++;
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  assert.ok(head && /<body\b/i.test(html), `Missing page content in ${rel}`);
  const robots = html.match(/<meta\b[^>]*\sname\s*=\s*["']?robots\b[^>]*>/gi) || [];
  const required = lang === 'en' ? indexRobots : 'noindex, follow';
  assert.deepEqual(robots, [`<meta name="robots" content="${required}">`], `Robots mismatch in ${rel}`);
  assert.ok(head.includes(robots[0]), `Robots outside head in ${rel}`);
  if (lang !== 'en') continue;
  const canonical = html.match(/<link\b[^>]*\srel\s*=\s*["']?canonical\b[^>]*>/gi) || [];
  assert.deepEqual(canonical, [`<link rel="canonical" href="${base + rel}">`], `Canonical mismatch in ${rel}`);
  assert.ok(head.includes(canonical[0]));
  assert.ok(html.includes('src="/assets/site.js?v=20261224-en2"'), `Stale site.js in ${rel}`);
  assert.ok(!english.has(rel), `Duplicate English route ${rel}`);
  english.set(rel, html);
}
for (const [lang, count] of Object.entries(counts)) {
  if (lang === 'zh-Hans' && !fs.existsSync(path.join(root, lang))) continue;
  assert.ok(count, `No pages checked in ${lang}`);
}
console.log('Checked SEO on all locale pages', counts);

const xml = read('sitemap.xml');
const priority = new Set(['/en/', ...featured]);
const urls = matches(xml, /<url>([\s\S]*?)<\/url>/g);
assert.doesNotMatch(xml, /(?:\._|hreflang|xhtml:link)/i);
assert.equal(urls.length, english.size);
const ordered = [...english.keys()].sort().sort((a, b) => Number(priority.has(b)) - Number(priority.has(a)));
assert.deepEqual(matches(xml, /<loc>([^<]*)<\/loc>/g), ordered.map(rel => base + rel));
urls.forEach((url, index) => {
  assert.deepEqual(matches(url, /<priority>(.*?)<\/priority>/g), [priority.has(ordered[index]) ? '1.0' : '0.6']);
  assert.match(url, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});
console.log(`Sitemap matches ${urls.length} English routes with 5 high priorities.`);

for (const page of ['/en/', '/en/calculators/', ...featured]) {
  const html = english.get(page);
  assert.ok(html && !/hm\.baidu\.com|data-baidu-analytics/.test(html), `Missing or analytics on ${page}`);
  assert.match(html, /<header class="topbar">/);
  assert.match(html, /href="\/en\/assets\/css\/turnaround-tools\.css/);
  for (const local of matches(html, /(?:href|src)="(\/[^"?#]*)[^"]*"/g)) {
    assert.ok(fs.existsSync(path.join(root, local.endsWith('/') ? local + 'index.html' : local)), `Broken link ${local} in ${page}`);
  }
  if (featured.includes(page)) continue;
  const cards = matches(html, /<a class="fc-featured-card" href="([^"]+)"/g);
  assert.deepEqual(cards, featured);
  if (page === '/en/') {
    assert.ok(visible(html).includes('Featured Metabolic & GLP-1 Tools'));
    assert.ok(html.indexOf('fc-featured-grid') < html.indexOf('cluster-grid'));
  } else {
    assert.ok(visible(html).includes('Metabolic & GLP-1 Tools'));
    assert.ok(html.indexOf('fc-featured-grid') < html.indexOf('data-tool-directory="all"'));
  }
}

const specs = [
  ['glp1', 'glp1-protein', 'initGlp1Calculator', 'form cur-weight goal-weight unit activity result tracker monetize', 7],
  ['homa', 'homa-ir', 'initHomaIrCalculator', 'form glucose glucose-unit insulin insulin-unit result tracker monetize', 4],
  ['a1c', 'a1c-eag', 'initA1cCalculator', 'form mode input result tracker monetize', 66],
  ['gl', 'glycemic-load', 'initGlCalculator', 'form preset name gi carbs fiber meal-list summary monetize', 15],
];
for (const [i, rel] of featured.entries()) {
  const [prefix, script, init, fields, minRows] = specs[i];
  const html = english.get(rel);
  const ids = matches(html, /\sid="([^"]+)"/g);
  assert.equal(new Set(ids).size, ids.length, `Duplicate IDs in ${rel}`);
  for (const field of fields.split(' ')) assert.ok(ids.includes(`${prefix}-${field}`), `Missing ${field} in ${rel}`);
  assert.ok(html.includes(`/en/assets/js/calc-${script}.js`) && html.includes(`${init}();`));
  for (const target of featured) if (target !== rel) assert.ok(html.includes(`href="${target}"`));
  for (const tag of ['og:title', 'og:description', 'og:url', 'twitter:title', 'twitter:description', 'twitter:card']) {
    assert.ok(html.includes(`"${tag}" content="`), `Missing ${tag} in ${rel}`);
  }
  const article = html.match(/<article class="fc-guide-article"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(article && article.includes('fc-disclaimer-banner') && article.includes('fc-citations'));
  const wordCount = visible(article.replace(/<table\b[\s\S]*?<\/table>/g, '')).split(/\s+/).length;
  assert.ok(wordCount >= 900, `${rel} has only ${wordCount} guide words`);
  const schemas = matches(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).map(s => JSON.parse(s));
  const schema = type => schemas.find(item => item['@type'] === type);
  const app = schema('WebApplication');
  assert.equal(app.url, base + rel);
  assert.equal(app.applicationCategory, 'HealthApplication');
  assert.equal(app.offers.price, '0');
  assert.equal(schema('BreadcrumbList').itemListElement.at(-1).item, base + rel);
  const faq = schema('FAQPage').mainEntity;
  assert.equal(faq.length, 5);
  assert.equal(new Set(faq.map(q => q.name)).size, 5);
  const shown = matches(article, /<details>([\s\S]*?)<\/details>/g).map(visible);
  assert.deepEqual(shown, faq.map(q => q.name + ' ' + q.acceptedAnswer.text), `FAQ schema mismatch in ${rel}`);
  const rows = matches(article.match(/<tbody>([\s\S]*?)<\/tbody>/)[1], /<tr>(.*?)<\/tr>/g)
    .map(row => matches(row, /<t[hd]\b[^>]*>(.*?)<\/t[hd]>/g).map(visible));
  assert.ok(rows.length >= minRows);
  if (prefix === 'a1c') {
    assert.equal(rows.length, 66);
    rows.forEach((row, n) => {
      const p = (45 + n) / 10;
      const { eagMgDl, eagMmol } = a1cToEag(p);
      assert.deepEqual(row, [p.toFixed(1) + '%', String(eagMgDl), eagMmol.toFixed(1),
        p < 5.7 ? 'Normal' : p < 6.5 ? 'Prediabetes' : 'Diabetes']);
    });
  }
  if (prefix === 'gl') {
    rows.forEach(([name, gi, net, gl], n) => {
      assert.equal(computeFoodGl(Number(gi), Number(net)).gl, Number(gl), name);
      const food = PRESET_FOODS[n];
      if (food) assert.deepEqual([name, Number(gi), Number(net)], [food.name, food.gi, computeFoodGl(food.gi, food.carbs, food.fiber).netCarbs]);
    });
  }
  console.log(`${rel}: ${wordCount} guide words excluding tables, ${rows.length} rows, 5 matching FAQs.`);
}
console.log('Turnaround verification passed.');
