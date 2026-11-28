// Offline tests: authentic, sanitized official fixtures; mutations explicitly synthetic.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { zipSync, strToU8, strFromU8 } from 'fflate';
import { parseHistoricalTable, parseIndonesianNumber, discoverConsumerRelease, discoverConsumerWorkbook, urls } from './economy/sources.mjs';
import { parseIkkWorkbook, unzipLimited } from './economy/ikk.mjs';
import { fetchOfficial, SourceError } from './economy/http.mjs';
import { evaluateSnapshot, retrieveIndicator, runUpdate, atomicWrite, validateSnapshot, defaultSnapshotPath, defaultConfigPath } from './economy/update-snapshot.mjs';
import { assessFreshness, validateIndicator, validateConfig, previousMonth } from '../src/data/economy/policy.mjs';

const fixtures = new URL('./fixtures/economy/', import.meta.url);
let unexpectedRequests = 0;
globalThis.fetch = async () => { unexpectedRequests++; throw new Error('Offline verification must use fixtures or an explicit mock transport'); };
const fixture = async name => new Uint8Array(await readFile(new URL(name, fixtures)));
const html = async name => strFromU8(await fixture(name));
const sources = JSON.parse(await html('sources.json'));
const productionSnapshot = JSON.parse(await readFile(defaultSnapshotPath, 'utf8'));
const snapshot = JSON.parse(await html('legacy-snapshot.json'));
const config = JSON.parse(await readFile(defaultConfigPath, 'utf8'));
const now = new Date('2026-11-28T10:00:00Z');
const clone = value => structuredClone(value);
let checks = 0;
async function check(name, fn) { await fn(); console.log(`PASS ${name}`); checks++; }
const bi = await html('bi-rate.html'), jisdor = await html('jisdor.html'), catalog = await html('ikk-catalog.html');
const mockRetrieve = async id => id === 'consumer-confidence'
  ? { ...sources.ikk[0].expected, sourceUrl: sources.ikk[0].url.replace('/Documents/Data-Series-SK-Oktober-2026.zip', '/Pages/SK-Oktober-2026.aspx'), method: 'official-zip-xlsx' }
  : { ...parseHistoricalTable(id === 'bi-rate' ? bi : jisdor, id), method: 'official-html-table' };
function automatic() { const c = clone(config); for (const id of ['bi-rate', 'jisdor', 'consumer-confidence']) c.indicators[id].mode = 'automatic'; return c; }
function manualConfig() { const c = clone(config); for (const settings of Object.values(c.indicators)) settings.mode = 'manual'; return c; }
function mutateBook(bytes, change) {
  const outer = unzipLimited(bytes), name = Object.keys(outer)[0], files = unzipLimited(outer[name]);
  change(files);
  return zipSync({ [name]: zipSync(files) });
}
function changeXML(files, path, change) { files[path] = strToU8(change(strFromU8(files[path]))); }

