# Online Retail Fraud & Anomaly Analysis — Project 15 (Semester III)

**Live Demo:** https://onlineshop001.vercel.app  
**GitHub Repository:** https://github.com/Vinay-gowda1/online

An interactive, responsive web dashboard built from **`Online_Retail_Fraud_Anomaly_Analysis_Presentation_Updated.pptx`**. It presents the project overview, team roles, 5-step workflow, dataset schema, roadmap, and a live client-side anomaly review dashboard that works with both clearly labeled **demo data** and your own uploaded **project CSV**.

> **Important:** An anomaly is a warning sign, **not** proof of fraud. All flagged records require human review.

---

## Team Members (Project 15)

| # | Name | Role | Semester III Area (Presentation Order)* |
|---|---|---|---|
| 01 | **Vignesh** | Project Team Leader | Member 1 — Problem & data sourcing |
| 02 | **Santosh** | Project Team Member | Member 2 — Data preparation |
| 03 | **Darshan** | Project Team Member | Member 3 — Exploratory analysis |
| 04 | **Vinay** | Project Team Member | Member 4 — Insights & workflow |

\* Slide 2 lists names 01–04; Slide 8 lists Member 1–4 responsibilities without repeating names. Pairing follows presentation order.

---

## Key Features

- **6 Responsive, Accessible Views:**
  1. **Dashboard** — KPI cards, filters, adjustable thresholds, 6 interactive SVG charts, sortable transaction table, plain-language inspection drawer, session review labels, and CSV export.
  2. **Project Overview** — Problem vs. Solution, 3-pillar scope, 4-member team, and slide-by-slide traceability matrix.
  3. **Analysis Workflow** — `Collect → Clean → Explore → Detect → Report`, transparent scoring rules, Python toolchain, and copyable Windows setup commands from Slide 7 (footer 06).
  4. **Dataset & Schema** — Private, browser-only CSV upload with drag-and-drop, column auto-mapping, raw preview, live data quality profile, and field dictionary.
  5. **Findings & Roadmap** — Active dataset observations, Semester III analytical questions & outcomes, and Semester IV–VI roadmap.
  6. **Assumptions & Sources** — Clear disclosures about demo data, PPTX footer numbering (`02` appears twice), assumptions, and privacy architecture.
- **Zero External Runtime Dependencies** — Pure HTML5, CSS3, and modular ES6 JavaScript. Works offline (aside from optional Google Fonts) and deploys to Vercel Free with zero build step.
- **100% Local Privacy** — Uploaded CSV files are parsed strictly in your browser using `FileReader` and never sent to any server.

---

## Project Structure

```text
online-retail-fraud-dashboard/
├── index.html                  # Semantic HTML5 shell & all 6 dashboard views
├── styles.css                  # Responsive design system, theme tokens & print styles
├── js/
│   ├── projectData.js          # Single source of truth extracted from the PPTX
│   ├── sampleData.js           # Synthetic 120-row demo dataset (UCI schema)
│   ├── csvEngine.js            # RFC-4180 CSV parser, column auto-mapper & exporter
│   ├── anomalyEngine.js        # Transparent rule-based + IQR + log Z-score engine
│   ├── charts.js               # Interactive SVG charts with tooltips & click filters
│   └── app.js                  # State management, filters, upload UI & drawer logic
├── sample/
│   └── demo_online_retail.csv  # Downloadable sample CSV matching sampleData.js
├── package.json                # Zero-dependency convenience scripts (dev, check, build)
├── vercel.json                 # Vercel static hosting config & security headers
├── .gitignore                  # Excludes secrets, raw CSVs, venv, node_modules, .vercel
└── README.md                   # This documentation
```

---

## Data Transparency Notice

The reference presentation does **not** include raw dataset numbers, fraud percentages, or trained ML metrics. Therefore:

- On first load, the site displays **120 synthetic demo transactions** clearly labeled as **`DEMO / SAMPLE DATA`**.
- When you upload your own `.csv` file (for example, the UCI Machine Learning Repository *Online Retail* CSV) in **Dataset & Schema**, the dashboard replaces the demo data and computes real client-side cleaning profiles, charts, and rule/outlier flags in your browser.
- No machine learning model is run in Semester III; all detection uses transparent business rules and statistical checks (Tukey IQR and log-value Z-score).

---

## Run Locally (Windows / VS Code)

### Option A — Python HTTP Server (Recommended)
```powershell
cd C:\Users\linge\.gemini\antigravity\scratch\online-retail-fraud-dashboard
python -m http.server 8000
```
Open **`http://localhost:8000`** in your browser. Press `Ctrl + C` in the terminal to stop.

### Option B — VS Code Live Server
1. Open the folder in VS Code:
   ```powershell
   code C:\Users\linge\.gemini\antigravity\scratch\online-retail-fraud-dashboard
   ```
2. Install the **Live Server** extension (`ritwickdey.LiveServer`), right-click `index.html`, and click **Open with Live Server**.

### Note on Double-Clicking `index.html`
Because JavaScript uses ES modules (`type="module"`), opening `index.html` directly over `file://` will be blocked by browser CORS rules. Always use `http://localhost:8000` or Live Server.

---

## Build & Check (Production Verification)

This is a **static site with no compilation/bundler step required**:

```powershell
# Optional syntax check (requires Node.js)
npm run check

# Confirm production readiness (no compilation required)
npm run build
```

All files in this repository are ready to serve directly on Vercel Free or GitHub Pages.

---

## GitHub Setup (Run After You Confirm & Sign In)

> Do **not** share passwords or personal access tokens in chat. Authenticate in your own browser or Git credential manager.

```powershell
cd C:\Users\linge\.gemini\antigravity\scratch\online-retail-fraud-dashboard
git init
git add .
git status
git commit -m "Initial commit: Project 15 Online Retail Fraud & Anomaly Analysis dashboard"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/<YOUR-REPO-NAME>.git
git push -u origin main
```

Make sure `.gitignore` keeps `.env`, local raw CSV datasets, `venv/`, and `.vercel/` out of your repository.

---

## Deploy to Vercel (Free Plan — Run After You Confirm)

### Option 1 — Vercel Web Dashboard (Easiest)
1. Sign in at `https://vercel.com` with your GitHub account.
2. Click **Add New → Project** and import `<YOUR-REPO-NAME>`.
3. Settings:
   - **Framework Preset:** `Other`
   - **Root Directory:** `./`
   - **Build Command:** *(leave empty)*
   - **Output Directory:** *(leave empty / root)*
4. Click **Deploy**. Vercel publishes your static site on a free `*.vercel.app` URL.

### Option 2 — Vercel CLI (Optional)
```powershell
npx vercel login
npx vercel --prod
```
Complete the login prompt in your own browser.

---

## License & Attribution

Built as an academic project presentation website for **Project 15 — Semester III**. Reference dataset schema follows the UCI Machine Learning Repository *Online Retail* example cited in the project slides.
