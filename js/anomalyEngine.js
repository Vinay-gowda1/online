/**
 * anomalyEngine.js
 * -----------------------------------------------------------------------------
 * Transparent, client-side rule-based & statistical outlier engine tailored to
 * the Semester III Online Retail Fraud & Anomaly Analysis methodology.
 *
 * Methods implemented (plain language, inspectable, zero black-box claims):
 *   1. Cancellation / Return Rule   : InvoiceNo starts with "C" or Quantity < 0
 *   2. Zero / Negative Price Rule   : UnitPrice <= 0
 *   3. Missing Customer ID Rule     : Blank CustomerID (guest / unattributed row)
 *   4. Exact Duplicate Row Rule     : Same Invoice, SKU, Qty, Date, Price, Customer
 *   5. Bulk Quantity IQR Outlier    : Positive Quantity > Q3 + k * IQR (Tukey fence)
 *   6. High Unit Price IQR Outlier  : Positive UnitPrice > Q3 + k * IQR (Tukey fence)
 *   7. High Line Value Log Z-Score  : log1p(TotalValue) z-score > threshold
 *   8. Same-Day Invoice Burst       : Customer places >= N distinct invoices on 1 day
 *   9. Off-Hours Order Window       : Transaction hour outside normal business window
 *
 * Signal mapping (from PPTX Slide 1):
 *   - Normal  : Score 0 – 24  (within expected baseline)
 *   - Unusual : Score 25 – 54 (single/mild unusual signal worth monitoring)
 *   - Review  : Score 55 – 100 (multi-signal or extreme anomaly for human review)
 *
 * Reminder: An anomaly is a warning sign requiring human review, NOT proof of fraud.
 */

import { parseDate } from './csvEngine.js';

export const DEFAULT_THRESHOLDS = {
  iqrMultiplier: 1.5,        // Tukey fence multiplier (1.5 = outlier, 3.0 = extreme)
  valueZScoreThreshold: 2.3, // Log-value Z-score trigger
  burstInvoiceCount: 3,      // Distinct invoices per customer per day
  offHoursStart: 22,         // 22:00 (10 PM)
  offHoursEnd: 6,            // 06:00 (6 AM)
  reviewCutoff: 55,          // Score >= 55 -> Review
  unusualCutoff: 25,         // Score >= 25 -> Unusual
};

/** Metadata catalog for every rule so UI legends & filters stay consistent. */
export const ANOMALY_RULES = [
  { id: 'CANCELLED', label: 'Cancellation / Return', weight: 32, type: 'Business Rule', summary: 'Invoice starts with "C" or Quantity is negative.' },
  { id: 'ZERO_PRICE', label: 'Zero or Negative Price', weight: 38, type: 'Data / Rule', summary: 'Unit price is zero or negative (possible adjustment, gift, or data error).' },
  { id: 'MISSING_CUSTOMER', label: 'Missing Customer ID', weight: 16, type: 'Data Quality', summary: 'No customer ID recorded (guest checkout or unattributed line).' },
  { id: 'DUPLICATE_ROW', label: 'Exact Duplicate Row', weight: 30, type: 'Data Quality', summary: 'Identical transaction fields appear more than once in the dataset.' },
  { id: 'HIGH_QTY_IQR', label: 'Bulk Quantity Outlier (IQR)', weight: 30, type: 'Statistical', summary: 'Positive quantity exceeds the Tukey upper fence (Q3 + k × IQR).' },
  { id: 'HIGH_PRICE_IQR', label: 'High Unit Price Outlier (IQR)', weight: 30, type: 'Statistical', summary: 'Positive unit price exceeds the Tukey upper fence (Q3 + k × IQR).' },
  { id: 'HIGH_VALUE_Z', label: 'High Order Value (Log Z-Score)', weight: 28, type: 'Statistical', summary: 'Log-transformed line value is unusually far above the typical mean.' },
  { id: 'SAME_DAY_BURST', label: 'Same-Day Invoice Burst', weight: 26, type: 'Behavioural', summary: 'Same Customer ID generated multiple distinct invoices on one day.' },
  { id: 'OFF_HOURS', label: 'Unusual Off-Hours Time', weight: 18, type: 'Temporal', summary: 'Order timestamp falls in the late-night / early-morning window.' },
];

/** Linear-interpolated percentile for sorted numeric array. */
function quantile(sorted, p) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function calcIQRStats(values, k) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length < 4) {
    return { q1: 0, median: sorted[0] ?? 0, q3: 0, iqr: 0, upperFence: Infinity };
  }
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = Math.max(q3 - q1, 0.0001);
  return { q1, median, q3, iqr, upperFence: q3 + k * iqr };
}

