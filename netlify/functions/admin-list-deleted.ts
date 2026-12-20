import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { isAdminEmail, listAllUsers } from './_lib/store';
import { json, error, handleOptions } from './_lib/response';

/**
 * GET /api/admin/list-deleted · Wave 17.8
 *
 * Returns the soft-deleted users (those with `deletedAt` set) plus
 * their days-remaining until the scheduled purge hard-deletes them.
 * Restricted to ADMIN_EMAILS. Used by the /admin/deleted page.
 */

const PURGE_WINDOW_DAYS = 30;

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'GET') return error('Method not allowed', 405);

  const session = await requireSession(req);
  if (!session) return error('Not authenticated', 401);
  if (!isAdminEmail(session.email)) return error('Forbidden', 403);

  try {
    const all = await listAllUsers();
    const now = Date.now();
    const rows = all
      .filter((u) => !!u.deletedAt)
      .map((u) => {
        const deletedAt = u.deletedAt as string;
        const t = Date.parse(deletedAt);
        const msElapsed = Number.isFinite(t) ? now - t : 0;
        const daysElapsed = Math.floor(msElapsed / (24 * 60 * 60 * 1000));
        const daysRemaining = Math.max(0, PURGE_WINDOW_DAYS - daysElapsed);
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          deletedAt,
          deletedBy: u.deletedBy ?? null,
          daysRemaining,
          purgeAt: new Date(t + PURGE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString(),
        };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    return json({ ok: true, rows, purgeWindowDays: PURGE_WINDOW_DAYS });
  } catch (err) {
    console.error('[admin-list-deleted] error', err);
    return error('Unable to list deleted users', 500);
  }
};

export const config: Config = {
  path: '/api/admin/list-deleted',
};
