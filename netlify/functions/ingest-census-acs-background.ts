/**
 * Submarket ingest · Census ACS 5-year (Wave 17.13)
 *
 * On-demand ingestion endpoint. Triggered manually by admin:
 *   GET /api/ingest-census-acs
 *
 * Pulls the ACS 5-year values for every ZCTA in one shot (~33K rows,
 * returns ~3MB), writes each ZCTA to `submarket-raw/census-acs-5yr/{vintage}/{zip}`,
 * and (for now) also merges into `submarket-scores/{zip}` as the initial
 * demand-only record.
 *
 * Schedule: once a year after Census publishes the new vintage (typically
 * December). For now it's manual — we'll wire it to a scheduled function
 * once we have at least two sources merging into the same record.
 *
 * Gated by admin session.
 */

import type { Context } from '@netlify/functions';
import { fetchAcsForAllZctas, ACS_VINTAGE } from './_lib/census-api';
import {
  saveRaw,
  saveScore,
  getScoreByZip,
  logRefresh,
  makeRunId,
} from './_lib/submarket-store';
import * as censusAdapter from './_adapters/census-acs-tract';
import type {
  SubmarketScore,
  RefreshLogEntry,
} from './_lib/submarket-types';
import { requireSession, isAdminEmail } from './_lib/auth';

export default async function handler(
  req: Request,
  _ctx: Context
): Promise<Response> {
  // Admin-only; this hits Census API quota and writes a lot of Blobs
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

    // Wave 17.13 fix4 · parallelize writes with concurrency 25.
    // Serial Blobs writes hit the 15-min function ceiling. Batched to
    // ~90s total.
    const CONCURRENCY = 25;
    const processRow = async (row: typeof rows[0]): Promise<void> => {
      const contribution = censusAdapter.scoreContribution(row);
      if (!contribution.demand) return;
      const existing = await getScoreByZip(row.zcta);
      const merged: SubmarketScore = existing
        ? {
            ...existing,
            demand: contribution.demand,
            as_of: new Date().toISOString(),
            meta: {
              ...existing.meta,
              data_sources: Array.from(
                new Set([
                  ...existing.meta.data_sources,
                  contribution.demand.source,
                ])
              ),
              last_full_refresh: new Date().toISOString(),
            },
          }
        : bootstrapScore(row.zcta, contribution.demand.source, {
            demand: contribution.demand,
          });
      merged.meta.coverage = computeCoverage(merged);
      // Skip raw cache for first ingestion — saves 50% of writes.
      // Re-scoring runs can repopulate raw if needed.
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
    pipeline: emptyCategory('No pipeline data yet'),
    supply: emptyCategory('No supply data yet'),
    absorption: {
      ...emptyCategory('No absorption data yet'),
      units_per_month: null,
      months_to_stabilize: null,
      direction: null,
    } as SubmarketScore['absorption'],
    demand: {
      source,
      confidence: 'low',
      last_refresh: now,
      population: null,
      pop_growth_1y: null,
      employed: null,
      emp_growth_1y: null,
      median_income: null,
      median_rent: null,
      renter_share: null,
    },
    verdict: {
      score: 0,
      label: 'Not enough data',
      why: 'Awaiting pipeline and supply ingestion.',
    },
    meta: {
      coverage: 0,
      data_sources: [source],
      last_full_refresh: now,
    },
  };
  return { ...base, ...partial } as SubmarketScore;
}

function emptyCategory(_label: string) {
  return {
    source: 'none',
    confidence: 'low' as const,
    last_refresh: new Date().toISOString(),
    permits_12mo: null,
    under_construction: null,
    delivered_12mo: null,
    delivered_24mo: null,
    existing_units: null,
    vacancy_rate: null,
    active_listings: null,
  };
}

function computeCoverage(s: SubmarketScore): number {
  const fields = [
    s.pipeline.permits_12mo,
    s.pipeline.under_construction,
    s.pipeline.delivered_12mo,
    s.supply.existing_units,
    s.supply.vacancy_rate,
    s.absorption.units_per_month,
    s.demand.population,
    s.demand.employed,
    s.demand.median_income,
    s.demand.median_rent,
    s.demand.renter_share,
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
