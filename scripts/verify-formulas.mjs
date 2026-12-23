// Offline regression checks, run directly or imported by verify-turnaround.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeGlp1Protein } from '../assets/js/calc-glp1-protein.js';
import { computeHomaIr } from '../assets/js/calc-homa-ir.js';
import { a1cToEag, eagToA1c } from '../assets/js/calc-a1c-eag.js';
import { computeFoodGl, classifyGl, PRESET_FOODS } from '../assets/js/calc-glycemic-load.js';
import { computeBmr, computeTdee, computeBmi, computeMacros } from '../assets/js/formulas.js';
import worker from '../rapidapi-worker/index.js';

// Fixed expectations catch a shared formula drifting in both the browser and the API.
const proteinCases = [
  [{ currentWeight: 210, goalWeight: 165 }, [79.9, 104, 112, 124, 37, 28, 2.8]],
  [{ currentWeight: 200 }, [90.7, 118, 127, 141, 42, 32, 3.2]],
  [{ currentWeight: 100, goalWeight: 80, unit: 'kg', activity: 'lifting' }, [85, 128, 136, 149, 45, 34, 3]],
  [{ currentWeight: 80, goalWeight: 82, unit: 'kg', activity: 'sedentary' }, [80, 88, 96, 108, 32, 24, 2.8]],
];
for (const [input, [refKg, minProtein, targetProtein, maxProtein, perMeal3, perMeal4, waterLiters]] of proteinCases) {
  assert.deepEqual(computeGlp1Protein(input), {
    refKg, minProtein, targetProtein, maxProtein, perMeal3, perMeal4, waterLiters,
  }, JSON.stringify(input));
}

const si = computeHomaIr({ glucose: 5.5, glucoseUnit: 'mmol', insulin: 52.1, insulinUnit: 'pmol' });
assert.deepEqual([si.score, si.glucoseMgDl, si.insulinUuMl], [1.84, 99.1, 7.5]);
const categories = new Set();
for (const [insulin, score, badge] of [[4, 0.89, 'ok'], [4.5, 1, 'ok'], [9, 2, 'warn'], [13.5, 3, 'high']]) {
  const result = computeHomaIr({ glucose: 90, insulin });
  assert.equal(result.score, score);
  assert.equal(result.badgeClass, `fc-badge-${badge}`);
  categories.add(result.category);
}
assert.equal(categories.size, 4, 'HOMA-IR should distinguish all four reference bands');

for (const [a1c, mgdl, mmol, badge] of [
  [4.5, 82, 4.6, 'ok'], [5.6, 114, 6.3, 'ok'], [5.7, 117, 6.5, 'warn'], [6.4, 137, 7.6, 'warn'],
  [6.5, 140, 7.8, 'high'], [7, 154, 8.5, 'high'], [11, 269, 14.9, 'high'],
]) {
  const result = a1cToEag(a1c);
  assert.deepEqual([result.a1c, result.eagMgDl, result.eagMmol, result.badgeClass],
    [a1c, mgdl, mmol, `fc-badge-${badge}`]);
  assert.deepEqual(eagToA1c(mgdl), result);
  assert.deepEqual(eagToA1c(mmol, 'mmol'), result);
}

assert.equal(new Set(PRESET_FOODS.map(food => food.name)).size, 10);
assert.deepEqual(PRESET_FOODS.map(({ gi, carbs, fiber }) => computeFoodGl(gi, carbs, fiber).gl),
  [32.4, 20.8, 12.7, 10, 9.3, 7.8, 7.4, 12.2, 1, 17.9]);
assert.deepEqual(computeFoodGl(73, 45, 0.6), { netCarbs: 44.4, gl: 32.4 });
assert.deepEqual(computeFoodGl(50, 20), { netCarbs: 20, gl: 10 });
assert.deepEqual(computeFoodGl(60, 5, 6), { netCarbs: 0, gl: 0 });
const glBands = [[0, 'low', 'ok'], [10, 'low', 'ok'], [10.1, 'medium', 'warn'],
  [19.9, 'medium', 'warn'], [20, 'high', 'high']];
