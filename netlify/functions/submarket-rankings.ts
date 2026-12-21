/**
 * Submarket rankings · public API (Wave 17.21)
 *
 * GET /api/submarket-rankings?zip=NNNNN
 *
 * For the given ZIP, returns its rank and percentile within its parent
 * metro on each measurable metric. Students see how their candidate
 * submarket stacks against the ~40 other ZIPs in the same MSA.
 */

import type { Context } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getScoreByZip, getCbsaIndex } from './_lib/submarket-store';
import type { SubmarketScore } from './_lib/submarket-types';

interface MetricSpec {
  key: string;
  label: string;
  higherIsBetter: boolean;
  extract: (s: SubmarketScore) => number | null;
}

const METRICS: MetricSpec[] = [
  { key: 'score', label: 'Submarket score', higherIsBetter: true,
    extract: (s) => s.verdict?.score || null },
  { key: 'pop_growth_5y', label: 'Pop growth 5-yr', higherIsBetter: true,
    extract: (s) => s.demand?.pop_growth_5y },
  { key: 'pop_growth_2y', label: 'Pop growth 2-yr', higherIsBetter: true,
    extract: (s) => s.demand?.pop_growth_2y },
  { key: 'rent_growth_5y', label: 'Rent growth 5-yr', higherIsBetter: true,
    extract: (s) => s.demand?.rent_growth_5y },
  { key: 'rent_growth_2y', label: 'Rent growth 2-yr', higherIsBetter: true,
    extract: (s) => s.demand?.rent_growth_2y },
  { key: 'income_growth_5y', label: 'Income growth 5-yr', higherIsBetter: true,
    extract: (s) => s.demand?.income_growth_5y },
  { key: 'value_growth_5y', label: 'Home value growth 5-yr', higherIsBetter: true,
    extract: (s) => s.character?.value_growth_5y },
  { key: 'absorption', label: 'Absorption (units/mo)', higherIsBetter: true,
    extract: (s) => s.absorption?.units_per_month },
  { key: 'rental_vacancy', label: 'Rental vacancy (tighter = better)', higherIsBetter: false,
    extract: (s) => s.supply?.rental_vacancy_rate },
  { key: 'rent_burden', label: 'Rent burden (lower = better)', higherIsBetter: false,
    extract: (s) => s.demand?.rent_burden_median },
  { key: 'price_to_rent', label: 'Price-to-rent', higherIsBetter: false,
    extract: (s) => s.character?.price_to_rent },
];

interface RankRow {
  metric: string;
  label: string;
  value: number | null;
  rank: number | null;
  total: number;
  percentile: number | null;
  higher_is_better: boolean;
}

export default async function handler(
  req: Request,
  _ctx: Context
): Promise<Response> {
  try {
    const session = await requireSession(req);
    if (!session) return json({ error: 'Unauthorized' }, 401);
  } catch {
    return json({ error: 'Unauthorized' }, 401);
  }

  const url = new URL(req.url);
  const zip = (url.searchParams.get('zip') || '').trim();
  if (!/^\d{5}$/.test(zip)) {
    return json({ error: 'zip must be 5 digits' }, 400);
  }

  const target = await getScoreByZip(zip);
  if (!target) return json({ zip, found: false, peers: [] });

  const targetCbsa = target.cbsa;
  if (!targetCbsa) {
    return json({
      zip,
      found: true,
      error: 'ZIP has no CBSA — ranking requires MSA context',
      peers: [],
    });
  }

  // Gather peer submarkets from the CBSA index (Wave 17.21 index).
  // One blob read for the list of peer ZIPs, then parallel fetch each.
  // ~50 reads total vs 33K before.
  const peerZips = await getCbsaIndex(targetCbsa);
  if (peerZips.length === 0) {
    return json({
      zip,
      found: true,
      cbsa: targetCbsa,
      metro_name: target.name,
      peer_count: 0,
      rankings: [],
      note: 'CBSA index empty — re-run Census ACS ingestion to build it',
    });
  }
  const peers: SubmarketScore[] = [];
  const peerRecs = await Promise.all(peerZips.map((z) => getScoreByZip(z)));
  for (const rec of peerRecs) if (rec) peers.push(rec);

  const rankings: RankRow[] = METRICS.map((m) => {
    const vals: Array<{ zip: string; v: number }> = peers
      .map((p) => ({ zip: p.zip, v: m.extract(p) as number | null }))
      .filter((x): x is { zip: string; v: number } => x.v != null && Number.isFinite(x.v));

    vals.sort((a, b) => (m.higherIsBetter ? b.v - a.v : a.v - b.v));
    const total = vals.length;
    const idx = vals.findIndex((x) => x.zip === zip);
    const value = m.extract(target);
    if (idx < 0 || value == null) {
      return {
        metric: m.key,
        label: m.label,
        value: value,
        rank: null,
        total,
        percentile: null,
        higher_is_better: m.higherIsBetter,
      };
    }
    const rank = idx + 1;
    const percentile = total > 1 ? Math.round(((total - rank) / (total - 1)) * 100) : 50;
    return {
      metric: m.key,
      label: m.label,
      value,
      rank,
      total,
      percentile,
      higher_is_better: m.higherIsBetter,
    };
  });

  return json({
    zip,
    found: true,
    cbsa: targetCbsa,
    metro_name: target.name,
    peer_count: peers.length,
    rankings,
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/submarket-rankings',
};
