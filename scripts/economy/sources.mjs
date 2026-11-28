import { parse, walkSync } from 'ultrahtml';
import { requireValid, validPeriod } from '../../src/data/economy/policy.mjs';

export const urls = {
  'bi-rate': 'https://www.bi.go.id/id/statistik/indikator/bi-rate.aspx',
  jisdor: 'https://www.bi.go.id/id/statistik/informasi-kurs/jisdor/Default.aspx',
  'consumer-confidence': 'https://www.bi.go.id/id/publikasi/laporan/default.aspx?kategori=survei+konsumen',
};
export const months = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
export const clean = value => String(value).replace(/&#(x[\da-f]+|\d+);/gi, (_, code) => String.fromCodePoint(parseInt(code.replace(/^x/i, ''), /^x/i.test(code) ? 16 : 10)))
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
export function text(node) {
  if (node.type === 2) return node.value;
  if (node.type === 3 || ['script', 'style'].includes(node.name)) return '';
  return clean((node.children ?? []).map(text).join(' '));
}
export function elements(node, name) {
  const found = [];
  walkSync(node, child => { if (child.type === 1 && (!name || child.name === name)) found.push(child); });
  return found;
}
export function document(html) {
  requireValid(typeof html === 'string' && html.length > 0 && html.length <= 2_000_000, 'Missing or oversized HTML');
  return parse(html);
}
export function parseIndonesianNumber(input, { percent = false, rupiah = false } = {}) {
  let value = clean(input);
  if (percent) { requireValid(/%$/.test(value), 'Missing percent unit'); value = value.slice(0, -1).trim(); }
  if (rupiah) { requireValid(/^Rp\s*/i.test(value), 'Missing Rupiah unit'); value = value.replace(/^Rp\s*/i, ''); }
  requireValid(/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value), 'Malformed Indonesian number');
  const number = Number(value.replaceAll('.', '').replace(',', '.'));
  requireValid(Number.isFinite(number), 'Nonfinite number');
  return number;
}
export function parseIndonesianDate(input) {
  const match = clean(input).toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  requireValid(match && months.includes(match[2]), 'Malformed Indonesian decision/observation date');
  const iso = `${match[3]}-${String(months.indexOf(match[2]) + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  requireValid(validPeriod({ kind: 'date', iso }), 'Invalid calendar date');
  return iso;
}
export function monthFromTitle(title) {
  const match = clean(title).toLowerCase().match(/^(?:laporan\s+)?survei konsumen\s*[-–—]?\s*([a-z]+)\s+(\d{4})$/);
  requireValid(match && months.includes(match[1]), 'Unrecognized Consumer Survey release identity');
  return `${match[2]}-${String(months.indexOf(match[1]) + 1).padStart(2, '0')}`;
}
export function biUrl(value, base) {
  const url = new URL(clean(value), base);
  requireValid(url.protocol === 'https:' && url.hostname === 'www.bi.go.id' && !url.username && !url.password && !url.port, 'Unexpected BI download origin');
  return url.href;
}
export function parseHistoricalTable(html, id) {
  requireValid(id === 'bi-rate' || id === 'jisdor', 'Unsupported historical series');
  const root = document(html);
  const heading = elements(root).filter(n => /^h[1-3]$/.test(n.name)).map(text);
  requireValid(heading.some(h => id === 'jisdor' ? /^JISDOR$/i.test(h) : /^(?:Indikator|BI-Rate)$/i.test(h)), 'Unexpected source page identity');
  const tables = elements(root, 'table').map(table => {
    const rows = elements(table, 'tr').filter(row => {
      let parent = row.parent;
      while (parent && parent !== table && parent.name !== 'table') parent = parent.parent;
      return parent === table;
    }).map(row => row.children.filter(c => c.type === 1 && ['td', 'th'].includes(c.name)).map(text));
    const index = rows.findIndex(row => row.includes('Tanggal') && row.some(v => id === 'bi-rate' ? /^BI-Rate$/i.test(v) : /^Kurs$/i.test(v)));
    return { rows, index };
  }).filter(t => t.index >= 0);
  requireValid(tables.length === 1, 'Missing or ambiguous official historical table');
  const { rows, index } = tables[0], headers = rows[index];
  const dateCol = headers.indexOf('Tanggal'), valueCol = headers.findIndex(v => id === 'bi-rate' ? /^BI-Rate$/i.test(v) : /^Kurs$/i.test(v));
  const observations = rows.slice(index + 1).filter(row => row.some(Boolean)).map(row => {
    requireValid(row.length === headers.length, 'Historical table structure changed');
    return { period: { kind: 'date', iso: parseIndonesianDate(row[dateCol]) }, value: parseIndonesianNumber(row[valueCol], { percent: id === 'bi-rate', rupiah: id === 'jisdor' }) };
  });
  requireValid(observations.length >= 2 && new Set(observations.map(o => o.period.iso)).size === observations.length, 'Insufficient or duplicate historical observations');
  observations.sort((a, b) => b.period.iso.localeCompare(a.period.iso));
  return { currentValue: observations[0].value, previousValue: observations[1].value, observationPeriod: observations[0].period, comparisonPeriod: observations[1].period, publishedAt: observations[0].period.iso, sourceUrl: urls[id], retrievalUrl: urls[id] };
}
export function discoverConsumerRelease(html) {
  const root = document(html);
  requireValid(elements(root).some(n => /^h[1-3]$/.test(n.name) && /^Laporan$/i.test(text(n))), 'Unexpected BI reports catalog');
  const releases = elements(root, 'a').filter(a => /^(?:laporan\s+)?survei konsumen\s*[-–—]/i.test(text(a))).map(a => ({ period: monthFromTitle(text(a)), url: biUrl(a.attributes.href, urls['consumer-confidence']) }));
  requireValid(releases.length > 0, 'Consumer Survey release links missing');
  for (const release of releases) requireValid(/^\/id\/publikasi\/laporan\/Pages\/[^/]+\.aspx$/i.test(new URL(release.url).pathname), 'Unexpected Consumer Survey release route');
  releases.sort((a, b) => b.period.localeCompare(a.period));
  requireValid(new Set(releases.filter(r => r.period === releases[0].period).map(r => r.url)).size === 1, 'Ambiguous latest Consumer Survey release');
  return releases[0];
}
export function discoverConsumerWorkbook(html, release) {
  const root = document(html);
  const headings = elements(root).filter(n => /^h[1-3]$/.test(n.name) && /survei konsumen/i.test(text(n)));
  requireValid(headings.length === 1 && monthFromTitle(text(headings[0])) === release.period, 'Consumer Survey release period mismatch');
  const links = elements(root, 'a').filter(a => /\/(?:Data-Series-)?SK-[^/]+\.zip$/i.test(clean(a.attributes.href ?? '')))
    .map(a => biUrl(a.attributes.href, release.url));
  const unique = [...new Set(links)];
  requireValid(unique.length === 1 && new URL(unique[0]).pathname.startsWith('/id/publikasi/laporan/Documents/'), 'Missing or ambiguous official data-series ZIP');
  const name = decodeURIComponent(new URL(unique[0]).pathname.split('/').pop()).replace(/^(?:Data-Series-)?SK-/i, '').replace(/\.zip$/i, '').replaceAll('-', ' ');
  requireValid(monthFromTitle(`Survei Konsumen ${name}`) === release.period, 'Data-series ZIP period mismatch');
  return unique[0];
}
