/**
 * csvEngine.js
 * -----------------------------------------------------------------------------
 * Zero-dependency RFC-4180 compliant CSV parser, column auto-mapper, schema
 * normalizer, and CSV exporter. Runs 100% locally in the browser so uploaded
 * project CSV files never leave the user's computer.
 */

/** Canonical field definitions used by the dashboard & anomaly engine. */
export const TARGET_FIELDS = [
  { key: 'InvoiceNo', label: 'Invoice / Order ID', required: true, aliases: ['invoiceno', 'invoice', 'orderid', 'order_id', 'invoice_no', 'invoiceid', 'txn_id', 'transactionid'] },
  { key: 'Quantity', label: 'Quantity', required: true, aliases: ['quantity', 'qty', 'count', 'units', 'item_qty'] },
  { key: 'UnitPrice', label: 'Unit Price', required: true, aliases: ['unitprice', 'unit_price', 'price', 'rate', 'amount_per_unit'] },
  { key: 'InvoiceDate', label: 'Invoice Date', required: true, aliases: ['invoicedate', 'invoice_date', 'date', 'orderdate', 'order_date', 'timestamp', 'datetime'] },
  { key: 'CustomerID', label: 'Customer ID', required: false, aliases: ['customerid', 'customer_id', 'custid', 'buyer_id', 'user_id', 'customer'] },
  { key: 'Description', label: 'Product / Description', required: false, aliases: ['description', 'product', 'productname', 'product_name', 'item', 'item_name', 'title'] },
  { key: 'Country', label: 'Country', required: false, aliases: ['country', 'region', 'location', 'nation', 'market'] },
  { key: 'StockCode', label: 'Stock Code (Optional)', required: false, aliases: ['stockcode', 'stock_code', 'sku', 'product_code', 'item_code'] },
];

/**
 * Parses CSV text into { headers: string[], rows: string[][] }.
 * Handles quoted fields, escaped quotes (""), embedded commas, CRLF/LF, and BOM.
 */
export function parseCSVText(rawText) {
  const text = rawText.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++; // Skip escaped quote
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  // Push final row
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = rows[0].map((h, idx) => h || `Column_${idx + 1}`);
  const dataRows = rows.slice(1).map((r) => {
    const padded = r.slice(0, headers.length);
    while (padded.length < headers.length) padded.push('');
    return padded;
  });

  return { headers, rows: dataRows };
}

/** Suggests a column mapping from uploaded CSV headers to our canonical fields. */
export function autoMapColumns(headers) {
  const normalized = headers.map((h) => ({
    raw: h,
    clean: h.toLowerCase().replace(/[^a-z0-9_]/g, '').replace(/_+/g, ''),
  }));

  const mapping = {};
  for (const field of TARGET_FIELDS) {
    const aliasSet = new Set(field.aliases.map((a) => a.replace(/_/g, '')));
    const exact = normalized.find((h) => aliasSet.has(h.clean));
    if (exact) {
      mapping[field.key] = exact.raw;
    } else {
      const partial = normalized.find((h) =>
        field.aliases.some((a) => h.clean.includes(a.replace(/_/g, '')))
      );
      mapping[field.key] = partial ? partial.raw : '';
    }
  }
  return mapping;
}

/**
 * Safely parses common Online Retail numeric formats (e.g., "1,234.50", "£12.50").
 * Returns null if not parseable.
 */
export function parseNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const cleaned = String(value ?? '').replace(/[£$€,\s]/g, '');
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses ISO dates ("2025-06-15 09:31"), UCI dates ("12/1/2010 8:26"),
 * and DD-MM-YYYY formats safely into a JS Date object (or null if invalid).
 */
export function parseDate(value) {
  const str = String(value ?? '').trim();
  if (!str) return null;

  // ISO-like YYYY-MM-DD[ HH:MM[:SS]]
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (isoMatch) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = isoMatch;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    if (!Number.isNaN(dt.getTime())) return dt;
  }

  // Slash date M/D/YYYY or D/M/YYYY (UCI uses M/D/YYYY H:MM)
  const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (slashMatch) {
    const [, a, b, y, hh = '0', mm = '0', ss = '0'] = slashMatch;
    const n1 = Number(a);
    const n2 = Number(b);
    // If first part > 12, interpret as DD/MM/YYYY; otherwise default to MM/DD/YYYY (UCI style)
    const month = n1 > 12 ? n2 : n1;
    const day = n1 > 12 ? n1 : n2;
    const dt = new Date(Number(y), month - 1, day, Number(hh), Number(mm), Number(ss));
    if (!Number.isNaN(dt.getTime())) return dt;
  }

  const fallback = new Date(str);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Converts parsed CSV rows + user column mapping into normalized record objects.
 * Returns { records, invalidNumericCount, invalidDateCount, truncated }.
 */
export function normalizeMappedRows(headers, rawRows, mapping, maxRows = 15000) {
  const indexOf = {};
  for (const field of TARGET_FIELDS) {
    const colName = mapping[field.key];
    indexOf[field.key] = colName ? headers.indexOf(colName) : -1;
  }

  const truncated = rawRows.length > maxRows;
  const slice = truncated ? rawRows.slice(0, maxRows) : rawRows;

  let invalidNumericCount = 0;
  let invalidDateCount = 0;

  const records = slice.map((arr) => {
    const get = (key) => {
      const idx = indexOf[key];
      return idx >= 0 ? String(arr[idx] ?? '').trim() : '';
    };

    const qtyParsed = parseNumber(get('Quantity'));
    const priceParsed = parseNumber(get('UnitPrice'));
    const dateStr = get('InvoiceDate');
    const dateObj = parseDate(dateStr);

    if (qtyParsed === null || priceParsed === null) invalidNumericCount++;
    if (dateStr && !dateObj) invalidDateCount++;

    return {
      InvoiceNo: get('InvoiceNo') || '(Missing)',
      StockCode: get('StockCode') || '—',
      Description: get('Description') || '(No product description)',
      Quantity: qtyParsed ?? 0,
      QuantityRawValid: qtyParsed !== null,
      InvoiceDate: dateStr || '(Missing)',
      UnitPrice: priceParsed ?? 0,
      UnitPriceRawValid: priceParsed !== null,
      CustomerID: get('CustomerID'),
      Country: get('Country') || 'Unspecified',
    };
  });

  return { records, invalidNumericCount, invalidDateCount, truncated, totalSourceRows: rawRows.length };
}

/** Escapes a cell for safe RFC-4180 CSV export. */
function escapeCSVCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Generates a CSV string from an array of row objects and column definitions. */
export function buildCSVString(columns, rows) {
  const headerLine = columns.map((c) => escapeCSVCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCSVCell(typeof c.value === 'function' ? c.value(row) : row[c.key])).join(',')
  );
  return [headerLine, ...lines].join('\r\n');
}

/** Triggers a local browser download of CSV text. */
export function downloadCSVFile(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