for (const [gl, level, badge] of glBands) {
  assert.equal(classifyGl(gl).badgeClass, `fc-badge-${badge}`);
  assert.ok(classifyGl(gl).label.toLowerCase().startsWith(level));
}

const config = JSON.parse(readFileSync(new URL('../rapidapi-worker/wrangler.jsonc', import.meta.url), 'utf8'));
assert.equal(config.name, 'fitcalcify-health-api');
assert.equal(config.main, 'index.js');
assert.equal(config.compatibility_date, '2026-12-24');
assert.equal(config.observability.enabled, true);
assert.equal(config.observability.traces.enabled, true);
assert.equal(config.observability.redact_query_string, true);
assert.ok(config.secrets.required.includes('RAPIDAPI_PROXY_SECRET'));

let requestCount = 0;
async function check(path, status, expected, { method = 'GET', env = {}, headers = {} } = {}) {
  const request = new Request(`https://example.test${path}`, { method, headers });
  const response = await worker.fetch(request, env);
  assert.equal(response.status, status, `${method} ${path}`);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  if (status === 204) {
    assert.equal(await response.text(), '');
    assert.match(response.headers.get('access-control-allow-methods'), /\bGET\b/);
    assert.match(response.headers.get('access-control-allow-headers'), /X-RapidAPI-Proxy-Secret/i);
  } else {
    assert.match(response.headers.get('content-type'), /^application\/json/);
    const data = await response.json();
    if (expected) assert.deepEqual(data, expected, path);
    if (status >= 400) assert.ok(data.error, path);
    if (status === 405) assert.equal(response.headers.get('allow'), 'GET, OPTIONS');
  }
  requestCount++;
}

await check('/', 200, { service: 'Health Toolkit Lab API',
  endpoints: ['/v1/homa-ir', '/v1/a1c-eag', '/v1/glp1-protein', '/v1/glycemic-load'] });
await check('/v1/homa-ir?glucose=90&insulin=10', 200, { homa_ir: 2.22, glucose_mgdl: 90, insulin_uumL: 10 });
await check('/v1/homa-ir?glucose=5&glucose_unit=mmol&insulin=69.45&insulin_unit=pmol', 200,
  { homa_ir: 2.22, glucose_mgdl: 90.1, insulin_uumL: 10 });
await check('/v1/glp1-protein?current_weight=210&goal_weight=165', 200,
  { reference_weight_kg: 79.9, target_protein_g: 112, range_g: [104, 124], hydration_liters: 2.8 });
await check('/v1/glp1-protein?current_weight=200', 200,
  { reference_weight_kg: 90.7, target_protein_g: 127, range_g: [118, 141], hydration_liters: 3.2 });
await check('/v1/glp1-protein?current_weight=100&goal_weight=80&unit=kg&activity=lifting', 200,
  { reference_weight_kg: 85, target_protein_g: 136, range_g: [128, 149], hydration_liters: 3 });
await check('/v1/glycemic-load?gi=73&carbs=45&fiber=0.6', 200,
  { net_carbs_g: 44.4, glycemic_load: 32.4, level: 'high' });
for (const [gl, level] of glBands) {
  await check(`/v1/glycemic-load?gi=${gl}&carbs=100`, 200, { net_carbs_g: 100, glycemic_load: gl, level });
}
await check('/v1/glycemic-load?gi=73&carbs=1&fiber=2', 200, { net_carbs_g: 0, glycemic_load: 0, level: 'low' });

