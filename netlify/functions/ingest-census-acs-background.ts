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
  ACS_VINTAGE_RECENT,
  ACS_VINTAGE_BASELINE,
  type AcsZctaRaw,
} from './_lib/census-api';
import { getScoreByZip, logRefresh, makeRunId, saveCbsaIndex, saveNationalTop250, saveScore, saveStateIndex, saveStateTop250 } from './_lib/submarket-store';
import { zipToStateAbbr, stateAbbrToName } from './_lib/zip-to-state';
import type {
  SubmarketScore,
  SubmarketPipeline,
  SubmarketSupply,
  SubmarketDemand,
  SubmarketCharacter,
  SubmarketAbsorption,
  RefreshLogEntry,
  Confidence,
} from './_lib/submarket-types';
import { requireSession, isAdminEmail } from './_lib/auth';
import { zipToCbsa } from '../../src/data/zip-to-cbsa';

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
    const recent = await fetchAcsForAllZctas(ACS_VINTAGE_RECENT);

    // Index prior vintages by ZCTA for O(1) lookup.
    const baselineIdx = new Map<string, AcsZctaRaw>();
    for (const b of baseline) baselineIdx.set(b.zcta, b);
    const recentIdx = new Map<string, AcsZctaRaw>();
    for (const r of recent) recentIdx.set(r.zcta, r);

    const CONCURRENCY = 25;
    const processRow = async (row: AcsZctaRaw): Promise<void> => {
      const prior5y = baselineIdx.get(row.zcta) ?? null;
      const prior2y = recentIdx.get(row.zcta) ?? null;
      const merged = mergeIntoScore(row, prior5y, prior2y);
      // Wave 17.20 · compute verdict from all merged categories
      const verdict = computeVerdict(merged);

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
            absorption: merged.absorption,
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
              recent_vintage: ACS_VINTAGE_RECENT,
              current_vintage: ACS_VINTAGE_CURRENT,
            },
            verdict,
          }
        : bootstrapScore(row.zcta, merged);

      // Wave 17.18 · ensure cbsa is set so BPS allocation can find it
      out.cbsa = out.cbsa || zipToCbsa(row.zcta) || '';

      out.meta.coverage = computeCoverage(out);
      await saveScore(out);

      // Wave 17.21 · track CBSA→ZIPs for rankings index after save
      if (out.cbsa) {
        const existing = cbsaToZips.get(out.cbsa) ?? new Set<string>();
      const stateAbbr = zipToStateAbbr(out.zip || '');
      if (stateAbbr) {
        if (!stateToZips.has(stateAbbr)) stateToZips.set(stateAbbr, new Set());
        stateToZips.get(stateAbbr)?.add(out.zip);
      }
      const _v = (out as unknown as { verdict?: Record<string, unknown> }).verdict || {};
      const scoreVal = (
        (_v.score_long as number | undefined) ??
        (_v.long_term as number | undefined) ??
        (_v.score as number | undefined) ??
        (_v.score_long_term as number | undefined) ??
        (_v.long as number | undefined) ??
        ((out as unknown as { score?: number }).score as number | undefined)
      );
      if (typeof scoreVal === 'number' && out.zip) {
        allScored.push({ zip: out.zip, score: scoreVal });
      }
        existing.add(out.zip);
        cbsaToZips.set(out.cbsa, existing);
      }
    };

    const cbsaToZips = new Map<string, Set<string>>();
  const stateToZips = new Map<string, Set<string>>();
  const allScored: Array<{zip: string; score: number}> = [];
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
    // Persist CBSA → ZIPs index for fast peer lookups (Wave 17.21)
    for (const [cbsa, zips] of cbsaToZips) {
      try {
        await saveCbsaIndex(cbsa, Array.from(zips).sort());
      } catch (err) {
        errors.push(`CBSA index ${cbsa}: ${err instanceof Error ? err.message : String(err)}`);
      }

    // Wave 17.22 · persist state indexes
    for (const [state, zipSet] of stateToZips.entries()) {
    await saveStateIndex(state, Array.from(zipSet));
    }
    console.log(`[census-acs] saved state indexes for ${stateToZips.size} states`);

    // Wave 17.22 · persist national top 250 by composite score
    const topN = allScored
    .sort((a, b) => b.score - a.score)
    .slice(0, 250);
    await saveNationalTop250(topN);

  // Wave 17.22.12 · per-state top 250
  const byState = new Map<string, Array<{zip: string; score: number}>>();
  for (const entry of allScored) {
    const st = zipToStateAbbr(entry.zip);
    if (!st) continue;
    if (!byState.has(st)) byState.set(st, []);
    byState.get(st)!.push(entry);
  }
  let stateTopSaved = 0;
  for (const [st, list] of byState.entries()) {
    const top = list.sort((a, b) => b.score - a.score).slice(0, 250);
    await saveStateTop250(st, top);
    stateTopSaved++;
  }
  console.log(`[census-acs] saved per-state top-250 for ${stateTopSaved} states`);
    console.log(`[census-acs] saved national top ${topN.length} by score`);
    }
  }

 catch (err) {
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
  absorption: SubmarketAbsorption;
}

