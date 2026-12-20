/**
 * Admin · get submarket record (Wave 17.13)
 *
 * GET /api/admin/submarket-get?zip=NNNNN
 *
 * Returns the full SubmarketScore record for a given ZIP. Admin-only.
 * Used by the /admin/submarket page to spot-check ingested data.
 */

import type { Context } from '@netlify/functions';
import { requireSession, isAdminEmail } from './_lib/auth';
import { getScoreByZip } from './_lib/submarket-store';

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

  const url = new URL(req.url);
  const zip = (url.searchParams.get('zip') || '').trim();
  if (!/^\d{5}$/.test(zip)) {
    return json({ error: 'zip must be 5 digits' }, 400);
  }

  const record = await getScoreByZip(zip);
  if (!record) {
    return json({ zip, found: false });
  }
  return json({ zip, found: true, record });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/admin/submarket-get',
};
