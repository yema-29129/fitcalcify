// Shared by all browser calculators and the Cloudflare Worker. Round only at output boundaries.

export const LB_TO_KG = 0.45359237;
export const IN_TO_CM = 2.54;

export function toKg(weight, unit = 'lb') {
  return unit === 'lb' ? weight * LB_TO_KG : weight;
}

export function toCm({ unit = 'imperial', heightCm, heightFt = 0, heightIn = 0 }) {
  return unit === 'imperial' ? (heightFt * 12 + heightIn) * IN_TO_CM : heightCm;
}

export function computeGlp1Protein({ currentWeight, goalWeight, unit = 'lb', activity = 'moderate' }) {
  const curKg = toKg(currentWeight, unit);
  const goalKg = goalWeight > 0 ? toKg(goalWeight, unit) : curKg;

  // Use current weight when no lower goal is supplied. Adjusted reference weight prevents unrealistic targets at higher BMI.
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

export function computeBmr({ sex = 'female', age, weightKg, heightCm, bodyFatPercent }) {
  const sexOffset = sex === 'male' ? 5 : -161;
  const mifflin = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
  const harris = sex === 'male'
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.330 * age;

  const hasBf = Number.isFinite(bodyFatPercent) && bodyFatPercent > 2 && bodyFatPercent < 75;
  const leanMassKg = hasBf ? weightKg * (1 - bodyFatPercent / 100) : null;
  const katch = hasBf ? 370 + 21.6 * leanMassKg : null;
  const primary = hasBf ? katch : mifflin;

  return {
    primaryBmr: Math.round(primary),
    equationUsed: hasBf ? 'Katch-McArdle (Lean Mass)' : 'Mifflin-St Jeor (1990)',
    mifflinBmr: Math.round(mifflin),
    harrisBmr: Math.round(harris),
    katchBmr: katch ? Math.round(katch) : null,
    leanMassKg: leanMassKg ? Number(leanMassKg.toFixed(1)) : null,
    hourlyKcal: Number((primary / 24).toFixed(1)),
  };
}

export const PAL_FACTORS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function computeTdee({ sex = 'female', age, weightKg, heightCm, activity = 'moderate', bodyFatPercent }) {
  const bmrData = computeBmr({ sex, age, weightKg, heightCm, bodyFatPercent });
  const pal = PAL_FACTORS[activity] || 1.55;
  const tdee = Math.round(bmrData.primaryBmr * pal);
  const floor = sex === 'male' ? 1500 : 1200;
  const mildCut = Math.max(floor, tdee - 250);
  const moderateCut = Math.max(floor, tdee - 500);
  const leanGain = tdee + 250;

  return {
    ...bmrData,
    pal,
    tdee,
    mildCut,
    moderateCut,
    leanGain,
    floorApplied: tdee - 500 < floor,
    floorKcal: floor,
  };
}

export function computeBmi({ weightKg, heightCm, waistCm, cutoff = 'who' }) {
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const overThreshold = cutoff === 'asian' ? 23.0 : 25.0;
  const obeseThreshold = cutoff === 'asian' ? 27.5 : 30.0;

  let category = 'Healthy Weight Range';
  let badgeClass = 'fc-badge-ok';
  if (bmi < 18.5) {
    category = 'Underweight (< 18.5)';
    badgeClass = 'fc-badge-warn';
  } else if (bmi >= overThreshold && bmi < obeseThreshold) {
    category = `Overweight (${overThreshold.toFixed(1)}–${(obeseThreshold - 0.1).toFixed(1)})`;
    badgeClass = 'fc-badge-warn';
  } else if (bmi >= obeseThreshold) {
    category = `Obesity Range (≥ ${obeseThreshold.toFixed(1)})`;
    badgeClass = 'fc-badge-high';
  } else {
    category = `Normal Range (18.5–${(overThreshold - 0.1).toFixed(1)})`;
  }

  const minHealthyKg = Number((18.5 * heightM * heightM).toFixed(1));
  const maxHealthyKg = Number(((overThreshold - 0.1) * heightM * heightM).toFixed(1));

  let whtr = null;
  let whtrNote = null;
  if (Number.isFinite(waistCm) && waistCm > 25) {
    whtr = Number((waistCm / heightCm).toFixed(2));
    if (whtr < 0.5) {
      whtrNote = 'Below 0.50 (NICE healthy central adiposity boundary)';
    } else if (whtr < 0.6) {
      whtrNote = '0.50–0.59 (Increased central adiposity — discuss metabolic labs)';
    } else {
      whtrNote = '0.60 or above (High central adiposity indicator)';
    }
  }

  return {
    bmi,
    category,
    badgeClass,
    minHealthyKg,
    maxHealthyKg,
    minHealthyLb: Math.round(minHealthyKg / LB_TO_KG),
    maxHealthyLb: Math.round(maxHealthyKg / LB_TO_KG),
    whtr,
    whtrNote,
  };
}

export function computeMacros({
  sex = 'female',
  age,
  weightKg,
  heightCm,
  activity = 'moderate',
  goal = 'cut',
  style = 'balanced',
  meals = 3,
}) {
  const { tdee, primaryBmr } = computeTdee({ sex, age, weightKg, heightCm, activity });
  const goalMultipliers = {
    cut: 0.80,
    mild_cut: 0.90,
    recomp: 0.95,
    maintain: 1.00,
    lean_gain: 1.10,
  };
  const floor = sex === 'male' ? 1500 : 1200;
  const targetKcal = Math.max(floor, Math.round(tdee * (goalMultipliers[goal] || 0.80)));

  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const idealKg = 24 * heightM * heightM;
  const refKg = bmi > 30 ? idealKg + 0.25 * (weightKg - idealKg) : weightKg;

  const proteinFactor = goal === 'recomp' || goal === 'cut' ? 1.75 : 1.6;
  const proteinG = Math.round(refKg * proteinFactor);
  const proteinKcal = proteinG * 4;

  const fatShareMap = {
    balanced: 0.30,
    low_carb: 0.40,
    high_carb: 0.24,
  };
  const desiredFatKcal = targetKcal * (fatShareMap[style] || 0.30);
  const minFatG = Math.round(refKg * 0.65);
  const fatG = Math.max(minFatG, Math.round(desiredFatKcal / 9));
  const fatKcal = fatG * 9;

  const remainingKcal = Math.max(120, targetKcal - proteinKcal - fatKcal);
  const carbsG = Math.round(remainingKcal / 4);
  const actualKcal = proteinG * 4 + fatG * 9 + carbsG * 4;
  const fiberG = Math.max(25, Math.round((actualKcal / 1000) * 14));

  return {
    tdee,
    primaryBmr,
    targetKcal: actualKcal,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    proteinPct: Math.round(((proteinG * 4) / actualKcal) * 100),
    carbsPct: Math.round(((carbsG * 4) / actualKcal) * 100),
    fatPct: Math.round(((fatG * 9) / actualKcal) * 100),
    perMeal: {
      meals,
      kcal: Math.round(actualKcal / meals),
      proteinG: Math.round(proteinG / meals),
      carbsG: Math.round(carbsG / meals),
      fatG: Math.round(fatG / meals),
    },
  };
}
