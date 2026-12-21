/**
 * Submarket ingest · Census ACS 5-year (Wave 17.17 · multi-vintage)
 *
 * Pulls BOTH the current (2023) and baseline (2018) vintages, diffs them
 * to compute 5-year growth rates for population, employment, income, rent,
 * home value, and housing units — plus delivered unit totals that feed
 * the Pipeline category.
 *
 * Still a background function (filename `-background` suffix) for the
 * 15-min timeout budget.
 */

import type { Context } from '@netlify/functions';
import {
  fetchAcsForAllZctas,
  ACS_VINTAGE_CURRENT,
  ACS_VINTAGE_BASELINE,
  type AcsZctaRaw,
} from './_lib/census-api';
import {
  saveScore,
  getScoreByZip,
  logRefresh,
  makeRunId,
} from './_lib/submarket-store';
import type {
  SubmarketScore,
  SubmarketPipeline,
  SubmarketSupply,
  SubmarketDemand,
  SubmarketCharacter,
  RefreshLogEntry,
  Confidence,
} from './_lib/submarket-types';
import { requireSession, isAdminEmail } from './_lib/auth';

export default async function handler(
  req: Request,
  _ctx: Context
): Promise<Response> {
  try {
    const session = await requireSession(req);
    if (!session || !isAdminEmail(session.email)) {
      return json({ error: 'Forbidden' }, 403);
    }
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }

  const runId = makeRunId('census-acs-multi-vintage');
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let written = 0;

  try {
    // Pull both vintages sequentially (parallel would hit Census rate limits).
    const current = await fetchAcsForAllZctas(ACS_VINTAGE_CURRENT);
    const baseline = await fetchAcsForAllZctas(ACS_VINTAGE_BASELINE);

    // Index baseline by ZCTA for O(1) lookup.
    const baselineIdx = new Map<string, AcsZctaRaw>();
    for (const b of baseline) baselineIdx.set(b.zcta, b);

    const CONCURRENCY = 25;
    const processRow = async (row: AcsZctaRaw): Promise<void> => {
      const prior = baselineIdx.get(row.zcta) ?? null;
      const merged = mergeIntoScore(row, prior);

      const existing = await getScoreByZip(row.zcta);
      const sources = Array.from(
        new Set([
          ...(existing?.meta.data_sources ?? []),
          'Census ACS 5-year (2023)',
          'Census ACS 5-year (2018)',
        ])
      );
      const now = new Date().toISOString();

      const out: SubmarketScore = existing
        ? {
            ...existing,
            demand: merged.demand,
            supply: merged.supply,
            character: merged.character,
            pipeline: {
              ...existing.pipeline,
              delivered_12mo: merged.pipeline.delivered_12mo,
              delivered_60mo: merged.pipeline.delivered_60mo,
              delivered_60mo_pct: merged.pipeline.delivered_60mo_pct,
              source: merged.pipeline.source,
              confidence: merged.pipeline.confidence,
              last_refresh: merged.pipeline.last_refresh,
            },
            as_of: now,
            meta: {
              ...existing.meta,
              data_sources: sources,
              last_full_refresh: now,
              baseline_vintage: ACS_VINTAGE_BASELINE,
              current_vintage: ACS_VINTAGE_CURRENT,
            },
          }
        : bootstrapScore(row.zcta, merged);

      out.meta.coverage = computeCoverage(out);
      await saveScore(out);
    };

    for (let i = 0; i < current.length; i += CONCURRENCY) {
      const batch = current.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(batch.map(processRow));
      for (let j = 0; j < results.length; j++) {
        const r = results[j];
        if (r.status === 'fulfilled') {
          written += 1;
        } else {
          errors.push(
            `ZCTA ${batch[j].zcta}: ${
              r.reason instanceof Error ? r.reason.message : String(r.reason)
            }`
          );
        }
      }
      if (errors.length > 100) break;
    }
  } catch (err) {
    errors.push(
      `fatal: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const status: RefreshLogEntry['status'] =
    errors.length === 0 ? 'success' : written > 0 ? 'partial' : 'failed';
  const entry: RefreshLogEntry = {
    run_id: runId,
    source: 'census-acs-multi-vintage',
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    status,
    records_written: written,
    errors: errors.slice(0, 50),
  };
  await logRefresh(entry);

  return json({
    run_id: runId,
    status,
    records_written: written,
    errors: errors.slice(0, 10),
  });
}

// ─── Merge current + baseline → category records ─────────────────────

interface Contribution {
  demand: SubmarketDemand;
  supply: SubmarketSupply;
  character: SubmarketCharacter;
  pipeline: SubmarketPipeline;
}

function mergeIntoScore(
  current: AcsZctaRaw,
  baseline: AcsZctaRaw | null
): Contribution {
  const v = current.values;
  const b = baseline ? baseline.values : null;
  const now = new Date().toISOString();
  const currentSource = `Census ACS 5-year (${ACS_VINTAGE_CURRENT})`;
  const dualSource = `Census ACS 5-year (${ACS_VINTAGE_CURRENT} vs ${ACS_VINTAGE_BASELINE})`;

  const renterShare =
    v.tenure_total && v.renter_units && v.tenure_total > 0
      ? v.renter_units / v.tenure_total
      : null;
  const ownerShare =
    v.tenure_total && v.owner_units && v.tenure_total > 0
      ? v.owner_units / v.tenure_total
      : null;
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
  const rentBurden50PlusShare =
    v.rent_burden_total && v.rent_burden_50_plus && v.rent_burden_total > 0
      ? v.rent_burden_50_plus / v.rent_burden_total
      : null;
  const priceToRent =
    v.median_home_value && v.median_rent && v.median_rent > 0
      ? v.median_home_value / (v.median_rent * 12)
      : null;

  // 5-yr CAGR from vintage delta (2023 vs 2018)
  const cagr = (curr: number | null, prior: number | null): number | null => {
    if (curr == null || prior == null || prior <= 0) return null;
    return Math.pow(curr / prior, 1 / 5) - 1;
  };
  const totalPct = (curr: number | null, prior: number | null): number | null => {
    if (curr == null || prior == null || prior <= 0) return null;
    return curr / prior - 1;
  };

  const popCagr = cagr(v.population, b?.population ?? null);
  const empCagr = cagr(v.employed, b?.employed ?? null);
  const incCagr = cagr(v.median_income, b?.median_income ?? null);
  const rentCagr = cagr(v.median_rent, b?.median_rent ?? null);
  const valueCagr = cagr(v.median_home_value, b?.median_home_value ?? null);
  const popTotal = totalPct(v.population, b?.population ?? null);

  // Delivered units (housing stock delta over 5 years)
  const unitsDelta60 =
    v.total_housing_units != null && b?.total_housing_units != null
      ? v.total_housing_units - b.total_housing_units
      : null;
  const unitsDelta60Pct =
    unitsDelta60 != null && b?.total_housing_units
      ? unitsDelta60 / b.total_housing_units
      : null;
  const delivered12mo =
    unitsDelta60 != null && unitsDelta60 >= 0 ? Math.round(unitsDelta60 / 5) : null;

  const popConfidence: Confidence =
    v.population == null
      ? 'low'
      : v.population < 5000
      ? 'low'
      : v.population < 20000
      ? 'medium'
      : 'high';

  return {
    demand: {
      source: dualSource,
      confidence: popConfidence,
      last_refresh: now,
      population: v.population,
      pop_growth_5y: popCagr,
      pop_growth_5y_total: popTotal,
      employed: v.employed,
      labor_force: v.labor_force,
      emp_growth_5y: empCagr,
      median_income: v.median_income,
      income_growth_5y: incCagr,
      per_capita_income: v.per_capita_income,
      median_rent: v.median_rent,
      rent_growth_5y: rentCagr,
      renter_share: renterShare,
      rent_burden_median: v.rent_burden_median,
      rent_burden_50_plus_share: rentBurden50PlusShare,
    },
    supply: {
      source: currentSource,
      confidence: popConfidence,
      last_refresh: now,
      existing_units: v.total_housing_units,
      rental_vacancy_rate: rentalVacancyRate,
      overall_vacancy_rate: overallVacancyRate,
      vacant_for_rent: v.vacant_for_rent,
      active_listings: null,
    },
    character: {
      source: dualSource,
      confidence: popConfidence,
      last_refresh: now,
      median_home_value: v.median_home_value,
      value_growth_5y: valueCagr,
      median_year_built: v.median_year_built,
      price_to_rent: priceToRent,
      owner_share: ownerShare,
    },
    pipeline: {
      source: dualSource,
      confidence: popConfidence,
      last_refresh: now,
      permits_12mo: null,
      under_construction: null,
      delivered_12mo: delivered12mo,
      delivered_60mo: unitsDelta60,
      delivered_60mo_pct: unitsDelta60Pct,
    },
  };
}

function bootstrapScore(
  zip: string,
  partial: Contribution
): SubmarketScore {
  const now = new Date().toISOString();
  return {
    zip,
    cbsa: '',
    name: zip,
    as_of: now,
    pipeline: partial.pipeline,
    supply: partial.supply,
    absorption: {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      units_per_month: null,
      months_to_stabilize: null,
      direction: null,
    },
    demand: partial.demand,
    character: partial.character,
    verdict: {
      score: 0,
      label: 'Preliminary',
      why: 'Historical growth populated; absorption + permits pending.',
    },
    meta: {
      coverage: 0,
      data_sources: [partial.demand.source],
      last_full_refresh: now,
      baseline_vintage: ACS_VINTAGE_BASELINE,
      current_vintage: ACS_VINTAGE_CURRENT,
    },
  };
}

function computeCoverage(s: SubmarketScore): number {
  const fields: Array<number | null | undefined> = [
    s.pipeline.delivered_12mo,
    s.pipeline.delivered_60mo,
    s.supply.existing_units,
    s.supply.rental_vacancy_rate,
    s.demand.population,
    s.demand.pop_growth_5y,
    s.demand.employed,
    s.demand.emp_growth_5y,
    s.demand.median_income,
    s.demand.income_growth_5y,
    s.demand.median_rent,
    s.demand.rent_growth_5y,
    s.demand.renter_share,
    s.demand.rent_burden_median,
    s.character.median_home_value,
    s.character.value_growth_5y,
    s.character.median_year_built,
    s.character.price_to_rent,
    s.character.owner_share,
  ];
  const filled = fields.filter((v) => v != null).length;
  return Math.round((filled / fields.length) * 100);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/ingest-census-acs-background',
};
