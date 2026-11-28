import snapshot from './snapshot.json';
import config from './config.json';
import { assessFreshness, validateConfig, validateIndicator, requireValid, indicatorIds } from './policy.mjs';
import type { EconomicIndicator, EconomicRecord } from './types';

// JSON is the only production observation store. This module never fetches or writes.
// Freshness is evaluated when Astro builds; stopped jobs cannot change deployed HTML.
validateConfig(config);
requireValid(snapshot.schemaVersion === 1 && JSON.stringify(snapshot.indicators.map((record) => record.id)) === JSON.stringify(indicatorIds), 'Invalid snapshot envelope/order');
const now = new Date();
export const economicSnapshot: readonly EconomicIndicator[] = snapshot.indicators.map((entry) => {
  validateIndicator(entry, now, { allowLegacy: true });
  const record = entry as EconomicRecord;
  const freshnessStatus = assessFreshness(record, config, now);
  return { ...record, freshnessStatus, status: record.verificationStatus === 'unavailable' ? 'unavailable'
    : freshnessStatus === 'stale' ? 'stale' : record.verificationStatus };
});
