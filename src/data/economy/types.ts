export type EconomicIndicatorId = 'bi-rate' | 'jisdor' | 'inflation-yoy' | 'consumer-confidence';
export type EconomicUnit = 'percent' | 'idr-per-usd' | 'index-points';
export type EconomicStatus = 'verified' | 'manually_verified' | 'stale' | 'unavailable';

// Month observations deliberately have no invented day or publication date.
export interface EconomicPeriod {
  kind: 'date' | 'month';
  iso: string;
}

export interface EconomicIndicator {
  id: EconomicIndicatorId;
  title: string;
  currentValue: number | null;
  previousValue: number | null;
  unit: EconomicUnit;
  observationPeriod: EconomicPeriod;
  comparisonPeriod: EconomicPeriod;
  comparisonContext?: string;
  sourceName: string;
  sourceUrl: string;
  checkedAt: string;
  status: EconomicStatus;
  sourceNote?: string;
}

// The persisted record is itself the last-known-good pair, not a second value store.
export interface EconomicRecord extends Omit<EconomicIndicator, 'status'> {
  precision: number;
  sourceIdentity: string;
  retrievedAt: string | null;
  publishedAt: string | null;
  updateMode: 'automatic' | 'manual';
  verificationStatus: 'verified' | 'manually_verified' | 'unavailable';
  freshnessStatus: 'fresh' | 'stale' | 'unknown';
  provenance: { method: string; retrievalUrl?: string; sha256?: string; reason?: string };
}
