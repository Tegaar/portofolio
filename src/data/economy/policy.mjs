// Shared, dependency-free contract. No retrieval code or credentials reach Astro pages.
export const definitions = {
  'bi-rate': { title: 'BI-Rate', identity: 'bi:policy:bi-rate', unit: 'percent', precision: 2, range: [0, 50], maxJump: 5, kind: 'date' },
  jisdor: { title: 'USD/IDR JISDOR', identity: 'bi:fx:jisdor-usd-idr', unit: 'idr-per-usd', precision: 0, range: [1000, 100000], maxJump: 5000, kind: 'date' },
  'inflation-yoy': { title: 'Indonesian Inflation YoY', identity: 'bps:cpi:headline-national-yoy', unit: 'percent', precision: 2, range: [-50, 100], maxJump: 20, kind: 'month' },
  'consumer-confidence': { title: 'Consumer Confidence Index (IKK)', identity: 'bi:consumer-survey:ikk-headline', unit: 'index-points', precision: 1, range: [0, 200], maxJump: 50, kind: 'month' },
};
export const indicatorIds = Object.keys(definitions);

export class ValidationError extends Error {
  constructor(message) { super(message); this.name = 'ValidationError'; }
}
export function requireValid(condition, message) {
  if (!condition) throw new ValidationError(message);
}
export function jakartaDay(now = new Date()) {
  requireValid(Number.isFinite(now.getTime()), 'Invalid clock');
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function validPeriod(period) {
  if (!period || !['date', 'month'].includes(period.kind) || typeof period.iso !== 'string') return false;
  if (!(period.kind === 'date' ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}$/).test(period.iso)) return false;
  const iso = period.kind === 'month' ? `${period.iso}-01` : period.iso;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso;
}
export function previousMonth(iso) {
  const date = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}
