/**
 * projectData.js
 * -----------------------------------------------------------------------------
 * Single source of truth for all facts extracted directly from the reference
 * presentation: "Online_Retail_Fraud_Anomaly_Analysis_Presentation_Updated.pptx".
 *
 * IMPORTANT:
 * - No measured dataset metrics (row counts, fraud rates, model accuracy, etc.)
 *   appear in the presentation, so none are hardcoded as "results" here.
 * - Any minor interpretation (for example, mapping Member 1-4 roles to names
 *   01-04 in presentation order) is explicitly flagged in `assumptions`.
 */

export const PROJECT_META = {
  code: 'PROJECT 15',
  semester: 'SEMESTER III',
  title: 'Online Retail Fraud & Anomaly Analysis',
  subtitle: 'Finding unusual patterns in online transactions',
  referenceFile: 'Online_Retail_Fraud_Anomaly_Analysis_Presentation_Updated.pptx',
  signals: ['Normal', 'Unusual', 'Review'],
  coreWarning: 'Important: an anomaly is a warning sign, not proof of fraud.',
  disclaimerDetail:
    'Flagged transactions are highlighted by transparent rules and statistical outlier checks for further human investigation. They must never be treated as confirmed fraud.',
  semesterFocus: 'Sourcing • Cleaning • Validation • Profiling • Exploratory Analysis',
  speakingTimeNote: 'Suggested speaking time: 30–40 seconds per member (total: about 2–3 minutes).',
};

/**
 * Team list from Slide 2 (footer: 02) combined with the role division from
 * Slide 8 (footer: 07). Note: the PPTX lists names 01-04 on Slide 2 and
 * Member 1-4 responsibilities on Slide 8 without repeating names on Slide 8.
 */
export const TEAM_MEMBERS = [
  {
    number: '01',
    name: 'Vignesh',
    title: 'Project Team Leader',
    memberLabel: 'Member 1',
    workArea: 'Problem & data sourcing',
    responsibilities:
      'Explain the problem, objectives, stakeholders, and dataset source.',
    source: 'Slide 2 (footer 02) & Slide 8 (footer 07)',
  },
  {
    number: '02',
    name: 'Santosh',
    title: 'Project Team Member',
    memberLabel: 'Member 2',
    workArea: 'Data preparation',
    responsibilities:
      'Download, load, clean, validate, and merge the dataset.',
    source: 'Slide 2 (footer 02) & Slide 8 (footer 07)',
  },
  {
    number: '03',
    name: 'Darshan',
    title: 'Project Team Member',
    memberLabel: 'Member 3',
    workArea: 'Exploratory analysis',
    responsibilities:
      'Profile the data, calculate summaries, and create charts.',
    source: 'Slide 2 (footer 02) & Slide 8 (footer 07)',
  },
  {
    number: '04',
    name: 'Vinay',
    title: 'Project Team Member',
    memberLabel: 'Member 4',
    workArea: 'Insights & workflow',
    responsibilities:
      'Explain anomaly questions, tools, GitHub, and future roadmap.',
    source: 'Slide 2 (footer 02) & Slide 8 (footer 07)',
  },
];

export const PROBLEM_SOLUTION = {
  problemTitle: 'The Problem',
  problemSummary: 'Online stores process many transactions every day.',
  problemPoints: [
    'Some transactions may be unusual.',
    'Manual checking takes time.',
    'Suspicious activity can be missed.',
  ],
  solutionTitle: 'Our Solution',
  solutionSummary: 'Use data analysis to highlight transactions that need attention.',
  solutionPoints: [
    'Clean and study transaction data.',
    'Find patterns and outliers.',
    'Create clear charts for review.',
  ],
  source: 'Slide 3 (footer 02)',
};

export const PROJECT_SCOPE = [
  {
    number: '01',
    title: 'Transactions',
    description: 'Study amount, quantity, time, and order details.',
    examples: ['Line total (Quantity × Unit Price)', 'Order timing & cancellations', 'Product quantities'],
  },
  {
    number: '02',
    title: 'Customer Behaviour',
    description: 'Compare purchase patterns and repeated activity.',
    examples: ['Repeat invoice frequency', 'Same-day order bursts', 'Country-level patterns'],
  },
  {
    number: '03',
    title: 'Anomalies',
    description: 'Flag unusual values for further investigation.',
    examples: ['Extreme quantities or prices', 'Missing customer identifiers', 'Duplicate or zero-price rows'],
  },
];

