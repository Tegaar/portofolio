import { posix } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { XMLParser } from 'fast-xml-parser';
import { SyntaxValidator } from 'fast-xml-validator';
import { previousMonth, requireValid } from '../../src/data/economy/policy.mjs';
import { clean } from './sources.mjs';

const array = value => value === undefined ? [] : Array.isArray(value) ? value : [value];
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, parseAttributeValue: false, trimValues: false, processEntities: false, removeNSPrefix: true });
function xml(bytes) {
  requireValid(bytes, 'Required workbook part missing');
  const content = strFromU8(bytes);
  requireValid(!/<!DOCTYPE|<!ENTITY/i.test(content) && SyntaxValidator.validate(content) === true, 'Unsafe or malformed workbook XML');
  return parser.parse(content);
}
export function unzipLimited(bytes) {
  requireValid(bytes instanceof Uint8Array && bytes.length <= 8_000_000, 'Missing or oversized ZIP');
  let total = 0, count = 0;
  const names = new Set();
  try {
    return unzipSync(bytes, { filter: file => {
      requireValid(++count <= 250 && file.originalSize <= 12_000_000 && (total += file.originalSize) <= 32_000_000, 'Oversized ZIP contents');
      requireValid(!file.name.startsWith('/') && !file.name.includes('\\') && !file.name.split('/').includes('..'), 'Unsafe ZIP entry');
      requireValid(!names.has(file.name), 'Duplicate ZIP entry');
      names.add(file.name);
      return true;
    } });
  } catch { throw new Error('Invalid or oversized ZIP archive'); }
}
function richText(value) {
  if (typeof value === 'string') return clean(value);
  if (!value) return '';
  return clean([value.t, ...array(value.r).map(r => r.t)].filter(v => v !== undefined).map(v => typeof v === 'object' ? v['#text'] ?? '' : v).join(''));
}
function column(ref) {
  requireValid(/^[A-Z]{1,3}[1-9]\d*$/.test(ref ?? ''), 'Invalid spreadsheet cell reference');
  return ref.match(/^[A-Z]+/)[0].split('').reduce((sum, c) => sum * 26 + c.charCodeAt(0) - 64, 0);
}
const monthLabels = new Map([
  ['jan', 1], ['januari', 1], ['january', 1], ['feb', 2], ['februari', 2], ['february', 2], ['mar', 3], ['maret', 3], ['march', 3],
  ['apr', 4], ['april', 4], ['mei', 5], ['may', 5], ['jun', 6], ['juni', 6], ['june', 6], ['jul', 7], ['juli', 7], ['july', 7],
  ['ags', 8], ['agu', 8], ['aug', 8], ['agustus', 8], ['august', 8], ['sep', 9], ['september', 9], ['okt', 10], ['oct', 10], ['oktober', 10], ['october', 10], ['nov', 11], ['november', 11], ['des', 12], ['dec', 12], ['desember', 12], ['december', 12],
]);
const headlineTitle = value => typeof value === 'string' && /^(?:Indeks Keyakinan Konsumen|Perkembangan Indeks Keyakinan Konsumen dan Indeks Ekspektasi Harga Gabungan 18 Kota \(dalam indeks\))$/i.test(value);

