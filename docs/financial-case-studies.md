# M8C evidence and verification record

Reviewed 28 November 2026. This is internal repository documentation, outside public output. The English case-study data is in `src/data/case-studies.ts`; existing page routes and authentic previews are retained.

## Authoritative private sources

All three files were found under `file-saya/financial-evidence/` and read without saving or altering them. The derivative journal manuscript is not a research source for this implementation.

| Source | SHA-256 |
| --- | --- |
| `Worksheet Goodin aje.xlsx` | `6cbd8e17a31e2806fb1e7a9603d6ed099354aa78ff6409e2bd58d10fc64b9144` |
| `My Estika Tata Tiara Cihuy.xlsx` | `6aa245344b0190f394d5f68ad3f80bac93e8bf6d266b15c3f8c0e594ae36879e` |
| `Skripsi_Tegar Ardiyansyah.pdf` | `fbd14a04e662c52a5cf6fe1f5c6301042ecc615e75c13f82b6c7e75586904faf` |

## Garudafood

Actual sheet names include `FS_analys`, `Ratios`, `Finding-Chart`, `Driver_Analys`, `Dashboard`, and `DB Chart`. The Cover identifies Refinitiv as the data source and FY2018–FY2025 as the project scope. Source monetary amounts are IDR millions; the website converts them to billions/trillions and rounds only for display.

| Finding | Workbook evidence | Verified result |
| --- | --- | --- |
| Revenue growth | `FS_analys!B4:D5`; `Business_raw!B5:C5,B7:C7`; `Driver_Analys!C3,B8` | FY2025 revenue IDR 13.12tn; growth 7.23%, vs 16.05% in FY2024; Beverages −11.74%, Packaged Foods +9.87%. |
| Margins and costs | `FS_analys!B6:C11,B17:C19`; `Driver_Analys!B9`; `DB Chart!C9:D10` | GPM 28.55% → 27.88%; COGS +8.24%; OPM 7.97% → 8.16%; SG&A +2.57%. |
| Operating cash / FCF | `FS_analys!B23,B65,B68,B94:B95`; `IS_raw!B64,B66`; `Driver_Analys!B10` | CFO IDR 1.25059409tn; spending CapEx IDR 542.49938bn; FCF IDR 708.09471bn; CFO / consolidated NI 1.653714x. |

The raw CapEx cash-flow cell is negative, and the worksheet FCF formula is `B65+B68`. The website represents spending as positive and uses CFO minus CapEx. The denominator is consolidated net income before non-controlling interests, not parent-only earnings. The reconstructed NI differs from the raw total by IDR 0.01 million due to source rounding; displayed results are unaffected.

`Ratios!E32:E34` has definitions but no populated DSO, DPO or CCC results. The `Dupont` sheet is empty. Accordingly, the scope does not claim completed DuPont analysis and explicitly describes the incomplete CCC framework. No missing ratio or chart was fabricated. Existing 300px screenshots were preserved, not enlarged or reconstructed.

## Estika Tata Tiara

Reviewed `Statement`, `Financial Ratio`, `Common Size`, `Trend Analysis`, `Working Capital`, `key Findings`, `Dashboard`, and `Dashboard(Rumus)`, with supporting statement sheets. The Cover identifies Refinitiv Eikon and an IPO date of 10 January 2019 (`K13`). The website compares 2016–2018 pre-IPO and 2019–2025 post-listing years descriptively, without claiming causal IPO effects.

| Finding | Workbook evidence | Verified result |
| --- | --- | --- |
| Revenue / margins | `Statement!J3,J5,C3:D3,C5,C14,C17,C20,C22`; `Financial Ratio!J3,C3,C5` | Revenue IDR 895.93bn in 2018 → IDR 6.47tn in 2025; FY2025 growth 31.30%; GPM 15.20% → 6.35%; NPM 1.99%. |
| Profit / cash | `Statement!C14,C52:D52,C53:C54`; `Income Statement!B91,B93`; `Dashboard(Rumus)!H12:J12,O12` | Consolidated NI IDR 129.10bn; CFO −IDR 124.87bn vs −IDR 703.94bn; CFI −IDR 508.33bn; net CFF +IDR 639.16bn. |
| Liquidity / leverage | `Statement!F30,F39,C28,C30,C39,C44:D44,C47:D47`; `Financial Ratio!F11,C11:C12,C16:D16` | Current ratio 0.13x → 1.02x; quick ratio 0.23x; DER 7.38x → 5.05x. |