await check('production JSON is a valid last-known-good snapshot with four canonical identities', () => validateSnapshot(productionSnapshot));
await check('manual configuration validates without a BPS API identifier or credential', () => { validateConfig(config); assert.equal(config.indicators['inflation-yoy'].mode, 'manual'); assert.doesNotMatch(JSON.stringify(config), /api.?key|\/key\//i); });
for (const source of sources.tables) await check(`${source.id}: authentic official table, exact values and decision/observation dates`, () => assert.deepEqual(parseHistoricalTable(source.id === 'bi-rate' ? bi : jisdor, source.id), source.expected));
await check('BI-Rate chooses adjacent actual decisions, including two decisions within June', () => {
  // Synthetic markup composed from authentic published June decision rows.
  const data = '<h1>Indikator</h1><table><tr><th>BI-Rate</th><th>Tanggal</th></tr><tr><td>5,50 %</td><td>9 Juni 2026</td></tr><tr><td>5,75 %</td><td>18 Juni 2026</td></tr></table>';
  const pair = parseHistoricalTable(data, 'bi-rate'); assert.equal(pair.currentValue, 5.75); assert.equal(pair.comparisonPeriod.iso, '2026-06-09');
});
await check('JISDOR uses previous published business observation across a weekend/holiday gap', () => {
  const data = jisdor.replace(/27 November 2026/g, '23 November 2026').replace(/26 November 2026/g, '19 November 2026');
  // Synthetic minimal table avoids collisions with unchanged historical dates.
  const pair = parseHistoricalTable('<h1>JISDOR</h1><table><tr><td>Tanggal</td><td>Kurs</td></tr><tr><td>23 November 2026</td><td>Rp 18.375,00</td></tr><tr><td>19 November 2026</td><td>Rp 18.390,00</td></tr></table>', 'jisdor');
  assert.equal(pair.comparisonPeriod.iso, '2026-11-19'); assert.equal(pair.currentValue - pair.previousValue, -15); assert.ok(data);
});
await check('Indonesian grouped Rupiah, decimal comma and percent parse without scale errors', () => { assert.equal(parseIndonesianNumber('Rp 18.375,00', { rupiah: true }), 18375); assert.equal(parseIndonesianNumber('6,00 %', { percent: true }), 6); assert.equal(parseIndonesianNumber('-0,05'), -0.05); });
for (const value of ['', '-', 'NaN', 'Infinity', '18.37,00', '18,375.00', '6x', '1,2,3']) await check(`malformed number ${JSON.stringify(value)} is rejected, never coerced to zero`, () => assert.throws(() => parseIndonesianNumber(value)));
for (const [name, input, id] of [
  ['wrong BI interest-rate series', bi.replaceAll('BI-Rate', 'INDONIA'), 'bi-rate'],
  ['generic exchange-rate heading', jisdor.replaceAll('JISDOR', 'Kurs Transaksi BI'), 'jisdor'],
  ['unexpected headers', jisdor.replaceAll('Tanggal', 'Changed date label'), 'jisdor'],
  ['missing observation date', bi.replace('18 November 2026', ''), 'bi-rate'],
  ['impossible calendar date', bi.replace('18 November 2026', '31 November 2026'), 'bi-rate'],
  ['duplicate observations', bi.replace('21 Oktober 2026', '18 November 2026'), 'bi-rate'],
  ['missing percentage unit', bi.replace('6,00 %', '6,00'), 'bi-rate'],
  ['HTML challenge instead of data', '<h1>Access denied</h1>', 'bi-rate'],
]) await check(name, () => assert.throws(() => parseHistoricalTable(input, id)));
await check('ambiguous matching historical tables are rejected', () => assert.throws(() => parseHistoricalTable(`${bi}${bi}`, 'bi-rate')));

await check('latest IKK release is discovered by semantic title/period', () => assert.equal(discoverConsumerRelease(catalog).period, '2026-10'));
for (const release of sources.ikk) {
  await check(`IKK ${release.period}: authentic ZIP, headline identity, headers and adjacent periods`, async () => {
    const bytes = await fixture(release.fixture);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), release.fixtureSha256);
    assert.deepEqual(parseIkkWorkbook(bytes, release.period), release.expected);
    assert.equal(discoverConsumerWorkbook(await html(`ikk-${release.period}.html`), release), release.url);
  });
}
await check('IKK authentic year transition is January 2026 versus December 2025', () => { assert.equal(sources.ikk[2].expected.currentValue, 127); assert.equal(sources.ikk[2].expected.previousValue, 123.5); assert.equal(sources.ikk[2].expected.comparisonPeriod.iso, '2025-12'); });
const octoberZip = await fixture('ikk-2026-10.zip');
await check('IKK detects shifted columns and row numbers instead of fixed GA9/GB9', () => {
  const changed = mutateBook(octoberZip, files => {
    const p = 'xl/worksheets/sheet1.xml';
    changeXML(files, p, value => value.replace(/\b([A-Z]+)(\d+)\b/g, (_, col, row) => `A${col}${Number(row) + 3}`).replace(/<row r="(\d+)"/g, (_, row) => `<row r="${Number(row) + 3}"`));
  });
  assert.deepEqual(parseIkkWorkbook(changed, '2026-10'), sources.ikk[0].expected);
});
for (const [name, mutation] of [
  ['wrong headline IKK replaced by subindex', files => changeXML(files, 'xl/sharedStrings.xml', s => s.replaceAll('Indeks Keyakinan Konsumen (IKK)', 'Indeks Kondisi Ekonomi Saat Ini (IKE)'))],
  ['missing latest IKK observation', files => changeXML(files, 'xl/worksheets/sheet1.xml', s => s.replace(/<c\b[^>]*r="GB9"[^>]*>[\s\S]*?<\/c>/, ''))],
  ['formula in latest headline observation', files => changeXML(files, 'xl/worksheets/sheet1.xml', s => s.replace(/(<c\b[^>]*r="GB9"[^>]*>)/, '$1<f>1+1</f>'))],
  ['malformed workbook XML', files => { files['xl/workbook.xml'] = strToU8('<workbook>'); }],
  ['DTD in workbook', files => changeXML(files, 'xl/workbook.xml', s => `<!DOCTYPE workbook [<!ENTITY bad "x">]>${s}`)],
  ['external worksheet relationship', files => changeXML(files, 'xl/_rels/workbook.xml.rels', s => s.replace('<Relationship ', '<Relationship TargetMode="External" '))],
]) await check(`IKK rejects ${name}`, () => assert.throws(() => parseIkkWorkbook(mutateBook(octoberZip, mutation), '2026-10')));
await check('IKK rejects release/workbook period mismatch', () => assert.throws(() => parseIkkWorkbook(octoberZip, '2026-11')));
await check('IKK rejects ZIP traversal and invalid bytes', () => { assert.throws(() => unzipLimited(zipSync({ '../outside.xml': strToU8('x') }))); assert.throws(() => parseIkkWorkbook(new Uint8Array([1, 2]), '2026-10')); });
await check('IKK discovery rejects off-origin attachments', async () => {
  const input = (await html('ikk-2026-10.html')).replace('/id/publikasi/laporan/Documents/', 'https://example.com/id/publikasi/laporan/Documents/');
  assert.throws(() => discoverConsumerWorkbook(input, sources.ikk[0]));
});
await check('IKK retrieval follows catalog → release → authenticated-origin public ZIP, without fixed latest URL', async () => {
  const requested = [];
  const pair = await retrieveIndicator('consumer-confidence', { request: async url => { requested.push(url); return url === urls['consumer-confidence'] ? catalog : url.endsWith('.aspx') ? html('ikk-2026-10.html') : octoberZip; } });
  assert.equal(requested.length, 3); assert.equal(pair.currentValue, 119.9); assert.equal(pair.comparisonPeriod.iso, '2026-09');
});

await check('independent automatic adapters update only new observations; unchanged IKK metadata does not write', async () => {
  const outcome = await evaluateSnapshot(snapshot, automatic(), { now, retrieve: mockRetrieve });
  assert.deepEqual(outcome.results.map(r => r.result), ['UPDATED', 'UPDATED', 'MANUAL', 'UNCHANGED']);
  assert.deepEqual(outcome.snapshot.indicators[3], snapshot.indicators[3]);
  assert.deepEqual(outcome.snapshot.indicators[2], snapshot.indicators[2]);
});
const bpsOverride = { currentValue: 3.23, previousValue: 3.28, observationPeriod: { kind: 'month', iso: '2026-10' }, comparisonPeriod: { kind: 'month', iso: '2026-09' }, checkedAt: '2026-11-17', sourceUrl: 'https://www.bps.go.id/id/pressrelease/2026/11/02/170347/inflasi-year-on-year--y-on-y--pada-oktober-2026-sebesar-3-23-persen-.html', reason: 'Synthetic operational test using already verified authentic observations; not applied to production.' };
await check('manual inflation override requires official BPS attribution and paired monthly YoY observations', async () => { const c = manualConfig(); c.indicators['inflation-yoy'].override = bpsOverride; const out = await evaluateSnapshot(snapshot, c, { now }); assert.equal(out.results[2].result, 'MANUAL'); assert.equal(out.snapshot.indicators[2].currentValue, 3.23); assert.equal(out.snapshot.indicators[2].sourceUrl, bpsOverride.sourceUrl); });
for (const patch of [{ sourceUrl: 'https://www.bi.go.id/' }, { previousValue: null }, { comparisonPeriod: { kind: 'month', iso: '2026-08' } }, { checkedAt: '2026-09-01' }]) await check(`invalid manual inflation override is rejected: ${Object.keys(patch)[0]}`, async () => { const c = manualConfig(); c.indicators['inflation-yoy'].override = { ...bpsOverride, ...patch }; const out = await evaluateSnapshot(snapshot, c, { now }); assert.equal(out.results[2].result, 'FAILED_VALIDATION'); assert.deepEqual(out.snapshot.indicators[2], snapshot.indicators[2]); });
await check('manual override wins even when automatic mode is selected, including an authentic zero rate', async () => {
  const c = automatic(); c.indicators['bi-rate'].override = { currentValue: 0, previousValue: 0, observationPeriod: { kind: 'date', iso: '2026-11-18' }, comparisonPeriod: { kind: 'date', iso: '2026-10-21' }, sourceUrl: urls['bi-rate'], checkedAt: '2026-11-28', reason: 'SYNTHETIC zero-value test, never production' };
  let calls = 0; const out = await evaluateSnapshot(snapshot, c, { now, retrieve: async id => { if (id === 'bi-rate') calls++; return mockRetrieve(id); } }); assert.equal(calls, 0); assert.equal(out.snapshot.indicators[0].currentValue, 0); assert.equal(out.results[0].result, 'MANUAL');
});
await check('BPS automatic mode cannot call an invented endpoint', async () => { const c = manualConfig(); c.indicators['inflation-yoy'].mode = 'automatic'; const out = await evaluateSnapshot(snapshot, c, { now }); assert.equal(out.results[2].result, 'FAILED_VALIDATION'); assert.deepEqual(out.snapshot.indicators[2], snapshot.indicators[2]); });
await check('failed source preserves complete last-known-good pair, date, source and verification metadata', async () => { const out = await evaluateSnapshot(snapshot, automatic(), { now, retrieve: async id => { if (id === 'bi-rate') throw new SourceError('HTTP_403'); return mockRetrieve(id); } }); assert.equal(out.results[0].result, 'SOURCE_UNAVAILABLE'); assert.deepEqual(out.snapshot.indicators[0], snapshot.indicators[0]); assert.equal(out.results[1].result, 'UPDATED'); });
await check('all failed sources leave snapshot unchanged', async () => { const out = await evaluateSnapshot(snapshot, automatic(), { now, retrieve: async () => { throw new Error('malformed'); } }); assert.equal(out.changed, false); assert.deepEqual(out.snapshot, snapshot); });
await check('nonfinite, suspicious range, unit, identity, future date and frequency are rejected', async () => {
  for (const patch of [{ currentValue: NaN }, { currentValue: 99 }, { observationPeriod: { kind: 'date', iso: '2027-01-01' } }, { comparisonPeriod: { kind: 'date', iso: '2026-11-19' } }]) {
    const out = await evaluateSnapshot(snapshot, automatic(), { now, retrieve: async id => id === 'bi-rate' ? { ...await mockRetrieve(id), ...patch } : mockRetrieve(id) }); assert.equal(out.results[0].result, 'FAILED_VALIDATION'); assert.deepEqual(out.snapshot.indicators[0], snapshot.indicators[0]);
  }
  for (const patch of [{ unit: 'index-points' }, { sourceIdentity: 'bi:other' }]) assert.throws(() => validateIndicator({ ...snapshot.indicators[0], ...patch }, now, { allowLegacy: true }));
});
await check('source rollback is rejected', async () => { const out = await evaluateSnapshot(snapshot, automatic(), { now, retrieve: async id => id === 'bi-rate' ? { ...await mockRetrieve(id), observationPeriod: { kind: 'date', iso: '2026-09-23' }, comparisonPeriod: { kind: 'date', iso: '2026-08-19' } } : mockRetrieve(id) }); assert.equal(out.results[0].result, 'FAILED_VALIDATION'); });
await check('same-period revised observation requires explicit acceptance', async () => {
  const first = (await evaluateSnapshot(snapshot, automatic(), { now, retrieve: mockRetrieve })).snapshot;
  const revised = async id => ({ ...await mockRetrieve(id), ...(id === 'bi-rate' ? { currentValue: 6.25 } : {}) });
  const rejected = await evaluateSnapshot(first, automatic(), { now, retrieve: revised }); assert.equal(rejected.results[0].result, 'FAILED_VALIDATION');
  const accepted = await evaluateSnapshot(first, automatic(), { now, retrieve: revised, acceptRevisions: true }); assert.equal(accepted.snapshot.indicators[0].currentValue, 6.25); assert.equal(accepted.results[0].result, 'UPDATED');
});
await check('repeated successful observation preserves timestamps and snapshot bytes', async () => { const first = (await evaluateSnapshot(snapshot, automatic(), { now, retrieve: mockRetrieve })).snapshot; const out = await evaluateSnapshot(first, automatic(), { now: new Date('2026-11-29T10:00:00Z'), retrieve: mockRetrieve }); assert.equal(out.changed, false); assert.deepEqual(out.snapshot, first); });
await check('no last-known-good means unavailable remains unavailable on failure', async () => { const empty = clone(snapshot); empty.indicators[0] = { ...empty.indicators[0], currentValue: null, previousValue: null, verificationStatus: 'unavailable' }; const out = await evaluateSnapshot(empty, automatic(), { now, retrieve: async () => { throw new SourceError('NETWORK_ERROR'); } }); assert.equal(out.snapshot.indicators[0].verificationStatus, 'unavailable'); assert.equal(out.snapshot.indicators[0].currentValue, null); });

await check('freshness uses business publications, Jakarta cutoff, holidays and a configurable grace', () => {
  const c = clone(config); c.indicators.jisdor.freshness.allowedMissingBusinessDays = 0;
  const rate = { ...snapshot.indicators[1], observationPeriod: { kind: 'date', iso: '2026-11-27' } };
  assert.equal(assessFreshness(rate, c, new Date('2026-11-29T10:00:00Z')), 'fresh');
  assert.equal(assessFreshness(rate, c, new Date('2026-11-30T10:00:00Z')), 'fresh');
  assert.equal(assessFreshness(rate, c, new Date('2026-11-30T11:00:00Z')), 'stale');
  c.holidays = ['2026-11-30']; assert.equal(assessFreshness(rate, c, new Date('2026-11-30T11:00:00Z')), 'fresh');
});
await check('BI expected-decision deadline differs from monthly inflation/IKK grace', () => {
  const c = clone(config); c.indicators['bi-rate'].freshness.expectedReleaseOn = '2026-11-18';
  assert.equal(assessFreshness(snapshot.indicators[0], c, now), 'stale');
  assert.equal(assessFreshness(snapshot.indicators[2], c, new Date('2026-12-08T10:00:00Z')), 'stale');
  assert.equal(assessFreshness(snapshot.indicators[3], c, new Date('2026-12-08T10:00:00Z')), 'fresh');
  assert.equal(previousMonth('2026-01'), '2025-12');
});
await check('monthly data cannot claim an unfinished reporting month or an early verification', () => {
  const current = { ...snapshot.indicators[2], provenance: { method: 'manual-override' }, sourceUrl: bpsOverride.sourceUrl };
  assert.throws(() => validateIndicator({ ...current, observationPeriod: { kind: 'month', iso: '2026-11' }, comparisonPeriod: { kind: 'month', iso: '2026-10' } }, now));
  assert.throws(() => validateIndicator({ ...current, checkedAt: '2026-10-31' }, now));
});
await check('implausible policy-decision gaps, missing keys and duplicate IDs are rejected', () => {
  assert.throws(() => validateIndicator({ ...snapshot.indicators[0], comparisonPeriod: { kind: 'date', iso: '2026-01-01' } }, now, { allowLegacy: true }));
  const bad = clone(config); delete bad.indicators.jisdor; assert.throws(() => validateConfig(bad));
  const repeated = clone(snapshot); repeated.indicators[1] = repeated.indicators[0]; assert.throws(() => validateSnapshot(repeated, now));
});

for (const code of [403, 429]) await check(`HTTP ${code} returns safe operational failure without retry storm`, async () => { let count = 0; await assert.rejects(fetchOfficial(urls['bi-rate'], { fetchImpl: async () => { count++; return new Response('blocked', { status: code }); } }), error => error.code === `HTTP_${code}`); assert.equal(count, 1); });
await check('request timeout aborts, and errors never print raw response or secret URL', async () => { await assert.rejects(fetchOfficial(urls['bi-rate'], { timeoutMs: 5, fetchImpl: async (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('secret response')))) }), error => error.code === 'TIMEOUT' && !error.message.includes('secret')); });
await check('HTTP 200 invalid content type, oversized body and cross-origin redirect are rejected', async () => {
  await assert.rejects(fetchOfficial(urls['bi-rate'], { fetchImpl: async () => new Response('{}', { headers: { 'content-type': 'application/json' } }) }));
  await assert.rejects(fetchOfficial(urls['bi-rate'], { maxBytes: 2, fetchImpl: async () => new Response('too large', { headers: { 'content-type': 'text/html' } }) }));
  await assert.rejects(fetchOfficial(urls['bi-rate'], { fetchImpl: async () => new Response(null, { status: 302, headers: { location: 'https://example.com/' } }) }));
});

