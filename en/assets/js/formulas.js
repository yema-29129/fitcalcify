// Shared by the browser calculators and the Worker. Round only at the specified output steps.

export function computeGlp1Protein({ currentWeight, goalWeight, unit = 'lb', activity = 'moderate' }) {
  const toKg = (v) => (unit === 'lb' ? v * 0.45359237 : v);
  const curKg = toKg(currentWeight);
  const goalKg = goalWeight > 0 ? toKg(goalWeight) : curKg;

  // Use the current weight when no lower goal is supplied. This adjustment is a planning estimate.
  const refKg = goalKg < curKg ? goalKg + 0.25 * (curKg - goalKg) : curKg;

  const multipliers = {
    sedentary: 1.2,   // Initiation / minimal exercise
    moderate: 1.4,    // Regular walking / light resistance
    lifting: 1.6,     // Strength training 3+ days/week
  };
  const gPerKg = multipliers[activity] || 1.4;

  const minProtein = Math.round(refKg * Math.max(1.1, gPerKg - 0.1));
  const targetProtein = Math.round(refKg * gPerKg);
  const maxProtein = Math.round(refKg * Math.min(1.8, gPerKg + 0.15));
  const perMeal3 = Math.round(targetProtein / 3);
  const perMeal4 = Math.round(targetProtein / 4);
  const waterLiters = Number((refKg * 0.035).toFixed(1));

  return {
    refKg: Number(refKg.toFixed(1)),
    minProtein,
    targetProtein,
    maxProtein,
    perMeal3,
    perMeal4,
    waterLiters,
  };
}

export function computeHomaIr({ glucose, glucoseUnit = 'mgdl', insulin, insulinUnit = 'uumL' }) {
  const glucoseMgDl = glucoseUnit === 'mmol' ? glucose * 18.0182 : glucose;
  const insulinUuMl = insulinUnit === 'pmol' ? insulin / 6.945 : insulin;
  const score = Number(((glucoseMgDl * insulinUuMl) / 405).toFixed(2));

  let category = 'Below 1.0';
  let badgeClass = 'fc-badge-ok';
  let note = 'A low score can reflect sensitivity to insulin or low insulin production. Interpret both fasting values with your clinician.';

  if (score >= 1.0 && score < 2.0) {
    category = 'Typical / borderline range';
    badgeClass = 'fc-badge-ok';
    note = 'This is an illustrative range. Values vary by population and insulin assay.';
  } else if (score >= 2.0 && score < 3.0) {
    category = 'Possible Early Insulin Resistance';
    badgeClass = 'fc-badge-warn';
    note = 'May suggest early insulin resistance. Discuss with your clinician alongside A1C, triglycerides, and waist circumference.';
  } else if (score >= 3.0) {
    category = 'Elevated Insulin Resistance Indicator';
    badgeClass = 'fc-badge-high';
    note = 'This falls in the highest example band. Discuss both fasting values and previous results with your healthcare provider.';
  }

  return {
    score,
    glucoseMgDl: Number(glucoseMgDl.toFixed(1)),
    insulinUuMl: Number(insulinUuMl.toFixed(1)),
    category,
    badgeClass,
    note,
  };
}

export function a1cToEag(a1cPercent) {
  const eagMgDl = Number((28.7 * a1cPercent - 46.7).toFixed(0));
  const eagMmol = Number((eagMgDl / 18.0182).toFixed(1));
  let status = 'Normal Range (< 5.7%)';
  let badgeClass = 'fc-badge-ok';

  if (a1cPercent >= 5.7 && a1cPercent < 6.5) {
    status = 'Prediabetes Range (5.7%–6.4%)';
    badgeClass = 'fc-badge-warn';
  } else if (a1cPercent >= 6.5) {
    status = 'Diabetes Diagnostic Range (≥ 6.5%)';
    badgeClass = 'fc-badge-high';
  }
  return { a1c: Number(a1cPercent.toFixed(1)), eagMgDl, eagMmol, status, badgeClass };
}

export function eagToA1c(eagValue, unit = 'mgdl') {
  const mgDl = unit === 'mmol' ? eagValue * 18.0182 : eagValue;
  const a1c = Number(((mgDl + 46.7) / 28.7).toFixed(1));
  return a1cToEag(a1c);
}

export function computeFoodGl(gi, totalCarbs, fiber = 0) {
  const netCarbs = Math.max(0, totalCarbs - fiber);
  const gl = Number(((gi * netCarbs) / 100).toFixed(1));
  return { netCarbs: Number(netCarbs.toFixed(1)), gl };
}

export function glLevel(gl) {
  return gl <= 10 ? 'low' : gl < 20 ? 'medium' : 'high';
}

export function classifyGl(gl) {
  const level = glLevel(gl);
  if (level === 'low') return { label: 'Low Glycemic Load (≤ 10)', badgeClass: 'fc-badge-ok' };
  if (level === 'medium') return { label: 'Medium Glycemic Load (> 10 and < 20)', badgeClass: 'fc-badge-warn' };
  return { label: 'High Glycemic Load (≥ 20)', badgeClass: 'fc-badge-high' };
}
