/**
 * Submarket Rankings · tiered (metro / state / national top 250)
 *
 * GET /api/submarket-rankings?zip=NNNNN
 *
 * Returns rankings for the given ZIP across three peer sets:
 *   - metro: other ZIPs in the same CBSA
 *   - state: other ZIPs in the same US state
 *   - national: among the top 250 US submarkets by composite score
 */

import type { Context } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import {
  getScoreByZip,
  getCbsaIndex,
  getStateTop250,
  getNationalTop250,
} from './_lib/submarket-store';
import { zipToStateAbbr, stateAbbrToName } from './_lib/zip-to-state';

interface TierRank {
  rank: number | null;
  total: number;
  percentile: number | null;
}
interface RankRow {
  metric: string;
  label: string;
  value: number | null;
  higher_is_better: boolean;
  metro: TierRank;
  state: TierRank;
  national: TierRank;
}

type ScoreShape = {
  zip?: string;
  cbsa?: string;
  verdict?: { score_long?: number };
  demand?: {
    pop_growth_5y?: number;
    pop_growth_2y?: number;
    rent_growth_5y?: number;
    rent_growth_2y?: number;
    income_growth_5y?: number;
    rent_burden_50_plus_share?: number;
  };
  supply?: { rental_vacancy_rate?: number };
  absorption?: { units_per_month?: number };
  character?: {
    value_growth_5y?: number;
    price_to_rent?: number;
  };
  meta?: { metro_name?: string };
};

const METRICS: Array<{ key: string; label: string; higher: boolean; path: (s: ScoreShape) => number | null | undefined }> = [
  { key: 'score',           label: 'Submarket score',           higher: true,  path: s => {
    const v = (s as unknown as { verdict?: Record<string, unknown> })?.verdict || {};
    return (
      (v.score_long as number | undefined) ??
      (v.long_term as number | undefined) ??
      (v.score as number | undefined) ??
      (v.score_long_term as number | undefined) ??
      (v.long as number | undefined) ??
      ((s as unknown as { score?: number })?.score as number | undefined) ??
      null
    );
  } },
  { key: 'pop_growth_5y',   label: 'Pop growth 5-yr',           higher: true,  path: s => s?.demand?.pop_growth_5y },
  { key: 'pop_growth_2y',   label: 'Pop growth 2-yr',           higher: true,  path: s => s?.demand?.pop_growth_2y },
  { key: 'rent_growth_5y',  label: 'Rent growth 5-yr',          higher: true,  path: s => s?.demand?.rent_growth_5y },
  { key: 'rent_growth_2y',  label: 'Rent growth 2-yr',          higher: true,  path: s => s?.demand?.rent_growth_2y },
  { key: 'income_growth_5y',label: 'Income growth 5-yr',        higher: true,  path: s => s?.demand?.income_growth_5y },
  { key: 'value_growth_5y', label: 'Home value growth 5-yr',    higher: true,  path: s => s?.character?.value_growth_5y },
  { key: 'absorption',      label: 'Absorption (units/mo)',     higher: true,  path: s => s?.absorption?.units_per_month },
  { key: 'rental_vacancy',  label: 'Rental vacancy',            higher: false, path: s => s?.supply?.rental_vacancy_rate },
  { key: 'rent_burden',     label: 'Rent burden (50%+ share)',  higher: false, path: s => s?.demand?.rent_burden_50_plus_share },
  { key: 'price_to_rent',   label: 'Price-to-rent',             higher: false, path: s => s?.character?.price_to_rent },
];

function pctl(rank: number, total: number): number {
  if (!total || rank < 1) return 100;
  return Math.max(1, Math.min(100, Math.round((rank / total) * 100)));
}

function rankPeer(
  targetVal: number | null | undefined,
  peerVals: Array<number | null | undefined>,
  higher: boolean,
): { rank: number | null; total: number } {
  if (targetVal == null || !Number.isFinite(targetVal as number)) {
    const total = peerVals.filter(v => v != null && Number.isFinite(v as number)).length;
    return { rank: null, total };
  }
  const nums = peerVals.filter(v => v != null && Number.isFinite(v as number)) as number[];
  const total = nums.length;
  if (!total) return { rank: null, total: 0 };
  const better = nums.filter(v => higher ? v > (targetVal as number) : v < (targetVal as number)).length;
  return { rank: better + 1, total };
}