export const WORKFLOW_STEPS = [
  {
    step: '1',
    key: 'COLLECT',
    title: 'Collect',
    shortDesc: 'Get the open dataset',
    details:
      'Download a public online retail CSV from a trusted open-data repository (for example, the UCI Machine Learning Repository) and document the source and version.',
    implementedHere: 'Upload your own CSV in the Dataset & Schema view, or start with the clearly labeled synthetic demo dataset.',
    semesterTag: 'Semester III',
  },
  {
    step: '2',
    key: 'CLEAN',
    title: 'Clean',
    shortDesc: 'Fix missing values, duplicates, and formats',
    details:
      'Inspect blank Customer IDs, exact duplicate rows, inconsistent date/number formats, negative quantities (cancellations/returns), and zero or negative unit prices.',
    implementedHere: 'Client-side parser normalizes numbers and dates, detects exact duplicates, preserves blank Customer IDs as warnings, and reports a full data quality profile.',
    semesterTag: 'Semester III',
  },
  {
    step: '3',
    key: 'EXPLORE',
    title: 'Explore',
    shortDesc: 'Use summary statistics and charts',
    details:
      'Profile transaction volume over time, hourly activity, product mix, top countries, and customer repeat purchases using clear visual summaries.',
    implementedHere: 'Live interactive SVG charts (trend, signal split, countries, hourly volume, and Quantity vs. Unit Price scatter plot).',
    semesterTag: 'Semester III',
  },
  {
    step: '4',
    key: 'DETECT',
    title: 'Detect',
    shortDesc: 'Apply simple rules and outlier methods',
    details:
      'Use transparent business rules (cancellations, zero prices, missing IDs, duplicates, off-hours, same-day bursts) alongside statistical outlier checks (Tukey IQR and log Z-score).',
    implementedHere: 'Live client-side scoring engine assigns each row a 0–100 anomaly score and maps it to Normal, Unusual, or Review — with adjustable thresholds.',
    semesterTag: 'Sem III (Rules) → IV (Stats)',
  },
  {
    step: '5',
    key: 'REPORT',
    title: 'Report',
    shortDesc: 'Show findings and recommend review',
    details:
      'Summarize unusual patterns in plain language, explain why a record was flagged, and recommend human verification instead of claiming confirmed fraud.',
    implementedHere: 'Filterable table, plain-language inspection drawer, session review labels, and CSV export of flagged records.',
    semesterTag: 'Semester III',
  },
];

export const TOOLCHAIN = [
  { name: 'Python', role: 'Main language', category: 'Core' },
  { name: 'Pandas', role: 'Clean & analyse', category: 'Data Prep' },
  { name: 'NumPy', role: 'Numerical work', category: 'Math & Stats' },
  { name: 'Matplotlib / Seaborn', role: 'Visualisations', category: 'Charts' },
  { name: 'VS Code + GitHub', role: 'Code & versioning', category: 'Workflow' },
  { name: 'Jupyter Notebook', role: 'Interactive analysis (analysis.ipynb)', category: 'Docs' },
];

export const WINDOWS_COMMANDS = [
  'mkdir retail-fraud-analysis',
  'cd retail-fraud-analysis',
  'py -m venv venv',
  '.\\venv\\Scripts\\activate',
  'py -m pip install pandas numpy matplotlib seaborn jupyter',
];

