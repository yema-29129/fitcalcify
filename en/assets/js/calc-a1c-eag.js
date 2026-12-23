import { a1cToEag, eagToA1c } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { a1cToEag, eagToA1c };

export function initA1cCalculator() {
  const mode = document.getElementById('a1c-mode');
  const input = document.getElementById('a1c-input');
  if (!mode || !input) return;
  const modes = {
    a1c: ['Hemoglobin A1C (%)', 'e.g. 7.0', 1.7, 100],
    eag_mgdl: ['Average glucose (mg/dL)', 'e.g. 154', 1, 2823],
    eag_mmol: ['Average glucose (mmol/L)', 'e.g. 8.5', 0.1, 156.6],
  };
  function updateMode() {
    const [label, placeholder, min, max] = modes[mode.value];
    input.labels[0].textContent = label;
    Object.assign(input, { placeholder, min, max });
  }
  mode.addEventListener('change', () => {
    input.value = '';
    updateMode();
  });
  updateMode();
  bindTrackedCalculator({
    id: 'a1c', storageKey: 'a1c_history', label: 'A1C', unit: '%',
    saveLabel: 'Save A1C Locally',
    calculate() {
      const value = input.valueAsNumber;
      const reverse = mode.value !== 'a1c';
      const mmol = mode.value === 'eag_mmol';
      const r = reverse ? eagToA1c(value, mmol ? 'mmol' : 'mgdl') : a1cToEag(value);
      const glucose = `${r.eagMgDl} mg/dL (${r.eagMmol.toFixed(1)} mmol/L)`;
      const source = `${value} ${mmol ? 'mmol/L' : 'mg/dL'}`;
      return {
        value: r.a1c,
        meta: reverse ? `Estimated from average glucose ${source}` : `Entered A1C, eAG ${glucose}`,
        html: `<span class="fc-badge ${r.badgeClass}">${reverse ? 'Estimated A1C' : r.status}</span>
          <div class="fc-result-big">${reverse ? `≈ ${r.a1c.toFixed(1)}% A1C` : glucose}</div>
          <p>${reverse ? `Based on ${source}. A calculated A1C cannot be used for diagnosis.` : `Estimated average glucose for an A1C of ${r.a1c.toFixed(1)}%. Confirm any diagnosis with your clinician.`}</p>
          <p class="fc-muted">ADAG formula (Nathan et al., 2008) · eAG in mg/dL = 28.7 × A1C − 46.7</p>`,
      };
    },
  });
}