async function loadScores(zips: string[]): Promise<ScoreShape[]> {
  const CHUNK = 40;
  const out: ScoreShape[] = [];
  for (let i = 0; i < zips.length; i += CHUNK) {
    const batch = zips.slice(i, i + CHUNK);
    const results = await Promise.all(batch.map(async z => {
      try { return await getScoreByZip(z); } catch { return null; }
    }));
    for (const r of results) if (r) out.push(r as ScoreShape);
  }
  return out;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export default async function handler(
  req: Request,
  _ctx: Context,
): Promise<Response> {
  const url = new URL(req.url);
  const zip = (url.searchParams.get('zip') || '').trim();
  if (!/^\d{5}$/.test(zip)) {
    return json({ error: 'zip must be 5 digits' }, 400);
  }

  const targetScore = (await getScoreByZip(zip)) as ScoreShape | null;
  if (!targetScore) {
    return json({ zip, found: false });
  }

  const targetCbsa: string = targetScore?.cbsa || '';
  const targetStateAbbr = zipToStateAbbr(zip);
  const targetStateName = targetStateAbbr ? stateAbbrToName(targetStateAbbr) : null;

  let metroZips: string[] = [];
  if (targetCbsa) {
    metroZips = (await getCbsaIndex(targetCbsa)).filter(z => z !== zip);
  }
  const metroScores = await loadScores(metroZips).catch(() => [] as ScoreShape[]);

  let stateTop: Array<{zip: string; score: number}> = [];
  let stateZips: string[] = [];
  const inStateTop = !!(targetStateAbbr && (stateTop = await getStateTop250(targetStateAbbr)).some(e => e.zip === zip));
  if (targetStateAbbr) {
    stateZips = stateTop.map(e => e.zip).filter(z => z !== zip);
  }
  const stateScores = await loadScores(stateZips).catch(() => [] as ScoreShape[]);

  const nationalTop = await getNationalTop250();
  const nationalZips = nationalTop.map(e => e.zip).filter(z => z !== zip);
  const nationalScores = await loadScores(nationalZips).catch(() => [] as ScoreShape[]);
  const inTop250 = nationalTop.some(e => e.zip === zip);

  const metroName = targetScore?.meta?.metro_name || targetCbsa || 'this metro';

  const rows: RankRow[] = METRICS.map(({ key, label, higher, path }) => {
    const targetVal = path(targetScore) ?? null;
    const mv = metroScores.map(r => path(r) as number | null | undefined);
    const sv = stateScores.map(r => path(r) as number | null | undefined);
    const nv = nationalScores.map(r => path(r) as number | null | undefined);

    const m = rankPeer(targetVal, mv, higher);
    const st = rankPeer(targetVal, sv, higher);
    const nat = rankPeer(targetVal, nv, higher);

    return {
      metric: key,
      label,
      value: typeof targetVal === 'number' ? targetVal : null,
      higher_is_better: higher,
      metro: {
        rank: m.rank,
        total: m.total + 1,
        percentile: m.rank != null ? pctl(m.rank, m.total + 1) : null,
      },
      state: inStateTop
        ? {
            rank: st.rank,
            total: Math.min(250, st.total + 1),
            percentile: st.rank != null ? pctl(st.rank, Math.min(250, st.total + 1)) : null,
          }
        : { rank: null, total: 250, percentile: null },
      national: (key === 'score' && !inTop250)
        ? { rank: null, total: 250, percentile: null }
        : {
            rank: nat.rank,
            total: Math.min(250, nat.total + 1),
            percentile: nat.rank != null ? pctl(nat.rank, Math.min(250, nat.total + 1)) : null,
          },
    };
  });

  return json({
    zip,
    found: true,
    tiers: {
      metro:    { scope_label: metroName,                        peer_count: metroScores.length + 1 },
      state:    { scope_label: `Top 250 in ${targetStateName || 'state'}`, peer_count: inStateTop ? Math.min(250, stateScores.length + 1) : 250 },
      national: { scope_label: 'Top 250 US submarkets',          peer_count: inTop250 ? Math.min(250, nationalScores.length + 1) : 250 },
    },
    rankings: rows,
  });
}

export const config = {
  path: '/api/submarket-rankings',
};