export function parseIkkWorkbook(zipBytes, releasePeriod) {
  const outer = unzipLimited(zipBytes);
  const books = Object.keys(outer).filter(name => /^[^/]+\.xlsx$/i.test(name) && !name.startsWith('~$'));
  requireValid(books.length === 1, 'Expected one official data-series XLSX');
  const files = unzipLimited(outer[books[0]]);
  const book = xml(files['xl/workbook.xml']).workbook;
  const rels = array(xml(files['xl/_rels/workbook.xml.rels']).Relationships.Relationship);
  const shared = files['xl/sharedStrings.xml'] ? array(xml(files['xl/sharedStrings.xml']).sst.si).map(richText) : [];
  const styles = files['xl/styles.xml'] ? xml(files['xl/styles.xml']).styleSheet : null;
  const cellStyles = array(styles?.cellXfs?.xf);
  const formats = array(styles?.numFmts?.numFmt);
  const candidates = [];
  for (const sheet of array(book.sheets?.sheet)) {
    const rel = rels.filter(r => r['@Id'] === sheet['@id'] && /\/worksheet$/.test(r['@Type'] ?? ''));
    requireValid(rel.length === 1 && rel[0]['@TargetMode'] !== 'External', 'Invalid worksheet relationship');
    const path = posix.normalize(posix.join('xl', rel[0]['@Target']));
    requireValid(path.startsWith('xl/worksheets/'), 'Unexpected worksheet path');
    const worksheet = xml(files[path]).worksheet;
    const rows = array(worksheet.sheetData?.row).map(row => ({ index: Number(row['@r']), cells: array(row.c).map(cell => {
      const type = cell['@t'];
      let value = cell.v;
      if (type === 's') {
        requireValid(/^\d+$/.test(value ?? '') && shared[Number(value)] !== undefined, 'Invalid shared-string reference');
        value = shared[Number(value)];
      } else if (type === 'inlineStr') value = richText(cell.is);
      else if (value !== undefined && (!type || type === 'n')) {
        requireValid(/^-?\d+(?:\.\d+)?$/.test(value), 'Non-numeric workbook value');
        value = Number(value);
      }
      const formatId = cellStyles[Number(cell['@s'] ?? 0)]?.['@numFmtId'];
      const format = formats.find(f => f['@numFmtId'] === formatId)?.['@formatCode'];
      return { col: column(cell['@r']), value, formula: cell.f !== undefined, format };
    }) }));
    // Headline identity is exact: expenditure/age/city tables and IKE/IEK cannot match.
    if (!rows.some(row => row.cells.some(c => headlineTitle(c.value)))) continue;
    const matches = rows.filter(row => {
      const label = row.cells.find(c => typeof c.value === 'string' && /^Indeks Keyakinan Konsumen \(IKK\)$/i.test(c.value));
      return label && row.cells.filter(c => c.col > label.col && typeof c.value === 'number').length >= 2;
    });
    if (!matches.length) continue;
    requireValid(matches.length === 1, 'Ambiguous headline IKK row');
    requireValid(rows.some(row => row.cells.some(c => headlineTitle(c.value))), 'Missing headline IKK table title');
    const values = matches[0];
    const merges = array(worksheet.mergeCells?.mergeCell).map(m => {
      const [start, end] = (m['@ref'] ?? '').split(':');
      requireValid(end, 'Invalid merged header');
      return { first: column(start), last: column(end), row: Number(start.match(/\d+$/)[0]), endRow: Number(end.match(/\d+$/)[0]) };
    });
    const headers = rows.filter(row => row.index < values.index);
    const monthRows = headers.filter(row => row.cells.filter(c => monthLabels.has(String(c.value).toLowerCase().replace(/\.$/, ''))).length >= 2);
    requireValid(monthRows.length === 1, 'Ambiguous monthly headers');
    const months = monthRows[0];
    const periods = new Map();
    for (const cell of months.cells) {
      const month = monthLabels.get(String(cell.value).toLowerCase().replace(/\.$/, ''));
      if (!month) continue;
      const years = headers.filter(row => row.index < months.index).flatMap(row => row.cells.filter(c => typeof c.value === 'number' && Number.isInteger(c.value) && c.value >= 2000 && c.value <= 2100).filter(c => {
        const spans = merges.filter(m => m.row === row.index && m.endRow === row.index && m.first === c.col);
        return c.col === cell.col || spans.some(m => cell.col >= m.first && cell.col <= m.last);
      }).map(c => c.value));
      requireValid(years.length === 1, 'Missing or ambiguous year header');
      const period = `${years[0]}-${String(month).padStart(2, '0')}`;
      const sourceCell = values.cells.find(c => c.col === cell.col);
      // Empty future month cells stay missing; they never become zero.
      if (sourceCell?.value === undefined || sourceCell?.value === '') continue;
      if ([releasePeriod, previousMonth(releasePeriod)].includes(period)) requireValid(!sourceCell.formula, 'Formula-driven headline observations require review');
      requireValid(typeof sourceCell.value === 'number' && Number.isFinite(sourceCell.value) && !periods.has(period), 'Invalid or duplicate IKK observation');
      const rounded = Math.round(sourceCell.value * 10) / 10;
      if ([releasePeriod, previousMonth(releasePeriod)].includes(period)) {
        const publishedOneDecimal = typeof sourceCell.format === 'string' && /0\.0(?![0#])/.test(sourceCell.format.split(';')[0]) && !/[%Ee]/.test(sourceCell.format);
        requireValid(Math.abs(sourceCell.value - rounded) < 1e-8 || publishedOneDecimal, 'Unexpected headline IKK precision');
      }
      periods.set(period, rounded);
    }
    requireValid(periods.has(releasePeriod) && periods.has(previousMonth(releasePeriod)), 'Current or previous monthly IKK observation missing');
    requireValid([...periods.keys()].sort().at(-1) === releasePeriod, 'Workbook extends beyond declared release period');
    candidates.push({ currentValue: periods.get(releasePeriod), previousValue: periods.get(previousMonth(releasePeriod)), observationPeriod: { kind: 'month', iso: releasePeriod }, comparisonPeriod: { kind: 'month', iso: previousMonth(releasePeriod) } });
  }
  requireValid(candidates.length === 1, 'Missing or ambiguous headline IKK worksheet');
  return candidates[0];
}
