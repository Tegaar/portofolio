import type { EconomicIndicator, EconomicPeriod, EconomicUnit } from '../data/economy/types';

const units = {
  percent: { decimals: 2, changeUnit: 'pp', spokenChangeUnit: 'percentage points', label: 'Percent' },
  'idr-per-usd': { decimals: 0, changeUnit: 'IDR', spokenChangeUnit: 'Rupiah', label: 'Rupiah per USD' },
  'index-points': { decimals: 1, changeUnit: 'pts', spokenChangeUnit: 'index points', label: 'Index points' },
} as const;

function periodDate(period: EconomicPeriod): Date | null {
  const pattern = period.kind === 'month' ? /^\d{4}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(period.iso)) return null;
  const isoDate = period.kind === 'month' ? `${period.iso}-01` : period.iso;
  const date = new Date(`${isoDate}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === isoDate ? date : null;
}

export function formatEconomicPeriod(period: EconomicPeriod): string {
  const date = periodDate(period);
  if (!date) return 'Unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    ...(period.kind === 'date' ? { day: 'numeric' as const } : {}),
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatNumber(value: number, unit: EconomicUnit): string {
  const decimals = units[unit].decimals;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatValue(value: number, unit: EconomicUnit): string {
  const number = formatNumber(value, unit);
  if (unit === 'percent') return `${number}%`;
  if (unit === 'idr-per-usd') return `Rp${number}`;
  return number;
}

export function presentEconomicIndicator(indicator: EconomicIndicator) {
  const observationDate = periodDate(indicator.observationPeriod);
  const comparisonDate = periodDate(indicator.comparisonPeriod);
  const checkedDate = periodDate({ kind: 'date', iso: indicator.checkedAt });
  const sourceUrl = URL.canParse(indicator.sourceUrl) && new URL(indicator.sourceUrl).protocol === 'https:'
    ? indicator.sourceUrl : null;
  const { currentValue, previousValue, unit } = indicator;
  const valid = indicator.status !== 'unavailable'
    && Object.hasOwn(units, unit)
    && currentValue !== null && Number.isFinite(currentValue)
    && previousValue !== null && Number.isFinite(previousValue)
    && observationDate !== null && comparisonDate !== null && checkedDate !== null
    && comparisonDate < observationDate && checkedDate >= observationDate
    && sourceUrl !== null;

  // Keep invalid/incomplete pairs out of public figures, including their deltas.
  const base = {
    sourceUrl,
    observation: formatEconomicPeriod(indicator.observationPeriod),
    comparison: `${formatEconomicPeriod(indicator.comparisonPeriod)}${indicator.comparisonContext ? ` ${indicator.comparisonContext}` : ''}`,
    checked: formatEconomicPeriod({ kind: 'date', iso: indicator.checkedAt }),
    unitLabel: units[unit]?.label ?? 'Unavailable',
    statusLabel: indicator.status === 'stale' ? 'Static snapshot · Update pending'
      : indicator.status === 'manually_verified' ? 'Manually verified static snapshot' : 'Verified static snapshot',
  };
  if (!valid) return { ...base, available: false as const, value: 'Data unavailable', previous: 'Unavailable', change: null };

  // Subtract at the indicator's published precision to avoid floating-point tails.
  const scale = 10 ** units[unit].decimals;
  const difference = (Math.round(currentValue * scale) - Math.round(previousValue * scale)) / scale;
  const direction = difference > 0 ? 'up' : difference < 0 ? 'down' : 'unchanged';
  const amount = formatNumber(Math.abs(difference), unit);
  const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
  const changeLabel = unit === 'idr-per-usd' ? `${sign}Rp${amount}` : `${sign}${amount} ${units[unit].changeUnit}`;
  const directionLabel = direction === 'up' ? 'Increase' : direction === 'down' ? 'Decrease' : 'Unchanged';

  return {
    ...base,
    available: true as const,
    value: formatValue(currentValue, unit),
    previous: formatValue(previousValue, unit),
    change: {
      value: difference,
      direction,
      label: changeLabel,
      accessibleLabel: `${directionLabel}: ${amount} ${units[unit].spokenChangeUnit} compared with ${base.comparison}`,
    },
  };
}
