/**
 * Census API client (Wave 17.17 · multi-vintage)
 *
 * Reads `CENSUS_API_KEY` from env. Queries the ACS 5-year ZCTA endpoint
 * for any vintage. Wave 17.17 pulls BOTH 2023 (current) and 2018
 * (pre-pandemic baseline) so we can compute 5-year growth per ZIP.
 */

const CENSUS_BASE = 'https://api.census.gov/data';
export const ACS_VINTAGE_CURRENT = '2023';
export const ACS_VINTAGE_RECENT = '2021';   // 2-yr trend anchor
export const ACS_VINTAGE_BASELINE = '2018'; // 5-yr trend anchor
export const ACS_VINTAGE = ACS_VINTAGE_CURRENT; // backward-compat alias

export const ACS_VARIABLES = {
  population: 'B01003_001E',
  employed: 'B23025_004E',
  labor_force: 'B23025_002E',
  median_income: 'B19013_001E',
  per_capita_income: 'B19301_001E',
  total_housing_units: 'B25002_001E',
  occupied_units: 'B25002_002E',
  vacant_units: 'B25002_003E',
  vacant_for_rent: 'B25004_002E',
  vacant_for_sale: 'B25004_004E',
  tenure_total: 'B25003_001E',
  owner_units: 'B25003_002E',
  renter_units: 'B25003_003E',
  median_rent: 'B25064_001E',
  median_home_value: 'B25077_001E',
  median_year_built: 'B25035_001E',
  rent_burden_median: 'B25071_001E',
  rent_burden_30_to_49: 'B25070_007E',
  rent_burden_50_plus: 'B25070_010E',
  rent_burden_total: 'B25070_001E',
} as const;

export type AcsVariableKey = keyof typeof ACS_VARIABLES;

export interface AcsZctaRaw {
  zcta: string;
  vintage: string;
  values: Record<AcsVariableKey, number | null>;
}

function readKey(): string {
  const k = process.env.CENSUS_API_KEY;
  if (!k) throw new Error('CENSUS_API_KEY is not set in environment.');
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

export async function fetchAcsForAllZctas(
  vintage: string = ACS_VINTAGE_CURRENT
): Promise<AcsZctaRaw[]> {
  const key = readKey();
  const varCodes = Object.values(ACS_VARIABLES).join(',');
  const url = `${CENSUS_BASE}/${vintage}/acs/acs5?get=NAME,${varCodes}&for=zip%20code%20tabulation%20area:*&key=${key}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Census API error (${vintage}): ${res.status} ${body.slice(0, 200)}`
    );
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
    out.push({ zcta, vintage, values });
  }
  return out;
}

export async function fetchAcsForZcta(
  zcta: string,
  vintage: string = ACS_VINTAGE_CURRENT
): Promise<AcsZctaRaw> {
  const key = readKey();
  const varCodes = Object.values(ACS_VARIABLES).join(',');
  const url = `${CENSUS_BASE}/${vintage}/acs/acs5?get=NAME,${varCodes}&for=zip%20code%20tabulation%20area:${zcta}&key=${key}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `Census API error for ZCTA ${zcta} (${vintage}): ${res.status} ${body.slice(0, 200)}`
    );
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data) || data.length < 2) {
    return { zcta, vintage, values: emptyValues() };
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
  return { zcta, vintage, values };
}
