import { computeHomaIr } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeHomaIr };

export function initHomaIrCalculator() {
  const insulinUnit = document.getElementById('homa-insulin-unit');
  if (!insulinUnit) return;
  const showConversion = () => {
    document.getElementById('homa-conversion').hidden = insulinUnit.value !== 'pmol';
  };
  insulinUnit.addEventListener('change', showConversion);
  showConversion();
  bindTrackedCalculator({
    id: 'homa', storageKey: 'homa_ir', label: 'HOMA-IR', unit: 'score',
    saveLabel: 'Save Lab Result Locally',
    calculate() {
      const glucose = document.getElementById('homa-glucose').valueAsNumber;
      const glucoseUnit = document.getElementById('homa-glucose-unit').value;
      const insulin = document.getElementById('homa-insulin').valueAsNumber;
      const r = computeHomaIr({ glucose, glucoseUnit, insulin, insulinUnit: insulinUnit.value });
      const factor = insulinUnit.value === 'pmol' ? ' (pmol/L ÷ 6.945)' : '';
      return {
        value: r.score,
        meta: `Glucose ${r.glucoseMgDl} mg/dL, insulin ${r.insulinUuMl} µU/mL${factor}`,
        html: `<span class="fc-badge ${r.badgeClass}">${r.category}</span>
          <div class="fc-result-big">HOMA-IR ${r.score.toFixed(2)}</div>
          <p>${r.note} These example bands cannot diagnose insulin resistance.</p>
          <p class="fc-muted">HOMA1 approximation from Matthews et al. (1985) using ${r.glucoseMgDl} mg/dL × ${r.insulinUuMl} µU/mL${factor} ÷ 405. Displayed inputs are rounded.</p>`,
      };
    },
  });
}
