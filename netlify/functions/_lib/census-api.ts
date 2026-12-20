/**
 * Census API client (Wave 17.16 · expanded variables)
 *
 * Reads `CENSUS_API_KEY` from env. Queries the ACS 5-year ZCTA endpoint.
 *
 * API docs: https://www.census.gov/data/developers/data-sets/acs-5year.html
 */

const CENSUS_BASE = 'https://api.census.gov/data';
export const ACS_VINTAGE = '2023';

/**
 * ACS 5-year variables pulled per ZCTA. Codes from the ACS variable
 * catalog at api.census.gov/data/2023/acs/acs5/variables.html.
 */
export const ACS_VARIABLES = {
  // --- Demand ----------------------------------------------------
  population: 'B01003_001E',
  employed: 'B23025_004E',
  labor_force: 'B23025_002E',
  median_income: 'B19013_001E',
  per_capita_income: 'B19301_001E',

  // --- Housing supply --------------------------------------------
  total_housing_units: 'B25002_001E',
  occupied_units: 'B25002_002E',
  vacant_units: 'B25002_003E',
  vacant_for_rent: 'B25004_002E',
  vacant_for_sale: 'B25004_004E',

  // --- Tenure split (owner vs renter) ----------------------------
  tenure_total: 'B25003_001E',
  owner_units: 'B25003_002E',
  renter_units: 'B25003_003E',

  // --- Rent & value ----------------------------------------------
  median_rent: 'B25064_001E',
  median_home_value: 'B25077_001E',
  median_year_built: 'B25035_001E',

  // --- Rent burden -----------------------------------------------
  rent_burden_median: 'B25071_001E',          // median rent as % of hh income
  rent_burden_30_to_49: 'B25070_007E',        // paying 30–49.9% of income
  rent_burden_50_plus: 'B25070_010E',         // paying 50%+ of income
  rent_burden_total: 'B25070_001E',           // denominator
} as const;

export type AcsVariableKey = keyof typeof ACS_VARIABLES;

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

function normalizeAcsValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
  if (!Number.isFinite(n)) return null;
  if (n <= -222222222) return null;
  return n;
}

function emptyValues(): Record<AcsVariableKey, number | null> {
  const out = {} as Record<AcsVariableKey, number | null>;
  for (const k of Object.keys(ACS_VARIABLES) as AcsVariableKey[]) out[k] = null;
  return out;
}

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
  if (zctaIdx < 0) throw new Error('Census response missing ZCTA column');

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
