import { computeTdee, LB_TO_KG, IN_TO_CM } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeTdee };

export function initTdeeCalculator() {
  const unitSel = document.getElementById('tdee-unit');
  const weightEl = document.getElementById('tdee-weight');
  const ftWrap = document.getElementById('tdee-ft-wrap');
  const inWrap = document.getElementById('tdee-in-wrap');
  const cmWrap = document.getElementById('tdee-cm-wrap');
  const ftEl = document.getElementById('tdee-ft');
  const inEl = document.getElementById('tdee-in');
  const cmEl = document.getElementById('tdee-cm');
  if (!unitSel || !weightEl) return;

  function syncUnits(convertValues = false) {
    const isImp = unitSel.value === 'imperial';
    ftWrap.hidden = !isImp;
    inWrap.hidden = !isImp;
    cmWrap.hidden = isImp;
    ftEl.required = isImp;
    cmEl.required = !isImp;
    document.querySelector('label[for="tdee-weight"]').textContent = isImp ? 'Body weight (lb)' : 'Body weight (kg)';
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
    id: 'tdee',
    storageKey: 'tdee',
    label: 'Maintenance TDEE',
    unit: 'kcal/day',
    saveLabel: 'Save TDEE Locally',
    category: 'body',
    calculate() {
      const isImp = unitSel.value === 'imperial';
      const sex = document.getElementById('tdee-sex').value;
      const age = document.getElementById('tdee-age').valueAsNumber;
      const weightRaw = weightEl.valueAsNumber;
      const weightKg = isImp ? weightRaw * LB_TO_KG : weightRaw;
      const heightCm = isImp
        ? ((ftEl.valueAsNumber || 0) * 12 + (inEl.valueAsNumber || 0)) * IN_TO_CM
        : cmEl.valueAsNumber;
      const activity = document.getElementById('tdee-activity').value;
      const bfVal = document.getElementById('tdee-bf').value;
      const bodyFatPercent = bfVal ? Number(bfVal) : undefined;

      const r = computeTdee({ sex, age, weightKg, heightCm, activity, bodyFatPercent });
      const weightLabel = isImp ? `${weightRaw} lb` : `${weightRaw} kg`;
      return {
        value: r.tdee,
        meta: `${weightLabel}, PAL ${r.pal} (${activity}), BMR ${r.primaryBmr} kcal`,
        html: `<span class="fc-badge fc-badge-ok">Estimated Daily Energy Expenditure</span>
          <div class="fc-result-big">${r.tdee.toLocaleString()} kcal / day</div>
          <p>Resting BMR baseline: <strong>${r.primaryBmr.toLocaleString()} kcal/day</strong> via ${r.equationUsed} × <strong>${r.pal}</strong> activity multiplier.</p>
          <ul>
            <li><strong>Mild fat-loss deficit (−250 kcal):</strong> ~${r.mildCut.toLocaleString()} kcal/day (~0.5 lb/week pace)</li>
            <li><strong>Moderate fat-loss deficit (−500 kcal):</strong> ~${r.moderateCut.toLocaleString()} kcal/day (~1.0 lb/week pace)${r.floorApplied ? ` <em>(floored at ${r.floorKcal} kcal safety baseline)</em>` : ''}</li>
            <li><strong>Weight maintenance:</strong> ~${r.tdee.toLocaleString()} kcal/day</li>
            <li><strong>Lean muscle gain (+250 kcal):</strong> ~${r.leanGain.toLocaleString()} kcal/day</li>
          </ul>
          <p class="fc-muted">Track real scale trend over 2–3 weeks and adjust by 150–200 kcal if rate of change differs from expected.</p>`,
      };
    },
  });
}