const temp = await mkdtemp(join(tmpdir(), 'tegar-economy-test-'));
try {
  const snapshotPath = join(temp, 'snapshot.json'), configPath = join(temp, 'config.json');
  const original = `${JSON.stringify(snapshot, null, 2)}\n`;
  await writeFile(snapshotPath, original); await writeFile(configPath, JSON.stringify(automatic()));
  const options = { snapshotPath, configPath, now, retrieve: mockRetrieve };
  await check('dry-run proposes changes without writing snapshot, lock or temporary files', async () => { const before = (await stat(snapshotPath)).mtimeMs; const out = await runUpdate(options); assert.equal(out.changed, true); assert.equal(out.wrote, false); assert.equal(await readFile(snapshotPath, 'utf8'), original); assert.equal((await stat(snapshotPath)).mtimeMs, before); assert.deepEqual((await readdir(temp)).sort(), ['config.json', 'snapshot.json']); });
  await check('Apply writes only a validated changed snapshot in an isolated test directory', async () => { const out = await runUpdate({ ...options, mode: 'apply' }); assert.equal(out.wrote, true); const saved = JSON.parse(await readFile(snapshotPath, 'utf8')); assert.equal(saved.indicators[0].currentValue, 6); assert.deepEqual(saved.indicators[2], snapshot.indicators[2]); });
  await check('unchanged Apply does not replace snapshot or advance verification time', async () => { const bytes = await readFile(snapshotPath, 'utf8'), before = (await stat(snapshotPath)).mtimeMs; const out = await runUpdate({ ...options, mode: 'apply' }); assert.equal(out.wrote, false); assert.equal(await readFile(snapshotPath, 'utf8'), bytes); assert.equal((await stat(snapshotPath)).mtimeMs, before); });
  await check('atomic write detects edits made during retrieval', async () => { const before = await readFile(snapshotPath, 'utf8'); await writeFile(snapshotPath, `${before} `); await assert.rejects(atomicWrite(snapshotPath, before, snapshot)); assert.equal(await readFile(snapshotPath, 'utf8'), `${before} `); });
  await check('Apply lock prevents overlapping writers without deleting another process lock', async () => { await writeFile(`${snapshotPath}.lock`, 'test-owned'); await assert.rejects(runUpdate({ ...options, mode: 'apply' })); assert.equal(await readFile(`${snapshotPath}.lock`, 'utf8'), 'test-owned'); });
  await check('real CLI defaults to dry-run and reports an operational attempt timestamp', async () => {
    await writeFile(configPath, JSON.stringify(manualConfig()));
    const before = await readFile(snapshotPath, 'utf8');
    const run = spawnSync(process.execPath, ['scripts/economy/update-snapshot.mjs', '--snapshot', snapshotPath, '--config', configPath], { encoding: 'utf8', timeout: 15000 });
    assert.equal(run.status, 0, run.stderr); const output = JSON.parse(run.stdout);
    assert.equal(output.mode, 'dry-run'); assert.equal(output.wrote, false); assert.ok(Number.isFinite(Date.parse(output.attemptedAt)));
    assert.ok(output.results.every(r => r.result === 'MANUAL')); assert.equal(await readFile(snapshotPath, 'utf8'), before);
  });
  await check('CLI rejects conflicting modes before any write', async () => {
    const before = await readFile(snapshotPath, 'utf8');
    const run = spawnSync(process.execPath, ['scripts/economy/update-snapshot.mjs', '--snapshot', snapshotPath, '--config', configPath, '--apply', '--dry-run'], { encoding: 'utf8', timeout: 15000 });
    assert.equal(run.status, 1); assert.equal(await readFile(snapshotPath, 'utf8'), before);
  });
} finally {
  // Only this freshly-created, OS-temp test directory is removed; never a computed repository path.
  assert.ok(temp.startsWith(join(tmpdir(), 'tegar-economy-test-')));
  await rm(temp, { recursive: true });
}
await check('offline suite made zero real network requests', () => assert.equal(unexpectedRequests, 0));
console.log(`${checks} economic pipeline checks passed. Offline fixtures; no production Apply, schedule or deployment.`);
