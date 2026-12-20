/**
 * Admin · list recent submarket refresh log entries (Wave 17.13 fix4)
 * GET /api/admin/submarket-refresh-log
 */

import type { Context } from '@netlify/functions';
import { requireSession, isAdminEmail } from './_lib/auth';
import { listRecentRefreshes } from './_lib/submarket-store';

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

  const entries = await listRecentRefreshes(20);
  return json({ entries });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export const config = {
  path: '/api/admin/submarket-refresh-log',
};
