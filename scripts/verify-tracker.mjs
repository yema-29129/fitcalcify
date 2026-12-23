import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { LocalHealthTracker } from '../en/assets/js/local-tracker.js';

// Replace browser APIs only for the synchronous test. Preserve even accessor-only globals.
const original = new Map();
function stub(name, value) {
  original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, { configurable: true, value });
}

const data = new Map();
const storage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, value),
  removeItem: key => data.delete(key),
};
const panel = { querySelector: () => ({}) };
let download;
const anchor = { click() { download = resolveObjectURL(this.href); }, remove() {} };

try {
  stub('localStorage', storage);
  stub('document', { getElementById: () => panel, createElement: () => anchor, body: { append() {} } });
  stub('setTimeout', callback => callback()); // Revoke the real Blob URL immediately after the click.

  const log = new LocalHealthTracker('test', { label: 'Reading', unit: '%', maxEntries: 2 });
  const other = new LocalHealthTracker('other');
  assert.deepEqual(log.getEntries(), []);
  log.exportCsv();
  assert.equal(download, undefined);
  for (let n = 0; n <= 50; n++) other.addEntry(n);
  assert.deepEqual(other.getEntries().map(e => e.value), Array.from({ length: 50 }, (_, n) => n + 1));
  assert.equal(log.addEntry(NaN), null);
  assert.doesNotMatch(log.renderChartSvg(log.addEntry(1)), /<svg/);

  log.addEntry(7, '<img src=x onerror="alert(1)"> & text');
  log.addEntry(7, '=SUM(1,2)');
  const entries = log.getEntries();
  assert.deepEqual(entries.map(e => e.value), [7, 7]);
  assert.deepEqual(JSON.parse(data.get('fc_tracker_test')), entries);
  const chart = log.renderChartSvg(entries);
  assert.doesNotMatch(chart, /NaN|Infinity|undefined/);
  const points = [...chart.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)];
  assert.equal(points.length, 2);
  assert.ok(Number(points[0][1]) < Number(points[1][1]));
  assert.equal(points[0][2], points[1][2], 'Equal readings must produce a flat line');

  log.renderPanel('test');
  assert.doesNotMatch(panel.innerHTML, /<img/i);
  assert.match(panel.innerHTML, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt; &amp; text/);
  log.exportCsv('test.csv');
  assert.equal(anchor.download, 'test.csv');
  assert.equal(resolveObjectURL(anchor.href), undefined);
  assert.equal(log.clear(), true);
  assert.deepEqual(log.getEntries(), []);
  assert.equal(other.getEntries().length, 50);

  for (const bad of ['{', '{}', '[{"date":"bad","value":1}]', '[{"date":"2026-12-01","value":"NaN"}]']) {
    data.set(log.storageKey, bad);
    log.renderPanel('test');
    assert.match(panel.innerHTML, /role="alert"/);
    assert.equal(log.addEntry(2), null);
    assert.equal(data.get(log.storageKey), bad, 'Saving must preserve unreadable data');
  }
  log.clear();
  const blocked = () => { throw new Error('Storage unavailable'); };
  storage.setItem = blocked;
  assert.equal(log.addEntry(3), null);
  storage.getItem = storage.removeItem = blocked;
  assert.deepEqual(log.getEntries(), []);
  assert.equal(log.readError, true);
  assert.equal(log.clear(), false);
} finally {
  for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
}

assert.match(download.type, /^text\/csv/);
const rows = (await download.text()).split('\r\n');
assert.equal(rows.length, 3);
assert.equal(rows[0], '"Date saved","Reading (%)","Notes"');
assert.match(rows[1], /^"\d{4}-\d{2}-\d{2}","7","<img src=x onerror=""alert\(1\)""> & text"$/);
assert.ok(rows[2].endsWith(`,"7","'=SUM(1,2)"`), 'CSV formula needs a leading apostrophe');
console.log('Passed local tracker storage, isolation, chart, HTML escaping, CSV and recovery checks.');
