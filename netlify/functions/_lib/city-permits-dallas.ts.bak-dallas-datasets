/**
 * Dallas permits adapter (Wave 17.18 Dallas)
 *
 * Dataset: Building Inspection Permits
 * Portal: www.dallasopendata.com
 * Dataset ID: e7gq-4sah
 *
 * Same Socrata pattern as Austin. Pulls new-construction permits
 * trailing 12mo, filters to multifamily/missing-middle via class and
 * description keywords, extracts unit counts via smart detection.
 */

import { querySocrata } from './socrata-api';

interface DallasPermitRow {
  [key: string]: string | undefined;
  issued_date?: string;
  permit_type?: string;
  work_description?: string;
  permit_status?: string;
  permit_address_zip_code?: string;
  zip_code?: string;
  mailing_zip_code?: string;
}

export interface CityPermitAggregate {
  permits: number;
  units: number | null;
  breakdown: Record<string, number>;
}

const MULTIFAMILY_KEYWORDS = [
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
  'residential building',
  'dwelling units',
  'mid-rise',
  'mid rise',
  'high-rise residential',
  'high rise residential',
];

const EXCLUDE_KEYWORDS = [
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

function pickZip(row: DallasPermitRow): string {
  // Try multiple possible ZIP column names
  return (
    row.permit_address_zip_code ||
    row.zip_code ||
    row.mailing_zip_code ||
    ''
  ).toString().trim().slice(0, 5);
}

function extractUnitCount(row: DallasPermitRow): number | null {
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

export async function fetchDallasPermitsByZip(): Promise<
  Map<string, CityPermitAggregate>
> {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const isoDate = oneYearAgo.toISOString().slice(0, 10);

  // Dallas uses `issued_date` according to the documented schema. If
  // that fails, we retry with `issue_date`.
  const tryQueries = [
    `issued_date >= '${isoDate}'`,
    `issue_date >= '${isoDate}'`,
  ];

  let rows: DallasPermitRow[] = [];
  let lastErr: Error | null = null;
  for (const where of tryQueries) {
    try {
      rows = await querySocrata<DallasPermitRow>({
        host: 'www.dallasopendata.com',
        dataset: 'e7gq-4sah',
        where,
        limit: 10000,
      });
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }
  if (lastErr) {
    throw new Error(
      `Dallas query failed (tried ${tryQueries.length} date column variants): ${lastErr.message}`
    );
  }

  // Diagnostic counters for investigating 0-match results
  let totalRows = rows.length;
  let droppedNoZip = 0;
  let droppedNoDescriptor = 0;
  let droppedExcluded = 0;
  let droppedNotMultifamily = 0;
  let matched = 0;

  const byZip = new Map<string, CityPermitAggregate>();
  for (const row of rows) {
    const zip = pickZip(row);
    if (!/^\d{5}$/.test(zip)) { droppedNoZip += 1; continue; }

    const descriptor = (
      (row.permit_type || '') +
      ' ' +
      (row.work_description || '')
    ).toLowerCase();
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
    const existing = byZip.get(zip) ?? {
      permits: 0,
      units: 0,
      breakdown: {},
    };
    existing.permits += 1;
    existing.units = (existing.units ?? 0) + (units ?? 0);
    const classLabel = (row.permit_type || 'Unknown').trim();
    existing.breakdown[classLabel] =
      (existing.breakdown[classLabel] ?? 0) + 1;
    byZip.set(zip, existing);
  }

  for (const [, agg] of byZip) {
    if (agg.units === 0) agg.units = null;
  }

  // Throw a diagnostic info if no ZIPs matched — surfaces to refresh log
  if (byZip.size === 0) {
    throw new Error(
      `Dallas returned 0 ZIPs from ${totalRows} rows. ` +
      `Dropped: ${droppedNoZip} no-zip, ${droppedNoDescriptor} no-descriptor, ` +
      `${droppedExcluded} excluded, ${droppedNotMultifamily} not-multifamily. ` +
      `Matched: ${matched}.`
    );
  }

  return byZip;
}

export const DALLAS_SOURCE =
  'City of Dallas Open Data · Building Inspection Permits (trailing 12mo, multifamily & missing-middle)';