interface ContribWithVerdict extends Contribution {
  verdict?: { score: number; label: string; why: string };
}

function mergeIntoScore(
  current: AcsZctaRaw,
  baseline: AcsZctaRaw | null,
  recent: AcsZctaRaw | null
): Contribution {
  const v = current.values;
  const b = baseline ? baseline.values : null;
  const r = recent ? recent.values : null;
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
  const cagr = (curr: number | null, prior: number | null, years: number): number | null => {
    if (curr == null || prior == null || prior <= 0) return null;
    return Math.pow(curr / prior, 1 / years) - 1;
  };
  const totalPct = (curr: number | null, prior: number | null): number | null => {
    if (curr == null || prior == null || prior <= 0) return null;
    return curr / prior - 1;
  };

  const popCagr5 = cagr(v.population, b?.population ?? null, 5);
  const empCagr5 = cagr(v.employed, b?.employed ?? null, 5);
  const incCagr5 = cagr(v.median_income, b?.median_income ?? null, 5);
  const rentCagr5 = cagr(v.median_rent, b?.median_rent ?? null, 5);
  const valueCagr5 = cagr(v.median_home_value, b?.median_home_value ?? null, 5);
  const popCagr2 = cagr(v.population, r?.population ?? null, 2);
  const empCagr2 = cagr(v.employed, r?.employed ?? null, 2);
  const incCagr2 = cagr(v.median_income, r?.median_income ?? null, 2);
  const rentCagr2 = cagr(v.median_rent, r?.median_rent ?? null, 2);
  const valueCagr2 = cagr(v.median_home_value, r?.median_home_value ?? null, 2);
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
      pop_growth_5y: popCagr5,
      pop_growth_2y: popCagr2,
      pop_growth_5y_total: popTotal,
      employed: v.employed,
      labor_force: v.labor_force,
      emp_growth_5y: empCagr5,
      emp_growth_2y: empCagr2,
      median_income: v.median_income,
      income_growth_5y: incCagr5,
      income_growth_2y: incCagr2,
      per_capita_income: v.per_capita_income,
      median_rent: v.median_rent,
      rent_growth_5y: rentCagr5,
      rent_growth_2y: rentCagr2,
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
      value_growth_5y: valueCagr5,
      value_growth_2y: valueCagr2,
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
    absorption: absorption(v, b, r, popConfidence, now),
  };
}

/**
 * Wave 17.19 · Absorption from occupied-unit delta
 *
 * Absorption = net change in OCCUPIED units per month over a period.
 * We compute:
 *   • 2-year units/month: Δ(occupied 2023 vs 2021) / 24
 *   • 5-year units/month: Δ(occupied 2023 vs 2018) / 60
 *   • Direction: compare 2-yr pace vs 5-yr pace
 *     - 2-yr > 5-yr × 1.15 → accelerating
 *     - 2-yr < 5-yr × 0.85 → decelerating
 *     - else                → steady
 *   • Months to stabilize = vacant_for_rent / monthly_absorption
 *     (assumes current pace holds; honest proxy, not a forecast)
 */
