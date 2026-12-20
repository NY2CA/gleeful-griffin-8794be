/**
 * Submarket Score · Phase 1 schema (Wave 17.12)
 *
 * Every submarket is keyed by 5-digit ZIP. Each category carries its own
 * source, confidence and last_refresh so the UI can show students exactly
 * where each number came from and how fresh it is — core to the "honest
 * methodology" promise.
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
  last_refresh: string; // ISO8601
}

export interface SubmarketPipeline extends SourcedMetric {
  permits_12mo: number | null;
  under_construction: number | null;
  delivered_12mo: number | null;
  delivered_24mo: number | null;
}

export interface SubmarketSupply extends SourcedMetric {
  existing_units: number | null;
  vacancy_rate: number | null;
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
  emp_growth_1y: number | null;
  median_income: number | null;
  median_rent: number | null;
  renter_share: number | null;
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

  verdict: SubmarketVerdict;
  meta: SubmarketMeta;
}

/**
 * Raw fetched payload, keyed by source + period + zip. Stored so we can
 * re-score without re-fetching.
 */
export interface SubmarketRawRecord<T = unknown> {
  source: string;
  period: string;
  zip: string;
  fetched_at: string;
  payload: T;
}

/**
 * Audit row for scheduled refresh runs.
 */
export interface RefreshLogEntry {
  run_id: string;
  source: string;
  started_at: string;
  finished_at: string | null;
  status: 'success' | 'partial' | 'failed';
  records_written: number;
  errors: string[];
}
