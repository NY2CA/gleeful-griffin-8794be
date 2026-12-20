/**
 * Submarket ingest · Census ACS 5-year (Wave 17.16 · expanded)
 *
 * Pulls expanded ACS variables and populates three categories at once:
 * demand (expanded), supply (now live), character (new).
 *
 * Runs as a Netlify Background Function (filename suffix `-background`
 * gives us 15-min timeout) and writes in parallel batches.
 */

import type { Context } from '@netlify/functions';
import { fetchAcsForAllZctas, ACS_VINTAGE } from './_lib/census-api';
import {
  saveScore,
  getScoreByZip,
  logRefresh,
  makeRunId,
} from './_lib/submarket-store';
import * as censusAdapter from './_adapters/census-acs-tract';
import type {
  SubmarketScore,
  RefreshLogEntry,
  SubmarketDemand,
  SubmarketSupply,
  SubmarketCharacter,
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

  const runId = makeRunId('census-acs-5yr');
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let written = 0;

  try {
    const rows = await fetchAcsForAllZctas();
    const CONCURRENCY = 25;

    const processRow = async (row: typeof rows[0]): Promise<void> => {
      const contribution = censusAdapter.scoreContribution(row);
      if (!contribution.demand) return;

      const existing = await getScoreByZip(row.zcta);
      const sources = Array.from(
        new Set([
          ...(existing?.meta.data_sources ?? []),
          contribution.demand.source,
        ])
      );
      const now = new Date().toISOString();

      const merged: SubmarketScore = existing
        ? {
            ...existing,
            demand: contribution.demand,
            supply: contribution.supply ?? existing.supply,
            character: contribution.character ?? existing.character,
            as_of: now,
            meta: {
              ...existing.meta,
              data_sources: sources,
              last_full_refresh: now,
            },
          }
        : bootstrapScore(row.zcta, contribution.demand.source, {
            demand: contribution.demand,
            supply: contribution.supply,
            character: contribution.character,
          });

      merged.meta.coverage = computeCoverage(merged);
      await saveScore(merged);
    };

    for (let i = 0; i < rows.length; i += CONCURRENCY) {
      const batch = rows.slice(i, i + CONCURRENCY);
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
    source: 'census-acs-5yr',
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

function bootstrapScore(
  zip: string,
  source: string,
  partial: Partial<SubmarketScore>
): SubmarketScore {
  const now = new Date().toISOString();
  const base: SubmarketScore = {
    zip,
    cbsa: '',
    name: zip,
    as_of: now,
    pipeline: {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      permits_12mo: null,
      under_construction: null,
      delivered_12mo: null,
      delivered_24mo: null,
    },
    supply: {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      existing_units: null,
      rental_vacancy_rate: null,
      overall_vacancy_rate: null,
      vacant_for_rent: null,
      active_listings: null,
    },
    absorption: {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      units_per_month: null,
      months_to_stabilize: null,
      direction: null,
    },
    demand: {
      source,
      confidence: 'low',
      last_refresh: now,
      population: null,
      pop_growth_1y: null,
      employed: null,
      labor_force: null,
      emp_growth_1y: null,
      median_income: null,
      per_capita_income: null,
      median_rent: null,
      renter_share: null,
      rent_burden_median: null,
      rent_burden_50_plus_share: null,
    },
    character: {
      source: 'none',
      confidence: 'low',
      last_refresh: now,
      median_home_value: null,
      median_year_built: null,
      price_to_rent: null,
      owner_share: null,
    },
    verdict: {
      score: 0,
      label: 'Not enough data',
      why: 'Awaiting pipeline and absorption ingestion.',
    },
    meta: {
      coverage: 0,
      data_sources: [source],
      last_full_refresh: now,
    },
  };
  return { ...base, ...partial } as SubmarketScore;
}

function computeCoverage(s: SubmarketScore): number {
  const fields: Array<number | null | undefined> = [
    s.pipeline.permits_12mo,
    s.pipeline.under_construction,
    s.pipeline.delivered_12mo,
    s.supply.existing_units,
    s.supply.rental_vacancy_rate,
    s.supply.overall_vacancy_rate,
    s.absorption.units_per_month,
    s.demand.population,
    s.demand.employed,
    s.demand.median_income,
    s.demand.per_capita_income,
    s.demand.median_rent,
    s.demand.renter_share,
    s.demand.rent_burden_median,
    s.character.median_home_value,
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
