// Wave 17.22 · Tiered rankings endpoint
// Returns metro + state + national (top 250) rankings for one ZIP
// across the same metrics the panel displays.

import type { Handler } from '@netlify/functions';
import { getScoreByZip } from './_lib/submarket-store';
import { getCbsaIndex } from './_lib/submarket-store';
import { getStateIndex, getNationalTop250 } from './_lib/submarket-store';
import { zipToStateAbbr, stateAbbrToName } from './_lib/zip-to-state';

type Tier = 'metro' | 'state' | 'national';

interface RankRow {
  metric: string;
  label: string;
  value: number | null;
  higher_is_better: boolean;
  metro:    { rank: number | null; total: number; percentile: number | null };
  state:    { rank: number | null; total: number; percentile: number | null };
  national: { rank: number | null; total: number; percentile: number | null };
}

interface TierMeta {
  scope_label: string;
  peer_count: number;
}

interface Resp {
  zip: string;
  found: boolean;
  tiers?: { metro: TierMeta; state: TierMeta; national: TierMeta };
  rankings?: RankRow[];
}

const METRICS: Array<{ key: string; label: string; higher: boolean; path: (s: any) => number | null | undefined }> = [
  { key: 'score',          label: 'Submarket score',        higher: true,  path: s => s?.verdict?.score_long },
  { key: 'pop_growth_5y',  label: 'Pop growth 5-yr',        higher: true,  path: s => s?.demand?.pop_growth_5y },
  { key: 'pop_growth_2y',  label: 'Pop growth 2-yr',        higher: true,  path: s => s?.demand?.pop_growth_2y },
  { key: 'rent_growth_5y', label: 'Rent growth 5-yr',       higher: true,  path: s => s?.demand?.rent_growth_5y },
  { key: 'rent_growth_2y', label: 'Rent growth 2-yr',       higher: true,  path: s => s?.demand?.rent_growth_2y },
  { key: 'income_growth_5y', label: 'Income growth 5-yr',   higher: true,  path: s => s?.demand?.income_growth_5y },
  { key: 'value_growth_5y',  label: 'Home value growth 5-yr', higher: true, path: s => s?.character?.value_growth_5y },
  { key: 'absorption',     label: 'Absorption (units/mo)',  higher: true,  path: s => s?.absorption?.units_per_month },
  { key: 'rental_vacancy', label: 'Rental vacancy',         higher: false, path: s => s?.supply?.rental_vacancy_rate },
  { key: 'rent_burden',    label: 'Rent burden (50%+ share)', higher: false, path: s => s?.demand?.rent_burden_50_plus_share },
  { key: 'price_to_rent',  label: 'Price-to-rent',          higher: false, path: s => s?.character?.price_to_rent },
];

function percentile(rank: number, total: number): number {
  if (!total || rank < 1) return 100;
  return Math.max(1, Math.min(100, Math.round((rank / total) * 100)));
}

async function loadScores(zips: string[]): Promise<Array<{ zip: string; score: any }>> {
  const results = await Promise.all(
    zips.map(async zip => {
      const score = await getScoreByZip(zip);
      return { zip, score };
    })
  );
  return results.filter(r => r.score);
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

export const handler: Handler = async (event) => {
  const zip = event.queryStringParameters?.zip?.trim();
  if (!zip) {
    return { statusCode: 400, body: JSON.stringify({ error: 'zip required' }) };
  }

  const targetScore = await getScoreByZip(zip);
  if (!targetScore) {
    const resp: Resp = { zip, found: false };
    return { statusCode: 200, body: JSON.stringify(resp) };
  }

  const targetCbsa: string = targetScore?.cbsa || '';
  const targetStateAbbr = zipToStateAbbr(zip);
  const targetStateName = targetStateAbbr ? stateAbbrToName(targetStateAbbr) : null;

  // --- METRO peers
  let metroZips: string[] = [];
  if (targetCbsa) {
    metroZips = await getCbsaIndex(targetCbsa);
    metroZips = metroZips.filter(z => z !== zip);
  }
  const metroScores = await loadScores(metroZips);

  // --- STATE peers
  let stateZips: string[] = [];
  if (targetStateAbbr) {
    stateZips = await getStateIndex(targetStateAbbr);
    stateZips = stateZips.filter(z => z !== zip);
  }
  const stateScores = await loadScores(stateZips);

  // --- NATIONAL top 250
  const nationalTop = await getNationalTop250();
  const nationalZips = nationalTop.map(e => e.zip).filter(z => z !== zip);
  const nationalScores = await loadScores(nationalZips);
  const inTop250 = nationalTop.some(e => e.zip === zip);

  const metroName = ((targetScore as { meta?: { metro_name?: string } } | null)?.meta?.metro_name) || targetCbsa || 'this metro';

  const rows: RankRow[] = METRICS.map(({ key, label, higher, path }) => {
    const targetVal = path(targetScore) ?? null;
    const mv = metroScores.map(r => path(r.score) as number | null | undefined);
    const sv = stateScores.map(r => path(r.score) as number | null | undefined);
    const nv = nationalScores.map(r => path(r.score) as number | null | undefined);

    const metro = rankPeer(targetVal, mv, higher);
    const state = rankPeer(targetVal, sv, higher);
    // National: only rank if target is in top 250 or compute against top 250 anyway
    const nat = rankPeer(targetVal, nv, higher);

    return {
      metric: key,
      label,
      value: typeof targetVal === 'number' ? targetVal : null,
      higher_is_better: higher,
      metro: {
        rank: metro.rank,
        total: metro.total + 1,
        percentile: metro.rank != null ? percentile(metro.rank, metro.total + 1) : null,
      },
      state: {
        rank: state.rank,
        total: state.total + 1,
        percentile: state.rank != null ? percentile(state.rank, state.total + 1) : null,
      },
      national: inTop250
        ? {
            rank: nat.rank,
            total: Math.min(250, nat.total + 1),
            percentile: nat.rank != null ? percentile(nat.rank, Math.min(250, nat.total + 1)) : null,
          }
        : { rank: null, total: 250, percentile: null },
    };
  });

  const resp: Resp = {
    zip,
    found: true,
    tiers: {
      metro:    { scope_label: metroName, peer_count: metroScores.length + 1 },
      state:    { scope_label: targetStateName || 'this state', peer_count: stateScores.length + 1 },
      national: { scope_label: 'Top 250 US submarkets', peer_count: inTop250 ? Math.min(250, nationalScores.length + 1) : 250 },
    },
    rankings: rows,
  };
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(resp),
  };
};

export const config = {
  path: '/api/submarket-rankings',
};
