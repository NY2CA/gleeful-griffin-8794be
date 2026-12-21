/**
 * Submarket ingest · Census BPS permits allocated to ZIPs (Wave 17.18)
 *
 * GET /api/ingest-bps-permits-background
 *
 * 1. Fetch trailing-12-month multifamily permit counts per CBSA from
 *    Census BPS
 * 2. For each ZIP in our submarket-scores store, look up its parent CBSA
 *    and its own existing_units count
 * 3. Allocate permits proportionally: zip's permits_12mo =
 *      cbsa_permits × (zip_existing_units / cbsa_total_existing_units)
 * 4. Write back to Blobs
 *
 * Honest methodology: this is NOT ZIP-precise. It's an MSA-wide count
 * distributed proportionally to each ZIP's current stock share. ZIP-precise
 * data comes from city open-data permit APIs in a follow-up wave.
 */

import type { Context } from '@netlify/functions';
import { fetchBpsForAllCbsas } from './_lib/census-bps-api';
import {
  saveScore,
  getScoreByZip,
  listScoreKeys,
  logRefresh,
  makeRunId,
} from './_lib/submarket-store';
import type {
  SubmarketScore,
  RefreshLogEntry,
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

  const runId = makeRunId('census-bps-permits');
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let written = 0;

  try {
    // 1. Pull all CBSA permit totals in one BPS call
    const cbsaPermits = await fetchBpsForAllCbsas();
    if (cbsaPermits.size === 0) {
      errors.push('Census BPS returned no data');
    }

    // 2. First pass: load all current records, group by CBSA, total units per CBSA
    const keys = await listScoreKeys();
    const records = new Map<string, SubmarketScore>();
    const cbsaUnitTotals = new Map<string, number>();

    for (const key of keys) {
      const rec = await getScoreByZip(key);
      if (!rec) continue;
      records.set(key, rec);
      const cbsa = rec.cbsa;
      const units = rec.supply?.existing_units ?? 0;
      if (cbsa && units > 0) {
        cbsaUnitTotals.set(cbsa, (cbsaUnitTotals.get(cbsa) ?? 0) + units);
      }
    }

    // 3. Second pass: allocate permits to each ZIP based on its share of CBSA units
    const CONCURRENCY = 25;
    const zipKeys = Array.from(records.keys());
    const writeForKey = async (zip: string): Promise<void> => {
      const rec = records.get(zip);
      if (!rec) return;

      const cbsaTotal = cbsaPermits.get(rec.cbsa);
      const cbsaUnits = cbsaUnitTotals.get(rec.cbsa);
      const zipUnits = rec.supply?.existing_units;

      let allocated: number | null = null;
      if (
        cbsaTotal != null &&
        cbsaUnits != null &&
        cbsaUnits > 0 &&
        zipUnits != null
      ) {
        allocated = Math.round(cbsaTotal * (zipUnits / cbsaUnits));
      }

      const now = new Date().toISOString();
      const updated: SubmarketScore = {
        ...rec,
        pipeline: {
          ...rec.pipeline,
          permits_12mo: allocated,
          source:
            'Census BPS trailing-12mo multifamily permits · MSA-allocated by stock share',
          confidence:
            allocated == null
              ? 'low'
              : zipUnits && zipUnits < 500
              ? 'low'
              : zipUnits && zipUnits < 2000
              ? 'medium'
              : 'medium',
          last_refresh: now,
        },
        as_of: now,
        meta: {
          ...rec.meta,
          data_sources: Array.from(
            new Set([
              ...rec.meta.data_sources,
              'Census BPS (trailing 12mo, 5+ unit)',
            ])
          ),
          last_full_refresh: now,
        },
      };
      await saveScore(updated);
    };

    for (let i = 0; i < zipKeys.length; i += CONCURRENCY) {
      const batch = zipKeys.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(batch.map(writeForKey));
      for (let j = 0; j < results.length; j++) {
        const r = results[j];
        if (r.status === 'fulfilled') {
          written += 1;
        } else {
          errors.push(
            `ZIP ${batch[j]}: ${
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
    source: 'census-bps-permits',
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/ingest-bps-permits-background',
};
