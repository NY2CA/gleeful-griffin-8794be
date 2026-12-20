/**
 * Census API client (Wave 17.13)
 *
 * Reads `CENSUS_API_KEY` from env. Queries the ACS 5-year ZCTA endpoint —
 * ZIP Code Tabulation Areas, Census's ZIP approximation. ZCTAs ≈ 5-digit
 * ZIPs for nearly every residential area, so we can query by ZIP directly
 * without a tract→ZIP aggregation step.
 *
 * API docs: https://www.census.gov/data/developers/data-sets/acs-5year.html
 */

const CENSUS_BASE = 'https://api.census.gov/data';

/**
 * ACS 5-year vintage. Census publishes the latest 5-year file ~December
 * each year, labelled with the end year. 2023 = 2019–2023 ACS 5-year,
 * released December 2024. Bump this annually.
 */
export const ACS_VINTAGE = '2023';

/**
 * Variables we pull for demand metrics. Codes come from the ACS 5-year
 * variable catalog (api.census.gov/data/2023/acs/acs5/variables.html).
 */
export const ACS_VARIABLES = {
  // Total population
  population: 'B01003_001E',
  // In labor force, employed (civilian)
  employed: 'B23025_004E',
  // Median household income (inflation-adjusted dollars)
  median_income: 'B19013_001E',
  // Median gross rent (dollars)
  median_rent: 'B25064_001E',
  // Total housing units (renter + owner)
  total_housing_units: 'B25003_001E',
  // Renter-occupied housing units (for renter share)
  renter_units: 'B25003_003E',
} as const;

export type AcsVariableKey = keyof typeof ACS_VARIABLES;

/**
 * Raw ACS values as returned from the Census API for a single ZCTA.
 * Nulls where Census reports the value as unreliable or missing.
 */
export interface AcsZctaRaw {
  zcta: string;
  values: Record<AcsVariableKey, number | null>;
}

function readKey(): string {
  const k = process.env.CENSUS_API_KEY;
  if (!k) {
    throw new Error(
      'CENSUS_API_KEY is not set in environment. Add it in Netlify → Site settings → Environment variables.'
    );
  }
  return k;
}

/**
 * Parse Census's "jagged array" response: row 0 is headers, rows 1+ are data.
 * A value of `null`, `-666666666`, or `-222222222` from the API means
 * "not available" and we normalize to `null`.
 */
function normalizeAcsValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
  if (!Number.isFinite(n)) return null;
  // Census sentinel values for "no data" or "estimate controlled"
  if (n <= -222222222) return null;
  return n;
}

/**
 * Fetch ACS 5-year values for a single ZCTA.
 */
export async function fetchAcsForZcta(zcta: string): Promise<AcsZctaRaw> {
  const key = readKey();
  const varCodes = Object.values(ACS_VARIABLES).join(',');
  const url = `${CENSUS_BASE}/${ACS_VINTAGE}/acs/acs5?get=NAME,${varCodes}&for=zip%20code%20tabulation%20area:${zcta}&key=${key}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Census API error for ZCTA ${zcta}: ${res.status} ${body.slice(0, 200)}`
    );
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || data.length < 2) {
    return { zcta, values: emptyValues() };
  }

  const headers = data[0] as string[];
  const row = data[1] as string[];
  const values = emptyValues();
  for (const [key, code] of Object.entries(ACS_VARIABLES) as Array<
    [AcsVariableKey, string]
  >) {
    const idx = headers.indexOf(code);
    if (idx >= 0) values[key] = normalizeAcsValue(row[idx]);
  }
  return { zcta, values };
}

/**
 * Fetch ACS values for ALL ZCTAs in one request. Returns ~33,000 rows.
 * Use this for bulk ingestion; fetchAcsForZcta for one-off lookups.
 */
export async function fetchAcsForAllZctas(): Promise<AcsZctaRaw[]> {
  const key = readKey();
  const varCodes = Object.values(ACS_VARIABLES).join(',');
  const url = `${CENSUS_BASE}/${ACS_VINTAGE}/acs/acs5?get=NAME,${varCodes}&for=zip%20code%20tabulation%20area:*&key=${key}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Census API error: ${res.status} ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || data.length < 2) return [];

  const headers = data[0] as string[];
  const zctaIdx = headers.indexOf('zip code tabulation area');
  if (zctaIdx < 0) {
    throw new Error('Census response missing ZCTA column');
  }

  const out: AcsZctaRaw[] = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i] as string[];
    const zcta = row[zctaIdx];
    if (!zcta) continue;
    const values = emptyValues();
    for (const [key, code] of Object.entries(ACS_VARIABLES) as Array<
      [AcsVariableKey, string]
    >) {
      const idx = headers.indexOf(code);
      if (idx >= 0) values[key] = normalizeAcsValue(row[idx]);
    }
    out.push({ zcta, values });
  }
  return out;
}

function emptyValues(): Record<AcsVariableKey, number | null> {
  return {
    population: null,
    employed: null,
    median_income: null,
    median_rent: null,
    total_housing_units: null,
    renter_units: null,
  };
}
