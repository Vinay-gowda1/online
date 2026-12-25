/**
 * charts.js
 * -----------------------------------------------------------------------------
 * Zero-dependency interactive SVG chart builders for the dashboard.
 * Every chart supports dynamic hover tooltips, accessible labels, and optional
 * click callbacks (e.g., click a donut slice to filter by signal, or click a
 * scatter point to open the plain-language Transaction Inspection Drawer).
 */

const SIGNAL_COLORS = {
  Normal: '#0F766E',
  Unusual: '#D97706',
  Review: '#BE123C',
};

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTooltip() {
  let tip = document.getElementById('chart-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'chart-tooltip';
    tip.className = 'chart-tooltip';
    tip.setAttribute('role', 'status');
    tip.setAttribute('aria-live', 'polite');
    document.body.appendChild(tip);
  }
  return tip;
}

function bindTooltip(el, html) {
  const tip = getTooltip();
  el.addEventListener('pointerenter', (e) => {
    tip.innerHTML = html;
    tip.classList.add('visible');
    positionTooltip(e, tip);
  });
  el.addEventListener('pointermove', (e) => positionTooltip(e, tip));
  el.addEventListener('pointerleave', () => tip.classList.remove('visible'));
  el.addEventListener('blur', () => tip.classList.remove('visible'));
}

function positionTooltip(e, tip) {
  const offset = 14;
  const maxX = window.innerWidth - tip.offsetWidth - 12;
  const maxY = window.innerHeight - tip.offsetHeight - 12;
  const x = Math.min(Math.max(12, e.clientX + offset), Math.max(12, maxX));
  const y = Math.min(Math.max(12, e.clientY + offset), Math.max(12, maxY));
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}

function renderEmpty(container, message) {
  container.innerHTML = `<div class="chart-empty">${escapeHTML(message)}</div>`;
}

/** 1. Signal Distribution Donut Chart (Normal / Unusual / Review) */
export function renderSignalDonut(container, signalCounts, activeSignal, onSelectSignal) {
  const entries = [
    { key: 'Normal', count: signalCounts.Normal || 0, color: SIGNAL_COLORS.Normal },
    { key: 'Unusual', count: signalCounts.Unusual || 0, color: SIGNAL_COLORS.Unusual },
    { key: 'Review', count: signalCounts.Review || 0, color: SIGNAL_COLORS.Review },
  ];
  const total = entries.reduce((s, e) => s + e.count, 0);
  if (total === 0) {
    renderEmpty(container, 'No rows match the current filter.');
    return;
  }

  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const r = 74;
  const stroke = 26;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  const segmentsSVG = entries
    .filter((e) => e.count > 0)
    .map((e) => {
      const frac = e.count / total;
      const dash = frac * circumference;
      const isDimmed = activeSignal !== 'All' && activeSignal !== e.key;
      const seg = `<circle
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="${e.color}"
        stroke-width="${activeSignal === e.key ? stroke + 4 : stroke}"
        stroke-dasharray="${dash} ${circumference - dash}"
        stroke-dashoffset="${-offset}"
        transform="rotate(-90 ${cx} ${cy})"
        class="donut-seg ${isDimmed ? 'dimmed' : ''}"
        data-signal="${e.key}"
        tabindex="0"
        role="button"
        aria-label="${e.key}: ${e.count} records (${(frac * 100).toFixed(1)}%)"
      />`;
      offset += dash;
      return seg;
    })
    .join('');

  const legendHTML = entries
    .map((e) => {
      const pct = ((e.count / total) * 100).toFixed(1);
      const selected = activeSignal === e.key ? 'active' : '';
      return `
        <button type="button" class="donut-legend-item ${selected}" data-signal="${e.key}">
          <span class="dot" style="background:${e.color}"></span>
          <span class="label">${e.key}</span>
          <span class="val">${e.count.toLocaleString()}</span>
          <span class="pct">${pct}%</span>
        </button>`;
    })
    .join('');

  container.innerHTML = `
    <div class="donut-layout">
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-label="Signal distribution chart">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="${stroke}" />
          ${segmentsSVG}
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donut-center-num">${total.toLocaleString()}</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-center-lbl">records</text>
        </svg>
      </div>
      <div class="donut-legend">${legendHTML}</div>
    </div>
  `;

  entries.forEach((e) => {
    const pct = ((e.count / total) * 100).toFixed(1);
    const tipHTML = `<strong>${e.key}</strong><br>${e.count.toLocaleString()} records (${pct}%)<br><span class="tip-hint">Click to filter</span>`;
    container.querySelectorAll(`[data-signal="${e.key}"]`).forEach((el) => {
      if (el.tagName.toLowerCase() === 'circle') {
        bindTooltip(el, tipHTML);
      }
      el.addEventListener('click', () => {
        if (typeof onSelectSignal === 'function') {
          onSelectSignal(activeSignal === e.key ? 'All' : e.key);
        }
      });
      el.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          el.click();
        }
      });
    });
  });
}

