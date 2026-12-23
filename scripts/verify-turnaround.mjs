// Option A acceptance suite: verifies 100% pure-English root boutique architecture.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { base, root, retiredLocales, indexRobots, calculators, pagePath, walkHtml } from './site-paths.mjs';
import './verify-formulas.mjs';

const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const visible = (html) =>
  html
    .replace(/<(script|style|table)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const blocked = ['天马' + '黑珍珠', 'HAI' + 'MA', 'tmh' + 'zz.com', 'voo' + 'qqqm.com', 'calcwise' + 'hub', 'hm.baidu.com'];
function checkClean(text, name) {
  for (const token of blocked) {
    assert.ok(!text.toLowerCase().includes(token.toLowerCase()), `Blocked token "${token}" found in ${name}`);
  }
}

// 1. Assert all 11 retired locale directories and legacy empty-shell files are physically deleted
for (const loc of retiredLocales) {
  assert.ok(!fs.existsSync(path.join(root, loc)), `Retired locale directory /${loc}/ still exists on disk`);
}
for (const legacyFile of ['assets/app.js', 'about.html', 'terms.html', 'privacy.html', 'disclaimer.html', 'contact.html']) {
  assert.ok(!fs.existsSync(path.join(root, legacyFile)), `Legacy file ${legacyFile} still exists`);
}

// 2. Check shared assets/site.js
const siteJs = read('assets/site.js');
checkClean(siteJs, 'assets/site.js');
assert.ok(!siteJs.includes('lang-menu') && !siteJs.includes('supportedLanguages'), 'Language switcher must be removed from site.js');

// 3. Walk all HTML pages and validate canonicals, robots, internal links, and zero hreflang/empty shells
const pages = new Map();
for (const file of walkHtml(root)) {
  const rel = pagePath(file);
  const html = fs.readFileSync(file, 'utf8');
  checkClean(html, rel);
  assert.doesNotMatch(html, /rel=["']alternate["']|hreflang=/i, `Residual hreflang found in ${rel}`);
  assert.doesNotMatch(html, /data-tool-page=|data-tool-directory=/i, `Legacy JS empty shell attribute in ${rel}`);
  assert.ok(html.includes('src="/assets/site.js?v=20261224-a1"'), `Missing current site.js in ${rel}`);

  if (rel === '/404.html') {
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    continue;
  }

  assert.match(html, new RegExp(`<meta name="robots" content="${indexRobots}">`), `Robots mismatch in ${rel}`);
  assert.match(html, new RegExp(`<link rel="canonical" href="${base}${rel}">`), `Canonical mismatch in ${rel}`);
  pages.set(rel, html);
}

assert.equal(pages.size, 15, `Expected exactly 15 canonical indexable English pages, found ${pages.size}`);

// 4. Validate internal links across all 15 pages resolve to live routes (zero /en/, zero .html links)
for (const [rel, html] of pages.entries()) {
  for (const m of html.matchAll(/\bhref=["'](\/[^"'#?]*)["']/g)) {
    const href = m[1];
    if (href.startsWith('/assets/')) {
      assert.ok(fs.existsSync(path.join(root, href)), `Broken asset link ${href} in ${rel}`);
      continue;
    }
    assert.doesNotMatch(href, /^\/(en|zh|es|fr|de|ja|ar|pt|ru|hi)(\/|$)|\.html$/i, `Legacy path ${href} linked in ${rel}`);
    assert.ok(pages.has(href), `Broken internal route ${href} linked in ${rel}`);
  }
}

// 5. Validate all 8 flagship calculators for word count (>= 880 guide words excluding tables), tables & JSON-LD
for (const calcRoute of calculators) {
  const html = pages.get(calcRoute);
  assert.ok(html, `Missing calculator page ${calcRoute}`);
  const article = html.match(/<article class="fc-guide-article"[\s\S]*?<\/article>/)?.[0];
  assert.ok(article, `Missing .fc-guide-article in ${calcRoute}`);
  const words = visible(article).split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 880, `${calcRoute} has only ${words} guide words (need >= 880 excluding tables)`);
  const tableRows = (article.match(/<tr\b/g) || []).length;
  assert.ok(tableRows >= 5, `${calcRoute} reference table needs >= 5 rows`);

  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1])
  );
  const types = new Set(ldBlocks.map((b) => b['@type']));
  for (const requiredType of ['WebApplication', 'FAQPage', 'BreadcrumbList']) {
    assert.ok(types.has(requiredType), `${calcRoute} missing JSON-LD ${requiredType}`);
  }
  const faqEntityCount = ldBlocks.find((b) => b['@type'] === 'FAQPage').mainEntity.length;
  const detailsCount = (article.match(/<details>/g) || []).length;
  assert.equal(faqEntityCount, detailsCount, `${calcRoute} FAQ JSON-LD count mismatch`);
  console.log(`${calcRoute}: ${words} guide words (excl. tables), ${tableRows} table rows, ${faqEntityCount} FAQs.`);
}

// 6. Validate sitemap.xml matches the exact 15 canonical English URLs
const sitemap = read('sitemap.xml');
const sitemapLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.equal(sitemapLocs.length, 15, `Expected 15 URLs in sitemap.xml, got ${sitemapLocs.length}`);
for (const loc of sitemapLocs) {
  assert.ok(loc.startsWith(base + '/'), `Invalid domain in sitemap: ${loc}`);
  const route = loc.slice(base.length);
  assert.ok(pages.has(route), `Sitemap URL ${loc} does not match an indexable page`);
}

// 7. Validate _redirects stays well below Cloudflare Pages' 100 dynamic rule limit
const redirects = read('_redirects')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));
const dynamicRules = redirects.filter((l) => l.includes('*') || l.includes(':'));
assert.ok(dynamicRules.length <= 60, `Too many dynamic redirect rules (${dynamicRules.length} > 60)`);
console.log(`_redirects validated: ${redirects.length} total rules (${dynamicRules.length} dynamic, ${redirects.length - dynamicRules.length} static).`);
console.log('Option A turnaround verification passed 100%.');
