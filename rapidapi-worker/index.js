import { a1cToEag, computeFoodGl, computeGlp1Protein, computeHomaIr, glLevel } from '../en/assets/js/formulas.js';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-RapidAPI-Proxy-Secret, X-RapidAPI-Key, X-RapidAPI-Host',
  'Cache-Control': 'no-store',
};

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, { status, headers: { ...headers, ...extraHeaders } });
}

class InvalidInput extends Error {}

function param(query, key, fallback) {
  const values = query.getAll(key);
  if (values.length > 1) throw new InvalidInput(`Provide ${key} only once`);
  if (!values.length && fallback === undefined) throw new InvalidInput(`${key} is required`);
  return values[0] ?? fallback;
}

function decimal(query, key, { fallback, allowZero = false } = {}) {
  const raw = param(query, key, fallback);
  const value = Number(raw);
  // Parse the whole field. Number('') and parseFloat('10mg') silently accept bad readings.
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw) || value > Number.MAX_SAFE_INTEGER || (!allowZero && value === 0)) {
    throw new InvalidInput(`${key} must be a ${allowZero ? 'nonnegative' : 'positive'} decimal number`);
  }
  return value;
}

function choice(query, key, options) {
  const value = param(query, key, options[0]);
  if (!options.includes(value)) throw new InvalidInput(`${key} must be one of ${options.join(', ')}`);
  return value;
}

const routes = {
  '/v1/homa-ir'(query) {
    const result = computeHomaIr({
      glucose: decimal(query, 'glucose'),
      glucoseUnit: choice(query, 'glucose_unit', ['mgdl', 'mmol']),
      insulin: decimal(query, 'insulin'),
      insulinUnit: choice(query, 'insulin_unit', ['uumL', 'pmol']),
    });
    return { homa_ir: result.score, glucose_mgdl: result.glucoseMgDl, insulin_uumL: result.insulinUuMl };
  },

  '/v1/a1c-eag'(query) {
    const a1c = decimal(query, 'a1c');
    const { eagMgDl, eagMmol } = a1cToEag(a1c);
    if (a1c > 100 || eagMgDl <= 0) throw new InvalidInput('Check the A1C percentage and units');
    return { a1c, eag_mgdl: eagMgDl, eag_mmol: eagMmol };
  },

  '/v1/glp1-protein'(query) {
    const currentWeight = decimal(query, 'current_weight');
    const result = computeGlp1Protein({
      currentWeight,
      goalWeight: decimal(query, 'goal_weight', { fallback: currentWeight }),
      unit: choice(query, 'unit', ['lb', 'kg']),
      activity: choice(query, 'activity', ['moderate', 'sedentary', 'lifting']),
    });
    return {
      reference_weight_kg: result.refKg,
      target_protein_g: result.targetProtein,
      range_g: [result.minProtein, result.maxProtein],
      hydration_liters: result.waterLiters,
    };
  },

  '/v1/glycemic-load'(query) {
    const gi = decimal(query, 'gi', { allowZero: true });
    const carbs = decimal(query, 'carbs', { allowZero: true });
    const fiber = decimal(query, 'fiber', { allowZero: true, fallback: 0 });
    const { netCarbs, gl } = computeFoodGl(gi, carbs, fiber);
    return { net_carbs_g: netCarbs, glycemic_load: gl, level: glLevel(gl) };
  },
};

export default {
  async fetch(request, env = {}) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    const secret = env.RAPIDAPI_PROXY_SECRET;
    if (secret && request.headers.get('X-RapidAPI-Proxy-Secret') !== secret) {
      return json({ error: 'Unauthorized' }, 403);
    }
    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, OPTIONS' });
    }

    const { pathname, searchParams } = new URL(request.url);
    if (pathname === '/') return json({ service: 'Health Toolkit Lab API', endpoints: Object.keys(routes) });
    if (!Object.hasOwn(routes, pathname)) return json({ error: 'Not found' }, 404);
    try {
      return json(routes[pathname](searchParams));
    } catch (error) {
      if (error instanceof InvalidInput) return json({ error: error.message }, 400);
      throw error;
    }
  },
};