export const SCHEMA_FIELDS = [
  {
    field: 'InvoiceNo',
    presentationLabel: 'Invoice / Order ID',
    type: 'String',
    origin: 'Presentation',
    required: true,
    description: 'Identifies each transaction/order. In UCI-style files, a leading "C" indicates a cancellation.',
    analyticalUse: 'Group line items into orders, count daily invoice velocity, and detect cancellations.',
  },
  {
    field: 'CustomerID',
    presentationLabel: 'Customer ID',
    type: 'String / ID',
    origin: 'Presentation',
    required: false,
    description: 'Unique customer identifier. Often blank for guest checkouts or unattributed adjustments.',
    analyticalUse: 'Group customer activity, compare repeat behaviour, and flag unattributed orders.',
  },
  {
    field: 'Quantity',
    presentationLabel: 'Quantity',
    type: 'Integer',
    origin: 'Presentation',
    required: true,
    description: 'Number of units purchased per row. Negative numbers typically represent returns or cancellations.',
    analyticalUse: 'Calculate line value, detect bulk quantity outliers (IQR), and identify returns.',
  },
  {
    field: 'UnitPrice',
    presentationLabel: 'Unit Price',
    type: 'Decimal',
    origin: 'Presentation',
    required: true,
    description: 'Price per single unit of the product (displayed in £ by default for UCI Online Retail format).',
    analyticalUse: 'Detect zero/negative price anomalies and extreme high-price outliers.',
  },
  {
    field: 'InvoiceDate',
    presentationLabel: 'Invoice Date',
    type: 'Datetime',
    origin: 'Presentation',
    required: true,
    description: 'Date and timestamp when the transaction was created.',
    analyticalUse: 'Explore daily/monthly trends, hourly volume, and unusual off-hours orders.',
  },
  {
    field: 'Description',
    presentationLabel: 'Product',
    type: 'String',
    origin: 'Presentation',
    required: false,
    description: 'Human-readable product or line-item description.',
    analyticalUse: 'Give plain-language context during manual transaction review.',
  },
  {
    field: 'Country',
    presentationLabel: 'Country',
    type: 'String',
    origin: 'Presentation',
    required: false,
    description: 'Customer country associated with the transaction.',
    analyticalUse: 'Compare geographic volume and review rates across markets.',
  },
  {
    field: 'StockCode',
    presentationLabel: 'Stock Code (UCI helper)',
    type: 'String',
    origin: 'UCI Convention',
    required: false,
    description: 'Product SKU/code included in standard UCI Online Retail CSV files (not explicitly named on Slide 5).',
    analyticalUse: 'Distinguish product SKUs and spot non-product codes such as postage or adjustments.',
  },
  {
    field: 'TotalValue',
    presentationLabel: 'Total Value (derived)',
    type: 'Decimal',
    origin: 'Derived',
    required: false,
    description: 'Computed as Quantity × UnitPrice during local preparation.',
    analyticalUse: 'Measure transaction value and evaluate log-scaled value Z-scores.',
  },
  {
    field: 'AnomalyScore / Signal',
    presentationLabel: 'Signal (Normal / Unusual / Review)',
    type: 'Number + Category',
    origin: 'Derived',
    required: false,
    description: 'Transparent 0–100 score from rule checks & outlier methods, bucketed into Normal, Unusual, or Review.',
    analyticalUse: 'Prioritize transactions for human review without claiming confirmed fraud.',
  },
];

export const SEM_III_OUTCOMES = [
  'A documented and cleaned dataset',
  'Data profile and exploratory charts',
  'Initial analytical questions',
  'GitHub repository with clear structure',
  'A list of possible unusual patterns',
];

export const ROADMAP = [
  {
    semester: 'Semester III',
    status: 'Current Phase',
    current: true,
    title: 'Foundation, Profiling & EDA',
    items: [
      'Open dataset sourcing & documentation',
      'Cleaning, validation & quality profiling',
      'Exploratory charts & initial anomaly questions',
      'Simple rule-based & outlier review signals',
      'Structured GitHub repo & interactive demo dashboard',
    ],
  },
  {
    semester: 'Semester IV',
    status: 'Planned',
    current: false,
    title: 'Statistical Analysis & Anomaly Detection',
    items: [
      'Deeper statistical distributions (MAD, seasonal checks)',
      'Structured customer behaviour & RFM profiling',
      'Refined statistical thresholds validated on full dataset',
    ],
  },
  {
    semester: 'Semester V',
    status: 'Planned',
    current: false,
    title: 'Machine Learning Models & Evaluation',
    items: [
      'Unsupervised anomaly models (e.g., Isolation Forest, LOF)',
      'Comparative evaluation and false-positive review',
      'Model explainability for flagged transactions',
    ],
  },
  {
    semester: 'Semester VI',
    status: 'Planned',
    current: false,
    title: 'Visual Dashboard & Azure ML Deployment',
    items: [
      'Production-ready interactive analytics dashboard',
      'Cloud deployment workflow with Azure ML',
      'End-to-end documentation and final demonstration',
    ],
  },
];

