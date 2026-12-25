/**
 * sampleData.js
 * -----------------------------------------------------------------------------
 * CLEARLY LABELED SYNTHETIC DEMO DATASET (120 rows)
 *
 * These transactions are completely fictional examples modeled on the standard
 * UCI Machine Learning Repository "Online Retail" schema so students can test
 * filtering, charts, outlier rules, and review explanations before uploading
 * their actual project CSV.
 *
 * DO NOT cite these numbers as measured project findings.
 */

export const DEMO_DATASET_INFO = {
  sourceName: 'Synthetic Demo Dataset (demo_online_retail.csv)',
  isDemo: true,
  currency: '£',
  description:
    '120 illustrative online retail rows generated for dashboard demonstration. Includes intentional test cases (cancellations, bulk quantities, zero prices, missing Customer IDs, duplicates, off-hours orders, and same-day bursts).',
};

const PRODUCTS = [
  ['85123A', 'WHITE HANGING HEART T-LIGHT HOLDER', 2.55],
  ['22423', 'REGENCY CAKESTAND 3 TIER', 12.75],
  ['85099B', 'JUMBO BAG RED RETROSPOT', 2.08],
  ['47566', 'PARTY BUNTING', 4.95],
  ['20725', 'LUNCH BAG RED RETROSPOT', 1.65],
  ['22720', 'SET OF 3 CAKE TINS PANTRY DESIGN', 4.95],
  ['22178', 'VICTORIAN GLASS HANGING T-LIGHT', 1.25],
  ['21212', 'PACK OF 72 RETROSPOT CAKE CASES', 0.55],
  ['23298', 'SPOTTY BUNTING', 4.95],
  ['22629', 'SPACEBOY LUNCH BOX', 1.95],
  ['22386', 'JUMBO BAG PINK POLKADOT', 2.08],
  ['22961', 'JAM MAKING SET PRINTED', 1.45],
  ['22457', 'NATURAL SLATE HEART CHALKBOARD', 2.95],
  ['22666', 'RECIPE BOX PANTRY YELLOW DESIGN', 2.95],
  ['22197', 'POPCORN HOLDER', 0.85],
  ['22727', 'ALARM CLOCK BAKELIKE RED', 3.75],
  ['23203', 'JUMBO BAG VINTAGE DOILY', 2.08],
  ['21733', 'RED HANGING HEART T-LIGHT HOLDER', 2.95],
  ['22558', 'CLOTHES PEGS RETROSPOT PACK 24', 1.49],
  ['22114', 'HOT WATER BOTTLE TEA AND SYMPATHY', 3.95],
];

const COUNTRIES = [
  ['United Kingdom', 62],
  ['Germany', 10],
  ['France', 9],
  ['EIRE', 6],
  ['Netherlands', 5],
  ['Spain', 3],
  ['Belgium', 2],
  ['Switzerland', 2],
  ['Australia', 1],
];

const NORMAL_CUSTOMERS = [
  '12583', '13047', '13748', '14688', '15100', '15291',
  '15311', '16029', '16210', '17511', '17850', '18074',
  '14911', '12471', '12681', '13089', '14156', '14646',
];

