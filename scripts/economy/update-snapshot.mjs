import { readFile, open, rename, unlink } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { definitions, indicatorIds, validateConfig, validateIndicator, assessFreshness, jakartaDay, requireValid } from '../../src/data/economy/policy.mjs';
import { urls, parseHistoricalTable, discoverConsumerRelease, discoverConsumerWorkbook } from './sources.mjs';
import { parseIkkWorkbook } from './ikk.mjs';
import { fetchOfficial, SourceError } from './http.mjs';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const defaultSnapshotPath = resolve(root, 'src/data/economy/snapshot.json');
export const defaultConfigPath = resolve(root, 'src/data/economy/config.json');
const hash = data => createHash('sha256').update(data).digest('hex');

export function validateSnapshot(snapshot, now = new Date()) {
  requireValid(snapshot?.schemaVersion === 1 && Array.isArray(snapshot.indicators) && snapshot.indicators.length === 4, 'Invalid snapshot envelope');
  requireValid(JSON.stringify(snapshot.indicators.map(r => r.id)) === JSON.stringify(indicatorIds), 'Snapshot order/identity mismatch');
  snapshot.indicators.forEach(record => validateIndicator(record, now, { allowLegacy: true }));
  return snapshot;
}
export async function retrieveIndicator(id, { request = fetchOfficial } = {}) {
  requireValid(id !== 'inflation-yoy', 'BPS automatic adapter is not validated; use manual mode');
  const html = await request(urls[id]);
  if (id !== 'consumer-confidence') return { ...parseHistoricalTable(html, id), sourceHash: hash(html), method: 'official-html-table' };
  const release = discoverConsumerRelease(html);
  const page = await request(release.url);
  const downloadUrl = discoverConsumerWorkbook(page, release);
  const bytes = await request(downloadUrl, { binary: true, maxBytes: 8_000_000 });
  return { ...parseIkkWorkbook(bytes, release.period), sourceUrl: release.url, retrievalUrl: downloadUrl, publishedAt: null, sourceHash: hash(bytes), method: 'official-zip-xlsx' };
}
function makeRecord(id, pair, now, mode) {
  const def = definitions[id];
  return {
    id, title: def.title, currentValue: pair.currentValue, previousValue: pair.previousValue,
    unit: def.unit, precision: def.precision, observationPeriod: pair.observationPeriod, comparisonPeriod: pair.comparisonPeriod,
    ...(id === 'bi-rate' ? { comparisonContext: 'policy decision' } : {}),
    sourceName: id === 'inflation-yoy' ? 'Statistics Indonesia (BPS)' : 'Bank Indonesia',
    sourceIdentity: def.identity, sourceUrl: pair.sourceUrl,
    checkedAt: mode === 'manual' ? pair.checkedAt : jakartaDay(now),
    retrievedAt: mode === 'manual' ? null : now.toISOString(), publishedAt: pair.publishedAt ?? null,
    updateMode: mode, verificationStatus: mode === 'manual' ? 'manually_verified' : 'verified', freshnessStatus: 'unknown',
    provenance: { method: mode === 'manual' ? 'manual-override' : pair.method, ...(pair.retrievalUrl ? { retrievalUrl: pair.retrievalUrl } : {}), ...(pair.sourceHash ? { sha256: pair.sourceHash } : {}), ...(pair.reason ? { reason: pair.reason } : {}) },
  };
}
function observationsEqual(a, b) {
  return a.currentValue === b.currentValue && a.previousValue === b.previousValue
    && JSON.stringify(a.observationPeriod) === JSON.stringify(b.observationPeriod)
    && JSON.stringify(a.comparisonPeriod) === JSON.stringify(b.comparisonPeriod);
}
function meaningfulEqual(a, b, manual) {
  return observationsEqual(a, b) && a.sourceIdentity === b.sourceIdentity && (!manual || a.sourceUrl === b.sourceUrl);
}
function validateTransition(old, next, allowRevisions) {
  if (old.verificationStatus === 'unavailable') return;
  requireValid(next.observationPeriod.iso >= old.observationPeriod.iso, 'Source regression: older observation rejected');
  const revision = next.observationPeriod.iso === old.observationPeriod.iso && !observationsEqual(old, next)
    || next.comparisonPeriod.iso === old.observationPeriod.iso && next.previousValue !== old.currentValue;
  requireValid(!revision || allowRevisions, 'Source revision requires explicit --accept-revisions or deliberate manual override');
}
export async function evaluateSnapshot(snapshot, config, { now = new Date(), retrieve = retrieveIndicator, acceptRevisions = false } = {}) {
  validateConfig(config);
  validateSnapshot(snapshot, now);
  const next = structuredClone(snapshot), results = [];
  for (const [index, old] of snapshot.indicators.entries()) {
    const id = old.id, settings = config.indicators[id];
    try {
      const manual = settings.override !== null || settings.mode === 'manual';
      if (manual && !settings.override) {
        results.push({ id, result: 'MANUAL', changed: false, freshness: assessFreshness(old, config, now) });
        continue;
      }
      const pair = manual ? settings.override : await retrieve(id);
      const record = makeRecord(id, pair, now, manual ? 'manual' : 'automatic');
      validateIndicator(record, now);
      validateTransition(old, record, acceptRevisions || manual);
      const changed = !meaningfulEqual(old, record, manual);
      record.freshnessStatus = assessFreshness(record, config, now);
      if (changed) next.indicators[index] = record;
      results.push({ id, result: manual ? 'MANUAL' : changed ? 'UPDATED' : 'UNCHANGED', changed, freshness: record.freshnessStatus,
        ...(changed ? { proposed: { currentValue: record.currentValue, previousValue: record.previousValue, observationPeriod: record.observationPeriod, comparisonPeriod: record.comparisonPeriod } } : {}) });
    } catch (error) {
      results.push({ id, result: error instanceof SourceError ? 'SOURCE_UNAVAILABLE' : 'FAILED_VALIDATION', changed: false,
        // Never echo raw HTTP URLs, credentials, response bodies, or arbitrary exception text.
        error: error instanceof SourceError ? error.code : error.name === 'ValidationError' ? error.message : 'Source/parser rejected response',
        freshness: assessFreshness(old, config, now) });
    }
  }
  return { snapshot: next, changed: results.some(r => r.changed), results };
}

