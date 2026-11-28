import type { FinancialProject, ProjectFinding } from './projects';

export type ThreeFindings = readonly [ProjectFinding, ProjectFinding, ProjectFinding];

// M8C: read-only checks against the owner's original workbooks, 28 November 2026.
// All monetary inputs below are IDR millions; no licensed source tables are exported.
export const financialEvidence = {
  garudafood: {
    revenue2025: 13119632.63, revenue2024: 12235369.42, revenue2023: 10543572.56,
    beverages2025: 1321942.93, beverages2024: 1497755,
    packagedFoods2025: 11797689.7, packagedFoods2024: 10737614.42,
    cogs2025: 9462066.89, cogs2024: 8742100.05,
    grossProfit2025: 3657565.74, grossProfit2024: 3493269.37,
    operatingIncome2025: 1070957.54, operatingIncome2024: 974615.94,
    sga2025: 2184049.59, sga2024: 2129300.52,
    netIncome2025: 756233.42, cfo2025: 1250594.09, capex2025: 542499.38,
  },
  estika: {
    revenue2018: 895932.53, revenue2025: 6474280.33, revenue2024: 4930799.55,
    grossProfit2018: 136175.24, grossProfit2025: 410938.58,
    netIncome2025: 129099.82, cfo2025: -124868.12, cfo2024: -703938.34,
    investingCashFlow2025: -508333.83, financingCashFlow2025: 639164.61,
    currentAssets2022: 39055.35, currentLiabilities2022: 299265.29,
    currentAssets2025: 1313973.44, inventory2025: 1018431.46, currentLiabilities2025: 1286287.5,
    liabilities2024: 1932991.57, equity2024: 261986.78,
    liabilities2025: 1973528.36, equity2025: 391074.22,
  },
} as const;

const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
const times = (value: number) => `${value.toFixed(2)}x`;
const trillion = (millions: number) => `IDR ${(millions / 1_000_000).toFixed(2)} trillion`;
const billion = (millions: number) => `IDR ${(millions / 1_000).toFixed(2)} billion`;
const growth = (current: number, previous: number) => current / previous - 1;
const g = financialEvidence.garudafood;
const e = financialEvidence.estika;

interface FinancialCaseStudy {
  introduction: string;
  dataSource: string;
  methodology: readonly string[];
  limitations: string;
  keyFindings: ThreeFindings;
  conclusion: string;
}

