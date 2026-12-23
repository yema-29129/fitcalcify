import { computeMacros, LB_TO_KG, IN_TO_CM } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeMacros };

export function initMacroCalculator() {
  const unitSel = document.getElementById('macro-unit');
  const weightEl = document.getElementById('macro-weight');
  const ftWrap = document.getElementById('macro-ft-wrap');
  const inWrap = document.getElementById('macro-in-wrap');
  const cmWrap = document.getElementById('macro-cm-wrap');
  const ftEl = document.getElementById('macro-ft');
  const inEl = document.getElementById('macro-in');
  const cmEl = document.getElementById('macro-cm');
  if (!unitSel || !weightEl) return;

  function syncUnits(convertValues = false) {
    const isImp = unitSel.value === 'imperial';
    ftWrap.hidden = !isImp;
    inWrap.hidden = !isImp;
    cmWrap.hidden = isImp;
    ftEl.required = isImp;
    cmEl.required = !isImp;
    document.querySelector('label[for="macro-weight"]').textContent = isImp ? 'Body weight (lb)' : 'Body weight (kg)';
    if (convertValues && weightEl.value) {
      if (isImp) {
        weightEl.value = (weightEl.valueAsNumber / LB_TO_KG).toFixed(1);
        const totalIn = (cmEl.valueAsNumber || 170) / IN_TO_CM;
        ftEl.value = Math.floor(totalIn / 12);
        inEl.value = Math.round(totalIn % 12);
      } else {
        weightEl.value = (weightEl.valueAsNumber * LB_TO_KG).toFixed(1);
        const totalIn = (ftEl.valueAsNumber || 5) * 12 + (inEl.valueAsNumber || 0);
        cmEl.value = Math.round(totalIn * IN_TO_CM);
      }
    }
  }
  unitSel.addEventListener('change', () => syncUnits(true));
  syncUnits(false);

  bindTrackedCalculator({
    id: 'macro',
    storageKey: 'macros',
    label: 'Daily calorie target',
    unit: 'kcal',
    saveLabel: 'Save Macros Locally',
    category: 'body',
    calculate() {
      const isImp = unitSel.value === 'imperial';
      const sex = document.getElementById('macro-sex').value;
      const age = document.getElementById('macro-age').valueAsNumber;
      const weightRaw = weightEl.valueAsNumber;
      const weightKg = isImp ? weightRaw * LB_TO_KG : weightRaw;
      const heightCm = isImp
        ? ((ftEl.valueAsNumber || 0) * 12 + (inEl.valueAsNumber || 0)) * IN_TO_CM
        : cmEl.valueAsNumber;
      const activity = document.getElementById('macro-activity').value;
      const goal = document.getElementById('macro-goal').value;
      const style = document.getElementById('macro-style').value;
      const meals = Number(document.getElementById('macro-meals').value) || 3;

      const r = computeMacros({ sex, age, weightKg, heightCm, activity, goal, style, meals });
      return {
        value: r.targetKcal,
        meta: `${r.proteinG}g P / ${r.carbsG}g C / ${r.fatG}g F (${goal.replace('_', ' ')})`,
        html: `<span class="fc-badge fc-badge-ok">Daily Macro &amp; Calorie Target</span>
          <div class="fc-result-big">${r.targetKcal.toLocaleString()} kcal · ${r.proteinG}P / ${r.carbsG}C / ${r.fatG}F</div>
          <p>Estimated maintenance TDEE: <strong>${r.tdee.toLocaleString()} kcal/day</strong> (resting BMR ${r.primaryBmr.toLocaleString()} kcal).</p>
          <ul>
            <li><strong>Protein:</strong> ${r.proteinG} g/day (${r.proteinPct}% of calories · ${r.proteinG * 4} kcal)</li>
            <li><strong>Carbohydrates:</strong> ${r.carbsG} g/day (${r.carbsPct}% of calories · ${r.carbsG * 4} kcal)</li>
            <li><strong>Dietary Fat:</strong> ${r.fatG} g/day (${r.fatPct}% of calories · ${r.fatG * 9} kcal)</li>
            <li><strong>Per meal (${r.perMeal.meals} meals/day):</strong> ~${r.perMeal.kcal} kcal · ${r.perMeal.proteinG}g protein · ${r.perMeal.carbsG}g carbs · ${r.perMeal.fatG}g fat</li>
            <li><strong>Daily fiber benchmark:</strong> ~${r.fiberG} g/day</li>
          </ul>`,
      };
    },
  });
}
