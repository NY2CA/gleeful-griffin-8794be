/**
 * Austin permits adapter (Wave 17.18 rev fix7)
 *
 * Broader multifamily filter + class breakdown. Pulls new-construction
 * residential permits where the class contains ANY multifamily indicator
 * (multifamily, apartment, condo, duplex, triplex, townhouse, 2-family,
 * 3-family, 4-family, 5+, R-3/R-4, residential).
 *
 * Returns per ZIP: total count, total units detected, and a breakdown
 * map of permit_class → count so students see exactly what's in the mix.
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
  breakdown: Record<string, number>;
}

/**
 * Keywords that indicate multifamily or missing-middle inventory.
 * Permissive on purpose; the breakdown field shows students what
 * actually matched.
 */
const MULTIFAMILY_KEYWORDS = [
  // explicit multifamily names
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
  // "N-family" variants (Austin uses this phrasing)
  '2-family',
  '3-family',
  '4-family',
  'two family',
  'two-family',
  'three family',
  'three-family',
  'four family',
  'four-family',
  'five family',
  'five-family',
  // "N or more" unit phrasing
  '5 or more',
  'five or more',
  '3 or 4',
  'three or four',
  '5+',
  // Austin permit codes R-103 through R-107 (multifamily)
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
  // Less specific R codes (still residential)
  'r-3',
  'r3',
  'r-4',
  'r4',
  'r-5',
  'r5',
  // generic residential building permit
  'residential building permit',
  // common multifamily use words
  'dwelling units',
  'housing units',
];

/**
 * Explicitly EXCLUDE single-family and non-residential.
 */
const EXCLUDE_KEYWORDS = [
  'single family',
  'single-family',
  'sfr',
  'industrial',
  'warehouse',
  'office building',  // tightened: 'office' alone could exclude mixed-use
  'retail',
  // Note: 'commercial building' removed in fix8. Austin files some large
  // multifamily under Commercial permit_class; we let keyword matching
  // decide. Pure commercial projects (office/retail/industrial) still
  // excluded above.
];

function extractUnitCount(row: AustinPermitRow): number | null {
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

export async function fetchAustinPermitsByZip(): Promise<
  Map<string, CityPermitAggregate>
> {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const isoDate = oneYearAgo.toISOString().slice(0, 10);

  const rows = await querySocrata<AustinPermitRow>({
    host: 'data.austintexas.gov',
    dataset: '3syk-w9eu',
    where: `issue_date >= '${isoDate}' AND upper(work_class) LIKE '%NEW%'`,
    limit: 10000,
  });

  const byZip = new Map<string, CityPermitAggregate>();
  for (const row of rows) {
    const zip = (row.original_zip || '').trim();
    if (!/^\d{5}$/.test(zip)) continue;

    const permitClass = (row.permit_class || '').toLowerCase().trim();
    if (!permitClass) continue;

    // Exclude single-family and non-residential outright
    const isExcluded = EXCLUDE_KEYWORDS.some((k) => permitClass.includes(k));
    if (isExcluded) continue;

    // Match multifamily indicators (permissive)
    const isMultifamily = MULTIFAMILY_KEYWORDS.some((k) =>
      permitClass.includes(k)
    );
    if (!isMultifamily) continue;

    const units = extractUnitCount(row);
    const existing = byZip.get(zip) ?? {
      permits: 0,
      units: 0,
      breakdown: {},
    };
    existing.permits += 1;
    existing.units = (existing.units ?? 0) + (units ?? 0);
    // Capture the original casing for breakdown
    const classLabel = (row.permit_class || 'Unknown').trim();
    existing.breakdown[classLabel] =
      (existing.breakdown[classLabel] ?? 0) + 1;
    byZip.set(zip, existing);
  }

  for (const [, agg] of byZip) {
    if (agg.units === 0) agg.units = null;
  }

  return byZip;
}

export const AUSTIN_SOURCE =
  'City of Austin Open Data \u00b7 Issued Construction Permits (trailing 12mo, multifamily & missing-middle)';
