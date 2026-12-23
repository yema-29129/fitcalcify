import { computeBmr, LB_TO_KG, IN_TO_CM } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeBmr };

export function initBmrCalculator() {
  const unitSel = document.getElementById('bmr-unit');
  const weightEl = document.getElementById('bmr-weight');
  const ftWrap = document.getElementById('bmr-ft-wrap');
  const inWrap = document.getElementById('bmr-in-wrap');
  const cmWrap = document.getElementById('bmr-cm-wrap');
  const ftEl = document.getElementById('bmr-ft');
  const inEl = document.getElementById('bmr-in');
  const cmEl = document.getElementById('bmr-cm');
  if (!unitSel || !weightEl) return;

  function syncUnits(convertValues = false) {
    const isImp = unitSel.value === 'imperial';
    ftWrap.hidden = !isImp;
    inWrap.hidden = !isImp;
    cmWrap.hidden = isImp;
    ftEl.required = isImp;
    cmEl.required = !isImp;
    document.querySelector('label[for="bmr-weight"]').textContent = isImp ? 'Body weight (lb)' : 'Body weight (kg)';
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
    id: 'bmr',
    storageKey: 'bmr',
    label: 'Resting BMR',
    unit: 'kcal/day',
    saveLabel: 'Save BMR Locally',
    category: 'body',
    calculate() {
      const isImp = unitSel.value === 'imperial';
      const sex = document.getElementById('bmr-sex').value;
      const age = document.getElementById('bmr-age').valueAsNumber;
      const weightRaw = weightEl.valueAsNumber;
      const weightKg = isImp ? weightRaw * LB_TO_KG : weightRaw;
      const heightCm = isImp
        ? ((ftEl.valueAsNumber || 0) * 12 + (inEl.valueAsNumber || 0)) * IN_TO_CM
        : cmEl.valueAsNumber;
      const bfVal = document.getElementById('bmr-bf').value;
      const bodyFatPercent = bfVal ? Number(bfVal) : undefined;

      const r = computeBmr({ sex, age, weightKg, heightCm, bodyFatPercent });
      const weightLabel = isImp ? `${weightRaw} lb` : `${weightRaw} kg`;
      return {
        value: r.primaryBmr,
        meta: `${weightLabel}, age ${age}, ${r.equationUsed}`,
        html: `<span class="fc-badge fc-badge-ok">Resting Metabolic Baseline (${r.equationUsed})</span>
          <div class="fc-result-big">${r.primaryBmr.toLocaleString()} kcal / day</div>
          <p>Your body expends roughly <strong>${r.hourlyKcal} kcal/hour</strong> at complete rest just to sustain vital organs, brain activity, and core temperature.</p>
          <ul>
            <li><strong>Mifflin-St Jeor (1990 clinical standard):</strong> ${r.mifflinBmr.toLocaleString()} kcal/day</li>
            <li><strong>Revised Harris-Benedict (1984):</strong> ${r.harrisBmr.toLocaleString()} kcal/day</li>
            <li><strong>Katch-McArdle (Lean-mass formula):</strong> ${r.katchBmr ? `${r.katchBmr.toLocaleString()} kcal/day (est. lean mass ${r.leanMassKg} kg)` : 'Enter body fat % above to compare'}</li>
          </ul>
          <p class="fc-muted">Eating chronically below your BMR without medical supervision accelerates lean muscle loss and fatigue.</p>`,
      };
    },
  });
}
