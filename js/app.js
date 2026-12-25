/**
 * app.js
 * -----------------------------------------------------------------------------
 * Main controller for the Online Retail Fraud & Anomaly Analysis dashboard.
 * Wires together:
 *   - Presentation reference data (projectData.js)
 *   - Clearly labeled synthetic demo data (sampleData.js)
 *   - Zero-dependency CSV upload, column mapping & export (csvEngine.js)
 *   - Transparent rule-based & statistical anomaly engine (anomalyEngine.js)
 *   - Interactive SVG charts (charts.js)
 *   - Multi-view SPA navigation, filters, sorting, pagination & review drawer
 */

import {
  PROJECT_META,
  TEAM_MEMBERS,
  PROBLEM_SOLUTION,
  PROJECT_SCOPE,
  WORKFLOW_STEPS,
  TOOLCHAIN,
  WINDOWS_COMMANDS,
  SCHEMA_FIELDS,
  SEM_III_OUTCOMES,
  ROADMAP,
  ANALYTICAL_QUESTIONS,
  SLIDE_TRACEABILITY,
  ASSUMPTIONS,
} from './projectData.js';
import { DEMO_DATASET_INFO, DEMO_ROWS } from './sampleData.js';
import {
  TARGET_FIELDS,
  parseCSVText,
  autoMapColumns,
  normalizeMappedRows,
  buildCSVString,
  downloadCSVFile,
} from './csvEngine.js';
import {
  DEFAULT_THRESHOLDS,
  ANOMALY_RULES,
  analyzeTransactions,
  buildSummaryStats,
} from './anomalyEngine.js';
import {
  renderSignalDonut,
  renderMonthlyTrendChart,
  renderCountryChart,
  renderScatterChart,
  renderHourlyChart,
  renderRuleBreakdown,
} from './charts.js';

const PAGE_SIZE = 15;

const VIEW_TITLES = {
  dashboard: ['Interactive Anomaly Dashboard', 'Project 15 • Semester III • Rule-Based & Statistical Review'],
  overview: ['Project Overview', 'Problem, Solution, Scope & 4-Member Team'],
  workflow: ['Analysis Workflow & Methods', '5-Stage Pipeline, Python Stack & Transparent Anomaly Rules'],
  dataset: ['Dataset, CSV Upload & Schema', 'Local Browser CSV Analysis & Live Data Quality Profile'],
  findings: ['Findings & Future Roadmap', 'Active Dataset Observations, Outcomes & Sem IV–VI Plan'],
  assumptions: ['Assumptions & Sources', 'Transparency Notes, Limitations & Privacy Architecture'],
};

/** Central client-side application state (no backend or external store needed). */
const state = {
  activeView: 'dashboard',
  isDemo: true,
  sourceName: DEMO_DATASET_INFO.sourceName,
  currency: DEMO_DATASET_INFO.currency,
  truncationNote: '',
  parseWarnings: '',
  rawRecords: [...DEMO_ROWS],
  thresholds: { ...DEFAULT_THRESHOLDS },
  analyzedRecords: [],
  fullSummary: null,
  filters: {
    search: '',
    signal: 'All',
    country: 'All',
    rule: 'All',
  },
  sort: {
    key: 'AnomalyScore',
    dir: 'desc',
  },
  page: 1,
  // Local session-only review labels keyed by rowId (reset on page reload / new CSV)
  reviewDecisions: new Map(),
  // Temporary parsed upload held while user confirms column mapping
  pendingUpload: null,
};

/* ------------------------- Helpers ------------------------- */

function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(val) {
  const num = Number(val) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}${state.currency}${Math.abs(num).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMoneyCompact(val) {
  const num = Number(val) || 0;
  return `${state.currency}${num.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function getBadgeClass(signal) {
  if (signal === 'Review') return 'badge-review';
  if (signal === 'Unusual') return 'badge-unusual';
  return 'badge-normal';
}

function getReviewStatusBadge(rowId) {
  const decision = state.reviewDecisions.get(rowId) || 'Pending';
  if (decision === 'Cleared') return '<span class="badge badge-normal">Checked • OK</span>';
  if (decision === 'Escalated') return '<span class="badge badge-review">Escalated</span>';
  return '<span class="badge badge-muted">Pending</span>';
}

/* ------------------------- Navigation ------------------------- */

function switchView(viewId) {
  if (!VIEW_TITLES[viewId]) viewId = 'dashboard';
  state.activeView = viewId;

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewId}`);
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const isActive = btn.dataset.view === viewId;
    btn.classList.toggle('active', isActive);
    if (isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  const [title, sub] = VIEW_TITLES[viewId];
  document.getElementById('topbar-title').textContent = title;
  document.getElementById('topbar-sub').textContent = sub;

  // Close mobile sidebar if open
  closeMobileMenu();

  // Keep URL hash synchronized without breaking history
  if (window.location.hash !== `#${viewId}`) {
    history.replaceState(null, '', `#${viewId}`);
  }
}

function openMobileMenu() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebar-backdrop').classList.add('open');
  document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'true');
}

function closeMobileMenu() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
  document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'false');
}

/* ------------------------- Data Processing ------------------------- */

function recomputeAnalysis() {
  const { records, summary } = analyzeTransactions(state.rawRecords, state.thresholds);
  state.analyzedRecords = records;
  state.fullSummary = summary;
  populateFilterDropdowns();
  renderAllDynamic();
}

