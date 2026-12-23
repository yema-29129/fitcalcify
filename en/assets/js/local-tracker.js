function escapeHtml(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function csvCell(value) {
  const text = String(value);
  // Quoting alone does not stop spreadsheet software from interpreting formulas.
  const prefix = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) ? "'" : '';
  return `"${prefix}${text.replaceAll('"', '""')}"`;
}

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export class LocalHealthTracker {
  constructor(storageKey, options = {}) {
    this.storageKey = `fc_tracker_${storageKey}`;
    this.label = options.label || 'Value';
    this.unit = options.unit || '';
    this.maxEntries = options.maxEntries || 50;
  }

  getEntries() {
    this.readError = false;
    try {
      const raw = localStorage.getItem(this.storageKey);
      const entries = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(entries) || !entries.every(e => e && Number.isFinite(e.value)
          && typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date))) {
        throw new Error('Unreadable log');
      }
      return entries.slice(-this.maxEntries);
    } catch {
      this.readError = true;
      return [];
    }
  }

  addEntry(value, meta = '') {
    const entries = this.getEntries();
    if (this.readError || !Number.isFinite(Number(value))) return null;
    entries.push({ id: Date.now(), date: localDate(), value: Number(value), meta: String(meta) });
    const trimmed = entries.slice(-this.maxEntries);
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return null;
    }
  }

  clear() {
    try {
      localStorage.removeItem(this.storageKey);
      return true;
    } catch {
      return false;
    }
  }

  exportCsv(filename = 'health-log.csv') {
    const entries = this.getEntries();
    if (!entries.length) return;
    const rows = [
      ['Date saved', `${this.label} (${this.unit})`, 'Notes'],
      ...entries.map(e => [e.date, e.value, e.meta ?? '']),
    ];
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  renderChartSvg(entries) {
    if (entries.length < 2) return '<p class="fc-muted">Save at least 2 readings to see a trend in the order you saved them.</p>';
    const values = entries.map(e => e.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const unit = escapeHtml(this.unit);
    const points = entries.map((e, i) => {
      const x = (24 + i * 472 / (entries.length - 1)).toFixed(1);
      const y = min === max ? 78 : (124 - (e.value - min) * 92 / (max - min)).toFixed(1);
      return { x, y, title: `${escapeHtml(e.date)} · ${escapeHtml(e.value)} ${unit}` };
    });
    return `<svg class="fc-trend-svg" viewBox="0 0 520 156" role="img" aria-label="${escapeHtml(this.label)} trend in save order">
      <path d="M24 32H496M24 78H496M24 124H496" stroke="#d1e0dd" stroke-dasharray="4 4"/>
      <polyline fill="none" stroke="#0f766e" stroke-width="2.5" points="${points.map(p => `${p.x},${p.y}`).join(' ')}"/>
      ${points.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#0f766e"><title>${p.title}</title></circle>`).join('')}
      <g fill="#415950" font-size="14"><text x="20" y="19">Max ${max} ${unit}</text><text x="20" y="148">Min ${min} ${unit}</text></g>
    </svg>`;
  }

  renderPanel(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const entries = this.getEntries();
    const disabled = entries.length ? '' : 'disabled';
    const rows = entries.slice().reverse().map(e => `<tr>
      <td>${escapeHtml(e.date)}</td><td><strong>${e.value}</strong> ${escapeHtml(this.unit)}</td>
      <td>${escapeHtml(e.meta || '—')}</td></tr>`).join('');
    el.innerHTML = `<section class="fc-tracker-box">
      <div class="fc-tracker-head">
        <h2>Private Local Log</h2>
        <p class="fc-privacy-badge">Stored locally · No sign-up · Only in this browser</p>
      </div>
      <p class="fc-muted fc-log-notice">The latest ${this.maxEntries} readings are visible to anyone using this browser profile. Clearing site data removes them. PDFs and CSVs are separate copies.</p>
      ${this.readError ? '<p role="alert">This log cannot be read. Check browser storage permissions, or clear this log to start over.</p>' : this.renderChartSvg(entries)}
      ${rows ? `<div class="fc-table-scroll"><table class="fc-log-table"><thead><tr><th>Date saved</th><th>${escapeHtml(this.label)}</th><th>Details</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <div class="fc-tracker-actions">
        <button type="button" class="fc-btn-secondary" data-action="print" ${disabled}>Print / Save Doctor PDF</button>
        <button type="button" class="fc-btn-secondary" data-action="csv" ${disabled}>Export CSV</button>
        <button type="button" class="fc-btn-ghost" data-action="clear" ${this.readError ? '' : disabled}>Clear</button>
      </div>
      <div role="status"></div>
    </section>`;
    el.querySelector('[data-action="print"]').onclick = () => window.print();
    el.querySelector('[data-action="csv"]').onclick = () => this.exportCsv(`${this.storageKey}.csv`);
    el.querySelector('[data-action="clear"]').onclick = () => {
      if (!confirm('Clear all locally saved entries for this calculator?')) return;
      const cleared = this.clear();
      this.renderPanel(containerId);
      el.querySelector('[role="status"]').textContent = cleared ? 'Local log cleared.' : 'Unable to clear this log.';
    };
  }
}
