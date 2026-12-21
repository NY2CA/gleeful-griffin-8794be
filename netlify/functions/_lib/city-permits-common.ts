/**
 * Shared helpers for city permit adapters (Wave 17.18 batch)
 *
 * Each city adapter now exports:
 *   fetchPermitsByZip(): Promise<Map<string, CityPermitAggregate>>
 *   SOURCE: string
 *
 * They share the same multifamily/exclude keyword lists, unit-column
 * detection, and dataset-probing pattern. Add a new city by writing
 * ~30 lines in its own file.
 */

import { querySocrata } from './socrata-api';

export interface CityPermitAggregate {
  permits: number;
  units: number | null;
  breakdown: Record<string, number>;
}

export interface CityRow {
  [key: string]: string | undefined;
}

export const MULTIFAMILY_KEYWORDS = [
  'multifamily',
  'multi-family',
  'multi family',
  'apartment',
  'condo',
  'duplex',
  'triplex',
  'quadplex',
  'fourplex',
  'townhouse',
  'townhome',
  'two family',
  'two-family',
  'three family',
  'three-family',
  'four family',
  'four-family',
  'five or more',
  '5 or more',
  '5+',
  'dwelling units',
  'residential building permit',
  'mid-rise',
  'high-rise residential',
  'r-103',
  'r103',
  'r-104',
  'r104',
  'r-105',
  'r105',
  'r-106',
  'r106',
  'r-107',
  'r107',
];

export const EXCLUDE_KEYWORDS = [
  'single family',
  'single-family',
  'sfr',
  'industrial',
  'warehouse',
  'office building',
  'retail',
  'alteration',
  'addition only',
  'repair',
  'remodel',
];

export function extractUnitCount(row: CityRow): number | null {
  for (const [key, val] of Object.entries(row)) {
    const k = key.toLowerCase();
    if (!k.includes('unit')) continue;
    if (k.includes('existing')) continue;
    if (val == null || val === '') continue;
    const n = parseFloat(String(val));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

export function extractZip(row: CityRow, candidates: string[]): string {
  for (const name of candidates) {
    const v = row[name];
    if (!v) continue;
    const s = String(v).trim().slice(0, 5);
    if (/^\d{5}$/.test(s)) return s;
  }
  return '';
}

export interface DatasetAttempt {
  host: string;
  id: string;
  date: string;
}

/**
 * Probe each (dataset, date-column) combination until one returns
 * non-empty rows. Reports which one worked, returns the full result
 * set.
 */
export async function probeDatasets(
  attempts: DatasetAttempt[],
  isoDate: string
): Promise<{ rows: CityRow[]; working: DatasetAttempt; attemptLog: string[] }> {
  const attemptLog: string[] = [];
  for (const a of attempts) {
    try {
      const probe = await querySocrata<CityRow>({
        host: a.host,
        dataset: a.id,
        where: `${a.date} >= '${isoDate}'`,
        limit: 500,
      });
      if (probe.length > 0) {
        // pull full set
        const full = await querySocrata<CityRow>({
          host: a.host,
          dataset: a.id,
          where: `${a.date} >= '${isoDate}'`,
          limit: 10000,
        });
        return { rows: full, working: a, attemptLog };
      }
      attemptLog.push(`${a.host}/${a.id}/${a.date}: 0 rows`);
    } catch (err) {
      attemptLog.push(
        `${a.host}/${a.id}/${a.date}: ${
          err instanceof Error ? err.message.slice(0, 80) : 'error'
        }`
      );
    }
  }
  return { rows: [], working: { host: '', id: '', date: '' }, attemptLog };
}

/**
 * Standard aggregation: take fetched rows + zip-column candidates,
 * apply inclusion/exclusion keywords, return the ZIP → aggregate map.
 */
export function aggregateByZip(
  rows: CityRow[],
  zipCandidates: string[],
  descriptorKeys: string[]
): { byZip: Map<string, CityPermitAggregate>; stats: Record<string, number> } {
  let droppedNoZip = 0;
  let droppedNoDescriptor = 0;
  let droppedExcluded = 0;
  let droppedNotMultifamily = 0;
  let matched = 0;

  const byZip = new Map<string, CityPermitAggregate>();
  for (const row of rows) {
    const zip = extractZip(row, zipCandidates);
    if (!zip) { droppedNoZip += 1; continue; }

    const descriptor = descriptorKeys
      .map((k) => row[k] || '')
      .join(' ')
      .toLowerCase();
    if (!descriptor.trim()) { droppedNoDescriptor += 1; continue; }

    if (EXCLUDE_KEYWORDS.some((k) => descriptor.includes(k))) {
      droppedExcluded += 1;
      continue;
    }
    if (!MULTIFAMILY_KEYWORDS.some((k) => descriptor.includes(k))) {
      droppedNotMultifamily += 1;
      continue;
    }

    matched += 1;
    const units = extractUnitCount(row);
    const existing = byZip.get(zip) ?? { permits: 0, units: 0, breakdown: {} };
    existing.permits += 1;
    existing.units = (existing.units ?? 0) + (units ?? 0);
    const classLabel = String(row[descriptorKeys[0]] || 'Unknown').trim();
    existing.breakdown[classLabel] = (existing.breakdown[classLabel] ?? 0) + 1;
    byZip.set(zip, existing);
  }

  for (const [, agg] of byZip) {
    if (agg.units === 0) agg.units = null;
  }

  return {
    byZip,
    stats: {
      totalRows: rows.length,
      droppedNoZip,
      droppedNoDescriptor,
      droppedExcluded,
      droppedNotMultifamily,
      matched,
    },
  };
}
