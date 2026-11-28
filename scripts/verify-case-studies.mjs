import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { loadModule } from './helpers/browser-harness.mjs';

const content = loadModule('src/data/case-studies.ts');
const { financialEvidence: inputs, financialCaseStudies: financial, thesisEvidence: thesis, researchCaseStudy: research, significanceLabel, coefficientLabel, pValueLabel } = content;
if (process.argv.includes('--source-data')) {
  process.stdout.write(JSON.stringify({ financialEvidence: inputs, thesisEvidence: thesis }));
  process.exit(0);
}
const { selectedWork } = loadModule('src/data/projects.ts');
const read = (path) => readFileSync(path, 'utf8');
const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const researchHtml = read('dist/research/firm-value-esg/index.html');
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }
const close = (value, expected) => assert.ok(Math.abs(value - expected) < 0.000001, `${value} ≈ ${expected}`);
const pct = (n) => Number((n * 100).toFixed(2));
const round = (n) => Number(n.toFixed(2));

check('Garudafood figures independently reproduce the approved workbook growth, margins and cash findings', () => {
  const g = inputs.garudafood;
  assert.equal(g.revenue2025, 13119632.63);
  assert.equal(pct(g.revenue2025 / g.revenue2024 - 1), 7.23);
  assert.equal(pct(g.revenue2024 / g.revenue2023 - 1), 16.05);
  assert.equal(pct(g.beverages2025 / g.beverages2024 - 1), -11.74);
  assert.equal(pct(g.packagedFoods2025 / g.packagedFoods2024 - 1), 9.87);
  assert.equal(pct(g.grossProfit2024 / g.revenue2024), 28.55); assert.equal(pct(g.grossProfit2025 / g.revenue2025), 27.88);
  assert.equal(pct(g.cogs2025 / g.cogs2024 - 1), 8.24);
  assert.equal(pct(g.operatingIncome2024 / g.revenue2024), 7.97); assert.equal(pct(g.operatingIncome2025 / g.revenue2025), 8.16);
  assert.equal(pct(g.sga2025 / g.sga2024 - 1), 2.57);
  close(g.cfo2025 - g.capex2025, 708094.71); assert.equal(round(g.cfo2025 / g.netIncome2025), 1.65);
  assert.equal(round(g.capex2025 / 1000), 542.5);
});
check('Estika figures reproduce margins, cash flow, current/quick ratios and total-liabilities DER', () => {
  const e = inputs.estika;
  assert.equal(round(e.revenue2018 / 1000), 895.93); assert.equal(round(e.revenue2025 / 1e6), 6.47);
  assert.equal(pct(e.revenue2025 / e.revenue2024 - 1), 31.3);
  assert.equal(pct(e.grossProfit2018 / e.revenue2018), 15.2); assert.equal(pct(e.grossProfit2025 / e.revenue2025), 6.35);
  assert.equal(pct(e.netIncome2025 / e.revenue2025), 1.99);
  assert.equal(round(e.netIncome2025 / 1000), 129.1);
  assert.equal(round(e.cfo2025 / 1000), -124.87); assert.equal(round(e.cfo2024 / 1000), -703.94);
  assert.equal(round(e.investingCashFlow2025 / 1000), -508.33); assert.equal(round(e.financingCashFlow2025 / 1000), 639.16);
  assert.equal(round(e.currentAssets2022 / e.currentLiabilities2022), 0.13);
  assert.equal(round(e.currentAssets2025 / e.currentLiabilities2025), 1.02);
  assert.equal(round((e.currentAssets2025 - e.inventory2025) / e.currentLiabilities2025), 0.23);
  assert.equal(round(e.liabilities2024 / e.equity2024), 7.38); assert.equal(round(e.liabilities2025 / e.equity2025), 5.05);
});
check('financial pages contain exactly three distinct verified findings with introduction, scope, methodology and conclusion', () => {
  for (const project of selectedWork.projects) {
    const page = read(`dist${project.route}/index.html`), detail = financial[project.slug];
    assert.equal(detail.keyFindings.length, 3); assert.equal(new Set(detail.keyFindings.map(f => f.title)).size, 3);
    assert.equal((page.match(/data-finding-status="verified"/g) ?? []).length, 3);
    for (const f of detail.keyFindings) { assert.equal(f.status, 'verified'); assert.ok(page.includes(escape(f.description))); }
    for (const text of [detail.introduction, detail.dataSource, detail.limitations, detail.conclusion, ...detail.methodology]) assert.ok(page.includes(escape(text)));
    const ids = ['project-preview-title', 'scope-title', 'methodology-title', 'key-findings-title', 'conclusion-title'];
    const positions = ids.map(id => page.indexOf(`id="${id}"`));
    assert.ok(positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1])));
    assert.doesNotMatch(page, /Awaiting verified analysis|data-finding-status="placeholder"/);
  }
});
check('unavailable public files are null and never emit a misleading full-project link', () => {
  for (const project of selectedWork.projects) {
    assert.equal(project.fileUrl, null);
    assert.doesNotMatch(read(`dist${project.route}/index.html`), /data-project-file-action|Open Full Project/);
  }
  assert.doesNotMatch(researchHtml, /data-project-file-action|Open Full Project|href="[^"]*\.pdf/);
});
check('financial definitions acknowledge source limitations without causal IPO or borrowing overclaims', () => {
  assert.match(financial.garudafood.methodology.join(' '), /DSO, DPO.*not populated/);
  assert.match(financial.garudafood.methodology.join(' '), /consolidated net income before non-controlling interests/);
  const estika = financial['estika-tata-tiara'];
  assert.match(estika.introduction, /2016–2018.*pre-IPO.*2019–2025.*post-listing/);
  assert.match(estika.introduction, /does not identify a causal effect/);
  assert.match(estika.methodology.join(' '), /total liabilities \/ total equity/);
  assert.match(estika.limitations, /closing cash differs/);
});
check('thesis identity, sample and tools match the original undergraduate source', () => {
  assert.equal(selectedWork.research.projectType, 'Undergraduate Thesis');
  assert.equal(thesis.population - thesis.excluded, thesis.companies);
  assert.equal(thesis.companies, 77); assert.equal(thesis.observations, 308); assert.equal(thesis.companies * thesis.years, thesis.observations);
  assert.equal(research.year, 2026); assert.match(research.dataSources, /Refinitiv Eikon \/ LSEG Data & Analytics/);
  assert.match(research.dataSources, /Yahoo Finance/); assert.match(research.dataSources, /EViews 12/);
  assert.ok(researchHtml.includes(escape(selectedWork.research.topic)));
  for (const text of [research.sample, research.dataSources, research.university, research.program]) assert.ok(researchHtml.includes(escape(text)));
});
check('all four original coefficients and p-values are retained with significance determined at 5%', () => {
  const expected = [['der', -0.12785, 0.0273, 'Significant — Negative'], ['capex', 0.48879, 0.7707, 'Not Significant'], ['roa', 2.116334, 0.0124, 'Significant — Positive'], ['esg', -0.01659, 0.0027, 'Significant — Negative']];
  assert.equal(thesis.alpha, 0.05); assert.equal(thesis.regression.length, 4);
  for (const [i, [id, coefficient, p, label]] of expected.entries()) {
    const row = thesis.regression[i]; assert.equal(row.id, id); assert.equal(row.coefficient, coefficient); assert.equal(row.pValue, p);
    assert.equal(significanceLabel(row), label);
    const markup = researchHtml.match(new RegExp(`<tr data-regression-variable="${id}"[^>]*>[\\s\\S]*?<\\/tr>`))?.[0];
    assert.ok(markup); for (const text of [coefficientLabel(coefficient), pValueLabel(p), label]) assert.ok(markup.includes(escape(text)));
  }
  assert.equal((researchHtml.match(/data-regression-variable=/g) ?? []).length, 4);
  assert.equal(significanceLabel({ coefficient: -1, pValue: 0.05 }), 'Not Significant');
  assert.equal(significanceLabel({ coefficient: 1, pValue: 0.8 }), 'Not Significant');
});
check('FEM statistics are exact, rounded zero p-values are disclosed and CAPEX equation omission is documented', () => {
  assert.equal(thesis.chowP, 0); assert.equal(thesis.hausmanP, 0.0026);
  assert.equal(thesis.rSquared, 0.871046); assert.equal(thesis.adjustedRSquared, 0.825599);
  assert.equal(thesis.fStatistic, 19.16644); assert.equal(thesis.fP, 0);
  assert.match(research.methodology.join(' '), /Fixed Effects Model \(FEM\)/);
  assert.match(research.consistencyNote, /equation on p. 84 omits CAPEX/);
  assert.match(research.consistencyNote, /software rounding/);
  assert.ok(researchHtml.includes('0.825599')); assert.ok(researchHtml.includes('&lt; 0.0001'));
  assert.doesNotMatch(researchHtml, /Y_TOBIN.*=/);
});
check('research uses the existing safe preview, all variables, three findings and clear observational limitations', () => {
  assert.equal(research.variables.length, 5); assert.equal(research.keyFindings.length, 3);
  assert.equal((researchHtml.match(/data-finding-status="verified"/g) ?? []).length, 3);
  for (const f of research.keyFindings) assert.ok(researchHtml.includes(escape(f.description)));
  for (const definition of research.variables) assert.ok(researchHtml.includes(escape(definition.definition)));
  assert.match(research.limitations, /not causal effects/); assert.match(research.limitations, /not predictive accuracy/);
  assert.ok(researchHtml.includes(escape(research.limitations)));
  assert.ok(researchHtml.includes(`src="${selectedWork.research.preview.src}"`));
  assert.match(read('src/components/ui/ResearchCaseStudy.astro'), /max-width: 100%; overflow-x: auto/);
  assert.match(researchHtml, /aria-label="Four-variable regression results/);
});
check('build excludes original evidence, licensed datasets and administrative identifiers', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
  for (const p of walk('dist')) {
    assert.doesNotMatch(p, /financial-evidence|\.(?:xlsx?|csv|pdf|py|md)$/i);
    if (!/\.(html|js|json)$/.test(p)) continue;
    assert.doesNotMatch(read(p), /Skripsi_Tegar|Jurnal_Tegar|file-saya\/|11220810000093/);
  }
  assert.ok(existsSync('scripts/check-case-study-sources.py'));
});
console.log(`${checks} case-study checks passed. Original-source recomputation is a separate read-only Python check; browser layout remains manual QA.`);
