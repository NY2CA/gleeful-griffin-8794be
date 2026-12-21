/**
 * City permits ingestion · Wave 17.18 revised
 *
 * GET /api/ingest-city-permits-background
 *
 * Pulls per-city, ZIP-precise multifamily permit data from open-data
 * portals. Starting with Austin; Dallas, Miami-Dade, Charlotte, and
 * Phoenix follow in later waves using the same Socrata infrastructure.
 *
 * For every ZIP in our submarket-scores store that has permit data
 * from its city source, pipeline.permits_12mo is updated. ZIPs outside
 * covered cities keep pipeline.permits_12mo = null with source noting
 * the gap.
 */

import type { Context } from '@netlify/functions';
import {
  fetchAustinPermitsByZip,
  AUSTIN_SOURCE,
} from './_lib/city-permits-austin';
import {
  fetchDallasPermitsByZip,
  DALLAS_SOURCE,
} from './_lib/city-permits-dallas';
import { fetchMiamiPermitsByZip, MIAMI_SOURCE } from './_lib/city-permits-miami';
import { fetchLaPermitsByZip, LA_SOURCE } from './_lib/city-permits-la';
import { fetchSfPermitsByZip, SF_SOURCE } from './_lib/city-permits-sf';
import { fetchOaklandPermitsByZip, OAKLAND_SOURCE } from './_lib/city-permits-oakland';
import { fetchSanJosePermitsByZip, SANJOSE_SOURCE } from './_lib/city-permits-sanjose';
import { fetchRiversidePermitsByZip, RIVERSIDE_SOURCE } from './_lib/city-permits-riverside';
import { fetchPhoenixPermitsByZip, PHOENIX_SOURCE } from './_lib/city-permits-phoenix';
import {
  saveScore,
  getScoreByZip,
  logRefresh,
  makeRunId,
} from './_lib/submarket-store';
import type {
  SubmarketScore,
  RefreshLogEntry,
} from './_lib/submarket-types';
import { requireSession, isAdminEmail } from './_lib/auth';

/**
 * Registry of city permit fetchers. Each entry: a map from ZIP → unit
 * count and a source label. Add new cities here as their adapters
 * land in follow-up waves.
 */
interface CityFetchResult {
  byZip: Map<string, { permits: number; units: number | null; breakdown: Record<string, number> }>;
  source: string;
  cityName: string;
}

