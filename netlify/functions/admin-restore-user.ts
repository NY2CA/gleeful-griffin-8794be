import type { Config } from '@netlify/functions';
import { requireSession, normalizeEmail } from './_lib/auth';
import { isAdminEmail, getUserByEmail, saveUser } from './_lib/store';
import { json, error, handleOptions, parseJsonBody } from './_lib/response';

/**
 * POST /api/admin/restore-user · Wave 17.7
 *
 * Reverses a soft-delete. Clears `deletedAt` and `deletedBy` on the
 * target user so they re-appear in the admin member list and can log
 * in again. Only works within the 30-day recovery window — a future
 * admin-purge-expired function hard-deletes anything older.
 *
 * Body: { email: string }
 *
 * Returns 404 if the user isn't soft-deleted (nothing to restore).
 */

interface Body {
  email?: string;
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'POST') return error('Method not allowed', 405);

  const session = await requireSession(req);
  if (!session) return error('Not authenticated', 401);
  if (!isAdminEmail(session.email)) return error('Forbidden', 403);

  try {
    const body = await parseJsonBody<Body>(req);
    const email = normalizeEmail(body.email || '');
    if (!email) return error('email is required', 400);

    const user = await getUserByEmail(email);
    if (!user) return error('User not found', 404);

    if (!user.deletedAt) {
      return error('User is not soft-deleted — nothing to restore', 409);
    }

    user.deletedAt = undefined;
    user.deletedBy = undefined;
    await saveUser(user);

    return json({ ok: true, email: user.email });
  } catch (err) {
    console.error('[admin-restore-user] error', err);
    return error('Unable to restore user', 500);
  }
};

export const config: Config = {
  path: '/api/admin/restore-user',
};
