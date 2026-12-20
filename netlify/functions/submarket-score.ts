/**
 * Submarket Score · public API (Wave 17.15)
 *
 * GET /api/submarket-score?zip=NNNNN
 *
 * Returns the stored SubmarketScore record for the given ZIP. Any
 * authenticated Mastery member can read. Future wave will gate this
 * to Mastery Live only once the tier infrastructure is in place.
 */

import type { Context } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getScoreByZip } from './_lib/submarket-store';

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

  const record = await getScoreByZip(zip);
  return json({ zip, found: !!record, record: record ?? null });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/submarket-score',
};