export const financialCaseStudies = {
  garudafood: {
    introduction: 'An Excel-based review of Garudafood’s historical financial performance during 2018–2025, with a focus on revenue composition, margins, and cash generation in the latest year.',
    dataSource: 'Source: the owner’s original financial-analysis workbook, based on Refinitiv data. Financial amounts are recorded in IDR millions and converted to billions or trillions for presentation.',
    methodology: [
      'Compare annual financial statements and segment revenue, including year-on-year growth and common-size margins.',
      'Review profitability, liquidity, leverage, efficiency, and working capital. The workbook contains Cash Conversion Cycle definitions, but DSO, DPO, and the complete cycle are not populated.',
      'Calculate free cash flow as operating cash flow less capital expenditure. CapEx is treated as a positive spending amount; the worksheet records its cash outflow with a negative sign.',
      'Use consolidated net income before non-controlling interests for CFO / net income, and present the analysis through Excel dashboards and charts.',
    ],
    limitations: 'This is historical analysis, without a forecast. The supplied dashboard preview is low resolution; the original workbook and licensed data exports are not publicly distributed.',
    keyFindings: [
      {
        title: 'Revenue Growth Slowed Despite Continued Expansion', status: 'verified',
        description: `Revenue reached approximately ${trillion(g.revenue2025)} in 2025. Annual growth moderated to ${percent(growth(g.revenue2025, g.revenue2024))} from ${percent(growth(g.revenue2024, g.revenue2023))} in 2024. Beverages revenue contracted by ${percent(-growth(g.beverages2025, g.beverages2024))}, while Packaged Foods grew ${percent(growth(g.packagedFoods2025, g.packagedFoods2024))}.`,
      },
      {
        title: 'Gross Margin Pressure with Operating Resilience', status: 'verified',
        description: `Gross profit margin declined from ${percent(g.grossProfit2024 / g.revenue2024)} to ${percent(g.grossProfit2025 / g.revenue2025)} as cost of goods sold grew ${percent(growth(g.cogs2025, g.cogs2024))}, faster than revenue. Operating margin improved from ${percent(g.operatingIncome2024 / g.revenue2024)} to ${percent(g.operatingIncome2025 / g.revenue2025)}, alongside SG&A growth of ${percent(growth(g.sga2025, g.sga2024))}.`,
      },
      {
        title: 'Strong Operating Cash Generation and Positive Free Cash Flow', status: 'verified',
        description: `Operating cash flow reached approximately ${trillion(g.cfo2025)} in 2025, equivalent to ${times(g.cfo2025 / g.netIncome2025)} consolidated net income. After capital expenditure of ${billion(g.capex2025)}, free cash flow was positive at approximately ${billion(g.cfo2025 - g.capex2025)}.`,
      },
    ],
    conclusion: 'Garudafood maintained positive revenue growth and strong operating cash generation in 2025, despite slower sales growth and pressure on gross margin. The analysis emphasizes evaluating sales composition, cost efficiency, and cash flow together.',
  },
  'estika-tata-tiara': {
    introduction: 'A descriptive financial review covering 2016–2025. The workbook records an IDX listing date in January 2019: 2016–2018 are treated as pre-IPO years and 2019–2025 as post-listing years. This comparison does not identify a causal effect of the IPO.',
    dataSource: 'Source: the owner’s original financial-analysis workbook, based on Refinitiv Eikon data. Financial amounts are recorded in IDR millions and converted to billions or trillions for presentation.',
    methodology: [
      'Compare historical income statements, balance sheets, and cash-flow statements, including revenue growth and common-size analysis.',
      'Review profitability, liquidity, leverage, efficiency, working capital, and the Cash Conversion Cycle, supported by Excel dashboards.',
      'Use consolidated net income rather than profit attributable only to owners. The workbook’s DER is total liabilities / total equity, including non-interest-bearing liabilities.',
      'Distinguish operating, investing, and financing cash flows. Financing cash flow is a net activity total and is not classified entirely as new borrowing.',
    ],
    limitations: 'The cash-flow statement’s closing cash differs from balance-sheet cash in the workbook. Findings use the reported activity cash flows without claiming a reconciled closing cash balance. This is a historical comparison, without a forecast.',
    keyFindings: [
      {
        title: 'Strong Revenue Expansion, but Narrower Profit Margins', status: 'verified',
        description: `Revenue expanded from approximately ${billion(e.revenue2018)} in 2018 to ${trillion(e.revenue2025)} in 2025, with latest-year growth of ${percent(growth(e.revenue2025, e.revenue2024))}. Gross profit margin declined from ${percent(e.grossProfit2018 / e.revenue2018)} to ${percent(e.grossProfit2025 / e.revenue2025)}. Net profit margin was ${percent(e.netIncome2025 / e.revenue2025)}, showing relatively thin margins alongside business expansion.`,
      },
      {
        title: 'Profit Recovery Has Not Translated into Positive Operating Cash Flow', status: 'verified',
        description: `Despite consolidated net income of approximately ${billion(e.netIncome2025)} in 2025, operating cash flow remained negative at ${billion(Math.abs(e.cfo2025))}, improving from a ${billion(Math.abs(e.cfo2024))} outflow in 2024. Investing outflows of ${billion(Math.abs(e.investingCashFlow2025))} accompanied net financing inflows of ${billion(e.financingCashFlow2025)}.`,
      },
      {
        title: 'Improved Liquidity, but Elevated Leverage Remains', status: 'verified',
        description: `The current ratio improved from approximately ${times(e.currentAssets2022 / e.currentLiabilities2022)} in 2022 to ${times(e.currentAssets2025 / e.currentLiabilities2025)} in 2025. The quick ratio was ${times((e.currentAssets2025 - e.inventory2025) / e.currentLiabilities2025)}. DER declined from ${times(e.liabilities2024 / e.equity2024)} to ${times(e.liabilities2025 / e.equity2025)}, leaving liquidity quality and leverage as important financial considerations.`,
      },
    ],
    conclusion: 'Estika Tata Tiara experienced substantial sales expansion and a recovery in accounting profitability. Thin margins, negative operating cash flow, and elevated leverage remained significant financial considerations. The analysis distinguishes business expansion from sustainable cash generation and balance-sheet resilience.',
  },
} as const satisfies Record<FinancialProject['slug'], FinancialCaseStudy>;

// Authoritative: original 123-page undergraduate thesis, not its derivative manuscript.
// Chapter III pp. 52–57, 66–68; Chapter IV Tables 4.2–4.9; Chapter V pp. 96–97.
export const thesisEvidence = {
  population: 715, excluded: 638, companies: 77, years: 4, observations: 308,
  alpha: 0.05, chowP: 0, hausmanP: 0.0026,
  rSquared: 0.871046, adjustedRSquared: 0.825599, fStatistic: 19.16644, fP: 0,
  regression: [
    { id: 'der', label: 'Debt-to-Equity Ratio', coefficient: -0.127850, pValue: 0.0273 },
    { id: 'capex', label: 'CAPEX / Total Assets', coefficient: 0.488790, pValue: 0.7707 },
    { id: 'roa', label: 'Return on Assets', coefficient: 2.116334, pValue: 0.0124 },
    { id: 'esg', label: 'ESG Score', coefficient: -0.016590, pValue: 0.0027 },
  ],
} as const;
export const coefficientLabel = (value: number) => value.toFixed(6).replace('-', '−');
export const pValueLabel = (value: number) => value === 0 ? '< 0.0001' : value.toFixed(4);
export const significanceLabel = (row: { coefficient: number; pValue: number }) => row.pValue < thesisEvidence.alpha
  ? `Significant — ${row.coefficient < 0 ? 'Negative' : 'Positive'}` : 'Not Significant';