function getFilteredRecords() {
  const q = state.filters.search.trim().toLowerCase();
  return state.analyzedRecords.filter((r) => {
    if (state.filters.signal !== 'All' && r.Signal !== state.filters.signal) return false;
    if (state.filters.country !== 'All' && r.Country !== state.filters.country) return false;
    if (state.filters.rule !== 'All' && !r.FlagIds.includes(state.filters.rule)) return false;
    if (q) {
      const hay = `${r.InvoiceNo} ${r.StockCode} ${r.Description} ${r.CustomerID} ${r.Country} ${r.InvoiceDate}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function sortRecords(list) {
  const { key, dir } = state.sort;
  const mult = dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const va = a[key];
    const vb = b[key];
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * mult;
    return String(va ?? '').localeCompare(String(vb ?? '')) * mult;
  });
}

function populateFilterDropdowns() {
  const countrySel = document.getElementById('filter-country');
  const prevCountry = state.filters.country;
  const countries = state.fullSummary.countries.map((c) => c.country);
  countrySel.innerHTML =
    '<option value="All">All Countries</option>' +
    countries.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
  countrySel.value = countries.includes(prevCountry) ? prevCountry : 'All';
  state.filters.country = countrySel.value;

  const ruleSel = document.getElementById('filter-rule');
  if (ruleSel.options.length <= 1) {
    ruleSel.innerHTML =
      '<option value="All">All Rules</option>' +
      ANOMALY_RULES.map((r) => `<option value="${r.id}">${escapeHTML(r.label)}</option>`).join('');
  }
}

/* ------------------------- Dynamic Rendering ------------------------- */

function renderSourceIndicators() {
  const pill = document.getElementById('dataset-badge');
  const tagText = state.isDemo ? 'Demo Data' : 'Uploaded CSV';
  pill.textContent = state.isDemo ? 'DEMO / SAMPLE DATA' : 'UPLOADED CSV (LOCAL)';
  pill.classList.toggle('user-csv', !state.isDemo);

  ['chart-tag-1', 'chart-tag-2', 'dq-badge', 'findings-badge'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = state.isDemo ? 'Demo Data' : 'Uploaded CSV';
    el.className = `badge ${state.isDemo ? 'badge-muted' : 'badge-normal'}`;
  });

  const heroNote = document.getElementById('hero-dataset-note');
  if (state.isDemo) {
    heroNote.innerHTML = `Currently showing <strong>${state.fullSummary.totalRows} synthetic demo rows</strong> modeled on the UCI Online Retail schema. These numbers are illustrative examples — <strong>not measured project findings</strong>. Upload your real project CSV to run local browser analysis.`;
  } else {
    heroNote.innerHTML = `Analyzing <strong>${escapeHTML(state.sourceName)}</strong> locally in your browser (<strong>${state.fullSummary.totalRows.toLocaleString()} rows</strong>, ${escapeHTML(state.fullSummary.dateRange.min)} to ${escapeHTML(state.fullSummary.dateRange.max)}). ${escapeHTML(state.truncationNote)} Flagged records still require human review.`;
  }

  document.getElementById('dq-source-subtitle').textContent = `Active source: ${state.sourceName} (${tagText})`;
  document.getElementById('findings-source-note').textContent = state.isDemo
    ? 'Calculated from synthetic demo rows for demonstration only — NOT measured project findings.'
    : `Calculated live in your browser from uploaded file "${state.sourceName}".`;
}

function renderAllDynamic() {
  renderSourceIndicators();
  const filtered = getFilteredRecords();
  const filteredSummary = buildSummaryStats(filtered, state.fullSummary.stats);

  renderKPIs(filteredSummary);
  renderCharts(filtered, filteredSummary);
  renderTable(filtered);
  renderDataQualityProfile();
  renderLiveFindings();
}

function renderKPIs(summary) {
  const isFiltered = summary.totalRows !== state.fullSummary.totalRows;
  const tag = state.isDemo ? 'Demo sample' : 'Uploaded CSV';
  const filterNote = isFiltered ? `of ${state.fullSummary.totalRows.toLocaleString()} total` : tag;

  const cards = [
    {
      label: 'Total Rows',
      value: summary.totalRows.toLocaleString(),
      note: filterNote,
      cls: '',
    },
    {
      label: 'Unique Invoices',
      value: summary.uniqueInvoices.toLocaleString(),
      note: `${summary.uniqueCustomers.toLocaleString()} identified customers`,
      cls: '',
    },
    {
      label: 'Flagged for Review',
      value: summary.signalCounts.Review.toLocaleString(),
      note: `${summary.totalRows ? ((summary.signalCounts.Review / summary.totalRows) * 100).toFixed(1) : '0.0'}% of shown rows`,
      cls: 'kpi-review',
    },
    {
      label: 'Unusual Patterns',
      value: summary.signalCounts.Unusual.toLocaleString(),
      note: `${summary.totalRows ? ((summary.signalCounts.Unusual / summary.totalRows) * 100).toFixed(1) : '0.0'}% single/mild signals`,
      cls: 'kpi-unusual',
    },
    {
      label: 'Data / Return Issues',
      value: summary.dataIssueRows.toLocaleString(),
      note: `${summary.cancellations} cancels • ${summary.missingCustomer} no ID`,
      cls: 'kpi-unusual',
    },
    {
      label: 'Gross Line Value',
      value: formatMoneyCompact(summary.grossValue),
      note: 'Excludes returns & cancels',
      cls: 'kpi-normal',
    },
  ];

  document.getElementById('kpi-grid').innerHTML = cards
    .map(
      (c) => `
      <div class="kpi-card ${c.cls}">
        <span class="kpi-label">${escapeHTML(c.label)}</span>
        <span class="kpi-value">${escapeHTML(c.value)}</span>
        <span class="kpi-note">${escapeHTML(c.note)}</span>
      </div>`
    )
    .join('');
}

function renderCharts(filtered, filteredSummary) {
  renderSignalDonut(
    document.getElementById('chart-donut'),
    filteredSummary.signalCounts,
    state.filters.signal,
    (sig) => {
      state.filters.signal = sig;
      document.getElementById('filter-signal').value = sig;
      state.page = 1;
      renderAllDynamic();
    }
  );

  renderMonthlyTrendChart(
    document.getElementById('chart-monthly'),
    filteredSummary.monthlyTrend,
    state.currency
  );

  renderCountryChart(
    document.getElementById('chart-countries'),
    filteredSummary.countries,
    state.filters.country,
    (country) => {
      state.filters.country = country;
      document.getElementById('filter-country').value = country;
      state.page = 1;
      renderAllDynamic();
    }
  );

  renderScatterChart(
    document.getElementById('chart-scatter'),
    filtered,
    state.currency,
    (rowId) => openInspectionDrawer(rowId)
  );

  renderHourlyChart(
    document.getElementById('chart-hourly'),
    filteredSummary.hourlyActivity,
    state.thresholds.offHoursStart,
    state.thresholds.offHoursEnd
  );

  renderRuleBreakdown(
    document.getElementById('chart-rules'),
    ANOMALY_RULES,
    filteredSummary.ruleCounts,
    filteredSummary.totalRows,
    state.filters.rule,
    (ruleId) => {
      state.filters.rule = ruleId;
      document.getElementById('filter-rule').value = ruleId;
      state.page = 1;
      renderAllDynamic();
    }
  );
}

function renderTable(filtered) {
  const sorted = sortRecords(filtered);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;

  const startIdx = (state.page - 1) * PAGE_SIZE;
  const slice = sorted.slice(startIdx, startIdx + PAGE_SIZE);

  const tbody = document.getElementById('tx-table-body');
  if (slice.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-light)">No transactions match the current filters. Try resetting filters.</td></tr>';
  } else {
    tbody.innerHTML = slice
      .map((r) => {
        const reasonsHTML =
          r.Flags.length === 0
            ? '<span style="color:var(--text-light);font-size:12px">Within baseline</span>'
            : r.Flags.slice(0, 2)
                .map((f) => `<span class="reason-pill">${escapeHTML(f.label)}</span>`)
                .join('') +
              (r.Flags.length > 2 ? `<span class="reason-pill">+${r.Flags.length - 2} more</span>` : '');

        return `
          <tr class="clickable-row" data-rowid="${r._rowId}" tabindex="0">
            <td class="mono" style="font-weight:600;color:var(--navy)">${escapeHTML(r.InvoiceNo)}</td>
            <td class="mono" style="font-size:12px;white-space:nowrap">${escapeHTML(r.InvoiceDate)}</td>
            <td style="min-width:170px">
              <div style="font-weight:500">${escapeHTML(r.Description)}</div>
              <div style="font-size:11.5px;color:var(--text-light)">Cust: ${escapeHTML(r.CustomerID || '(Blank)')}</div>
            </td>
            <td class="num-col">${r.Quantity.toLocaleString()}</td>
            <td class="num-col">${formatMoney(r.UnitPrice)}</td>
            <td class="num-col" style="font-weight:600">${formatMoney(r.TotalValue)}</td>
            <td>${escapeHTML(r.Country)}</td>
            <td class="num-col" style="font-weight:700">${r.AnomalyScore}</td>
            <td style="min-width:185px">
              <div style="margin-bottom:3px"><span class="badge ${getBadgeClass(r.Signal)}">${r.Signal}</span></div>
              <div>${reasonsHTML}</div>
            </td>
            <td>${getReviewStatusBadge(r._rowId)}</td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.clickable-row').forEach((tr) => {
      const id = Number(tr.dataset.rowid);
      tr.addEventListener('click', () => openInspectionDrawer(id));
      tr.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openInspectionDrawer(id);
        }
      });
    });
  }

  // Update sort header indicators
  document.querySelectorAll('thead th.sortable').forEach((th) => {
    const base = th.dataset.baseLabel || th.textContent.replace(/ [▲▼]$/, '');
    th.dataset.baseLabel = base;
    if (th.dataset.sort === state.sort.key) {
      th.textContent = `${base} ${state.sort.dir === 'asc' ? '▲' : '▼'}`;
    } else {
      th.textContent = base;
    }
  });

  // Summary & pagination
  const endIdx = Math.min(startIdx + PAGE_SIZE, total);
  document.getElementById('table-summary-text').textContent =
    total === 0
      ? 'Showing 0 rows'
      : `Showing ${startIdx + 1}–${endIdx} of ${total.toLocaleString()} matching rows (page ${state.page} of ${totalPages})`;

  const pag = document.getElementById('table-pagination');
  pag.innerHTML = `
    <button type="button" class="btn btn-sm" id="page-prev" ${state.page <= 1 ? 'disabled' : ''}>← Prev</button>
    <button type="button" class="btn btn-sm" id="page-next" ${state.page >= totalPages ? 'disabled' : ''}>Next →</button>
  `;
  const prevBtn = document.getElementById('page-prev');
  const nextBtn = document.getElementById('page-next');
  if (prevBtn) prevBtn.addEventListener('click', () => { state.page--; renderTable(filtered); });
  if (nextBtn) nextBtn.addEventListener('click', () => { state.page++; renderTable(filtered); });
}