export function officialUrl(value, id, { legacy = false } = {}) {
  let url;
  try { url = new URL(value); } catch { throw new ValidationError('Invalid official source URL'); }
  const hosts = id === 'inflation-yoy' && !legacy ? ['www.bps.go.id', 'bps.go.id'] : ['www.bi.go.id'];
  requireValid(url.protocol === 'https:' && hosts.includes(url.hostname) && !url.username && !url.password && !url.port, 'Unexpected official source origin');
  requireValid(!/\/key\/|[?&](?:key|token)=/i.test(url.href), 'Credential-bearing source URL is forbidden');
  requireValid(id === 'inflation-yoy' && !legacy
    ? /^\/(?:id\/(?:pressrelease|statistics-table)|assets\/statistics-table)\//i.test(url.pathname)
    : /^\/id\/(?:statistik|publikasi)\//i.test(url.pathname), 'A specific official publication/table URL is required');
  return url.href;
}
export function validateIndicator(record, now = new Date(), { allowLegacy = false } = {}) {
  const def = definitions[record?.id];
  requireValid(def, 'Unknown indicator');
  const legacy = allowLegacy && record.provenance?.method === 'legacy-manual';
  requireValid(record.title === def.title && record.sourceIdentity === def.identity, 'Indicator identity mismatch');
  requireValid(record.unit === def.unit && record.precision === def.precision, 'Indicator unit/precision mismatch');
  requireValid(['manual', 'automatic'].includes(record.updateMode), 'Invalid update mode');
  requireValid(['verified', 'manually_verified', 'unavailable'].includes(record.verificationStatus), 'Invalid verification status');
  requireValid(['fresh', 'stale', 'unknown'].includes(record.freshnessStatus), 'Invalid freshness status');
  requireValid(record.sourceName === (record.id === 'inflation-yoy' ? 'Statistics Indonesia (BPS)' : 'Bank Indonesia'), 'Source attribution mismatch');
  officialUrl(record.sourceUrl, record.id, { legacy });
  if (record.verificationStatus === 'unavailable') {
    requireValid(record.currentValue === null && record.previousValue === null, 'Unavailable record must not contain observations');
    return record;
  }
  for (const field of ['currentValue', 'previousValue']) {
    const value = record[field];
    requireValid(typeof value === 'number' && Number.isFinite(value) && value >= def.range[0] && value <= def.range[1], `Invalid ${field}`);
    requireValid(Math.abs(value * 10 ** def.precision - Math.round(value * 10 ** def.precision)) < 1e-6, 'Unexpected published precision');
  }
  requireValid(Math.abs(record.currentValue - record.previousValue) <= def.maxJump, 'Suspicious observation change; manual review required');
  const current = record.observationPeriod, previous = record.comparisonPeriod;
  requireValid(validPeriod(current) && validPeriod(previous), 'Invalid observation/comparison period');
  requireValid(current.kind === def.kind && (previous.kind === def.kind || (legacy && record.id === 'bi-rate' && previous.kind === 'month')), 'Unexpected observation frequency');
  requireValid(previous.iso < current.iso && current.iso <= jakartaDay(now), 'Invalid chronological ordering or future observation');
  if (def.kind === 'month') {
    requireValid(previous.iso === previousMonth(current.iso), 'Comparison must be the preceding month');
    requireValid(current.iso < jakartaDay(now).slice(0, 7), 'Monthly observation must be a completed reporting month');
  }
  if (record.id === 'bi-rate') requireValid((Date.parse(current.iso) - Date.parse(previous.kind === 'month' ? `${previous.iso}-01` : previous.iso)) / 86400000 <= 62, 'Policy decision gap requires review');
  if (record.id === 'jisdor') {
    for (const period of [current, previous]) requireValid(![0, 6].includes(new Date(`${period.iso}T00:00:00Z`).getUTCDay()), 'JISDOR weekend observation');
    requireValid((Date.parse(current.iso) - Date.parse(previous.iso)) / 86400000 <= 21, 'JISDOR observation gap requires review');
  }
  requireValid(validPeriod({ kind: 'date', iso: record.checkedAt }) && record.checkedAt >= current.iso && record.checkedAt <= jakartaDay(now), 'Invalid verification date');
  if (def.kind === 'month') requireValid(record.checkedAt.slice(0, 7) > current.iso, 'Monthly observation verified before reporting month completed');
  if (record.publishedAt !== null && record.publishedAt !== undefined) {
    requireValid(validPeriod({ kind: 'date', iso: record.publishedAt }) && record.publishedAt >= current.iso && record.publishedAt <= jakartaDay(now), 'Invalid publication date');
  }
  if (record.retrievedAt !== null && record.retrievedAt !== undefined) {
    const date = new Date(record.retrievedAt);
    requireValid(Number.isFinite(date.getTime()) && date <= now && jakartaDay(date) >= record.checkedAt, 'Invalid retrieval timestamp');
  }
  return record;
}

export function validateConfig(config) {
  requireValid(config?.schemaVersion === 1 && config.indicators && config.holidays, 'Invalid pipeline configuration');
  requireValid(Array.isArray(config.holidays) && config.holidays.every(iso => validPeriod({ kind: 'date', iso })), 'Invalid holiday calendar');
  requireValid(Object.keys(config.indicators).length === indicatorIds.length, 'Configuration must contain exactly four indicators');
  for (const id of indicatorIds) {
    const policy = config.indicators[id];
    requireValid(policy && ['manual', 'automatic'].includes(policy.mode) && (policy.override === null || typeof policy.override === 'object'), `Invalid mode/override: ${id}`);
    const f = policy.freshness;
    requireValid(f && (id === 'bi-rate' ? Number.isInteger(f.maxCalendarDays) && f.maxCalendarDays >= 28 && f.maxCalendarDays <= 90 && (f.expectedReleaseOn === null || validPeriod({ kind: 'date', iso: f.expectedReleaseOn }))
      : id === 'jisdor' ? Number.isInteger(f.allowedMissingBusinessDays) && f.allowedMissingBusinessDays >= 0 && f.allowedMissingBusinessDays <= 5 && /^\d{2}:\d{2}$/.test(f.publicationCutoff) && +f.publicationCutoff.slice(0, 2) <= 23 && +f.publicationCutoff.slice(3) <= 59
      : Number.isInteger(f.releaseByDay) && f.releaseByDay >= 1 && f.releaseByDay <= 28), `Invalid freshness policy: ${id}`);
  }
  return config;
}

export function assessFreshness(record, config, now = new Date()) {
  if (record.verificationStatus === 'unavailable') return 'unknown';
  const today = jakartaDay(now), policy = config.indicators[record.id].freshness;
  if (record.id === 'bi-rate') {
    if (policy.expectedReleaseOn && today > policy.expectedReleaseOn && record.observationPeriod.iso < policy.expectedReleaseOn) return 'stale';
    return (Date.parse(today) - Date.parse(record.observationPeriod.iso)) / 86400000 > policy.maxCalendarDays ? 'stale' : 'fresh';
  }
  if (record.id === 'jisdor') {
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
    let missed = 0;
    for (let day = new Date(`${record.observationPeriod.iso}T00:00:00Z`); day.toISOString().slice(0, 10) < today;) {
      day.setUTCDate(day.getUTCDate() + 1);
      const iso = day.toISOString().slice(0, 10);
      if (![0, 6].includes(day.getUTCDay()) && !config.holidays.includes(iso) && (iso !== today || clock >= policy.publicationCutoff)) missed++;
    }
    return missed > policy.allowedMissingBusinessDays ? 'stale' : 'fresh';
  }
  const expected = Number(today.slice(-2)) > policy.releaseByDay ? previousMonth(today) : previousMonth(previousMonth(today));
  return record.observationPeriod.iso < expected ? 'stale' : 'fresh';
}
