/**
 * Austin permits adapter (Wave 17.18 revised)
 *
 * Dataset: Issued Construction Permits
 * Portal: data.austintexas.gov
 * Dataset ID: 3syk-w9eu
 *
 * Filters:
 *   • Trailing 12 months from today
 *   • Work class contains "New" (new construction, not alterations)
 *   • Permit class matches multifamily keywords (Multifamily, Apartment,
 *     Condo, R-3+ residential construction)
 *
 * Returns: Map of ZIP → total new multifamily units permitted (trailing 12mo)
 */

import { querySocrata } from './socrata-api';

interface AustinPermitRow {
  issue_date?: string;
  work_class?: string;
  permit_class?: string;
  permit_class_mapped?: string;
  original_zip?: string;
  total_new_residential_units?: string;
  total_new_units?: string;
}

export async function fetchAustinPermitsByZip(): Promise<Map<string, number>> {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const isoDate = oneYearAgo.toISOString().slice(0, 10);

  const rows = await querySocrata<AustinPermitRow>({
    host: 'data.austintexas.gov',
    dataset: '3syk-w9eu',
    select:
      'issue_date, work_class, permit_class, permit_class_mapped, original_zip, total_new_residential_units',
    where:
      `issue_date >= '${isoDate}' AND ` +
      // New construction only
      `(upper(work_class) LIKE '%NEW%') AND ` +
      // Residential / multifamily classes
      `(upper(permit_class_mapped) LIKE '%MULTI%' OR ` +
      ` upper(permit_class_mapped) LIKE '%APARTMENT%' OR ` +
      ` upper(permit_class_mapped) LIKE '%CONDO%' OR ` +
      ` upper(permit_class) LIKE '%MULTI%' OR ` +
      ` upper(permit_class) LIKE '%APARTMENT%')`,
    limit: 10000,
  });

  const byZip = new Map<string, number>();
  for (const row of rows) {
    const zip = (row.original_zip || '').trim();
    if (!/^\d{5}$/.test(zip)) continue;

    const units = parseFloat(row.total_new_residential_units || '0');
    if (!Number.isFinite(units) || units <= 0) continue;

    byZip.set(zip, (byZip.get(zip) ?? 0) + units);
  }

  return byZip;
}

export const AUSTIN_SOURCE =
  'City of Austin Open Data · Issued Construction Permits (trailing 12mo, new multifamily)';