function absorption(
  curr: Record<string, number | null>,
  baseline: Record<string, number | null> | null,
  recent: Record<string, number | null> | null,
  confidence: 'high' | 'medium' | 'low',
  now: string
) {
  const occupiedNow = curr.occupied_units;
  const occupied2y = recent?.occupied_units ?? null;
  const occupied5y = baseline?.occupied_units ?? null;

  const unitsPer2y =
    occupiedNow != null && occupied2y != null
      ? (occupiedNow - occupied2y) / 24
      : null;
  const unitsPer5y =
    occupiedNow != null && occupied5y != null
      ? (occupiedNow - occupied5y) / 60
      : null;

  const perMonth = unitsPer2y ?? unitsPer5y;

  let direction: 'accelerating' | 'steady' | 'decelerating' | null = null;
  if (unitsPer2y != null && unitsPer5y != null && unitsPer5y !== 0) {
    const ratio = unitsPer2y / Math.abs(unitsPer5y);
    if (ratio > 1.15) direction = 'accelerating';
    else if (ratio < 0.85) direction = 'decelerating';
    else direction = 'steady';
  }

  const monthsToStabilize =
    curr.vacant_for_rent != null && perMonth != null && perMonth > 0
      ? curr.vacant_for_rent / perMonth
      : null;

  return {
    source:
      'Census ACS 5-year multi-vintage · occupied-unit delta per month',
    confidence,
    last_refresh: now,
    units_per_month:
      perMonth != null ? Math.round(perMonth) : null,
    months_to_stabilize:
      monthsToStabilize != null ? Math.round(monthsToStabilize * 10) / 10 : null,
    direction,
  };
}

/**
 * Wave 17.20 · Submarket score + verdict
 *
 * Scales each component to 0-100 then takes a weighted average.
 * Missing components: their weight is redistributed over available ones
 * (the honest approach — don't penalize data gaps).
 */
function computeVerdict(contribution: Contribution): {
  score: number;
  label: string;
  why: string;
} {
  const d = contribution.demand;
  const sup = contribution.supply;
  const ch = contribution.character;
  const ab = contribution.absorption;
  const p = contribution.pipeline;

  // --- Long-term components (0-100) ---
  const comps_lt: Array<{ val: number | null; weight: number; label: string }> = [
    { val: score5yGrowth(d.pop_growth_5y, 0.005, 0.03), weight: 15, label: 'Pop growth' },
    { val: score5yGrowth(d.emp_growth_5y, 0.005, 0.04), weight: 10, label: 'Jobs growth' },
    { val: score5yGrowth(d.income_growth_5y, 0.02, 0.07), weight: 15, label: 'Income growth' },
    { val: score5yGrowth(d.rent_growth_5y, 0.02, 0.08), weight: 15, label: 'Rent growth' },
    { val: score5yGrowth(ch.value_growth_5y, 0.02, 0.09), weight: 15, label: 'Value growth' },
    { val: scoreRenterShare(d.renter_share), weight: 10, label: 'Renter share' },
    { val: scoreAffordability(d.rent_burden_median), weight: 10, label: 'Affordability' },
    { val: scoreSupplyTight(sup.rental_vacancy_rate), weight: 10, label: 'Supply tight' },
  ];

  // --- Buy signal components (0-100) ---
  const comps_buy: Array<{ val: number | null; weight: number; label: string }> = [
    { val: scoreDirection(ab.direction), weight: 30, label: 'Absorption dir' },
    { val: scoreVacancyNow(sup.rental_vacancy_rate), weight: 25, label: 'Vacancy' },
    { val: scoreRecentGrowth(d.rent_growth_2y, 0.02, 0.12), weight: 20, label: 'Rent growth (2y)' },
    { val: scorePipelinePressure(p.permits_12mo, sup.existing_units), weight: 15, label: 'Pipeline pressure' },
    { val: scoreMonthsToStable(ab.months_to_stabilize), weight: 10, label: 'Months to stabilize' },
  ];

  const lt = weightedAvg(comps_lt);
  const buy = weightedAvg(comps_buy);

  // --- Verdict label (matches MSA verdict grid) ---
  const score = Math.round((lt + buy) / 2);

  let label: string;
  let why: string;
  if (lt >= 68 && buy >= 60) {
    label = 'Diamond submarket';
    why = `Durable fundamentals (${Math.round(lt)}/100) with strong near-term tailwinds (${Math.round(buy)}/100).`;
  } else if (lt >= 68 && buy >= 45) {
    label = 'Growth submarket';
    why = `Strong long-term (${Math.round(lt)}/100), decent timing (${Math.round(buy)}/100).`;
  } else if (lt >= 68) {
    label = 'Wait-and-watch';
    why = `Long-term is strong (${Math.round(lt)}/100) but near-term signals (${Math.round(buy)}/100) are cooling.`;
  } else if (lt >= 50 && buy >= 60) {
    label = 'Timing play';
    why = `Mid-tier fundamentals (${Math.round(lt)}/100) but hot right now (${Math.round(buy)}/100).`;
  } else if (lt >= 50 && buy >= 45) {
    label = 'Flat market';
    why = `Average on both long-term (${Math.round(lt)}/100) and near-term (${Math.round(buy)}/100).`;
  } else if (lt >= 50) {
    label = 'Oversupplied: wait';
    why = `Fundamentals OK (${Math.round(lt)}/100) but near-term is soft (${Math.round(buy)}/100).`;
  } else if (buy >= 60) {
    label = 'Short-term trade';
    why = `Weak long-term (${Math.round(lt)}/100) but hot right now (${Math.round(buy)}/100). Exit strategy matters.`;
  } else if (buy >= 45) {
    label = 'Soft market';
    why = `Below-average on both scores. Pass unless there's a specific thesis.`;
  } else {
    label = 'Trap';
    why = `Weak long-term (${Math.round(lt)}/100) AND weak near-term (${Math.round(buy)}/100).`;
  }

  return { score, label, why };
}

