/**
 * Austin permits adapter (Wave 17.18 rev fix)
 *
 * Simplified query: pull trailing 12 months of NEW residential permits,
 * filter to multifamily in code. More resilient to field-naming
 * variations in Austin's dataset.
 */

import { querySocrata } from './socrata-api';

interface AustinPermitRow {
  issue_date?: string;
  work_class?: string;
  permit_class?: string;
  permit_type_desc?: string;
  original_zip?: string;
  total_new_units?: string;
  total_new_residential_units?: string;
}

const MULTIFAMILY_KEYWORDS = [
  'multifamily',
  'multi-family',
  'apartment',
  'condo',
  'r-3',
  'r3',
  'residential building',
];

export async function fetchAustinPermitsByZip(): Promise<Map<string, number>> {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const isoDate = oneYearAgo.toISOString().slice(0, 10);

  // Broader query — only filter by date + new construction, then narrow
  // to multifamily in code. More resilient to Austin field changes.
  const rows = await querySocrata<AustinPermitRow>({
    host: 'data.austintexas.gov',
    dataset: '3syk-w9eu',
    select:
      'issue_date, work_class, permit_class, permit_type_desc, original_zip, total_new_units, total_new_residential_units',
    where: `issue_date >= '${isoDate}' AND upper(work_class) LIKE '%NEW%'`,
    limit: 10000,
  });

  const byZip = new Map<string, number>();
  for (const row of rows) {
    const zip = (row.original_zip || '').trim();
    if (!/^\d{5}$/.test(zip)) continue;

    // Match multifamily by any permit descriptor
    const descriptor = (
      (row.permit_class || '') +
      ' ' +
      (row.permit_type_desc || '')
    ).toLowerCase();
    const isMultifamily = MULTIFAMILY_KEYWORDS.some((k) => descriptor.includes(k));
    if (!isMultifamily) continue;

    const units = parseFloat(
      row.total_new_residential_units || row.total_new_units || '0'
    );
    if (!Number.isFinite(units) || units <= 0) continue;

    byZip.set(zip, (byZip.get(zip) ?? 0) + units);
  }

  return byZip;
}

export const AUSTIN_SOURCE =
  'City of Austin Open Data · Issued Construction Permits (trailing 12mo, new multifamily)';