const [der, capex, roa, esg] = thesisEvidence.regression;

export const researchCaseStudy = {
  subtitle: 'Evidence from Indonesian Listed Companies, 2021–2024',
  university: 'UIN Syarif Hidayatullah Jakarta',
  program: 'Bachelor of Management — Finance Concentration', year: 2026,
  overview: 'This quantitative study examines the relationship between capital structure, capital expenditure, profitability, ESG performance, and firm value among companies listed on the Indonesia Stock Exchange during 2021–2024.',
  sample: `Purposive sampling reduced an initial population of ${thesisEvidence.population} listed companies by excluding ${thesisEvidence.excluded} with incomplete financial statements and/or ESG data. The final balanced panel contains ${thesisEvidence.companies} companies across ${thesisEvidence.years} years, giving ${thesisEvidence.observations} observations.`,
  dataSources: 'Secondary financial, market, and ESG data from Refinitiv Eikon / LSEG Data & Analytics, with supplementary information from Yahoo Finance. Analysis used Microsoft Excel and EViews 12.',
  variables: [
    { label: 'Firm Value (dependent variable)', definition: 'Tobin’s Q = (market value of equity + total debt) / total assets.' },
    { label: 'Debt-to-Equity Ratio', definition: 'Total liabilities / total equity.' },
    { label: 'Capital Expenditure', definition: 'Capital expenditure / total assets.' },
    { label: 'Return on Assets', definition: 'Earnings after tax / total assets.' },
    { label: 'Refinitiv ESG Score', definition: 'An aggregate of Environmental, Social, and Governance dimension scores on a 0–100 scale. The measure is ESG Score, not ESG Combined Score.' },
  ],
  methodology: [
    `Quantitative panel regression considered Common Effect, Fixed Effect, and Random Effect models. Chow (reported p = ${thesisEvidence.chowP.toFixed(4)}) and Hausman (p = ${thesisEvidence.hausmanP.toFixed(4)}) tests selected the Fixed Effects Model (FEM).`,
    'Diagnostics included a multicollinearity assessment and the Glejser heteroskedasticity test. Inference used the F-test, individual t-tests, and adjusted R-squared at the 5% significance level.',
  ],
  resultsSource: 'Original undergraduate thesis, Chapter IV, Table 4.7 (p. 80) and Table 4.9 (pp. 83–84).',
  consistencyNote: 'The narrative equation on p. 84 omits CAPEX. The original EViews output table includes it; all four independent variables are retained here. Reported zero p-values reflect software rounding.',
  keyFindings: [
    { title: 'Profitability Was Positively Associated with Firm Value', status: 'verified', description: `Return on Assets showed a positive and statistically significant association with Tobin’s Q (β = ${coefficientLabel(roa.coefficient)}; p = ${pValueLabel(roa.pValue)}). Stronger profitability was associated with higher market valuation within the observed sample.` },
    { title: 'Higher Leverage Was Associated with Lower Firm Value', status: 'verified', description: `Debt-to-Equity Ratio was negatively and significantly associated with Tobin’s Q (β = ${coefficientLabel(der.coefficient)}; p = ${pValueLabel(der.pValue)}), highlighting the relevance of financial leverage when evaluating firm value.` },
    { title: 'ESG Was Negatively Associated, While CAPEX Was Not Significant', status: 'verified', description: `ESG Score showed a negative and statistically significant association with firm value (β = ${coefficientLabel(esg.coefficient)}; p = ${pValueLabel(esg.pValue)}). Capital expenditure relative to total assets did not show a statistically significant relationship (β = ${coefficientLabel(capex.coefficient)}; p = ${pValueLabel(capex.pValue)}).` },
  ] satisfies ThreeFindings,
  conclusion: 'The study found statistically significant associations between firm value and leverage, profitability, and ESG performance. Profitability was positively associated with firm value; leverage and ESG Score showed negative associations. Capital expenditure did not demonstrate a statistically significant relationship during the observed period. These findings underline the importance of assessing financial fundamentals alongside non-financial characteristics in corporate valuation.',
  limitations: 'The study uses observational panel data and purposive sampling of IDX companies. ESG data availability influenced sample selection. The period is limited to 2021–2024 and the model includes four selected independent variables. Findings are associations, not causal effects or universal conclusions about all Indonesian companies. Adjusted R-squared describes in-sample model fit, not predictive accuracy.',
} as const;