// --- Scoring helpers (each returns 0-100 or null) ---

function score5yGrowth(cagr: number | null, zero: number, hundred: number): number | null {
  if (cagr == null) return null;
  const pct = (cagr - zero) / (hundred - zero);
  return Math.max(0, Math.min(100, pct * 100));
}

function scoreRecentGrowth(cagr: number | null, zero: number, hundred: number): number | null {
  return score5yGrowth(cagr, zero, hundred);
}

function scoreRenterShare(share: number | null): number | null {
  if (share == null) return null;
  // higher renter share = better for MF (0.30 → 0, 0.75+ → 100)
  return Math.max(0, Math.min(100, ((share - 0.30) / 0.45) * 100));
}

function scoreAffordability(burden: number | null): number | null {
  if (burden == null) return null;
  // lower burden = better (15% → 100, 40%+ → 0)
  return Math.max(0, Math.min(100, ((40 - burden) / 25) * 100));
}

function scoreSupplyTight(vacancy: number | null): number | null {
  if (vacancy == null) return null;
  // lower vacancy = tighter = better (10%+ → 0, 2% → 100)
  return Math.max(0, Math.min(100, ((0.10 - vacancy) / 0.08) * 100));
}

function scoreVacancyNow(vacancy: number | null): number | null {
  return scoreSupplyTight(vacancy);
}

function scoreDirection(dir: 'accelerating' | 'steady' | 'decelerating' | null): number | null {
  if (dir == null) return null;
  if (dir === 'accelerating') return 85;
  if (dir === 'steady') return 55;
  return 25;
}

function scorePipelinePressure(permits: number | null, existing: number | null): number | null {
  if (permits == null || existing == null || existing <= 0) return null;
  // permits as % of existing — lower is better (less supply pressure)
  const pct = permits / existing;
  if (pct < 0.005) return 85;
  if (pct < 0.015) return 65;
  if (pct < 0.03) return 45;
  return 25;
}

function scoreMonthsToStable(months: number | null): number | null {
  if (months == null) return null;
  // < 6 months = tight (100), > 24 = soft (0)
  return Math.max(0, Math.min(100, ((24 - months) / 18) * 100));
}

function weightedAvg(
  comps: Array<{ val: number | null; weight: number; label: string }>
): number {
  const avail = comps.filter((c) => c.val != null);
  if (avail.length === 0) return 0;
  const totalW = avail.reduce((s, c) => s + c.weight, 0);
  const sum = avail.reduce((s, c) => s + (c.val as number) * c.weight, 0);
  return sum / totalW;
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
    absorption: partial.absorption ?? {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      units_per_month: null,
      months_to_stabilize: null,
      direction: null,
    },
    demand: partial.demand,
    character: partial.character,
    verdict: (partial as unknown as { verdict?: { score: number; label: string; why: string } }).verdict ?? {
      score: 0,
      label: 'Preliminary',
      why: 'Historical growth populated; absorption + permits pending.',
    },
    meta: {
      coverage: 0,
      data_sources: [partial.demand.source],
      last_full_refresh: now,
      baseline_vintage: ACS_VINTAGE_BASELINE,
      recent_vintage: ACS_VINTAGE_RECENT,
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
