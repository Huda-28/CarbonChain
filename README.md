# CarbonChain — Supply Chain Carbon Tracker

**CarbonChain** is a full-stack web application for Scope 3 supply chain emissions modeling, corporate ESG disclosure and greenwashing auditing, multi-criteria supplier sustainability ranking, global shipping corridor hotspot mapping, and seasonal emissions forecasting.

It pairs deterministic, pure TypeScript calculation engines (tested with `node:test`) with an Express backend that proxies multimodal ESG PDF and text audits through the server-side Gemini Interactions API (`@google/genai`).

> **Notice & Disclaimer:** CarbonChain is an educational and analytical demonstration platform. The bundled port coordinates, shipping corridor volumes, supplier profiles, saved shipment logs, sample ESG excerpts, and 36-month historical emissions time series are **illustrative seed/synthetic datasets** created for exploration and methodology verification—they do not represent audited disclosures from real companies. Emission factors are representative approximations derived from public reference frameworks (ISO 14083, GLEC v3.0, DESNZ 2024) and are not certified for statutory regulatory filings (e.g., CSRD, SEC, or ISO 14064-3 assurance) without verified primary carrier data and licensed emission-factor registries.

---

## Table of Contents

1. [Platform Overview & Core Modules](#1-platform-overview--core-modules)
2. [Built-in Datasets, Sample Cases & Supported Inputs](#2-built-in-datasets-sample-cases--supported-inputs)
3. [Technology Stack](#3-technology-stack)
4. [Quick Start & Verification](#4-quick-start--verification)
5. [Repository Structure](#5-repository-structure)
6. [Methodology & Technical/Scientific Choices](#6-methodology--technicalscientific-choices)
7. [Verified Academic, Official & Technical References](#7-verified-academic-official--technical-references)
8. [Citation & License](#8-citation--license)

---

## 1. Platform Overview & Core Modules

CarbonChain is organized into six interactive views accessible from the persistent sidebar (with mobile drawer navigation on small screens), plus global header controls, theme persistence (**Light / Dark**), and an **English / Arabic (RTL)** toggle (`dir="rtl"` with `IBM Plex Sans Arabic`).

> *Localization note:* Switching to Arabic mirrors the layout (`dir="rtl"`) and translates navigation labels, page titles/subtitles, and primary header controls. Individual chart labels and body copy inside views remain in English.

### 1.1 Supply Chain Overview (`OverviewView.tsx`)
- **Executive Climate Posture Hero:** Aggregates annual Scope 3 tonnes CO₂e across all 12 built-in corridors, air freight emission share vs. mass share, average supplier TOPSIS score (`Cᵢ`), year-over-year 12-month delta, count of Leader-tier suppliers, and saved shipment simulation totals with quick navigation buttons to **Carbon Engine** and **ESG & Greenwashing**.
- **KPI Row with Inline Sparklines:** Displays annual emissions, air hotspot share, Leader-tier supplier count (with High Risk count and TOPSIS vs. KMeans disagreement count), and maritime cargo efficiency with inline SVG sparklines.
- **Interactive Map Preview:** Embeds `WorldRouteMap` in compact mode; clicking a corridor navigates to the Route Map view.
- **12-Month Logistics Trend & Mode Asymmetry:** Renders the most recent 12 months of `HISTORICAL_EMISSIONS` (Recharts `AreaChart`) alongside stacked horizontal bars comparing each transport mode's share of cargo mass vs. share of CO₂e emissions.
- **Highest-Emission Corridors Table:** Full-width breakdown of the top 5 corridors ranked by annual tCO₂e (Mode, Distance, Mass, Intensity in `g/t·km`, Hotspot tier, Annual tCO₂e) with a button to jump to the Carbon Engine.

### 1.2 Carbon Emission Engine (`CarbonEngineView.tsx`)
- **Interactive Inputs:**
  - Transport mode selector (`Sea`, `Air`, `Road`, `Rail`).
  - Origin and Destination hub selectors populated from 14 global ports (auto-calculates great-circle Haversine distance).
  - Optional manual distance override (`km`, min `1`) and cargo weight (`kg`, min `1`).
  - Mode-filtered fuel/propulsion dropdown (13 total options).
  - Packaging type selector (5 options with embodied emission factor and tare mass ratio).
  - Data quality tier selector (`primary`, `modeled`, `default`) controlling uncertainty spread.
  - Vehicle/vessel load factor slider (`25%`–`100%`, step `1%`).
  - Refrigerated / cold-chain cargo checkbox; aviation Radiative Forcing Index (`RFI`) checkbox shown when `Air` mode is selected.
- **Outputs & Visualizations:**
  - Obsidian-emerald result hero card showing total Well-to-Wheel `kg CO₂e`, `[P10, P90]` uncertainty range bar, routed distance (after ISO 14083 detour factor), intensity (`g/t·km`), passenger car-km equivalent (`0.171 kg CO₂e/km`), and tree-year sequestration equivalent (`21.7 kg CO₂/year`).
  - Horizontal additive breakdown chart (`TTW Combustion`, `WTT Upstream`, plus active `Aviation RFI`, `Load Factor Penalty`, `Cold-Chain`, and `Packaging` components).
  - Decarbonization alternatives comparison table across benchmark fuels (`saf_30`, `bio_methanol`, `rail_electric_green`, `bev_truck`, `vlsfo`) using identical route and cargo weight.
- **Persistence & Export:**
  - **Save Shipment to Log** appends calculations to browser `localStorage` (`ecosense_shipment_logs_v1`) with per-row delete controls.
  - **Export CSV** (header button on the Carbon Engine tab) downloads `carbonchain-shipments-YYYY-MM-DD.csv` with formula-injection neutralization (`csvSafeCell` prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR with `'`).

### 1.3 Global Route & Hotspot Map (`RoutesView.tsx` & `WorldRouteMap.tsx`)
- **Hermetic Local Cartography:** Renders world land geometry offline using `d3-geo` (`geoNaturalEarth1`, `geoGraticule10`), `topojson-client`, and `world-atlas/countries-110m.json`—no external map tile API keys required.
- **Great-Circle Corridors & Styling:** Shades routes by intensity tier (`Critical >300 g/t·km`, `Moderate 16–300 g/t·km`, `Low ≤15 g/t·km`), dashes air freight lanes, renders solid sea/road/rail lines, and applies soft outer halos to Critical or selected corridors.
- **Filters & Inspection:** Filter by transport mode (`all`, `air`, `sea`, `road`, `rail`) and hotspot level (`all`, `Critical`, `Moderate`, `Low`). Hover or click corridors on the map or in the sortable table below to inspect origin, destination, distance, fuel, mass, intensity, annual tCO₂e, and route notes.

### 1.4 ESG Report & Greenwashing Audit (`EsgAuditView.tsx` + `POST /api/esg/analyze`)
- **Supported Inputs:**
  - One-click loader for 3 illustrative demo excerpts (`Vague Marketing Copy`, `Cherry-Picked Scope Omission`, `Third-Party Assured Disclosure`).
  - Company / entity name field.
  - Native **PDF file upload** (`accept="application/pdf,.pdf"`, max **9 MB** / `12,500,000` base64 chars, sent directly to the backend as base64 multimodal `document` input).
  - Free-text paste textarea (`min 20` characters, `max 100,000` characters).
- **Backend Audit Execution:** Calls `POST /api/esg/analyze` which invokes `@google/genai` `ai.interactions.create` using `model: 'gemini-helium'`, `store: false`, and strict JSON schema enforcement (`ESG_AUDIT_SCHEMA`). Returns HTTP `503` if `GEMINI_API_KEY` is missing, `400` on invalid input, `413` on oversized PDFs, `403` on invalid keys, and `429` on quota limits.
- **Displayed Audit Results:**
  - Semi-circular SVG greenwashing risk arc gauge (`0`–`100`, classified as `Low`, `Moderate`, `High`, or `Severe`) and executive summary.
  - 4-axis horizontal bar chart (`Specificity`, `Evidence & Assurance`, `Time-Bound`, `Scope 1–3 Coverage`).
  - Flagged claims cards citing verbatim quotes, greenwashing pattern enum (`Vagueness / Cheap Talk`, `Cherry-Picking / Scope Omission`, `No Proof / Unverified Claim`, `Aspirational Hedge`, `Hidden Trade-off`, `Irrelevance`), severity, explanation, and audit remediation.
  - Extracted quantitative metrics table with Scope tag, verification status, baseline/target, year, and verbatim `exactQuote`.
  - Credible commitments list and recent audit history stored in `localStorage` (`ecosense_esg_audits_v1`, capped at the 12 most recent entries).

### 1.5 Supplier Sustainability Ranking (`SupplierRankingView.tsx`)
- **Portfolio Diagnostics:** Portfolio tier distribution stacked bar (`Leader`, `Developing`, `High Risk`), TOPSIS vs. KMeans tier disagreement counter, and KMeans Silhouette Coefficient readout flagging statistical outliers.
- **Interactive Weight Controls:** Toggle between **Entropy** (objective Shannon entropy weights computed automatically) and **Custom** mode with 5 sliders (`0`–`100`, step `5`) for Carbon Intensity, Recycling Rate, Water Intensity, Renewable Energy Share, and Third-Party Assurance (normalized strictly to 100%).
- **Matrix & Ranking Table:** Recharts `ScatterChart` plotting Carbon Intensity (`kg/t`) vs. Water Intensity (`m³/t`) sized by annual spend (`$M`) and colored by TOPSIS tier, plus searchable/filterable table showing inline TOPSIS closeness (`Cᵢ`) progress bars, TOPSIS tier, KMeans tier, outlier badge, and highlighted disagreement rows.

### 1.6 Emissions Forecasting (`ForecastView.tsx`)
- **Summary Cards & SBTi Progress Bar:** Displays 2027 ETS Baseline trajectory, 2027 Scenario trajectory, and Net Projected Abatement (`tCO₂e` and `%`) with a progress bar benchmarked against a 25% freight reduction target.
- **Interactive Chart & Scenario Levers:** Recharts `ComposedChart` covering 36 historical months (`Jan 24`–`Dec 26`), 6-month holdout backtest (`Jul 26`–`Dec 26`), and 12-month forward forecast (`Jan 27`–`Dec 27`) with an 80% empirical residual prediction interval band. Sliders control:
  - Annual Volume Growth (`-10%` to `+25%`, default `+4%`)
  - Air → Sea / Rail Modal Shift (`0%` to `60%`, default `25%`)
  - SAF / HVO / Bio-Methanol Mix (`0%` to `50%`, default `15%`)
  - Plus a **Reset Scenario** button.
- **Holdout Backtest Benchmark Table:** Side-by-side comparison of **Damped Holt-Winters ETS(A, Ad, A)** vs. **Additive Linear + Fourier (Prophet-style baseline)** reporting `MAE`, `RMSE`, `sMAPE (%)`, and `MASE` (vs. Seasonal Naive).

---

## 2. Built-in Datasets, Sample Cases & Supported Inputs

All seed datasets live in `src/data/seedData.ts`, `src/lib/carbonEngine.ts`, and `src/lib/forecastEngine.ts`.

| Dataset / Input | Source File | Count / Range | Details |
| :--- | :--- | :--- | :--- |
| Global Logistics Hubs (`GLOBAL_PORTS`) | `src/data/seedData.ts` | 14 hubs | `[lon, lat]` coordinates across APAC (5), EMEA (6), and AMERICAS (3) |
| Shipping Corridors (`SHIPPING_CORRIDORS`) | `src/data/seedData.ts` | 12 corridors | 6 `sea`, 4 `air`, 1 `road`, 1 `rail`; 4 `Critical`, 4 `Moderate`, 4 `Low` hotspot tiers |
| Fuel / Propulsion Factors (`FUEL_OPTIONS`) | `src/lib/carbonEngine.ts` | 13 fuels | 3 air (`jet_a1`, `saf_30`, `saf_100`), 3 sea (`vlsfo`, `lng_sea`, `bio_methanol`), 4 road (`diesel_b7`, `hvo_100`, `bev_truck`, `h2_fuel_cell`), 3 rail (`rail_diesel`, `rail_electric_eu`, `rail_electric_green`) |
| Packaging Factors (`PACKAGE_FACTORS`) | `src/lib/carbonEngine.ts` | 5 types | Virgin cardboard, 80%+ PCR recycled cardboard, LDPE wrap & foam, ISPM-15 timber crate, reusable tote |
| Data Quality Tiers (`DATA_QUALITY_SPREAD`) | `src/lib/carbonEngine.ts` | 3 tiers | `primary` (`±7%`), `modeled` (`±16%`), `default` (`±28%`) |
| Supplier Profiles (`SUPPLIERS_SEED`) | `src/data/seedData.ts` | 14 suppliers | `SUP-01`–`SUP-14`; includes deliberate water-intensity outlier `SUP-11` (`Yangtze Dyeing Works`, `148.5 m³/t`) |
| Initial Shipment Logs (`INITIAL_SHIPMENT_LOGS`) | `src/data/seedData.ts` | 3 records | `SHP-2401` (Sea/VLSFO), `SHP-2402` (Air/Jet-A1), `SHP-2403` (Rail/Renewable Electric) |
| Sample ESG Excerpts (`SAMPLE_ESG_EXCERPTS`) | `src/data/seedData.ts` | 3 excerpts | Synthetic demo texts (`vague`, `cherry`, `verified`)—not real corporate filings |
| Monthly Emissions Series (`HISTORICAL_EMISSIONS`) | `src/lib/forecastEngine.ts` | 36 months | Deterministic series (`2024-01`–`2026-12`) with seasonal Q4 surges, lunar-new-year dips, and late-2024 detour shock |
| User ESG PDF Upload | `EsgAuditView.tsx` / `server.ts` | Max ~9 MB | Native `application/pdf` encoded as base64 (`≤12,500,000` chars) sent directly to `gemini-helium` |
| User ESG Text Input | `EsgAuditView.tsx` / `server.ts` | 20–100,000 chars | Raw disclosure excerpt evaluated via JSON-schema-constrained Gemini Interactions API |
| Client-Side Exports & Storage | `src/App.tsx` | CSV + `localStorage` | Exports shipment log as `carbonchain-shipments-YYYY-MM-DD.csv`; persists logs, up to 12 ESG audits, and Light/Dark theme locally |

---

## 3. Technology Stack

| Layer | Technologies Used (Verified from `package.json`) |
| :--- | :--- |
| **Frontend UI** | React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), `lucide-react` `0.546.0` |
| **Data Visualization & Mapping** | Recharts `3.11.3`, `d3-geo` `3.1.2`, `topojson-client` `3.1.0`, `world-atlas` `2.0.2` |
| **Backend & AI API** | Express `4.21.2`, `dotenv` `17.2.3`, `@google/genai` `2.4.0` (server-side Gemini Interactions API, `model: 'gemini-helium'`), `tsx` `4.21.0` |
| **Typography** | Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`, `IBM Plex Sans Arabic`) loaded in `index.html` |
| **Testing & Type Checking** | Node.js built-in test runner (`node:test` via `tsx --test`), TypeScript compiler (`tsc --noEmit`) |
| **Build & Bundling** | Vite (`vite build`) + `copy-unbundled-src-assets` plugin in `vite.config.ts`, `esbuild` `0.25.0` |
| **CI/CD** | Not configured in this repository (no `.github/workflows/` or CI scripts present) |

---

## 4. Quick Start & Verification

### Prerequisites
- Node.js `>= 20` (for native `node:test` support)
- npm (or Bun; `bun.lock` is present, and all npm scripts run via Node/`tsx`/`vite`)
- A Gemini API key if using live `/api/esg/analyze` ESG auditing (all other 5 modules run completely offline without an API key)

### Installation & Environment Setup

```bash
git clone <your-repo-url>
cd carbonchain
npm install
cp .env.example .env
```

Edit `.env` (gitignored—never commit real secrets):

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"
```

### Verified Repository Commands

All commands below match `package.json`:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs `tsx server.ts` (Express API + Vite dev middleware on port `3000`, or `process.env.PORT`) |
| `npm run lint` | Runs `tsc --noEmit` to type-check TypeScript files |
| `npm test` | Runs `tsx --test src/lib/carbonEngine.test.ts src/lib/supplierEngine.test.ts src/lib/forecastEngine.test.ts` (10 unit tests across 3 suites) |
| `npm run build` | Runs `vite build` to output the production bundle into `dist/` |
| `npm start` | Runs `node server.ts` (serves static `dist/` when `NODE_ENV=production` plus `/api/*`) |
| `npm run preview` | Runs `vite preview` |
| `npm run clean` | Runs `rm -rf dist server.js` |

### Quick API Health Check

With the server running on port `3000`:

```bash
curl http://localhost:3000/api/health
# Expected response: {"status":"ok","service":"carbonchain-api"}
```

---

## 5. Repository Structure

```text
.
├── .env.example                    # Environment variable template (GEMINI_API_KEY, APP_URL)
├── .gitignore                      # Ignores node_modules/, dist/, build/, coverage/, .env*, logs, .playwright-cli/, .aistudio/
├── bun.lock                        # Dependency lockfile
├── index.html                      # HTML entry point, SEO/OG metadata, and Google Fonts
├── metadata.json                   # AI Studio applet metadata
├── package.json                    # Scripts and dependencies (package name: carbonchain)
├── README.md                       # Project documentation, methodology, and references
├── server.ts                       # Express server (/api/health, /api/esg/analyze) + Vite middleware
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite + React + Tailwind v4 configuration
└── src/
    ├── main.tsx                    # React root mount
    ├── App.tsx                     # App shell, obsidian sidebar, mobile drawer, theme/RTL toggles, CSV export
    ├── index.css                   # Tailwind v4 @theme tokens, @custom-variant dark, .eco-panel, .eco-hero-mesh, .eco-slider
    ├── components/
    │   ├── OverviewView.tsx        # Executive hero banner, KPI sparklines, map preview, trend, mode bar, top corridors
    │   ├── CarbonEngineView.tsx    # ISO 14083 WTW calculator, [P10, P90] gauge, breakdown chart, alternatives, saved log
    │   ├── RoutesView.tsx          # Corridor filters, interactive route details, and hotspot table
    │   ├── WorldRouteMap.tsx       # d3-geo Natural Earth projection, graticule, critical-route halos, tooltips
    │   ├── EsgAuditView.tsx        # PDF upload/text form, SVG risk arc gauge, 4-axis chart, flagged claims, extracted metrics
    │   ├── SupplierRankingView.tsx # Tier bar, Entropy/Custom sliders, scatter matrix, inline TOPSIS score table
    │   └── ForecastView.tsx        # SBTi abatement hero bar, ComposedChart fan, scenario sliders, backtest benchmark
    ├── data/
    │   └── seedData.ts             # 14 ports, 12 corridors, 14 suppliers, 3 initial logs, 3 illustrative ESG excerpts
    └── lib/
        ├── carbonEngine.ts         # Pure ISO 14083 / GLEC v3.0 WTW engine & Haversine distance
        ├── carbonEngine.test.ts    # 4 unit tests (distance, monotonicity, air vs. sea, quality tier spread)
        ├── supplierEngine.ts       # Pure Shannon Entropy TOPSIS & deterministic KMeans + Silhouette engine
        ├── supplierEngine.test.ts  # 3 unit tests (entropy normalization, ordering, silhouette range & ranks)
        ├── forecastEngine.ts       # Pure Damped Holt-Winters ETS, Fourier baseline, metrics & scenario math
        ├── forecastEngine.test.ts  # 3 unit tests (series lengths/intervals, abatement direction, finite backtest metrics)
        └── i18n.ts                 # EN / AR navigation labels, header actions, and page titles
```

---

## 6. Methodology & Technical/Scientific Choices

CarbonChain replaces brittle or opaque default ML baselines with transparent, domain-aligned standards and verifiable math engines.

### 6.1 Carbon Emission Prediction (`src/lib/carbonEngine.ts`)
- **Why not pure black-box XGBoost / CatBoost?** Generic tabular regressors can violate physical monotonicity (predicting lower emissions for heavier cargo), fail to extrapolate to emerging fuels (e.g., SAF blends or bio-methanol), and lack auditable Well-to-Wheel (WTW) factor lineage.
- **Implemented Model:** Physics-informed **ISO 14083:2023 / GLEC v3.0** WTW activity-based accounting:
  - **Distance:** Haversine great-circle distance (`R = 6371.0088 km`) multiplied by mode detour factors (`1.09` air, `1.28` sea, `1.29` road, `1.22` rail).
  - **WTW Separation:** Separates Tank-to-Wheel (`ttwFactor`) and Well-to-Tank (`wttFactor`), supporting biogenic WTT credits (e.g., `saf_30`, `saf_100`) while clamping net base WTW above zero.
  - **Load-Factor Scaling:** Scales allocated emissions by `typicalLoadFactor / clampedLoad` (minimum clamped load `0.20`) to penalize empty running.
  - **Optional Uplifts:** Cold-chain refrigeration uplift (`+18%` sea, `+15%` road/rail, `+8%` air), aviation non-CO₂ radiative forcing multiplier (`1.7×` Jet-A1 / SAF 30%, `1.5×` Pure SAF), and embodied packaging emissions (`tareRatio × emissionPerKgPkg`).
  - **Uncertainty Intervals:** Data-quality-tiered `[P10, P90]` symmetric spreads (`±7%` primary telematics, `±16%` modeled GLEC, `±28%` default proxy) reflecting the principle of uncertainty quantification alongside point estimates.
- **Verified Invariants (unit-tested):** Strict monotonicity in distance and weight; air > maritime WTW emissions on identical lanes; tighter uncertainty intervals for higher data-quality tiers.

### 6.2 ESG PDF Parsing & Greenwashing Auditing (`server.ts` & `src/components/EsgAuditView.tsx`)
- **Why not flat text scraping + binary fluff classification?** Flat PDF extraction disrupts multi-column tables and Scope 1–3 matrices, while a single binary label hides subtle tactics such as cherry-picking office initiatives, omitting Scope 3 freight, or lacking independent assurance.
- **Implemented Architecture:**
  - Native multimodal PDF (`application/pdf` base64 `document` part) or text submission to the server-side Gemini Interactions API (`gemini-helium`, `store: false`) with strict JSON schema output (`ESG_AUDIT_SCHEMA`).
  - Structured extraction requires verbatim `exactQuote` grounding for both extracted metrics and flagged claims.
  - Multi-dimensional scoring (`0`–`100`) across 4 axes aligned with ClimateBERT disclosure criteria and EU Directive 2024/825: **Specificity**, **Evidence & Assurance**, **Time-Bound Accountability**, and **Scope Completeness** (Scope 1, 2, and material Scope 3).
  - *Architectural note:* Document layout-AI tools such as Docling (Staar et al., 2024) are cited as domain context; CarbonChain itself submits PDFs directly to Gemini's multimodal document endpoint rather than running a local Docling pipeline.

### 6.3 Supplier Sustainability Ranking (`src/lib/supplierEngine.ts`)
- **Why not KMeans clustering alone?** Unsupervised KMeans creates unordered spherical clusters with equal implicit feature weights and severe sensitivity to extreme outliers—demonstrated live by `SUP-11` (`Yangtze Dyeing Works`, water intensity `148.5 m³/t`).
- **Implemented Architecture:**
  - **Primary Ranking — Entropy-Weighted TOPSIS:** Vector-normalizes 5 criteria (cost criteria: `carbonIntensity`, `waterIntensity`; benefit criteria: `recyclingRate`, `renewableShare`, `assuranceScore`), optionally computes objective **Shannon Entropy** weights from dispersion across suppliers (or uses normalized custom slider weights), computes Euclidean distances to Positive Ideal (`PIS`) and Negative Ideal (`NIS`) solutions, and ranks ordinally by closeness coefficient `Cᵢ ∈ [0, 1]`. Tier thresholds: `Leader` (`Cᵢ ≥ 0.65`), `Developing` (`0.42 ≤ Cᵢ < 0.65`), `High Risk` (`Cᵢ < 0.42`).
  - **Diagnostic Comparison — Deterministic KMeans (`k = 3`):** Runs z-score standardized Euclidean KMeans initialized at lowest/median/highest carbon intensity, maps clusters post-hoc by average directional score, computes the **Silhouette Coefficient** (`[-1, 1]`), detects IQR cost outliers (`Q3 + 1.5 × IQR`), and highlights every tier disagreement directly in the UI.

### 6.4 Emissions Forecasting (`src/lib/forecastEngine.ts`)
- **Why benchmark against a Prophet-style baseline?** Large-scale forecasting evaluations (e.g., M4 Competition) show classical adaptive exponential smoothing often outperforms rigid global trend-plus-Fourier curves on short, shifting operational series.
- **Implemented Models & Parameters:**
  - **Damped Holt-Winters ETS(A, Ad, A):** `seasonLength = 12`, `alpha = 0.42`, `beta = 0.14`, `gamma = 0.28`, damping `phi = 0.88`, with 80% empirical residual prediction bands scaling by `1.28 × residualStd × √(1 + 0.22 × h)`.
  - **Prophet-Style Baseline:** Ridge-regularized (`1e-4`) OLS linear trend + 2-harmonic Fourier seasonality (`[1, t, sin(ωt), cos(ωt), sin(2ωt), cos(2ωt)]`).
  - **Holdout Backtesting & Metrics:** Splits the 36-month series into 30 training months + 6 holdout months (`Jul 2026`–`Dec 2026`) and computes **`MAE`**, **`RMSE`**, **`sMAPE (%)`**, and **`MASE`** (scaled against in-sample Seasonal Naive MAE).
  - **Scenario Overlay:** Applies multiplicative volume growth, air-to-sea/rail modal shift (`0.28 × 0.85 × shift`), and clean fuel adoption (`0.65 × adoption`), phased in smoothly across the 12 forward months (`monthFactor = 1 + (combinedFactor - 1) × (0.45 + 0.55 × ramp)`).

### 6.5 Recommended Production Data Engineering Pattern (Conceptual Target)
While the current demo loads static seed datasets from `src/data/seedData.ts` and persists user sessions in browser `localStorage`, a production deployment should adopt a **Medallion Lakehouse** architecture instead of brittle DOM scraping:
1. **Bronze Layer:** Immutable raw ingestion (CSRD iXBRL filings, carrier EDI/CSV, uploaded PDFs) with hash-stamped lineage.
2. **Silver Layer:** Unit-harmonized (`mi→km`, `lbs→kg`), schema-validated, ISO 14083 WTW factor-tagged tables with Scope 1/2/3 boundaries.
3. **Gold Layer:** Analytics marts feeding TOPSIS matrices, forecasting time series, and auditable reporting views.

---

## 7. Verified Academic, Official & Technical References

1. **ISO (2023).** *ISO 14083:2023 — Greenhouse gases — Quantification and reporting of greenhouse gas emissions arising from transport chain operations.* International Organization for Standardization. https://www.iso.org/standard/78864.html
2. **Smart Freight Centre (2023).** *Global Logistics Emissions Council (GLEC) Framework for Logistics Emissions Accounting and Reporting* (Version 3.0). https://www.smartfreightcentre.org/en/how-to-implement-items/what-is-glec-framework/
3. **Lee, D. S., Fahey, D. W., Skowron, A., Allen, M. R., Burkhardt, U., Chen, Q., et al. (2021).** *The contribution of global aviation to anthropogenic climate forcing for 2000 to 2018.* Atmospheric Environment, 244, 117834. DOI: `10.1016/j.atmosenv.2020.117834`
4. **UK Department for Energy Security and Net Zero (DESNZ) (2024).** *Greenhouse gas reporting: conversion factors 2024.* GOV.UK. https://www.gov.uk/government/collections/government-conversion-factors-for-company-reporting
5. **Romano, Y., Patterson, E., & Candès, E. (2019).** *Conformalized Quantile Regression.* Advances in Neural Information Processing Systems (NeurIPS 2019), 32. arXiv: `1905.03222`
6. **Webersinke, N., Kraus, M., Bingler, J. A., & Leippold, M. (2021).** *ClimateBERT: A Pretrained Language Model for Climate-Related Text.* arXiv: `2110.12010`
7. **Bingler, J. A., Kraus, M., Leippold, M., & Webersinke, N. (2022).** *Cheap talk and cherry-picking: What ClimateBert has to say on corporate climate risk disclosures.* Finance Research Letters, 47, 102776. DOI: `10.1016/j.frl.2022.102776`
8. **European Union (2024).** *Directive (EU) 2024/825 of the European Parliament and of the Council (Empowering Consumers for the Green Transition).* Official Journal of the European Union. https://eur-lex.europa.eu/eli/dir/2024/825/oj
9. **Staar, P. W. J., et al. (2024).** *Docling Technical Report.* IBM Research. arXiv: `2408.09869` *(contextual document-parsing reference)*
10. **Hwang, C.-L., & Yoon, K. (1981).** *Multiple Attribute Decision Making: Methods and Applications.* Lecture Notes in Economics and Mathematical Systems, Vol. 186, Springer-Verlag. DOI: `10.1007/978-3-642-48318-9`
11. **Rousseeuw, P. J. (1987).** *Silhouettes: A graphical aid to the interpretation and validation of cluster analysis.* Journal of Computational and Applied Mathematics, 20, 53–65. DOI: `10.1016/0377-0427(87)90125-7`
12. **Hyndman, R. J., & Koehler, A. B. (2006).** *Another look at measures of forecast accuracy.* International Journal of Forecasting, 22(4), 679–688. DOI: `10.1016/j.ijforecast.2006.03.001`
13. **Hyndman, R. J., & Athanasopoulos, G. (2021).** *Forecasting: Principles and Practice* (3rd ed.). OTexts. https://otexts.com/fpp3/
14. **Makridakis, S., Spiliotis, E., & Assimakopoulos, V. (2020).** *The M4 Competition: 100,000 time series and 61 forecasting methods.* International Journal of Forecasting, 36(1), 54–74. DOI: `10.1016/j.ijforecast.2019.04.014`
15. **Taylor, S. J., & Letham, B. (2018).** *Forecasting at Scale.* The American Statistician, 72(1), 37–45. DOI: `10.1080/00031305.2017.1380080`
16. **World Resources Institute (WRI) & WBCSD (2011).** *Corporate Value Chain (Scope 3) Accounting and Reporting Standard.* GHG Protocol. https://ghgprotocol.org/corporate-value-chain-scope-3-standard

---

## 8. Citation & License

- **License:** No `LICENSE` file is currently included in this repository. Add a `LICENSE` file (for example, MIT or Apache-2.0) before distributing or accepting external contributions.
- **Citation:** No `CITATION.cff` file is currently present in this repository. If referencing this software in academic work, you may adapt the following BibTeX template with your repository details:

```bibtex
@software{carbonchain_2026,
  title  = {CarbonChain: Supply Chain Carbon Tracker},
  year   = {2026},
  url    = {https://github.com/<your-username>/carbonchain}
}
```
