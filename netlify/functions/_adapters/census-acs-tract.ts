/**
 * Census ACS adapter (Wave 17.13)
 *
 * Despite the filename (kept from the Wave 17.12 stub for diff-friendliness),
 * this adapter queries the ACS 5-year ZCTA endpoint directly. ZCTA ≈ ZIP for
 * nearly every residential area, so we skip the tract→ZIP aggregation step.
 *
 * Contributes to the `demand` category of SubmarketScore.
 */

import {
  fetchAcsForZcta,
  ACS_VINTAGE,
  type AcsZctaRaw,
} from '../_lib/census-api';
import type {
  SubmarketDemand,
  SubmarketScore,
} from '../_lib/submarket-types';

export const SOURCE_NAME = 'census-acs-5yr';

export async function fetchForZip(zip: string): Promise<AcsZctaRaw> {
  return fetchAcsForZcta(zip);
}

/**
 * Turn an AcsZctaRaw into a partial SubmarketScore — only the `demand`
 * category. Growth rates are left null here; they come from a separate
 * historical pull (Wave 17.13.1 if we decide to add it).
 */
export function scoreContribution(
  payload: AcsZctaRaw
): Partial<Pick<SubmarketScore, 'demand'>> {
  const v = payload.values;
  const renterShare =
    v.total_housing_units && v.renter_units && v.total_housing_units > 0
      ? v.renter_units / v.total_housing_units
      : null;

  // Confidence: ACS 5-year is Census's most reliable small-area dataset,
  // but margins of error grow for ZCTAs under 20K population. We flag
  // low-population ZCTAs as medium confidence.
  const confidence: SubmarketDemand['confidence'] =
    v.population == null
      ? 'low'
      : v.population < 5000
      ? 'low'
      : v.population < 20000
      ? 'medium'
      : 'high';

  const demand: SubmarketDemand = {
    source: `Census ACS 5-year (${ACS_VINTAGE})`,
    confidence,
    last_refresh: new Date().toISOString(),
    population: v.population,
    pop_growth_1y: null, // filled by 17.13.1 historical compare
    employed: v.employed,
    emp_growth_1y: null,
    median_income: v.median_income,
    median_rent: v.median_rent,
    renter_share: renterShare,
  };

  return { demand };
}