/** 2. Monthly Transaction Volume & Flagged Breakdown Bar Chart */
export function renderMonthlyTrendChart(container, monthlyData, currency = '£') {
  if (!monthlyData || monthlyData.length === 0) {
    renderEmpty(container, 'No valid dates found for timeline chart.');
    return;
  }

  const width = 560;
  const height = 240;
  const pad = { top: 20, right: 20, bottom: 38, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxCount = Math.max(...monthlyData.map((d) => d.count), 1);
  const yTicks = 4;
  const gridSVG = Array.from({ length: yTicks + 1 }, (_, i) => {
    const val = Math.round((maxCount / yTicks) * i);
    const y = pad.top + plotH - (val / maxCount) * plotH;
    return `
      <line x1="${pad.left}" x2="${width - pad.right}" y1="${y}" y2="${y}" class="chart-grid" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" class="chart-axis-text">${val}</text>
    `;
  }).join('');

  const slotW = plotW / monthlyData.length;
  const barW = Math.min(42, Math.max(8, slotW * 0.62));

  const barsSVG = monthlyData
    .map((d, i) => {
      const cx = pad.left + slotW * i + slotW / 2;
      const x = cx - barW / 2;
      const totalH = (d.count / maxCount) * plotH;
      const flaggedH = (d.flagged / maxCount) * plotH;
      const normalH = Math.max(0, totalH - flaggedH);
      const yNormal = pad.top + plotH - normalH;
      const yFlagged = yNormal - flaggedH;
      const showLabel = monthlyData.length <= 12 || i % Math.ceil(monthlyData.length / 8) === 0;
      const shortMonth = d.month.length === 7 ? d.month.slice(2) : d.month;

      return `
        <g class="bar-group" data-idx="${i}">
          <rect x="${x}" y="${pad.top}" width="${barW}" height="${plotH}" fill="transparent" />
          <rect x="${x}" y="${yNormal}" width="${barW}" height="${normalH}" rx="3" fill="#1D4ED8" opacity="0.85" />
          ${flaggedH > 0 ? `<rect x="${x}" y="${yFlagged}" width="${barW}" height="${flaggedH}" rx="3" fill="#BE123C" />` : ''}
          ${showLabel ? `<text x="${cx}" y="${height - 14}" text-anchor="middle" class="chart-axis-text">${escapeHTML(shortMonth)}</text>` : ''}
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="240" aria-label="Monthly transaction and flagged count chart">
        ${gridSVG}
        ${barsSVG}
      </svg>
      <div class="inline-legend">
        <span><i style="background:#1D4ED8"></i> Normal rows</span>
        <span><i style="background:#BE123C"></i> Flagged (Unusual + Review)</span>
      </div>
    </div>
  `;

  monthlyData.forEach((d, i) => {
    const group = container.querySelector(`.bar-group[data-idx="${i}"]`);
    if (group) {
      const html = `<strong>${escapeHTML(d.month)}</strong><br>
        Total rows: <b>${d.count.toLocaleString()}</b><br>
        Flagged: <b>${d.flagged.toLocaleString()}</b> (${d.review} Review)<br>
        Gross sales: <b>${currency}${d.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b>`;
      bindTooltip(group, html);
    }
  });
}

/** 3. Top Countries Horizontal Bar Chart (click to filter) */
export function renderCountryChart(container, countries, activeCountry, onSelectCountry) {
  const top = (countries || []).slice(0, 7);
  if (top.length === 0) {
    renderEmpty(container, 'No country records match the current filter.');
    return;
  }

  const maxCount = Math.max(...top.map((c) => c.count), 1);

  container.innerHTML = `
    <div class="hbar-list" role="list" aria-label="Top countries by transaction count">
      ${top
        .map((c) => {
          const totalPct = (c.count / maxCount) * 100;
          const flaggedPct = c.count > 0 ? ((c.review + c.unusual) / c.count) * 100 : 0;
          const selected = activeCountry === c.country ? 'active' : '';
          return `
            <button type="button" class="hbar-row ${selected}" data-country="${escapeHTML(c.country)}">
              <div class="hbar-meta">
                <span class="hbar-name">${escapeHTML(c.country)}</span>
                <span class="hbar-num">${c.count.toLocaleString()} <small>(${c.review} review)</small></span>
              </div>
              <div class="hbar-track">
                <div class="hbar-fill" style="width:${Math.max(totalPct, 2)}%">
                  <div class="hbar-flagged" style="width:${flaggedPct}%"></div>
                </div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
    <div class="inline-legend">
      <span><i style="background:#1D4ED8"></i> Normal share</span>
      <span><i style="background:#BE123C"></i> Flagged share (click country to filter)</span>
    </div>
  `;

  top.forEach((c) => {
    const btn = container.querySelector(`[data-country="${CSS.escape(c.country)}"]`);
    if (!btn) return;
    const rate = c.count ? (((c.review + c.unusual) / c.count) * 100).toFixed(1) : '0.0';
    bindTooltip(
      btn,
      `<strong>${escapeHTML(c.country)}</strong><br>
       Rows: <b>${c.count.toLocaleString()}</b><br>
       Unusual: <b>${c.unusual}</b> • Review: <b>${c.review}</b> (${rate}% flagged)`
    );
    btn.addEventListener('click', () => {
      if (typeof onSelectCountry === 'function') {
        onSelectCountry(activeCountry === c.country ? 'All' : c.country);
      }
    });
  });
}

/** 4. Quantity vs. Unit Price Scatter Plot (log-scaled, clickable dots) */
export function renderScatterChart(container, records, currency = '£', onSelectRow) {
  const valid = records.filter((r) => Math.abs(r.Quantity) > 0 && r.UnitPrice > 0).slice(0, 450);
  if (valid.length === 0) {
    renderEmpty(container, 'No rows with positive unit price and non-zero quantity to plot.');
    return;
  }

  const width = 560;
  const height = 250;
  const pad = { top: 18, right: 20, bottom: 42, left: 54 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Use log10 scale so bulk outliers & normal orders are both readable
  const xs = valid.map((r) => Math.log10(Math.max(Math.abs(r.Quantity), 1)));
  const ys = valid.map((r) => Math.log10(Math.max(r.UnitPrice, 0.1)));
  const minX = 0;
  const maxX = Math.max(...xs, 1.5) * 1.05;
  const minY = Math.min(...ys, -0.3) - 0.1;
  const maxY = Math.max(...ys, 1.5) * 1.05;

  const scaleX = (v) => pad.left + ((Math.log10(Math.max(Math.abs(v), 1)) - minX) / (maxX - minX)) * plotW;
  const scaleY = (v) => pad.top + plotH - ((Math.log10(Math.max(v, 0.1)) - minY) / (maxY - minY)) * plotH;

  const xTickVals = [1, 10, 50, 100, 500, 1000].filter((v) => Math.log10(v) <= maxX + 0.05);
  const yTickVals = [0.5, 1, 5, 10, 50, 100, 300].filter((v) => Math.log10(v) >= minY && Math.log10(v) <= maxY + 0.05);

  const gridSVG = [
    ...xTickVals.map((v) => {
      const x = scaleX(v);
      return `<line x1="${x}" x2="${x}" y1="${pad.top}" y2="${pad.top + plotH}" class="chart-grid" />
        <text x="${x}" y="${height - 20}" text-anchor="middle" class="chart-axis-text">${v}</text>`;
    }),
    ...yTickVals.map((v) => {
      const y = scaleY(v);
      return `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y}" y2="${y}" class="chart-grid" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" class="chart-axis-text">${currency}${v}</text>`;
    }),
  ].join('');

  // Draw Normal dots first so Review/Unusual stand out cleanly on top
  const ordered = [...valid].sort((a, b) => {
    const rank = { Normal: 0, Unusual: 1, Review: 2 };
    return rank[a.Signal] - rank[b.Signal];
  });

  const dotsSVG = ordered
    .map((r) => {
      const cx = scaleX(r.Quantity);
      const cy = scaleY(r.UnitPrice);
      const rad = r.Signal === 'Review' ? 6 : r.Signal === 'Unusual' ? 5 : 3.8;
      const color = SIGNAL_COLORS[r.Signal] || '#1D4ED8';
      return `<circle
        cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad}"
        fill="${color}" fill-opacity="${r.Signal === 'Normal' ? 0.55 : 0.9}"
        stroke="#ffffff" stroke-width="${r.Signal === 'Normal' ? 0.6 : 1.3}"
        class="scatter-dot" data-rowid="${r._rowId}"
        tabindex="0" role="button"
        aria-label="Invoice ${escapeHTML(r.InvoiceNo)}, Qty ${r.Quantity}, Price ${r.UnitPrice}, ${r.Signal}"
      />`;
    })
    .join('');

  container.innerHTML = `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="250" aria-label="Quantity versus Unit Price scatter plot (log scale)">
        ${gridSVG}
        <text x="${pad.left + plotW / 2}" y="${height - 4}" text-anchor="middle" class="chart-axis-title">|Quantity| (log scale)</text>
        <text x="14" y="${pad.top + plotH / 2}" text-anchor="middle" transform="rotate(-90 14 ${pad.top + plotH / 2})" class="chart-axis-title">Unit Price (log)</text>
        ${dotsSVG}
      </svg>
      <div class="inline-legend">
        <span><i style="background:#0F766E"></i> Normal</span>
        <span><i style="background:#D97706"></i> Unusual</span>
        <span><i style="background:#BE123C"></i> Review</span>
        <span class="muted-note">Click any point to inspect reason${records.length > 450 ? ' (showing first 450 valid points)' : ''}</span>
      </div>
    </div>
  `;

  ordered.forEach((r) => {
    const dot = container.querySelector(`.scatter-dot[data-rowid="${r._rowId}"]`);
    if (!dot) return;
    bindTooltip(
      dot,
      `<strong>${escapeHTML(r.InvoiceNo)}</strong> · <span style="color:${SIGNAL_COLORS[r.Signal]}">${r.Signal}</span><br>
       ${escapeHTML(r.Description.slice(0, 34))}<br>
       Qty: <b>${r.Quantity}</b> | Price: <b>${currency}${r.UnitPrice.toFixed(2)}</b><br>
       Score: <b>${r.AnomalyScore}/100</b>`
    );
    dot.addEventListener('click', () => {
      if (typeof onSelectRow === 'function') onSelectRow(r._rowId);
    });
    dot.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        dot.click();
      }
    });
  });
}

/** 5. Hourly Activity Pattern Bar Chart (shows off-hours highlights) */
export function renderHourlyChart(container, hourlyData, offStart = 22, offEnd = 6) {
  if (!hourlyData || hourlyData.length === 0) {
    renderEmpty(container, 'No hour timestamps available.');
    return;
  }

  const width = 560;
  const height = 185;
  const pad = { top: 16, right: 16, bottom: 32, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.max(...hourlyData.map((h) => h.count), 1);
  const slotW = plotW / 24;
  const barW = Math.max(6, slotW - 4);

  const isOff = (hr) => (offStart > offEnd ? hr >= offStart || hr < offEnd : hr >= offStart && hr < offEnd);

  const bars = hourlyData
    .map((h) => {
      const x = pad.left + h.hour * slotW + 2;
      const barH = (h.count / maxVal) * plotH;
      const y = pad.top + plotH - barH;
      const flaggedH = (h.flagged / maxVal) * plotH;
      const fill = isOff(h.hour) ? '#D97706' : '#0F766E';

      return `
        <g class="hour-bar" data-hr="${h.hour}">
          <rect x="${x}" y="${pad.top}" width="${barW}" height="${plotH}" fill="${isOff(h.hour) ? '#FEF3C7' : 'transparent'}" opacity="0.45" />
          <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="2" fill="${fill}" opacity="0.82" />
          ${flaggedH > 0 ? `<rect x="${x}" y="${y}" width="${barW}" height="${Math.min(flaggedH, barH)}" rx="2" fill="#BE123C" />` : ''}
          ${h.hour % 3 === 0 ? `<text x="${x + barW / 2}" y="${height - 12}" text-anchor="middle" class="chart-axis-text">${String(h.hour).padStart(2, '0')}</text>` : ''}
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="185" aria-label="Hourly transaction distribution chart">
        <line x1="${pad.left}" x2="${width - pad.right}" y1="${pad.top + plotH}" y2="${pad.top + plotH}" class="chart-grid" />
        <text x="${pad.left - 8}" y="${pad.top + 10}" text-anchor="end" class="chart-axis-text">${maxVal}</text>
        <text x="${pad.left - 8}" y="${pad.top + plotH}" text-anchor="end" class="chart-axis-text">0</text>
        ${bars}
      </svg>
      <div class="inline-legend">
        <span><i style="background:#0F766E"></i> Daytime hours</span>
        <span><i style="background:#D97706"></i> Off-hours window</span>
        <span><i style="background:#BE123C"></i> Flagged</span>
      </div>
    </div>
  `;

  hourlyData.forEach((h) => {
    const g = container.querySelector(`.hour-bar[data-hr="${h.hour}"]`);
    if (g) {
      bindTooltip(
        g,
        `<strong>${String(h.hour).padStart(2, '0')}:00 – ${String(h.hour).padStart(2, '0')}:59</strong><br>
         Rows: <b>${h.count}</b><br>Flagged: <b>${h.flagged}</b>${isOff(h.hour) ? '<br><span class="tip-hint">Inside off-hours rule</span>' : ''}`
      );
    }
  });
}

/** 6. Anomaly Rule Frequency Bar List (click to filter by rule) */
export function renderRuleBreakdown(container, rules, ruleCounts, totalRows, activeRule, onSelectRule) {
  const sorted = rules
    .map((r) => ({ ...r, count: ruleCounts[r.id] || 0 }))
    .sort((a, b) => b.count - a.count);
  const maxVal = Math.max(...sorted.map((r) => r.count), 1);

  container.innerHTML = `
    <div class="hbar-list">
      ${sorted
        .map((r) => {
          const pct = (r.count / maxVal) * 100;
          const share = totalRows ? ((r.count / totalRows) * 100).toFixed(1) : '0.0';
          const active = activeRule === r.id ? 'active' : '';
          return `
            <button type="button" class="hbar-row ${active}" data-rule="${r.id}">
              <div class="hbar-meta">
                <span class="hbar-name">${escapeHTML(r.label)} <span class="tiny-tag">${escapeHTML(r.type)}</span></span>
                <span class="hbar-num">${r.count} <small>(${share}%)</small></span>
              </div>
              <div class="hbar-track">
                <div class="hbar-fill rule-fill" style="width:${r.count > 0 ? Math.max(pct, 3) : 0}%"></div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  sorted.forEach((r) => {
    const el = container.querySelector(`[data-rule="${r.id}"]`);
    if (!el) return;
    bindTooltip(el, `<strong>${escapeHTML(r.label)}</strong><br>${escapeHTML(r.summary)}<br><span class="tip-hint">Click to filter table</span>`);
    el.addEventListener('click', () => {
      if (typeof onSelectRule === 'function') {
        onSelectRule(activeRule === r.id ? 'All' : r.id);
      }
    });
  });
}