DER is total liabilities / total equity (`Statement!C44/C47`), not interest-bearing debt / equity. Financing cash flow is a net activity total; it is not all described as new borrowing. Consolidated NI reconstructed in Statement differs from the raw NI by IDR 0.01 million, without affecting the displayed result.

The balance-sheet cash value (`Statement!C26`, IDR 237,639.71m) and cash-flow closing cash (`Statement!C58`, IDR 18,536.23m) differ. This is an unresolved source inconsistency, disclosed in the methodology limits; the website uses activity cash flows and does not claim a reconciled closing cash balance. No source workbook was repaired.

## Original undergraduate thesis

The source is the 123-page original thesis, completed at UIN Syarif Hidayatullah Jakarta in 2026. It is classified as **Undergraduate Thesis**, without inferred journal, SINTA, Scopus, or peer-review credentials. Printed thesis page numbers below differ from PDF page indexes by 13.

- Chapter III pp. 52–56 (PDF pp. 65–69): population 715, exclusions 638, final sample 77; four years, 2021–2024; balanced panel 308 observations; purposive sampling.
- Chapter III pp. 56–57: Refinitiv Eikon / LSEG Data & Analytics and supplementary Yahoo Finance; Microsoft Excel and EViews 12.
- Table 3.3 pp. 66–68: Tobin’s Q = (market equity value + total debt) / assets; DER = liabilities / equity; CAPEX / assets; ROA = earnings after tax / assets; Refinitiv ESG Score, 0–100. ESG Combined is not substituted.
- Chapter IV Tables 4.2–4.5 pp. 75–78: Chow reported p = 0.0000, Hausman p = 0.0026; FEM selected; multicollinearity and Glejser diagnostics. No unperformed robustness or causal-identification tests are claimed.
- Table 4.7 p. 80 and Table 4.9 pp. 83–84 (PDF pp. 93, 96–97): DER −0.127850 / p 0.0273; CAPEX +0.488790 / p 0.7707; ROA +2.116334 / p 0.0124; ESG −0.016590 / p 0.0027. At 5%, CAPEX is insignificant; the other three are significant with their stated signs.
- Model statistics: R² 0.871046; adjusted R² 0.825599; F 19.16644; reported Prob(F) 0.000000. The public F p-value is rendered `< 0.0001` with a software-rounding note; no exact-zero inference is made. Model fit is not labeled predictive accuracy.
- Chapter V pp. 96–97: concise conclusion uses associations, not proof of causal effects. Limits cover observational data, purposive selection/ESG availability, four independent variables and the 2021–2024 period.

The written equation on p. 84 omits CAPEX and gives slightly different DER precision. Original EViews output Tables 4.7/4.9 take precedence. The portfolio shows all four rows rather than reproducing that equation. The existing 300px safe regression excerpt was visually compared with the original table; the academic table pages were rendered privately for inspection. No administrative front matter, signature, identifier or full PDF was made public.

## Reproducible checks and limits

1. `npm.cmd run check` and `npm.cmd run build` check the current Astro source and all five existing routes.
2. `node scripts/verify-case-studies.mjs` checks calculations, formatted findings, significance labels, built sections, missing-link behavior, source limitations and output privacy. All existing `verify-*.mjs` scripts remain part of regression verification.
3. With the existing bundled Python (openpyxl/pypdf), pipe the source data into the read-only checker:

```powershell
node scripts/verify-case-studies.mjs --source-data | & '<existing-python.exe>' scripts/check-case-study-sources.py
```

The source checker passed **83 checks**, reading cached workbook values, tracing selected formulas, independently recomputing selected outputs, and comparing thesis tables. It neither recalculates Excel natively nor re-estimates the regression. Private sources are required for this optional source check; normal Node build checks do not require private files.

Public full-project URLs remain absent and are stored as `null`; no full-project button or private thesis link is emitted. Higher-resolution dashboards, any public redacted thesis version, and licensing/privacy approval remain separate tasks. Original XLSX files, Refinitiv datasets and the full private PDF must remain outside `public/` and `dist/`.

Native Chrome desktop inspection observed Garudafood, Estika findings and the four-row research table in the existing design, plus dark/light switching and persistence across routes. The browser access host was unavailable; mobile viewport/overflow, touch, keyboard/modal focus, reduced-motion/no-JS and console/performance QA remain open. Do not treat source/DOM simulations as those browser checks.