/* ------------------------- Inspection Drawer ------------------------- */

function openInspectionDrawer(rowId) {
  const row = state.analyzedRecords.find((r) => r._rowId === rowId);
  if (!row) return;

  const currentDecision = state.reviewDecisions.get(rowId) || 'Pending';
  const barColor =
    row.Signal === 'Review' ? '#BE123C' : row.Signal === 'Unusual' ? '#D97706' : '#0F766E';

  const flagsHTML =
    row.Flags.length === 0
      ? `<div class="flag-detail-card ok">
           <strong>No Anomaly Rules Triggered</strong>
           <p>This transaction sits within the typical baseline range for quantity, unit price, timing, and customer activity in the current dataset.</p>
         </div>`
      : row.Flags.map(
          (f) => `
          <div class="flag-detail-card">
            <strong>${escapeHTML(f.label)}</strong>
            <p>${escapeHTML(f.plainText)}</p>
          </div>`
        ).join('');

  document.getElementById('drawer-title').textContent = `Inspect Invoice ${row.InvoiceNo}`;
  document.getElementById('drawer-body').innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <span class="badge ${getBadgeClass(row.Signal)}">${row.Signal} Signal</span>
      <span class="mono" style="font-size:13px;color:var(--text-muted)">Row #${row._rowId} • ${state.isDemo ? 'Demo Data' : 'Uploaded CSV'}</span>
    </div>

    <div style="margin-top:12px">
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600">
        <span>Anomaly Score</span>
        <span class="mono">${row.AnomalyScore} / 100</span>
      </div>
      <div class="score-bar">
        <div class="score-bar-fill" style="width:${row.AnomalyScore}%;background:${barColor}"></div>
      </div>
      <div style="font-size:11.5px;color:var(--text-light)">
        Normal: 0–${state.thresholds.unusualCutoff - 1} • Unusual: ${state.thresholds.unusualCutoff}–${state.thresholds.reviewCutoff - 1} • Review: ${state.thresholds.reviewCutoff}–100
      </div>
    </div>

    <div class="detail-kv">
      <div class="kv-box"><span>Invoice / Order ID</span><strong>${escapeHTML(row.InvoiceNo)}</strong></div>
      <div class="kv-box"><span>Invoice Date</span><strong>${escapeHTML(row.InvoiceDate)}</strong></div>
      <div class="kv-box"><span>Customer ID</span><strong>${escapeHTML(row.CustomerID || '(Missing)')}</strong></div>
      <div class="kv-box"><span>Country</span><strong>${escapeHTML(row.Country)}</strong></div>
      <div class="kv-box"><span>Quantity</span><strong>${row.Quantity.toLocaleString()}</strong></div>
      <div class="kv-box"><span>Unit Price</span><strong>${formatMoney(row.UnitPrice)}</strong></div>
      <div class="kv-box"><span>Total Value</span><strong>${formatMoney(row.TotalValue)}</strong></div>
      <div class="kv-box"><span>Stock Code</span><strong>${escapeHTML(row.StockCode)}</strong></div>
    </div>

    <div class="kv-box" style="margin-bottom:14px">
      <span>Product Description</span>
      <strong style="font-family:var(--font-sans)">${escapeHTML(row.Description)}</strong>
    </div>

    <h4 style="margin:14px 0 8px;color:var(--navy)">Plain-Language Explanation</h4>
    ${flagsHTML}

    <div class="status-msg success" style="margin-top:12px">
      <strong>Recommended Review Question:</strong><br>
      ${escapeHTML(row.ReviewQuestion)}
    </div>

    <p style="font-size:12px;color:var(--text-muted);margin-top:10px">
      <strong>Reminder:</strong> An anomaly flag is a warning sign for human investigation — <em>never</em> proof of fraud.
    </p>

    <h4 style="margin:16px 0 8px;color:var(--navy)">Local Session Review Status</h4>
    <p style="font-size:12px;color:var(--text-light);margin:0 0 8px">Stored only in this browser tab for presentation/demo walkthroughs.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" class="btn btn-sm ${currentDecision === 'Pending' ? 'btn-primary' : ''}" data-decision="Pending">Pending</button>
      <button type="button" class="btn btn-sm ${currentDecision === 'Cleared' ? 'btn-primary' : ''}" data-decision="Cleared">Checked — Normal</button>
      <button type="button" class="btn btn-sm ${currentDecision === 'Escalated' ? 'btn-primary' : ''}" data-decision="Escalated">Escalate for Review</button>
    </div>
  `;

  document.querySelectorAll('#drawer-body [data-decision]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.reviewDecisions.set(rowId, btn.dataset.decision);
      openInspectionDrawer(rowId);
      renderTable(getFilteredRecords());
    });
  });

  document.getElementById('drawer-backdrop').classList.add('open');
  document.getElementById('drawer-close-btn').focus();
}

function closeInspectionDrawer() {
  document.getElementById('drawer-backdrop').classList.remove('open');
}

/* ------------------------- Data Quality & Live Findings ------------------------- */

function renderDataQualityProfile() {
  const s = state.fullSummary;
  const total = Math.max(s.totalRows, 1);

  const cards = [
    { label: 'Rows Analyzed', value: s.totalRows.toLocaleString(), note: `${s.dateRange.min} → ${s.dateRange.max}` },
    { label: 'Cancellations / Returns', value: s.cancellations.toLocaleString(), note: `${((s.cancellations / total) * 100).toFixed(1)}% of active rows` },
    { label: 'Zero / Negative Prices', value: s.zeroOrNegPrice.toLocaleString(), note: 'Check manual fees or errors' },
    { label: 'Rows in Duplicate Groups', value: s.duplicateFlaggedRows.toLocaleString(), note: 'Identical field matches' },
  ];

  document.getElementById('dq-summary-grid').innerHTML = cards
    .map(
      (c) => `
      <div class="kpi-card">
        <span class="kpi-label">${escapeHTML(c.label)}</span>
        <span class="kpi-value">${escapeHTML(c.value)}</span>
        <span class="kpi-note">${escapeHTML(c.note)}</span>
      </div>`
    )
    .join('');

  const advice = {
    InvoiceNo: 'Verify missing order IDs before grouping invoices.',
    StockCode: 'Optional SKU code; check non-product codes like M/POST/DOT.',
    Description: 'Fill blank descriptions or cross-check by StockCode.',
    Quantity: 'Ensure numeric values; treat negatives as returns/cancellations.',
    InvoiceDate: 'Standardize timestamp format to parse hour & month trends.',
    UnitPrice: 'Ensure numeric values; investigate zero or negative prices.',
    CustomerID: 'Retain guest rows for audit; tag blank IDs during cleaning.',
    Country: 'Normalize spelling/casing if combining multiple source files.',
  };

  document.getElementById('dq-cols-tbody').innerHTML = Object.entries(s.missingByCol)
    .map(([col, cnt]) => {
      const pct = ((cnt / total) * 100).toFixed(1);
      return `
        <tr>
          <td class="mono" style="font-weight:600">${escapeHTML(col)}</td>
          <td class="num-col">${cnt.toLocaleString()}</td>
          <td class="num-col">${pct}%</td>
          <td style="color:var(--text-muted)">${escapeHTML(advice[col] || '')}</td>
        </tr>`;
    })
    .join('');
}

function renderLiveFindings() {
  const s = state.fullSummary;
  const topCountry = s.countries[0];
  const topRuleEntry = Object.entries(s.ruleCounts).sort((a, b) => b[1] - a[1])[0];
  const topRuleLabel = topRuleEntry
    ? ANOMALY_RULES.find((r) => r.id === topRuleEntry[0])?.label || topRuleEntry[0]
    : 'None';

  const items = [
    {
      title: 'Review Priority Share',
      value: `${s.signalCounts.Review} Review / ${s.signalCounts.Unusual} Unusual`,
      desc: `Out of ${s.totalRows.toLocaleString()} rows in the active ${state.isDemo ? 'demo' : 'uploaded'} dataset, ${s.signalCounts.Normal.toLocaleString()} fall inside the Normal baseline.`,
    },
    {
      title: 'Most Frequent Flag',
      value: topRuleEntry ? `${topRuleLabel} (${topRuleEntry[1]})` : 'No flags triggered',
      desc: 'Reflects whichever rule or data-quality issue fires most often under the current threshold settings.',
    },
    {
      title: 'Top Market by Volume',
      value: topCountry ? `${topCountry.country} (${topCountry.count})` : 'N/A',
      desc: topCountry
        ? `${topCountry.review} rows in ${topCountry.country} are currently categorized as Review.`
        : 'Upload data with a Country column to see geographic distribution.',
    },
  ];

  document.getElementById('live-findings-grid').innerHTML = items
    .map(
      (i) => `
      <div class="card" style="background:var(--surface-alt);box-shadow:none">
        <div class="kpi-label">${escapeHTML(i.title)}</div>
        <div style="font-size:17px;font-weight:700;color:var(--navy);margin:6px 0">${escapeHTML(i.value)}</div>
        <p class="card-subtitle" style="margin:0">${escapeHTML(i.desc)}</p>
      </div>`
    )
    .join('');
}

/* ------------------------- Static Presentation Views ------------------------- */

function renderStaticContent() {
  // Problem vs Solution
  document.getElementById('problem-solution-grid').innerHTML = `
    <article class="card problem-box">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHTML(PROBLEM_SOLUTION.problemTitle)}</h3>
          <p class="card-subtitle">${escapeHTML(PROBLEM_SOLUTION.problemSummary)}</p>
        </div>
        <span class="badge badge-review">Slide 3 (02)</span>
      </div>
      <ul class="clean-list">
        ${PROBLEM_SOLUTION.problemPoints.map((p) => `<li>${escapeHTML(p)}</li>`).join('')}
      </ul>
    </article>

    <article class="card solution-box">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHTML(PROBLEM_SOLUTION.solutionTitle)}</h3>
          <p class="card-subtitle">${escapeHTML(PROBLEM_SOLUTION.solutionSummary)}</p>
        </div>
        <span class="badge badge-normal">Slide 3 (02)</span>
      </div>
      <ul class="clean-list">
        ${PROBLEM_SOLUTION.solutionPoints.map((p) => `<li>${escapeHTML(p)}</li>`).join('')}
      </ul>
    </article>
  `;

  // Core Scope
  document.getElementById('scope-grid').innerHTML = PROJECT_SCOPE.map(
    (s) => `
    <div class="card" style="background:var(--surface-alt);box-shadow:none">
      <div class="team-num">${escapeHTML(s.number)}</div>
      <h4 style="margin:8px 0 4px;color:var(--navy)">${escapeHTML(s.title)}</h4>
      <p class="card-subtitle" style="margin:0 0 8px">${escapeHTML(s.description)}</p>
      <ul class="clean-list" style="font-size:12.5px;color:var(--text-muted)">
        ${s.examples.map((ex) => `<li>${escapeHTML(ex)}</li>`).join('')}
      </ul>
    </div>`
  ).join('');

  // Team
  document.getElementById('speaking-note').textContent = PROJECT_META.speakingTimeNote;
  document.getElementById('team-grid').innerHTML = TEAM_MEMBERS.map(
    (m) => `
    <div class="card team-card" style="background:var(--surface-alt);box-shadow:none">
      <span class="team-num">${escapeHTML(m.number)} • ${escapeHTML(m.memberLabel)}</span>
      <h4>${escapeHTML(m.name)}</h4>
      <span class="team-role">${escapeHTML(m.title)}</span>
      <p class="team-work"><strong>${escapeHTML(m.workArea)}:</strong> ${escapeHTML(m.responsibilities)}</p>
    </div>`
  ).join('');

  // Slide traceability
  document.getElementById('traceability-tbody').innerHTML = SLIDE_TRACEABILITY.map(
    (t) => `
    <tr>
      <td class="mono" style="white-space:nowrap;font-weight:600">${escapeHTML(t.slide)}</td>
      <td>${escapeHTML(t.topic)}</td>
      <td><span class="badge badge-info">${escapeHTML(t.location)}</span></td>
    </tr>`
  ).join('');

  // Workflow pipeline strip
  document.getElementById('pipeline-strip').innerHTML = WORKFLOW_STEPS.map(
    (w) => `
    <div class="pipe-step">
      <div class="pipe-num">STEP ${escapeHTML(w.step)} • ${escapeHTML(w.key)}</div>
      <h4>${escapeHTML(w.title)}</h4>
      <p>${escapeHTML(w.shortDesc)}</p>
    </div>`
  ).join('');

  document.getElementById('workflow-tbody').innerHTML = WORKFLOW_STEPS.map(
    (w) => `
    <tr>
      <td style="font-weight:700;white-space:nowrap">${escapeHTML(w.step)}. ${escapeHTML(w.title)}</td>
      <td>${escapeHTML(w.details)}</td>
      <td style="color:var(--text-muted)">${escapeHTML(w.implementedHere)}</td>
      <td><span class="badge badge-info">${escapeHTML(w.semesterTag)}</span></td>
    </tr>`
  ).join('');

  document.getElementById('rules-tbody').innerHTML = ANOMALY_RULES.map(
    (r) => `
    <tr>
      <td style="font-weight:600;color:var(--navy)">${escapeHTML(r.label)}</td>
      <td><span class="badge badge-muted">${escapeHTML(r.type)}</span></td>
      <td class="mono">+${r.weight}</td>
      <td>${escapeHTML(r.summary)}</td>
    </tr>`
  ).join('');

  document.getElementById('tools-grid').innerHTML = TOOLCHAIN.map(
    (t) => `
    <div class="kv-box">
      <span>${escapeHTML(t.category)}</span>
      <strong style="font-family:var(--font-sans);font-size:14px">${escapeHTML(t.name)}</strong>
      <div style="font-size:12px;color:var(--text-muted)">${escapeHTML(t.role)}</div>
    </div>`
  ).join('');

  document.getElementById('win-cmd-pre').textContent = WINDOWS_COMMANDS.join('\n');

  // Schema dictionary
  document.getElementById('schema-tbody').innerHTML = SCHEMA_FIELDS.map((f) => {
    const originCls =
      f.origin === 'Presentation'
        ? 'badge-info'
        : f.origin === 'Derived'
        ? 'badge-normal'
        : 'badge-muted';
    return `
      <tr>
        <td class="mono" style="font-weight:600;white-space:nowrap">${escapeHTML(f.field)}</td>
        <td>${escapeHTML(f.presentationLabel)}</td>
        <td class="mono" style="font-size:12px">${escapeHTML(f.type)}</td>
        <td><span class="badge ${originCls}">${escapeHTML(f.origin)}</span></td>
        <td>
          <div>${escapeHTML(f.description)}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:3px"><strong>Use:</strong> ${escapeHTML(f.analyticalUse)}</div>
        </td>
      </tr>`;
  }).join('');

  // Questions & Outcomes
  document.getElementById('questions-list').innerHTML = ANALYTICAL_QUESTIONS.map(
    (q) => `
    <div style="padding:10px 0;border-bottom:1px solid var(--border)">
      <span class="badge badge-info" style="margin-right:6px">${escapeHTML(q.id)}</span>
      <strong style="font-size:13px;color:var(--navy)">${escapeHTML(q.area)}</strong>
      <p style="margin:4px 0 0;font-size:13px;color:var(--text-muted)">${escapeHTML(q.question)}</p>
    </div>`
  ).join('');

  document.getElementById('outcomes-list').innerHTML = SEM_III_OUTCOMES.map(
    (o) => `<li>${escapeHTML(o)}</li>`
  ).join('');

  document.getElementById('roadmap-grid').innerHTML = ROADMAP.map(
    (r) => `
    <div class="card roadmap-card ${r.current ? 'current' : ''}" style="box-shadow:none">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px">
        <span class="mono" style="font-weight:700;font-size:12px;color:var(--navy)">${escapeHTML(r.semester)}</span>
        <span class="badge ${r.current ? 'badge-info' : 'badge-muted'}">${escapeHTML(r.status)}</span>
      </div>
      <h4 style="margin:0 0 6px;font-size:15px;color:var(--navy)">${escapeHTML(r.title)}</h4>
      <ul class="clean-list" style="font-size:12.5px;color:var(--text-muted)">
        ${r.items.map((it) => `<li>${escapeHTML(it)}</li>`).join('')}
      </ul>
    </div>`
  ).join('');

  // Assumptions
  document.getElementById('assumptions-grid').innerHTML = ASSUMPTIONS.map(
    (a) => `
    <article class="card">
      <h3 class="card-title" style="margin-bottom:6px">${escapeHTML(a.title)}</h3>
      <p style="margin:0;font-size:13.5px;color:var(--text-muted)">${escapeHTML(a.detail)}</p>
    </article>`
  ).join('');
}

/* ------------------------- CSV Upload & Mapping ------------------------- */

function showCSVStatus(message, type = 'success') {
  document.getElementById('csv-status-area').innerHTML =
    `<div class="status-msg ${type}">${escapeHTML(message)}</div>`;
}

function handleSelectedFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
    showCSVStatus('Please select a valid .csv file.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onerror = () => showCSVStatus('Could not read the selected file. Please try again.', 'error');
  reader.onload = () => {
    const text = String(reader.result || '');
    const parsed = parseCSVText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      showCSVStatus('The CSV file appears empty or missing data rows.', 'error');
      return;
    }

    const mapping = autoMapColumns(parsed.headers);
    state.pendingUpload = { fileName: file.name, ...parsed, mapping };
    renderMappingPanel();
    showCSVStatus(
      `Loaded preview of "${file.name}" (${parsed.rows.length.toLocaleString()} rows, ${parsed.headers.length} columns). Verify the column mapping below and click "Validate & Run Local Analysis".`,
      'success'
    );
  };
  reader.readAsText(file);
}

function renderMappingPanel() {
  const pending = state.pendingUpload;
  if (!pending) return;

  const mappingArea = document.getElementById('csv-mapping-area');
  mappingArea.style.display = 'block';

  document.getElementById('mapping-grid').innerHTML = TARGET_FIELDS.map((field) => {
    const options =
      `<option value="">— Not Mapped —</option>` +
      pending.headers
        .map(
          (h) =>
            `<option value="${escapeHTML(h)}" ${pending.mapping[field.key] === h ? 'selected' : ''}>${escapeHTML(h)}</option>`
        )
        .join('');
    return `
      <div class="field-group">
        <label for="map-${field.key}">${escapeHTML(field.label)}${field.required ? ' *' : ''}</label>
        <select id="map-${field.key}" class="select" data-map-key="${field.key}">${options}</select>
      </div>`;
  }).join('');

  document.querySelectorAll('#mapping-grid select').forEach((sel) => {
    sel.addEventListener('change', () => {
      pending.mapping[sel.dataset.mapKey] = sel.value;
    });
  });

  document.getElementById('csv-preview-head').innerHTML =
    `<tr>${pending.headers.map((h) => `<th>${escapeHTML(h)}</th>`).join('')}</tr>`;
  document.getElementById('csv-preview-body').innerHTML = pending.rows
    .slice(0, 8)
    .map(
      (r) =>
        `<tr>${r.map((cell) => `<td>${escapeHTML(cell)}</td>`).join('')}</tr>`
    )
    .join('');
}

function applyUploadedCSV() {
  const pending = state.pendingUpload;
  if (!pending) return;

  const missingReq = TARGET_FIELDS.filter((f) => f.required && !pending.mapping[f.key]);
  if (missingReq.length > 0) {
    showCSVStatus(
      `Please map required columns before analyzing: ${missingReq.map((f) => f.label).join(', ')}.`,
      'error'
    );
    return;
  }

  const normalized = normalizeMappedRows(pending.headers, pending.rows, pending.mapping, 15000);
  if (normalized.records.length === 0) {
    showCSVStatus('No usable rows found after mapping.', 'error');
    return;
  }

  state.isDemo = false;
  state.sourceName = pending.fileName;
  state.rawRecords = normalized.records;
  state.truncationNote = normalized.truncated
    ? `Note: showing first 15,000 of ${normalized.totalSourceRows.toLocaleString()} rows for responsive browser performance.`
    : '';
  state.reviewDecisions.clear();
  state.page = 1;
  state.filters = { search: '', signal: 'All', country: 'All', rule: 'All' };
  document.getElementById('filter-search').value = '';
  document.getElementById('filter-signal').value = 'All';
  document.getElementById('filter-rule').value = 'All';

  pendingUploadClear();
  recomputeAnalysis();

  const warnParts = [];
  if (normalized.invalidNumericCount > 0) warnParts.push(`${normalized.invalidNumericCount} rows had non-numeric Qty/Price`);
  if (normalized.invalidDateCount > 0) warnParts.push(`${normalized.invalidDateCount} rows had unparseable dates`);
  showCSVStatus(
    `Success! Analyzed ${normalized.records.length.toLocaleString()} rows locally from "${state.sourceName}".${warnParts.length ? ' Warnings: ' + warnParts.join('; ') + '.' : ''} ${state.truncationNote}`,
    'success'
  );
  switchView('dashboard');
}

function pendingUploadClear() {
  state.pendingUpload = null;
  document.getElementById('csv-mapping-area').style.display = 'none';
  document.getElementById('csv-file-input').value = '';
}

function resetToDemoData() {
  state.isDemo = true;
  state.sourceName = DEMO_DATASET_INFO.sourceName;
  state.truncationNote = '';
  state.rawRecords = [...DEMO_ROWS];
  state.reviewDecisions.clear();
  state.page = 1;
  state.filters = { search: '', signal: 'All', country: 'All', rule: 'All' };
  document.getElementById('filter-search').value = '';
  document.getElementById('filter-signal').value = 'All';
  document.getElementById('filter-rule').value = 'All';
  pendingUploadClear();
  recomputeAnalysis();
  showCSVStatus('Loaded the 120-row synthetic demo dataset (illustrative sample data only).', 'success');
}

/* ------------------------- Exports ------------------------- */

const EXPORT_COLUMNS = [
  { key: 'InvoiceNo', label: 'InvoiceNo' },
  { key: 'StockCode', label: 'StockCode' },
  { key: 'Description', label: 'Description' },
  { key: 'Quantity', label: 'Quantity' },
  { key: 'InvoiceDate', label: 'InvoiceDate' },
  { key: 'UnitPrice', label: 'UnitPrice' },
  { key: 'TotalValue', label: 'TotalValue' },
  { key: 'CustomerID', label: 'CustomerID' },
  { key: 'Country', label: 'Country' },
  { key: 'AnomalyScore', label: 'AnomalyScore' },
  { key: 'Signal', label: 'Signal' },
  { key: 'Reasons', label: 'FlagReasons', value: (r) => r.Flags.map((f) => f.label).join(' | ') },
  { key: 'ReviewStatus', label: 'ReviewStatus', value: (r) => state.reviewDecisions.get(r._rowId) || 'Pending' },
];

function downloadDemoCSV() {
  const cols = [
    { key: 'InvoiceNo', label: 'InvoiceNo' },
    { key: 'StockCode', label: 'StockCode' },
    { key: 'Description', label: 'Description' },
    { key: 'Quantity', label: 'Quantity' },
    { key: 'InvoiceDate', label: 'InvoiceDate' },
    { key: 'UnitPrice', label: 'UnitPrice' },
    { key: 'CustomerID', label: 'CustomerID' },
    { key: 'Country', label: 'Country' },
  ];
  const csv = buildCSVString(cols, DEMO_ROWS);
  downloadCSVFile('demo_online_retail.csv', csv);
}

/* ------------------------- Event Binding ------------------------- */

function bindEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Mobile menu
  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    const isOpen = document.getElementById('sidebar').classList.contains('open');
    if (isOpen) closeMobileMenu();
    else openMobileMenu();
  });
  document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileMenu);

  // Quick upload buttons jump to Dataset & Schema view
  ['topbar-upload-btn', 'hero-upload-btn'].forEach((id) => {
    document.getElementById(id).addEventListener('click', () => switchView('dataset'));
  });

  // Download sample CSV buttons
  ['download-sample-btn', 'dataset-download-sample'].forEach((id) => {
    document.getElementById(id).addEventListener('click', downloadDemoCSV);
  });

  document.getElementById('use-demo-btn').addEventListener('click', resetToDemoData);

  // Export buttons
  document.getElementById('export-flagged-btn').addEventListener('click', () => {
    const flagged = getFilteredRecords().filter((r) => r.Signal !== 'Normal');
    const prefix = state.isDemo ? 'demo_' : '';
    downloadCSVFile(`${prefix}flagged_transactions_for_review.csv`, buildCSVString(EXPORT_COLUMNS, flagged));
  });

  document.getElementById('export-filtered-btn').addEventListener('click', () => {
    const rows = getFilteredRecords();
    const prefix = state.isDemo ? 'demo_' : '';
    downloadCSVFile(`${prefix}filtered_transactions.csv`, buildCSVString(EXPORT_COLUMNS, rows));
  });

  // Filters
  document.getElementById('filter-search').addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    state.page = 1;
    renderAllDynamic();
  });
  document.getElementById('filter-signal').addEventListener('change', (e) => {
    state.filters.signal = e.target.value;
    state.page = 1;
    renderAllDynamic();
  });
  document.getElementById('filter-country').addEventListener('change', (e) => {
    state.filters.country = e.target.value;
    state.page = 1;
    renderAllDynamic();
  });
  document.getElementById('filter-rule').addEventListener('change', (e) => {
    state.filters.rule = e.target.value;
    state.page = 1;
    renderAllDynamic();
  });

  document.getElementById('reset-filters-btn').addEventListener('click', () => {
    state.filters = { search: '', signal: 'All', country: 'All', rule: 'All' };
    document.getElementById('filter-search').value = '';
    document.getElementById('filter-signal').value = 'All';
    document.getElementById('filter-country').value = 'All';
    document.getElementById('filter-rule').value = 'All';
    state.page = 1;
    renderAllDynamic();
  });

  // Threshold adjuster drawer toggle & sliders
  document.getElementById('toggle-thresholds-btn').addEventListener('click', (e) => {
    const panel = document.getElementById('thresholds-panel');
    const isOpen = panel.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(isOpen));
  });

  const bindRange = (id, labelId, stateKey) => {
    const input = document.getElementById(id);
    input.addEventListener('input', () => {
      const val = Number(input.value);
      state.thresholds[stateKey] = val;
      document.getElementById(labelId).textContent = input.value;
      state.page = 1;
      recomputeAnalysis();
    });
  };
  bindRange('param-iqr', 'val-iqr', 'iqrMultiplier');
  bindRange('param-zscore', 'val-zscore', 'valueZScoreThreshold');
  bindRange('param-burst', 'val-burst', 'burstInvoiceCount');
  bindRange('param-review', 'val-review', 'reviewCutoff');

  // Table sorting
  document.querySelectorAll('thead th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sort.key === key) {
        state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort.key = key;
        state.sort.dir = key === 'AnomalyScore' || key === 'TotalValue' ? 'desc' : 'asc';
      }
      renderTable(getFilteredRecords());
    });
  });

  // Inspection drawer closing
  document.getElementById('drawer-close-btn').addEventListener('click', closeInspectionDrawer);
  document.getElementById('drawer-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'drawer-backdrop') closeInspectionDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeInspectionDrawer();
      closeMobileMenu();
    }
  });

  // CSV Dropzone & file input
  const dropzone = document.getElementById('csv-dropzone');
  const fileInput = document.getElementById('csv-file-input');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', (e) => handleSelectedFile(e.target.files?.[0]));

  ['dragenter', 'dragover'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    handleSelectedFile(file);
  });

  document.getElementById('apply-csv-btn').addEventListener('click', applyUploadedCSV);
  document.getElementById('cancel-csv-btn').addEventListener('click', () => {
    pendingUploadClear();
    document.getElementById('csv-status-area').innerHTML = '';
  });

  // Copy buttons for Windows commands
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent);
        const old = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = old; }, 1600);
      } catch {
        btn.textContent = 'Select & Ctrl+C';
      }
    });
  });

  // Respect URL hash navigation
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '');
    if (VIEW_TITLES[hash]) switchView(hash);
  });
}

/* ------------------------- Bootstrap ------------------------- */

function init() {
  renderStaticContent();
  bindEvents();
  recomputeAnalysis();

  const initialHash = window.location.hash.replace('#', '');
  if (VIEW_TITLES[initialHash]) {
    switchView(initialHash);
  }
}

init();