const env = { RAPIDAPI_PROXY_SECRET: 'local-test-only' };
const route = '/v1/a1c-eag?a1c=7';
const eag = { a1c: 7, eag_mgdl: 154, eag_mmol: 8.5 };
await check(route, 200, eag);
await check(route, 200, eag, { env, headers: { 'X-RapidAPI-Proxy-Secret': env.RAPIDAPI_PROXY_SECRET } });
await check(route, 403, { error: 'Unauthorized' }, { env, headers: { 'X-RapidAPI-Proxy-Secret': 'wrong' } });
await check('/', 403, { error: 'Unauthorized' }, { env });
await check(route, 204, null, { env, method: 'OPTIONS' });
await check(route, 405, null, { method: 'POST' });
await check('/v1/unknown', 404);
for (const invalid of [
  'homa-ir?glucose=90', 'homa-ir?insulin=10', 'homa-ir?glucose=0&insulin=5',
  'homa-ir?glucose=90&insulin=-5', 'homa-ir?glucose=90&insulin=5&glucose_unit=bad',
  'homa-ir?glucose=90&insulin=5&insulin_unit=bad', 'a1c-eag', 'a1c-eag?a1c=',
  'a1c-eag?a1c=1', 'a1c-eag?a1c=101', 'a1c-eag?a1c=7mg', 'a1c-eag?a1c=7&a1c=8',
  'a1c-eag?a1c=Infinity', 'glp1-protein', 'glp1-protein?current_weight=80&activity=bad',
  'glp1-protein?current_weight=80&unit=bad', 'glp1-protein?current_weight=80&goal_weight=-1',
  'glycemic-load?gi=50', 'glycemic-load?carbs=10', 'glycemic-load?gi=-1&carbs=10',
  'glycemic-load?gi=50&carbs=10&fiber=bad',
]) await check(`/v1/${invalid}`, 400);

// Core Body & Energy formula unit tests (BMR, TDEE, BMI/WHtR, Weight-Anchored Macros)
const bmrRes = computeBmr({ sex: 'male', age: 35, weightKg: 80, heightCm: 180 });
assert.equal(bmrRes.mifflinBmr, 1755);
assert.equal(bmrRes.primaryBmr, 1755);
assert.equal(bmrRes.katchBmr, null);

const bmrLean = computeBmr({ sex: 'female', age: 36, weightKg: 75, heightCm: 168, bodyFatPercent: 28 });
assert.equal(bmrLean.leanMassKg, 54);
assert.equal(bmrLean.katchBmr, 1536);
assert.equal(bmrLean.primaryBmr, 1536);

const tdeeRes = computeTdee({ sex: 'male', age: 35, weightKg: 80, heightCm: 180, activity: 'moderate' });
assert.equal(tdeeRes.tdee, Math.round(1755 * 1.55));
assert.equal(tdeeRes.moderateCut, tdeeRes.tdee - 500);

const bmiRes = computeBmi({ weightKg: 75, heightCm: 170, waistCm: 82, cutoff: 'who' });
assert.equal(bmiRes.bmi, 26);
assert.equal(bmiRes.whtr, 0.48);
assert.equal(bmiRes.badgeClass, 'fc-badge-warn');
const bmiAsian = computeBmi({ weightKg: 68, heightCm: 170, cutoff: 'asian' });
assert.equal(bmiAsian.bmi, 23.5);
assert.equal(bmiAsian.badgeClass, 'fc-badge-warn');

const macroRes = computeMacros({ sex: 'female', age: 36, weightKg: 79.4, heightCm: 167.6, activity: 'moderate', goal: 'cut', style: 'balanced', meals: 3 });
assert.ok(macroRes.proteinG >= 120 && macroRes.proteinG <= 150);
assert.equal(macroRes.targetKcal, macroRes.proteinG * 4 + macroRes.carbsG * 4 + macroRes.fatG * 9);
assert.ok(macroRes.fiberG >= 25);

console.log(`Passed all 8 calculator formulas, 10 food presets, Wrangler settings and ${requestCount} Worker requests.`);

await import("./verify-tracker.mjs");
