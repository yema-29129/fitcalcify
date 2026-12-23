import { computeBmi, LB_TO_KG, IN_TO_CM } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeBmi };

export function initBmiCalculator() {
  const unitSel = document.getElementById('bmi-unit');
  const weightEl = document.getElementById('bmi-weight');
  const waistEl = document.getElementById('bmi-waist');
  const ftWrap = document.getElementById('bmi-ft-wrap');
  const inWrap = document.getElementById('bmi-in-wrap');
  const cmWrap = document.getElementById('bmi-cm-wrap');
  const ftEl = document.getElementById('bmi-ft');
  const inEl = document.getElementById('bmi-in');
  const cmEl = document.getElementById('bmi-cm');
  if (!unitSel || !weightEl) return;

  function syncUnits(convertValues = false) {
    const isImp = unitSel.value === 'imperial';
    ftWrap.hidden = !isImp;
    inWrap.hidden = !isImp;
    cmWrap.hidden = isImp;
    ftEl.required = isImp;
    cmEl.required = !isImp;
    document.querySelector('label[for="bmi-weight"]').textContent = isImp ? 'Body weight (lb)' : 'Body weight (kg)';
    document.querySelector('label[for="bmi-waist"]').textContent = isImp
      ? 'Waist circumference (in, optional)'
      : 'Waist circumference (cm, optional)';
    if (convertValues) {
      if (weightEl.value) {
        weightEl.value = isImp
          ? (weightEl.valueAsNumber / LB_TO_KG).toFixed(1)
          : (weightEl.valueAsNumber * LB_TO_KG).toFixed(1);
      }
      if (waistEl.value) {
        waistEl.value = isImp
          ? (waistEl.valueAsNumber / IN_TO_CM).toFixed(1)
          : (waistEl.valueAsNumber * IN_TO_CM).toFixed(1);
      }
      if (isImp) {
        const totalIn = (cmEl.valueAsNumber || 170) / IN_TO_CM;
        ftEl.value = Math.floor(totalIn / 12);
        inEl.value = Math.round(totalIn % 12);
      } else {
        const totalIn = (ftEl.valueAsNumber || 5) * 12 + (inEl.valueAsNumber || 0);
        cmEl.value = Math.round(totalIn * IN_TO_CM);
      }
    }
  }
  unitSel.addEventListener('change', () => syncUnits(true));
  syncUnits(false);

  bindTrackedCalculator({
    id: 'bmi',
    storageKey: 'bmi',
    label: 'BMI',
    unit: 'kg/m²',
    saveLabel: 'Save BMI Locally',
    category: 'body',
    calculate() {
      const isImp = unitSel.value === 'imperial';
      const weightRaw = weightEl.valueAsNumber;
      const weightKg = isImp ? weightRaw * LB_TO_KG : weightRaw;
      const heightCm = isImp
        ? ((ftEl.valueAsNumber || 0) * 12 + (inEl.valueAsNumber || 0)) * IN_TO_CM
        : cmEl.valueAsNumber;
      const waistRaw = waistEl.value ? waistEl.valueAsNumber : undefined;
      const waistCm = waistRaw ? (isImp ? waistRaw * IN_TO_CM : waistRaw) : undefined;
      const cutoff = document.getElementById('bmi-cutoff').value;

      const r = computeBmi({ weightKg, heightCm, waistCm, cutoff });
      const rangeStr = isImp
        ? `${r.minHealthyLb}–${r.maxHealthyLb} lb (${r.minHealthyKg}–${r.maxHealthyKg} kg)`
        : `${r.minHealthyKg}–${r.maxHealthyKg} kg (${r.minHealthyLb}–${r.maxHealthyLb} lb)`;
      const whtrLine = r.whtr
        ? `<li><strong>Waist-to-Height Ratio (WHtR):</strong> ${r.whtr.toFixed(2)} — ${r.whtrNote}</li>`
        : '<li><strong>Tip:</strong> Add waist circumference above to check central adiposity (Waist-to-Height Ratio &lt; 0.50).</li>';

      return {
        value: r.bmi,
        meta: `${isImp ? weightRaw + ' lb' : weightRaw + ' kg'}${r.whtr ? `, WHtR ${r.whtr.toFixed(2)}` : ''} (${cutoff === 'asian' ? 'Asian WHO' : 'Standard WHO'})`,
        html: `<span class="fc-badge ${r.badgeClass}">${r.category}</span>
          <div class="fc-result-big">BMI ${r.bmi.toFixed(1)} kg/m²</div>
          <ul>
            <li><strong>Reference weight band for your height:</strong> ${rangeStr}</li>
            ${whtrLine}
          </ul>
          <p class="fc-muted">BMI screens weight relative to height; it does not distinguish skeletal muscle from visceral fat.</p>`,
      };
    },
  });
}
