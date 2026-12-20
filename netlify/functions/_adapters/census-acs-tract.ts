/**
 * Census ACS adapter (Wave 17.16 · expanded)
 * Contributes to demand, supply AND character categories of SubmarketScore.
 */

import {
  fetchAcsForZcta,
  ACS_VINTAGE,
  type AcsZctaRaw,
} from '../_lib/census-api';
import type {
  SubmarketDemand,
  SubmarketSupply,
  SubmarketCharacter,
  SubmarketScore,
} from '../_lib/submarket-types';

export const SOURCE_NAME = 'census-acs-5yr';

export async function fetchForZip(zip: string): Promise<AcsZctaRaw> {
  return fetchAcsForZcta(zip);
}

export function scoreContribution(
  payload: AcsZctaRaw
): Partial<Pick<SubmarketScore, 'demand' | 'supply' | 'character'>> {
  const v = payload.values;
  const now = new Date().toISOString();
  const source = `Census ACS 5-year (${ACS_VINTAGE})`;

  // --- Derived metrics --------------------------------------------
  const renterShare =
    v.tenure_total && v.renter_units && v.tenure_total > 0
      ? v.renter_units / v.tenure_total
      : null;

  const ownerShare =
    v.tenure_total && v.owner_units && v.tenure_total > 0
      ? v.owner_units / v.tenure_total
      : null;

  // Rental vacancy rate = for-rent vacant / (renter-occupied + for-rent vacant)
  const rentalVacancyRate =
    v.vacant_for_rent != null &&
    v.renter_units != null &&
    v.renter_units + v.vacant_for_rent > 0
      ? v.vacant_for_rent / (v.renter_units + v.vacant_for_rent)
      : null;

  const overallVacancyRate =
    v.total_housing_units && v.vacant_units && v.total_housing_units > 0
      ? v.vacant_units / v.total_housing_units
      : null;

  // Severely rent burdened share = paying 50%+ / total renter hh with burden data
  const rentBurden50PlusShare =
    v.rent_burden_total && v.rent_burden_50_plus && v.rent_burden_total > 0
      ? v.rent_burden_50_plus / v.rent_burden_total
      : null;

  // Price-to-rent = home value / (annual rent)
  const priceToRent =
    v.median_home_value && v.median_rent && v.median_rent > 0
      ? v.median_home_value / (v.median_rent * 12)
      : null;

  // Confidence: ACS 5-year grows noisy for small-population ZCTAs
  const confidence: SubmarketDemand['confidence'] =
    v.population == null
      ? 'low'
      : v.population < 5000
      ? 'low'
      : v.population < 20000
      ? 'medium'
      : 'high';

  const demand: SubmarketDemand = {
    source,
    confidence,
    last_refresh: now,
    population: v.population,
    pop_growth_1y: null,
    employed: v.employed,
    labor_force: v.labor_force,
    emp_growth_1y: null,
    median_income: v.median_income,
    per_capita_income: v.per_capita_income,
    median_rent: v.median_rent,
    renter_share: renterShare,
    rent_burden_median: v.rent_burden_median,
    rent_burden_50_plus_share: rentBurden50PlusShare,
  };

  const supply: SubmarketSupply = {
    source,
    confidence,
    last_refresh: now,
    existing_units: v.total_housing_units,
    rental_vacancy_rate: rentalVacancyRate,
    overall_vacancy_rate: overallVacancyRate,
    vacant_for_rent: v.vacant_for_rent,
    active_listings: null, // Zumper/Apartments in Wave 17.18
  };

  const character: SubmarketCharacter = {
    source,
    confidence,
    last_refresh: now,
    median_home_value: v.median_home_value,
    median_year_built: v.median_year_built,
    price_to_rent: priceToRent,
    owner_share: ownerShare,
  };

  return { demand, supply, character };
}
