/**
 * Austin permits adapter (Wave 17.18 rev fix4)
 *
 * Returns BOTH permit count and unit count per ZIP by detecting the
 * unit column dynamically. Fetches select=* so all columns come back,
 * then inspects each row for the first numeric field whose name
 * contains "unit" (case-insensitive) with a positive value.
 */

import { querySocrata } from './socrata-api';

interface AustinPermitRow {
  [key: string]: string | undefined;
  issue_date?: string;
  work_class?: string;
  permit_class?: string;
  original_zip?: string;
}

export interface CityPermitAggregate {
  permits: number;
  units: number | null;
}

const MULTIFAMILY_KEYWORDS = [
  'multifamily',
  'multi-family',
  'multi family',
  'apartment',
  'condo',
  'r-3',
  'r3',
  'residential building permit',
];

/**
 * Pull first numeric value from any column whose name mentions "unit"
 * but excludes "existing" (we want NEW units only).
 */
function extractUnitCount(row: AustinPermitRow): number | null {
  for (const [key, val] of Object.entries(row)) {
    const k = key.toLowerCase();
    if (!k.includes('unit')) continue;
    if (k.includes('existing')) continue; // skip existing-unit counts
    if (val == null || val === '') continue;
    const n = parseFloat(String(val));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

export async function fetchAustinPermitsByZip(): Promise<
  Map<string, CityPermitAggregate>
> {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const isoDate = oneYearAgo.toISOString().slice(0, 10);

  const rows = await querySocrata<AustinPermitRow>({
    host: 'data.austintexas.gov',
    dataset: '3syk-w9eu',
    // select=* — pull every column so we can detect the unit field
    where: `issue_date >= '${isoDate}' AND upper(work_class) LIKE '%NEW%'`,
    limit: 10000,
  });

  const byZip = new Map<string, CityPermitAggregate>();
  for (const row of rows) {
    const zip = (row.original_zip || '').trim();
    if (!/^\d{5}$/.test(zip)) continue;

    const descriptor = (row.permit_class || '').toLowerCase();
    const isMultifamily = MULTIFAMILY_KEYWORDS.some((k) =>
      descriptor.includes(k)
    );
    if (!isMultifamily) continue;

    const units = extractUnitCount(row);
    const existing = byZip.get(zip) ?? { permits: 0, units: 0 };
    existing.permits += 1;
    existing.units = (existing.units ?? 0) + (units ?? 0);
    byZip.set(zip, existing);
  }

  // If units ended up all zero (no unit-ish column found), set units to null
  // so the UI knows we only have permit counts.
  for (const [zip, agg] of byZip) {
    if (agg.units === 0) agg.units = null;
  }

  return byZip;
}

export const AUSTIN_SOURCE =
  'City of Austin Open Data \u00b7 Issued Construction Permits (trailing 12mo, multifamily)';
