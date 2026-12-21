/**
 * Census Building Permits Survey (BPS) API client (Wave 17.18)
 *
 * Pulls monthly permit counts by CBSA (Metropolitan Statistical Area).
 * We focus on multifamily (5+ unit structures), which is what Mastery
 * students underwrite. Aggregates to a trailing 12-month total.
 *
 * API docs: https://www.census.gov/econ/currentdata/
 *           https://www.census.gov/data/developers/data-sets/economic-indicators.html
 *
 * Data lag: BPS is published monthly with a ~2-month lag. Latest usually
 * covers [current month − 2]. We pull the 12 most recent published months.
 */

const CENSUS_BASE = 'https://api.census.gov/data/timeseries/eits/bps';
const DATASET_BUILDING_PERMITS = 'bps';

function readKey(): string {
  const k = process.env.CENSUS_API_KEY;
  if (!k) throw new Error('CENSUS_API_KEY is not set');
  return k;
}

/**
 * BPS category codes for permits.
 * SPRHU5 = structures with 5+ units (multifamily focus for Mastery)
 * SPRHU34 = 3-4 unit structures
 * SPRHU2 = 2-unit (duplex)
 * SPRHU1 = 1-unit (single family)
 * We use SPRHU5 — the pure multifamily cut.
 */
const MULTIFAMILY_CATEGORY = 'SPRHU5';

/**
 * BPS data types:
 * TOTAL = total permits (all units)
 * SINGLES = single-unit permits
 * UNITS = unit count in permits (what we want for multifamily)
 */
const UNITS_DATA_TYPE = 'UNITS';

/**
 * Fetch trailing 12-month multifamily permit counts for ALL CBSAs.
 * Returns a map of CBSA code → total 5+ unit permits.
 *
 * BPS reports many fields; we extract only what we need.
 */
export async function fetchBpsForAllCbsas(): Promise<Map<string, number>> {
  const key = readKey();

  // BPS time-series API: get last 12 months of data for all MSAs
  // Format: time range as "from+2024-10+to+2025-09" for last 12 months
  const now = new Date();
  // Account for ~2-month publishing lag
  const latestMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const from = new Date(latestMonth.getFullYear() - 1, latestMonth.getMonth() + 1, 1);
  const to = latestMonth;

  const timeRange = `from+${isoMonth(from)}+to+${isoMonth(to)}`;

  const url = `${CENSUS_BASE}?get=cell_value,geo_id&category_code=${MULTIFAMILY_CATEGORY}&data_type_code=${UNITS_DATA_TYPE}&for=metropolitan%20statistical%20area/metropolitan%20division:*&time=${timeRange}&key=${key}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Census BPS API error: ${res.status} ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || data.length < 2) {
    return new Map();
  }

  const headers = data[0] as string[];
  const valueIdx = headers.indexOf('cell_value');
  const cbsaIdx = headers.indexOf(
    'metropolitan statistical area/metropolitan division'
  );

  if (valueIdx < 0 || cbsaIdx < 0) {
    throw new Error('Census BPS response missing expected columns');
  }

  // Sum values across all months for each CBSA
  const totals = new Map<string, number>();
  for (let i = 1; i < data.length; i++) {
    const row = data[i] as string[];
    const raw = row[valueIdx];
    const cbsa = row[cbsaIdx];
    if (!cbsa) continue;
    const n = parseFloat(String(raw));
    if (!Number.isFinite(n)) continue;
    totals.set(cbsa, (totals.get(cbsa) ?? 0) + n);
  }

  return totals;
}

function isoMonth(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}
