import { LocalHealthTracker } from './local-tracker.js';
import { renderMonetizationBlock } from './monetization.js';

// The renderers below this boundary supply only numeric results and fixed UI copy.
export function bindTrackedCalculator({ id, storageKey, label, unit, saveLabel, calculate }) {
  const form = document.getElementById(`${id}-form`);
  const result = document.getElementById(`${id}-result`);
  if (!form || !result) return;
  const panel = `${id}-tracker`;
  const tracker = new LocalHealthTracker(storageKey, { label, unit });
  tracker.renderPanel(panel);
  renderMonetizationBlock(`${id}-monetize`, id === 'glp1' ? 'glp1' : 'metabolic');

  // Hide stale results as soon as any measurement or unit changes.
  form.addEventListener('input', () => { result.hidden = true; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const { html, value, meta } = calculate();
    result.hidden = false;
    result.innerHTML = `<div class="fc-result-box">
      ${html}
      <button type="button" id="${id}-save-btn" class="fc-btn-secondary">${saveLabel}</button>
      <span class="fc-save-status" role="status"></span>
    </div>`;
    result.querySelector('button').onclick = () => {
      const saved = tracker.addEntry(value, meta);
      tracker.renderPanel(panel);
      result.querySelector('[role="status"]').textContent = saved
        ? 'Saved in this browser.'
        : 'Could not save. Check your browser’s site storage settings and available space.';
    };
  });
}