async function fetchAllCities(): Promise<CityFetchResult[]> {
  const out: CityFetchResult[] = [];

  try {
    const austin = await fetchAustinPermitsByZip();
    out.push({
      byZip: austin,
      source: AUSTIN_SOURCE,
      cityName: 'Austin, TX',
    });
  } catch (err) {
    console.error('[austin] permit fetch failed', err);
    // Re-throw so the top-level error handler captures it in the
    // refresh log rather than silently swallowing.
    throw new Error(
      `Austin permit fetch failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  try {
    const dallas = await fetchDallasPermitsByZip();
    out.push({
      byZip: dallas,
      source: DALLAS_SOURCE,
      cityName: 'Dallas, TX',
    });
  } catch (err) {
    console.error('[dallas] permit fetch failed', err);
    // Non-fatal: skip Dallas, let other cities run.
    // Dallas's error will show up in the collected cityErrors below.
    (globalThis as any).__dallasError =
      err instanceof Error ? err.message.slice(0, 200) : String(err);
  }

  const tryCity = async (
    name: string,
    source: string,
    fn: () => Promise<Map<string, { permits: number; units: number | null; breakdown: Record<string, number> }>>
  ) => {
    try {
      const byZip = await fn();
      out.push({ byZip, source, cityName: name });
    } catch (err) {
      console.error(`[${name}] permit fetch failed`, err);
      // Non-fatal — surface error to refresh log without blocking other cities
      throw new Error(
        `${name}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  // Each of these throws if it fails; we want errors visible per city.
  // Wrap each in try/catch so one city's failure doesn't block others.
  const cityAttempts: Array<{ name: string; source: string; fn: () => Promise<any> }> = [
    { name: 'Miami', source: MIAMI_SOURCE, fn: fetchMiamiPermitsByZip },
    { name: 'Los Angeles', source: LA_SOURCE, fn: fetchLaPermitsByZip },
    { name: 'San Francisco', source: SF_SOURCE, fn: fetchSfPermitsByZip },
    { name: 'Oakland', source: OAKLAND_SOURCE, fn: fetchOaklandPermitsByZip },
    { name: 'San Jose', source: SANJOSE_SOURCE, fn: fetchSanJosePermitsByZip },
    { name: 'Riverside', source: RIVERSIDE_SOURCE, fn: fetchRiversidePermitsByZip },
    { name: 'Phoenix', source: PHOENIX_SOURCE, fn: fetchPhoenixPermitsByZip },
  ];

  const cityErrors: string[] = [];
  if ((globalThis as any).__dallasError) {
    cityErrors.push(`Dallas: ${(globalThis as any).__dallasError}`);
    delete (globalThis as any).__dallasError;
  }
  for (const attempt of cityAttempts) {
    try {
      const byZip = await attempt.fn();
      out.push({ byZip, source: attempt.source, cityName: attempt.name });
    } catch (err) {
      cityErrors.push(
        `${attempt.name}: ${err instanceof Error ? err.message.slice(0, 200) : 'error'}`
      );
    }
  }

  // Attach city errors to the first result so they surface in the log
  if (cityErrors.length > 0 && out.length > 0) {
    (out[0] as any).__cityErrors = cityErrors;
  }

  return out;
}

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

  const runId = makeRunId('city-permits');
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let written = 0;

  // Write initial "running" log entry so we can see the function started
  await logRefresh({
    run_id: runId,
    source: 'city-permits',
    started_at: startedAt,
    finished_at: null,
    status: 'partial',
    records_written: 0,
    errors: ['[running — will update on completion]'],
  });

  try {
    const results = await fetchAllCities();
    if (results.length === 0) {
      errors.push('No city adapters returned data');
    }

    // Merge all city results into a single ZIP → aggregate map
    // Capture per-city errors from fetchAllCities for the refresh log
    const cityLevelErrors: string[] =
      (results[0] as any)?.__cityErrors || [];
    errors.push(...cityLevelErrors);

    const combined = new Map<
      string,
      {
        permits: number;
        units: number | null;
        breakdown: Record<string, number>;
        source: string;
      }
    >();
    for (const res of results) {
      for (const [zip, agg] of res.byZip) {
        combined.set(zip, {
          permits: agg.permits,
          units: agg.units,
          breakdown: agg.breakdown,
          source: res.source,
        });
      }
    }

    // Write each ZIP's permit data
    for (const [zip, { permits, units, breakdown, source }] of combined) {
      try {
        const rec = await getScoreByZip(zip);
        if (!rec) {
          // ZIP not yet in our store (needs Census ACS ingestion first)
          continue;
        }
        const now = new Date().toISOString();
        const updated: SubmarketScore = {
          ...rec,
          pipeline: {
            ...rec.pipeline,
            permits_12mo: Math.round(permits),
            // Store units permitted in under_construction slot temporarily
            // until we add a dedicated permits_units_12mo field.
            under_construction: units != null ? Math.round(units) : rec.pipeline.under_construction,
            source: topClassesForSource(source, breakdown),
            confidence: 'high',
            last_refresh: now,
          },
          as_of: now,
          meta: {
            ...rec.meta,
            data_sources: Array.from(
              new Set([...rec.meta.data_sources, source])
            ),
            last_full_refresh: now,
          },
        };
        await saveScore(updated);
        written += 1;
      } catch (err) {
        errors.push(
          `ZIP ${zip}: ${err instanceof Error ? err.message : String(err)}`
        );
        if (errors.length > 50) break;
      }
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
    source: 'city-permits',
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

function topClassesForSource(
  source: string,
  breakdown: Record<string, number>
): string {
  const entries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return source;
  const top = entries
    .slice(0, 3)
    .map(([c, n]) => `${c}: ${n}`)
    .join('; ');
  return `${source} \u2014 ${top}`;
}

export const config = {
  path: '/api/ingest-city-permits-background',
};