export async function atomicWrite(path, originalBytes, snapshot) {
  const temp = resolve(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  let handle;
  try {
    requireValid((await readFile(path, 'utf8')) === originalBytes, 'Snapshot changed during retrieval; rerun instead of overwriting');
    handle = await open(temp, 'wx');
    await handle.writeFile(`${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
    await handle.sync(); await handle.close(); handle = undefined;
    requireValid((await readFile(path, 'utf8')) === originalBytes, 'Snapshot changed before atomic replacement');
    await rename(temp, path);
  } finally {
    await handle?.close();
    await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}
export async function runUpdate({ mode = 'dry-run', snapshotPath = defaultSnapshotPath, configPath = defaultConfigPath, now = new Date(), retrieve, acceptRevisions = false } = {}) {
  requireValid(['dry-run', 'apply'].includes(mode), 'Unknown execution mode');
  let lock;
  const lockPath = `${snapshotPath}.lock`;
  try {
    if (mode === 'apply') lock = await open(lockPath, 'wx');
    const original = await readFile(snapshotPath, 'utf8'), config = JSON.parse(await readFile(configPath, 'utf8'));
    const outcome = await evaluateSnapshot(JSON.parse(original), config, { now, retrieve, acceptRevisions });
    if (mode === 'apply' && outcome.changed) await atomicWrite(snapshotPath, original, outcome.snapshot);
    return { mode, attemptedAt: now.toISOString(), wrote: mode === 'apply' && outcome.changed, ...outcome };
  } finally {
    if (lock) { await lock.close(); await unlink(lockPath); }
  }
}
async function cli() {
  const args = process.argv.slice(2);
  requireValid(!(args.includes('--apply') && args.includes('--dry-run')), 'Choose --dry-run or --apply');
  const options = { mode: args.includes('--apply') ? 'apply' : 'dry-run', acceptRevisions: args.includes('--accept-revisions') };
  for (let i = 0; i < args.length; i++) {
    if (['--apply', '--dry-run', '--accept-revisions'].includes(args[i])) continue;
    requireValid(['--snapshot', '--config'].includes(args[i]) && args[i + 1] && !args[i + 1].startsWith('--'), 'Unknown argument or missing path');
    options[args[i] === '--snapshot' ? 'snapshotPath' : 'configPath'] = resolve(args[++i]);
  }
  const outcome = await runUpdate(options);
  console.log(JSON.stringify({ mode: outcome.mode, attemptedAt: outcome.attemptedAt, changed: outcome.changed, wrote: outcome.wrote, results: outcome.results }, null, 2));
  if (outcome.results.some(r => ['FAILED_VALIDATION', 'SOURCE_UNAVAILABLE'].includes(r.result))) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli().catch(error => {
  console.error(JSON.stringify({ result: 'FAILED_VALIDATION', error: error.name === 'ValidationError' ? error.message : 'Unable to read/write pipeline files; check configuration, file permissions, JSON and apply lock' }));
  process.exitCode = 1;
});
