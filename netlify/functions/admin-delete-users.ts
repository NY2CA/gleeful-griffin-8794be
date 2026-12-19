import type { Config } from '@netlify/functions';
import { requireSession, normalizeEmail } from './_lib/auth';
import { isAdminEmail, getUserByEmail, saveUser } from './_lib/store';
import { json, error, handleOptions, parseJsonBody } from './_lib/response';

/**
 * POST /api/admin/delete-users · Wave 17.7
 *
 * Soft-deletes one or more user accounts. "Soft" means the user row
 * stays in the store — we set `deletedAt` (ISO8601) and `deletedBy`
 * (admin email) on it. The 30-day recovery window is interpreted by
 * the admin list endpoint (which filters deletedAt users out by
 * default) and by a future admin-purge-expired function that can hard-
 * delete anything past its window.
 *
 * Body: { emails: string[] }  — one or many
 *
 * Protections built in (per PLAN discussed with Lou):
 *   1. Admin cannot delete themselves         — skipped with reason
 *   2. Any isAdminEmail account is protected  — skipped with reason
 *   3. Already-deleted users are counted as   — a no-op success (idempotent)
 *      "deleted" so the UI doesn't error on a
 *      re-attempt
 *   4. Non-existent emails are reported as    — notFound, not an error
 *
 * Response:
 *   200 {
 *     ok: true,
 *     deleted:  string[]                     — successfully soft-deleted
 *     skipped:  Array<{email, reason}>        — protection hits
 *     notFound: string[]                     — email didn't match any user
 *   }
 *   400 if no emails provided
 *   401 if no session
 *   403 if session isn't an admin
 *   500 on unexpected failure
 *
 * Restricted to ADMIN_EMAILS (mirrors admin-revoke-access.ts).
 */

interface Body {
  emails?: string[];
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'POST') return error('Method not allowed', 405);

  const session = await requireSession(req);
  if (!session) return error('Not authenticated', 401);
  if (!isAdminEmail(session.email)) return error('Forbidden', 403);

  try {
    const body = await parseJsonBody<Body>(req);
    const emails = Array.isArray(body.emails)
      ? body.emails.map((e) => normalizeEmail(e || '')).filter(Boolean)
      : [];

    if (emails.length === 0) {
      return error('emails[] is required', 400);
    }

    const selfEmail = normalizeEmail(session.email);
    const now = new Date().toISOString();

    const results = {
      deleted: [] as string[],
      skipped: [] as Array<{ email: string; reason: string }>,
      notFound: [] as string[],
    };

    // Dedupe the incoming list so a double-select doesn't count twice.
    const uniqueEmails = Array.from(new Set(emails));

    for (const email of uniqueEmails) {
      // (1) Self-protection
      if (email === selfEmail) {
        results.skipped.push({
          email,
          reason: 'You cannot delete your own account',
        });
        continue;
      }

      // (2) Admin-account protection
      if (isAdminEmail(email)) {
        results.skipped.push({
          email,
          reason: 'Admin accounts are protected from bulk delete',
        });
        continue;
      }

      const user = await getUserByEmail(email);
      if (!user) {
        results.notFound.push(email);
        continue;
      }

      // (3) Idempotent: already soft-deleted = success no-op
      if (user.deletedAt) {
        results.deleted.push(email);
        continue;
      }

      // Soft-delete: set markers, leave everything else intact so recovery
      // is a one-field clear.
      user.deletedAt = now;
      user.deletedBy = session.email;
      await saveUser(user);
      results.deleted.push(email);
    }

    return json({ ok: true, ...results });
  } catch (err) {
    console.error('[admin-delete-users] error', err);
    return error('Unable to delete users', 500);
  }
};

export const config: Config = {
  path: '/api/admin/delete-users',
};