export const ANALYTICAL_QUESTIONS = [
  {
    id: 'Q1',
    area: 'Orders & Volume',
    question: 'Which transactions have unusually large quantities or extreme unit prices compared to typical orders?',
  },
  {
    id: 'Q2',
    area: 'Returns & Pricing',
    question: 'How frequent are cancellations (leading "C"), negative quantities, and zero-price entries?',
  },
  {
    id: 'Q3',
    area: 'Data Quality',
    question: 'How many rows are missing Customer ID or appear as exact duplicate records that need cleaning?',
  },
  {
    id: 'Q4',
    area: 'Customer Behaviour',
    question: 'Do any Customer IDs place many separate invoices within a single day compared to the typical customer?',
  },
  {
    id: 'Q5',
    area: 'Timing & Geography',
    question: 'Are unusual orders clustered at specific hours of the day, months, or countries?',
  },
];

export const SLIDE_TRACEABILITY = [
  { slide: 'Slide 1 (footer 01)', topic: 'Title, Project 15, Semester III, Signal terms (Normal • Unusual • Review)', location: 'Header, Hero & Overview' },
  { slide: 'Slide 2 (footer 02)', topic: '4 Team Members (Vignesh, Santosh, Darshan, Vinay)', location: 'Project Overview' },
  { slide: 'Slide 3 (footer 02)*', topic: 'The Problem & Our Solution', location: 'Project Overview' },
  { slide: 'Slide 4 (footer 03)', topic: 'Scope (Transactions, Customer Behaviour, Anomalies) & Fraud disclaimer', location: 'Dashboard Banner & Overview' },
  { slide: 'Slide 5 (footer 04)', topic: 'Open-data source (UCI example) & key fields', location: 'Dataset & Schema' },
  { slide: 'Slide 6 (footer 05)', topic: '5-Step workflow (Collect → Clean → Explore → Detect → Report)', location: 'Analysis Workflow' },
  { slide: 'Slide 7 (footer 06)', topic: 'Python stack & Windows VS Code setup commands', location: 'Analysis Workflow' },
  { slide: 'Slide 8 (footer 07)', topic: 'Member 1–4 division of work & 2–3 min speaking guide', location: 'Project Overview' },
  { slide: 'Slide 9 (footer 08)', topic: 'Semester III outcomes & Semester IV–VI roadmap', location: 'Findings & Roadmap' },
];

export const ASSUMPTIONS = [
  {
    title: 'Synthetic Demo Data by Default',
    detail:
      'The attached presentation does not include a raw CSV file or measured statistics (no row counts, revenue totals, fraud rates, or accuracy scores). The 120 rows loaded on startup are synthetic illustrative examples created solely to demonstrate the interface.',
  },
  {
    title: 'Duplicate Footer Number "02" in PPTX',
    detail:
      'Both the "Meet our project team members" slide and "The problem we are solving" slide carry footer number 02 in the original presentation. Both are accurately cited with their slide position and footer number.',
  },
  {
    title: 'Team Name-to-Role Order',
    detail:
      'Slide 2 lists Vignesh (01), Santosh (02), Darshan (03), and Vinay (04). Slide 8 lists Member 1–4 responsibilities without repeating names. This site pairs 01 → Member 1 through 04 → Member 4 in order; confirm if your team swapped any speaking roles.',
  },
  {
    title: 'UCI Schema Helper Column',
    detail:
      'Slide 5 names Invoice/Order ID, Customer ID, Quantity & Unit Price, Invoice Date, and Product/Country. Because it cites UCI Machine Learning Repository as an example, StockCode is supported as an optional column during CSV upload.',
  },
  {
    title: 'Currency & Threshold Assumptions',
    detail:
      'Default formatting uses GBP (£) to match the standard UCI Online Retail dataset convention. Rule thresholds (such as bulk quantity, off-hours window, and IQR multiplier) are adjustable demonstration defaults — not calibrated fraud criteria.',
  },
  {
    title: 'Client-Side Only (No Backend / No ML)',
    detail:
      'All CSV parsing, profiling, anomaly scoring, and review status labels run locally inside your browser. No data is transmitted to any server, review annotations reset on page reload, and no machine learning model is implemented in Semester III.',
  },
];
