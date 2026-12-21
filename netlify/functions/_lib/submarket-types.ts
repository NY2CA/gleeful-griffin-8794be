/**
 * Submarket Score schema (Wave 17.17 · historical growth)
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
  delivered_12mo: number | null;          // single-year avg (5-yr delta / 5)
  delivered_60mo: number | null;          // 5-year total
  delivered_60mo_pct: number | null;      // 5-yr % of base
}

export interface SubmarketSupply extends SourcedMetric {
  existing_units: number | null;
  rental_vacancy_rate: number | null;
  overall_vacancy_rate: number | null;
  vacant_for_rent: number | null;
  active_listings: number | null;
}

export interface SubmarketAbsorption extends SourcedMetric {
  units_per_month: number | null;
  months_to_stabilize: number | null;
  direction: AbsorptionDirection;
}

export interface SubmarketDemand extends SourcedMetric {
  population: number | null;
  pop_growth_5y: number | null;             // 5-yr CAGR (vs 2018)
  pop_growth_5y_total: number | null;
  pop_growth_2y: number | null;             // 2-yr CAGR (vs 2021)
  employed: number | null;
  labor_force: number | null;
  emp_growth_5y: number | null;
  emp_growth_2y: number | null;
  median_income: number | null;
  income_growth_5y: number | null;
  income_growth_2y: number | null;
  per_capita_income: number | null;
  median_rent: number | null;
  rent_growth_5y: number | null;
  rent_growth_2y: number | null;
  renter_share: number | null;
  rent_burden_median: number | null;
  rent_burden_50_plus_share: number | null;
}

export interface SubmarketCharacter extends SourcedMetric {
  median_home_value: number | null;
  value_growth_5y: number | null;           // 5-yr CAGR
  value_growth_2y: number | null;           // 2-yr CAGR
  median_year_built: number | null;
  price_to_rent: number | null;
  owner_share: number | null;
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
  baseline_vintage?: string;                 // 2018, 5-yr anchor
  recent_vintage?: string;                   // 2021, 2-yr anchor
  current_vintage?: string;                  // 2023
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