function calcMeanStd(values) {
  if (values.length === 0) return { mean: 0, std: 1 };
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return { mean, std: Math.sqrt(variance) || 1 };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function isOffHours(hour, startHour, endHour) {
  if (hour === null || hour === undefined) return false;
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

/**
 * Runs the complete cleaning profile + transparent anomaly analysis pipeline
 * on an array of normalized transaction records.
 */
export function analyzeTransactions(rawRecords, userThresholds = {}) {
  const t = { ...DEFAULT_THRESHOLDS, ...userThresholds };

  // Pre-pass 1: Parse dates & compute basic line values
  const prepared = rawRecords.map((rec, idx) => {
    const dt = parseDate(rec.InvoiceDate);
    const totalValue = Number((rec.Quantity * rec.UnitPrice).toFixed(2));
    const dateKey = dt
      ? `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`
      : 'Unknown';
    const monthKey = dt ? `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}` : 'Unknown';
    const hour = dt ? dt.getHours() : null;
    const isCancelled = String(rec.InvoiceNo).toUpperCase().startsWith('C') || rec.Quantity < 0;

    return {
      ...rec,
      _rowId: idx + 1,
      _dateObj: dt,
      _dateKey: dateKey,
      _monthKey: monthKey,
      _hour: hour,
      TotalValue: totalValue,
      IsCancellation: isCancelled,
      _dupKey: [
        rec.InvoiceNo,
        rec.StockCode,
        rec.Quantity,
        rec.InvoiceDate,
        rec.UnitPrice,
        rec.CustomerID,
      ].join('|'),
    };
  });

  // Pre-pass 2: Duplicate count & same-day customer invoice velocity
  const dupCounts = new Map();
  const custDayInvoices = new Map();

  for (const r of prepared) {
    dupCounts.set(r._dupKey, (dupCounts.get(r._dupKey) || 0) + 1);
    if (r.CustomerID && r._dateKey !== 'Unknown') {
      const k = `${r.CustomerID}::${r._dateKey}`;
      if (!custDayInvoices.has(k)) custDayInvoices.set(k, new Set());
      custDayInvoices.get(k).add(r.InvoiceNo);
    }
  }

  // Pre-pass 3: Statistical baselines on positive, non-cancelled values
  const positiveQtys = prepared.filter((r) => !r.IsCancellation && r.Quantity > 0).map((r) => r.Quantity);
  const positivePrices = prepared.filter((r) => r.UnitPrice > 0).map((r) => r.UnitPrice);
  const positiveValues = prepared
    .filter((r) => !r.IsCancellation && r.TotalValue > 0)
    .map((r) => r.TotalValue);
  const logValues = positiveValues.map((v) => Math.log1p(v));

  const qtyStats = calcIQRStats(positiveQtys, t.iqrMultiplier);
  const priceStats = calcIQRStats(positivePrices, t.iqrMultiplier);
  const logValStats = calcMeanStd(logValues);

  // Main pass: Evaluate every rule & build plain-language explanation
  const records = prepared.map((r) => {
    const flags = [];
    let score = 0;

    if (r.IsCancellation) {
      const extra = Math.abs(r.Quantity) >= 50 ? 12 : 0;
      score += 32 + extra;
      flags.push({
        id: 'CANCELLED',
        label: 'Cancellation / Return',
        plainText:
          r.Quantity < 0
            ? `Quantity is negative (${r.Quantity}), indicating a return or cancellation that should be checked against the original sale.`
            : `Invoice number "${r.InvoiceNo}" begins with "C", marking a cancelled transaction.`,
      });
    }

    if (r.UnitPrice <= 0) {
      score += 38;
      flags.push({
        id: 'ZERO_PRICE',
        label: 'Zero or Negative Price',
        plainText: `Unit price is ${r.UnitPrice.toFixed(2)}. Zero or negative prices can represent manual adjustments, damaged goods, freebies, or entry errors.`,
      });
    }

    if (!r.CustomerID) {
      score += 16;
      flags.push({
        id: 'MISSING_CUSTOMER',
        label: 'Missing Customer ID',
        plainText: `No Customer ID is attached to this line. Guest or unattributed rows limit repeat-behaviour analysis and should be documented during cleaning.`,
      });
    }

    const dupCount = dupCounts.get(r._dupKey) || 1;
    if (dupCount > 1) {
      score += 30;
      flags.push({
        id: 'DUPLICATE_ROW',
        label: 'Exact Duplicate Row',
        plainText: `This exact row appears ${dupCount} times in the dataset. Verify whether it is a duplicate import or two legitimate identical items.`,
      });
    }

    if (!r.IsCancellation && r.Quantity > 0 && r.Quantity > qtyStats.upperFence) {
      const ratio = r.Quantity / Math.max(qtyStats.median, 1);
      score += ratio >= 10 ? 40 : 30;
      flags.push({
        id: 'HIGH_QTY_IQR',
        label: 'Bulk Quantity Outlier (IQR)',
        plainText: `Quantity (${r.Quantity}) exceeds the statistical upper fence (${qtyStats.upperFence.toFixed(1)}, typical median is ${qtyStats.median.toFixed(1)}). Check whether this is a legitimate wholesale order or a keying error.`,
      });
    }

    if (r.UnitPrice > 0 && r.UnitPrice > priceStats.upperFence) {
      const ratio = r.UnitPrice / Math.max(priceStats.median, 0.01);
      score += ratio >= 15 ? 38 : 30;
      flags.push({
        id: 'HIGH_PRICE_IQR',
        label: 'High Unit Price Outlier (IQR)',
        plainText: `Unit price (${r.UnitPrice.toFixed(2)}) exceeds the Tukey upper fence (${priceStats.upperFence.toFixed(2)}, typical median is ${priceStats.median.toFixed(2)}). Check for special fees, postage codes, or pricing errors.`,
      });
    }

    let zScore = 0;
    if (!r.IsCancellation && r.TotalValue > 0 && positiveValues.length >= 6) {
      zScore = (Math.log1p(r.TotalValue) - logValStats.mean) / logValStats.std;
      if (zScore > t.valueZScoreThreshold) {
        score += zScore >= 3.2 ? 32 : 24;
        flags.push({
          id: 'HIGH_VALUE_Z',
          label: 'High Order Value (Log Z-Score)',
          plainText: `Total line value (${r.TotalValue.toFixed(2)}) has a log Z-score of +${zScore.toFixed(2)}, well above typical orders in this dataset.`,
        });
      }
    }

    let dayInvoiceCount = 1;
    if (r.CustomerID && r._dateKey !== 'Unknown') {
      dayInvoiceCount = custDayInvoices.get(`${r.CustomerID}::${r._dateKey}`)?.size || 1;
      if (dayInvoiceCount >= t.burstInvoiceCount) {
        score += 26;
        flags.push({
          id: 'SAME_DAY_BURST',
          label: 'Same-Day Invoice Burst',
          plainText: `Customer ${r.CustomerID} placed ${dayInvoiceCount} distinct invoices on ${r._dateKey}. Rapid repeat orders can be legitimate restocking or unusual automated activity.`,
        });
      }
    }

    if (isOffHours(r._hour, t.offHoursStart, t.offHoursEnd)) {
      score += 18;
      flags.push({
        id: 'OFF_HOURS',
        label: 'Unusual Off-Hours Time',
        plainText: `Recorded at ${pad2(r._hour)}:${pad2(r._dateObj?.getMinutes() ?? 0)}, outside the typical daytime window (${pad2(t.offHoursEnd)}:00–${pad2(t.offHoursStart)}:00). Time-zone differences or batch imports can also cause this.`,
      });
    }

    const cappedScore = Math.min(100, Math.round(score));
    let signal = 'Normal';
    if (cappedScore >= t.reviewCutoff) signal = 'Review';
    else if (cappedScore >= t.unusualCutoff) signal = 'Unusual';

    const reviewQuestion = buildReviewQuestion(signal, flags);

    return {
      ...r,
      AnomalyScore: cappedScore,
      Signal: signal,
      Flags: flags,
      FlagIds: flags.map((f) => f.id),
      LogValueZ: Number(zScore.toFixed(2)),
      DayInvoiceCount: dayInvoiceCount,
      DuplicateOccurrences: dupCount,
      ReviewQuestion: reviewQuestion,
    };
  });

  const summary = buildSummaryStats(records, { qtyStats, priceStats, logValStats, thresholds: t });
  return { records, summary };
}

function buildReviewQuestion(signal, flags) {
  if (signal === 'Normal' && flags.length === 0) {
    return 'No action required — values fall within the expected baseline range for this dataset.';
  }
  if (flags.some((f) => f.id === 'ZERO_PRICE')) {
    return 'Confirm with store logs whether this zero-price line is a complimentary item, manual adjustment, or pricing mistake.';
  }
  if (flags.some((f) => f.id === 'DUPLICATE_ROW')) {
    return 'Check invoice records to verify if this row was imported twice or represents two separate identical line items.';
  }
  if (flags.some((f) => f.id === 'CANCELLED')) {
    return 'Match this cancellation/return against its original invoice to confirm the reason and inventory adjustment.';
  }
  if (flags.some((f) => f.id === 'SAME_DAY_BURST')) {
    return 'Review whether the customer had a split shipment or repeated checkout issue during that day.';
  }
  if (flags.some((f) => f.id === 'HIGH_QTY_IQR' || f.id === 'HIGH_PRICE_IQR')) {
    return 'Verify customer legitimacy, wholesale approval, and unit pricing before marking as reviewed.';
  }
  return 'Keep on monitoring list and inspect alongside the customer’s broader order history.';
}

/** Builds aggregate KPIs, chart series, and data quality profile from scored rows. */
export function buildSummaryStats(records, meta = {}) {
  const uniqueInvoices = new Set();
  const uniqueCustomers = new Set();
  const uniqueCountries = new Set();
  const signalCounts = { Normal: 0, Unusual: 0, Review: 0 };
  const ruleCounts = {};
  const countryMap = new Map();
  const monthMap = new Map();
  const hourCounts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0, flagged: 0 }));

  let grossValue = 0;
  let cancellations = 0;
  let missingCustomer = 0;
  let zeroOrNegPrice = 0;
  let duplicateExtraRows = 0;
  let minDate = null;
  let maxDate = null;
  const missingByCol = {
    InvoiceNo: 0,
    StockCode: 0,
    Description: 0,
    Quantity: 0,
    InvoiceDate: 0,
    UnitPrice: 0,
    CustomerID: 0,
    Country: 0,
  };

  for (const r of records) {
    uniqueInvoices.add(r.InvoiceNo);
    if (r.CustomerID) uniqueCustomers.add(r.CustomerID);
    else {
      missingCustomer++;
      missingByCol.CustomerID++;
    }
    if (r.InvoiceNo === '(Missing)') missingByCol.InvoiceNo++;
    if (r.StockCode === '—' || !r.StockCode) missingByCol.StockCode++;
    if (r.Description === '(No product description)' || !r.Description) missingByCol.Description++;
    if (r.InvoiceDate === '(Missing)') missingByCol.InvoiceDate++;
    if (r.Country === 'Unspecified') missingByCol.Country++;
    if (r.QuantityRawValid === false) missingByCol.Quantity++;
    if (r.UnitPriceRawValid === false) missingByCol.UnitPrice++;

    uniqueCountries.add(r.Country);
    signalCounts[r.Signal] = (signalCounts[r.Signal] || 0) + 1;

    if (r.IsCancellation) cancellations++;
    else if (r.TotalValue > 0) grossValue += r.TotalValue;

    if (r.UnitPrice <= 0) zeroOrNegPrice++;
    if (r.DuplicateOccurrences > 1) duplicateExtraRows++;

    if (r._dateObj) {
      if (!minDate || r._dateObj < minDate) minDate = r._dateObj;
      if (!maxDate || r._dateObj > maxDate) maxDate = r._dateObj;
    }

    for (const id of r.FlagIds) {
      ruleCounts[id] = (ruleCounts[id] || 0) + 1;
    }

    // Country breakdown
    if (!countryMap.has(r.Country)) {
      countryMap.set(r.Country, { country: r.Country, count: 0, review: 0, unusual: 0, value: 0 });
    }
    const cEntry = countryMap.get(r.Country);
    cEntry.count++;
    if (r.Signal === 'Review') cEntry.review++;
    if (r.Signal === 'Unusual') cEntry.unusual++;
    if (!r.IsCancellation && r.TotalValue > 0) cEntry.value += r.TotalValue;

    // Month trend
    if (r._monthKey !== 'Unknown') {
      if (!monthMap.has(r._monthKey)) {
        monthMap.set(r._monthKey, { month: r._monthKey, count: 0, flagged: 0, review: 0, value: 0 });
      }
      const mEntry = monthMap.get(r._monthKey);
      mEntry.count++;
      if (r.Signal !== 'Normal') mEntry.flagged++;
      if (r.Signal === 'Review') mEntry.review++;
      if (!r.IsCancellation && r.TotalValue > 0) mEntry.value += r.TotalValue;
    }

    // Hourly activity
    if (r._hour !== null && r._hour >= 0 && r._hour <= 23) {
      hourCounts[r._hour].count++;
      if (r.Signal !== 'Normal') hourCounts[r._hour].flagged++;
    }
  }

  const countries = Array.from(countryMap.values()).sort((a, b) => b.count - a.count);
  const monthlyTrend = Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month));
  const dataIssueRows = records.filter(
    (r) => !r.CustomerID || r.UnitPrice <= 0 || r.IsCancellation || r.DuplicateOccurrences > 1
  ).length;

  return {
    totalRows: records.length,
    uniqueInvoices: uniqueInvoices.size,
    uniqueCustomers: uniqueCustomers.size,
    uniqueCountries: uniqueCountries.size,
    signalCounts,
    ruleCounts,
    grossValue: Number(grossValue.toFixed(2)),
    cancellations,
    missingCustomer,
    zeroOrNegPrice,
    duplicateFlaggedRows: duplicateExtraRows,
    dataIssueRows,
    missingByCol,
    dateRange: {
      min: minDate ? minDate.toISOString().slice(0, 10) : 'N/A',
      max: maxDate ? maxDate.toISOString().slice(0, 10) : 'N/A',
    },
    countries,
    monthlyTrend,
    hourlyActivity: hourCounts,
    stats: meta,
  };
}
