import { renderMonetizationBlock } from './monetization.js';

export const PRESET_FOODS = [
  { name: 'White Rice (1 cup cooked)', gi: 73, carbs: 45, fiber: 0.6 },
  { name: 'Brown Rice (1 cup cooked)', gi: 50, carbs: 45, fiber: 3.5 },
  { name: 'Rolled Oats (1 cup cooked)', gi: 55, carbs: 27, fiber: 4.0 },
  { name: 'Sourdough Bread (1 slice)', gi: 54, carbs: 20, fiber: 1.5 },
  { name: 'Sweet Potato (1 medium boiled)', gi: 46, carbs: 24, fiber: 3.8 },
  { name: 'Lentils (1 cup cooked)', gi: 32, carbs: 40, fiber: 15.6 },
  { name: 'Apple (1 medium)', gi: 36, carbs: 25, fiber: 4.4 },
  { name: 'Banana (1 medium ripe)', gi: 51, carbs: 27, fiber: 3.1 },
  { name: 'Greek Yogurt Plain (1 cup)', gi: 11, carbs: 9, fiber: 0 },
  { name: 'Quinoa (1 cup cooked)', gi: 53, carbs: 39, fiber: 5.2 },
];

import { computeFoodGl, classifyGl } from './formulas.js';
export { computeFoodGl, classifyGl };

export function initGlCalculator() {
  const form = document.getElementById('gl-form');
  const list = document.getElementById('gl-meal-list');
  const summary = document.getElementById('gl-summary');
  const preset = document.getElementById('gl-preset');
  if (!form || !list || !summary || !preset) return;
  const items = [];
  const fields = ['name', 'gi', 'carbs', 'fiber'].map(id => document.getElementById('gl-' + id));
  const [name, gi, carbs, fiber] = fields;
  renderMonetizationBlock('gl-monetize', 'metabolic');
  PRESET_FOODS.forEach((food, i) => preset.add(new Option(`${food.name} (GI ${food.gi})`, i)));
  preset.addEventListener('change', () => {
    const food = PRESET_FOODS[preset.value];
    for (const field of fields) field.value = food?.[field.id.slice(3)] ?? '';
  });
  for (const field of fields) field.addEventListener('input', () => { preset.value = ''; });

  function render() {
    list.replaceChildren();
    for (const [i, item] of items.entries()) {
      const row = list.insertRow();
      for (const text of [item.name, item.gi, `${item.netCarbs} g`, item.gl]) {
        row.insertCell().textContent = text;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fc-btn-ghost';
      button.dataset.remove = i;
      button.setAttribute('aria-label', `Remove ${item.name}`);
      button.textContent = 'Remove';
      button.onclick = () => {
        items.splice(i, 1);
        render();
        (list.rows[Math.min(i, items.length - 1)]?.querySelector('button') || preset).focus();
      };
      row.insertCell().append(button);
    }

    list.closest('.fc-table-scroll').hidden = summary.hidden = !items.length;
    if (!items.length) {
      summary.replaceChildren();
      return;
    }
    const total = key => Number(items.reduce((sum, item) => sum + item[key], 0).toFixed(1));
    const gl = total('gl');
    const status = classifyGl(gl);
    summary.innerHTML = `<div class="fc-result-box">
      <span class="fc-badge ${status.badgeClass}">${status.label}</span>
      <div class="fc-result-big">Total Meal GL: ${gl}</div>
      <p>Total Net Carbs: <strong>${total('netCarbs')} g</strong></p>
      <p>The badge uses single-serving bands. Protein, fat and fiber can change how a mixed meal affects your glucose.</p>
    </div>`;
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const food = computeFoodGl(gi.valueAsNumber, carbs.valueAsNumber, fiber.valueAsNumber || 0);
    items.push({ ...food, gi: gi.valueAsNumber, name: name.value.trim() || 'Custom Food' });
    render();
    form.reset();
  });
  render();
}
