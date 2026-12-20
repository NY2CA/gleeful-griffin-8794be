/**
 * Submarket Score schema (Wave 17.16 · expanded)
 */

export type Confidence = 'high' | 'medium' | 'low';
export type AbsorptionDirection =
  | 'accelerating'
  | 'steady'
  | 'decelerating'
  | null;

export interface SourcedMetric {
  source: string;
  confidence: Confidence;
  last_refresh: string;
}

export interface SubmarketPipeline extends SourcedMetric {
  permits_12mo: number | null;
  under_construction: number | null;
  delivered_12mo: number | null;
  delivered_24mo: number | null;
}

export interface SubmarketSupply extends SourcedMetric {
  existing_units: number | null;
  rental_vacancy_rate: number | null;    // for-rent vacant / (renter-occupied + for-rent vacant)
  overall_vacancy_rate: number | null;   // all vacant / total units
  vacant_for_rent: number | null;        // raw count
  active_listings: number | null;
}

export interface SubmarketAbsorption extends SourcedMetric {
  units_per_month: number | null;
  months_to_stabilize: number | null;
  direction: AbsorptionDirection;
}

export interface SubmarketDemand extends SourcedMetric {
  population: number | null;
  pop_growth_1y: number | null;
  employed: number | null;
  labor_force: number | null;
  emp_growth_1y: number | null;
  median_income: number | null;
  per_capita_income: number | null;
  median_rent: number | null;
  renter_share: number | null;
  rent_burden_median: number | null;         // median rent as % of hh income (0-50+)
  rent_burden_50_plus_share: number | null;  // share of renter hh paying 50%+
}

/**
 * NEW (Wave 17.16): housing character — the shape of the stock itself.
 * Covers value, vintage, and ownership structure.
 */
export interface SubmarketCharacter extends SourcedMetric {
  median_home_value: number | null;
  median_year_built: number | null;
  price_to_rent: number | null;              // home value / (annual rent)
  owner_share: number | null;                // owner-occupied / total tenure
}

export interface SubmarketVerdict {
  score: number;
  label: string;
  why: string;
}

export interface SubmarketMeta {
  coverage: number;
  data_sources: string[];
  last_full_refresh: string;
}

export interface SubmarketScore {
  zip: string;
  cbsa: string;
  name: string;
  as_of: string;

  pipeline: SubmarketPipeline;
  supply: SubmarketSupply;
  absorption: SubmarketAbsorption;
  demand: SubmarketDemand;
  character: SubmarketCharacter;

  verdict: SubmarketVerdict;
  meta: SubmarketMeta;
}

export interface SubmarketRawRecord<T = unknown> {
  source: string;
  period: string;
  zip: string;
  fetched_at: string;
  payload: T;
}

export interface RefreshLogEntry {
  run_id: string;
  source: string;
  started_at: string;
  finished_at: string | null;
  status: 'success' | 'partial' | 'failed';
  records_written: number;
  errors: string[];
}
