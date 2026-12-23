import { computeGlp1Protein } from './formulas.js';
import { bindTrackedCalculator } from './tracked-calculator.js';
export { computeGlp1Protein };

export function initGlp1Calculator() {
  const unit = document.getElementById('glp1-unit');
  const current = document.getElementById('glp1-cur-weight');
  const goal = document.getElementById('glp1-goal-weight');
  if (!unit || !current || !goal) return;
  unit.addEventListener('change', () => {
    const factor = unit.value === 'kg' ? 0.45359237 : 1 / 0.45359237;
    for (const input of [current, goal]) {
      if (input.value) input.value = (input.valueAsNumber * factor).toFixed(1);
    }
  });
  bindTrackedCalculator({
    id: 'glp1', storageKey: 'glp1_protein', label: 'Protein target', unit: 'g/day',
    saveLabel: 'Save Result Locally',
    calculate() {
      const currentWeight = current.valueAsNumber;
      const goalWeight = goal.value ? goal.valueAsNumber : currentWeight;
      const activity = document.getElementById('glp1-activity').value;
      const r = computeGlp1Protein({ currentWeight, goalWeight, activity, unit: unit.value });
      return {
        value: r.targetProtein,
        meta: `Current ${currentWeight} ${unit.value}, goal ${goal.value ? goalWeight + ' ' + unit.value : 'omitted'}, ${activity}`,
        html: `<span class="fc-badge fc-badge-ok">Estimated protein target</span>
          <div class="fc-result-big">${r.targetProtein} g / day</div>
          <p>Planning range of <strong>${r.minProtein}–${r.maxProtein} g/day</strong> using a reference weight of ${r.refKg} kg.</p>
          <ul>
            <li>3 meals of about <strong>${r.perMeal3} g</strong> each</li>
            <li>4 smaller meals of about <strong>${r.perMeal4} g</strong> each</li>
            <li>Estimated daily fluid baseline of <strong>${r.waterLiters.toFixed(1)} L</strong></li>
          </ul>
          <p>Ask your care team about personal protein or fluid limits, especially with kidney or heart disease.</p>`,
      };
    },
  });
}