/** Simple deterministic PRNG so every reload shows identical demo rows. */
function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function pickWeighted(rng, entries) {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let cursor = rng() * total;
  for (const [val, w] of entries) {
    cursor -= w;
    if (cursor <= 0) return val;
  }
  return entries[0][0];
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function buildDemoRows() {
  const rng = makeRng(20261503); // Project 15, Sem 03 seed
  const rows = [];

  // 1) 88 realistic baseline normal transactions across Jan–Jun 2025 (fictional demo window)
  const months = [1, 2, 3, 4, 5, 6];
  for (let i = 0; i < 88; i++) {
    const month = months[i % months.length];
    const day = 2 + Math.floor(rng() * 25);
    const hour = 9 + Math.floor(rng() * 9); // 09:00 - 17:59
    const minute = Math.floor(rng() * 60);
    const [stockCode, description, basePrice] = PRODUCTS[Math.floor(rng() * PRODUCTS.length)];
    const quantity = 1 + Math.floor(rng() * 14); // 1 - 14 units
    const country = pickWeighted(rng, COUNTRIES);
    const customerId = NORMAL_CUSTOMERS[Math.floor(rng() * NORMAL_CUSTOMERS.length)];
    const invoiceNo = String(536400 + i);

    rows.push({
      InvoiceNo: invoiceNo,
      StockCode: stockCode,
      Description: description,
      Quantity: quantity,
      InvoiceDate: `2025-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}`,
      UnitPrice: Number(basePrice.toFixed(2)),
      CustomerID: customerId,
      Country: country,
    });
  }

  // 2) Intentional unusual & review-worthy illustrative cases (32 rows -> 120 total)
  const specialCases = [
    // Cancellations / negative quantities
    { InvoiceNo: 'C536801', StockCode: '22423', Description: 'REGENCY CAKESTAND 3 TIER', Quantity: -24, InvoiceDate: '2025-02-14 14:22', UnitPrice: 12.75, CustomerID: '15100', Country: 'United Kingdom' },
    { InvoiceNo: 'C536802', StockCode: '85123A', Description: 'WHITE HANGING HEART T-LIGHT HOLDER', Quantity: -180, InvoiceDate: '2025-03-09 16:40', UnitPrice: 2.55, CustomerID: '17511', Country: 'United Kingdom' },
    { InvoiceNo: 'C536803', StockCode: '22720', Description: 'SET OF 3 CAKE TINS PANTRY DESIGN', Quantity: -45, InvoiceDate: '2025-04-21 11:05', UnitPrice: 4.95, CustomerID: '12471', Country: 'Germany' },
    { InvoiceNo: 'C536804', StockCode: '47566', Description: 'PARTY BUNTING', Quantity: -12, InvoiceDate: '2025-05-12 10:15', UnitPrice: 4.95, CustomerID: '12681', Country: 'France' },
    { InvoiceNo: 'C536805', StockCode: '23298', Description: 'SPOTTY BUNTING', Quantity: -6, InvoiceDate: '2025-06-03 15:48', UnitPrice: 4.95, CustomerID: '14911', Country: 'EIRE' },

    // Extreme bulk quantities
    { InvoiceNo: '536810', StockCode: '22197', Description: 'POPCORN HOLDER', Quantity: 640, InvoiceDate: '2025-01-19 13:10', UnitPrice: 0.85, CustomerID: '14646', Country: 'Netherlands' },
    { InvoiceNo: '536811', StockCode: '21212', Description: 'PACK OF 72 RETROSPOT CAKE CASES', Quantity: 960, InvoiceDate: '2025-03-27 02:18', UnitPrice: 0.55, CustomerID: '16029', Country: 'United Kingdom' },
    { InvoiceNo: '536812', StockCode: '85099B', Description: 'JUMBO BAG RED RETROSPOT', Quantity: 320, InvoiceDate: '2025-04-15 11:32', UnitPrice: 1.95, CustomerID: '13089', Country: 'United Kingdom' },
    { InvoiceNo: '536813', StockCode: '22386', Description: 'JUMBO BAG PINK POLKADOT', Quantity: 110, InvoiceDate: '2025-05-08 14:55', UnitPrice: 2.08, CustomerID: '17511', Country: 'United Kingdom' },
    { InvoiceNo: '536814', StockCode: '22961', Description: 'JAM MAKING SET PRINTED', Quantity: 72, InvoiceDate: '2025-02-23 12:10', UnitPrice: 1.45, CustomerID: '14156', Country: 'EIRE' },
    { InvoiceNo: '536815', StockCode: '20725', Description: 'LUNCH BAG RED RETROSPOT', Quantity: 84, InvoiceDate: '2025-06-18 10:42', UnitPrice: 1.65, CustomerID: '12471', Country: 'Germany' },

    // Zero unit price / manual fee or high unit price outliers
    { InvoiceNo: '536820', StockCode: '22423', Description: 'REGENCY CAKESTAND 3 TIER', Quantity: 4, InvoiceDate: '2025-01-25 16:02', UnitPrice: 0.00, CustomerID: '', Country: 'United Kingdom' },
    { InvoiceNo: '536821', StockCode: 'M', Description: 'MANUAL ADJUSTMENT ENTRY', Quantity: 1, InvoiceDate: '2025-03-14 03:45', UnitPrice: 0.00, CustomerID: '', Country: 'United Kingdom' },
    { InvoiceNo: '536822', StockCode: '22114', Description: 'HOT WATER BOTTLE TEA AND SYMPATHY', Quantity: 12, InvoiceDate: '2025-05-29 17:19', UnitPrice: 0.00, CustomerID: '15311', Country: 'United Kingdom' },
    { InvoiceNo: '536823', StockCode: 'DOT', Description: 'DOTCOM POSTAGE / FEE', Quantity: 1, InvoiceDate: '2025-02-11 04:08', UnitPrice: 245.00, CustomerID: '', Country: 'United Kingdom' },
    { InvoiceNo: '536824', StockCode: 'M', Description: 'MANUAL SPECIAL CHARGE', Quantity: 2, InvoiceDate: '2025-04-06 01:52', UnitPrice: 310.00, CustomerID: '16210', Country: 'United Kingdom' },
    { InvoiceNo: '536825', StockCode: '22423', Description: 'REGENCY CAKESTAND 3 TIER', Quantity: 3, InvoiceDate: '2025-06-11 13:27', UnitPrice: 68.50, CustomerID: '12583', Country: 'France' },
    { InvoiceNo: '536826', StockCode: 'POST', Description: 'POSTAGE EXPRESS OVERSEAS', Quantity: 1, InvoiceDate: '2025-05-03 11:04', UnitPrice: 95.00, CustomerID: '14646', Country: 'Netherlands' },
    { InvoiceNo: '536827', StockCode: '22727', Description: 'ALARM CLOCK BAKELIKE RED', Quantity: 2, InvoiceDate: '2025-03-22 15:18', UnitPrice: 48.00, CustomerID: '13047', Country: 'Switzerland' },

    // Missing Customer ID (guest/unattributed)
    { InvoiceNo: '536830', StockCode: '22629', Description: 'SPACEBOY LUNCH BOX', Quantity: 10, InvoiceDate: '2025-01-14 14:40', UnitPrice: 1.95, CustomerID: '', Country: 'United Kingdom' },
    { InvoiceNo: '536831', StockCode: '22457', Description: 'NATURAL SLATE HEART CHALKBOARD', Quantity: 6, InvoiceDate: '2025-02-28 11:12', UnitPrice: 2.95, CustomerID: '', Country: 'United Kingdom' },
    { InvoiceNo: '536832', StockCode: '22666', Description: 'RECIPE BOX PANTRY YELLOW DESIGN', Quantity: 16, InvoiceDate: '2025-04-10 22:36', UnitPrice: 2.95, CustomerID: '', Country: 'Spain' },
    { InvoiceNo: '536833', StockCode: '21733', Description: 'RED HANGING HEART T-LIGHT HOLDER', Quantity: 8, InvoiceDate: '2025-06-22 12:04', UnitPrice: 2.95, CustomerID: '', Country: 'United Kingdom' },

    // Off-hours transactions
    { InvoiceNo: '536840', StockCode: '23203', Description: 'JUMBO BAG VINTAGE DOILY', Quantity: 18, InvoiceDate: '2025-01-30 23:14', UnitPrice: 2.08, CustomerID: '15291', Country: 'United Kingdom' },
    { InvoiceNo: '536841', StockCode: '22558', Description: 'CLOTHES PEGS RETROSPOT PACK 24', Quantity: 20, InvoiceDate: '2025-04-28 04:22', UnitPrice: 1.49, CustomerID: '13748', Country: 'Belgium' },
    { InvoiceNo: '536842', StockCode: '22178', Description: 'VICTORIAN GLASS HANGING T-LIGHT', Quantity: 36, InvoiceDate: '2025-05-19 23:51', UnitPrice: 1.25, CustomerID: '18074', Country: 'United Kingdom' },

    // Exact duplicate pair (testing duplicate cleaning detection)
    { InvoiceNo: '536850', StockCode: '85123A', Description: 'WHITE HANGING HEART T-LIGHT HOLDER', Quantity: 12, InvoiceDate: '2025-03-18 10:15', UnitPrice: 2.55, CustomerID: '14688', Country: 'United Kingdom' },
    { InvoiceNo: '536850', StockCode: '85123A', Description: 'WHITE HANGING HEART T-LIGHT HOLDER', Quantity: 12, InvoiceDate: '2025-03-18 10:15', UnitPrice: 2.55, CustomerID: '14688', Country: 'United Kingdom' },

    // Same-day repeat invoice burst from a single customer (17850 places 4 separate invoices on 2025-06-15)
    { InvoiceNo: '536860', StockCode: '22423', Description: 'REGENCY CAKESTAND 3 TIER', Quantity: 8, InvoiceDate: '2025-06-15 09:08', UnitPrice: 12.75, CustomerID: '17850', Country: 'United Kingdom' },
    { InvoiceNo: '536861', StockCode: '22423', Description: 'REGENCY CAKESTAND 3 TIER', Quantity: 10, InvoiceDate: '2025-06-15 09:16', UnitPrice: 12.75, CustomerID: '17850', Country: 'United Kingdom' },
    { InvoiceNo: '536862', StockCode: '47566', Description: 'PARTY BUNTING', Quantity: 24, InvoiceDate: '2025-06-15 09:24', UnitPrice: 4.95, CustomerID: '17850', Country: 'United Kingdom' },
    { InvoiceNo: '536863', StockCode: '85099B', Description: 'JUMBO BAG RED RETROSPOT', Quantity: 30, InvoiceDate: '2025-06-15 09:31', UnitPrice: 2.08, CustomerID: '17850', Country: 'United Kingdom' },
  ];

  const all = [...rows, ...specialCases];
  all.sort((a, b) => a.InvoiceDate.localeCompare(b.InvoiceDate));
  return all;
}

export const DEMO_ROWS = buildDemoRows();
