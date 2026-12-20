import type { Config } from '@netlify/functions';
import { listAllUsers, deleteUserRecord } from './_lib/store';

/**
 * Scheduled · daily at 03:00 UTC · Wave 17.8
 *
 * Finds users with `deletedAt` older than PURGE_WINDOW_DAYS and hard-
 * deletes them from the store. Runs as a Netlify Scheduled Function so
 * it fires on its own schedule without needing the admin UI.
 *
 * Soft-delete happened in `/api/admin/delete-users` (Wave 17.7). This
 * closes the loop — after 30 days the user record is permanently
 * removed from storage so recovery is no longer possible.
 *
 * The daily 03:00 UTC cadence is a compromise: late enough in the US
 * window that admin activity is unlikely, early enough in the Europe
 * window that a purge collision with an admin viewing the deleted list
 * is extremely rare.
 *
 * Config in netlify.toml:
 *
 *   [[functions]]
 *     name = "scheduled-purge-deleted"
 *     schedule = "0 3 * * *"
 */

const PURGE_WINDOW_DAYS = 30;

export default async (req: Request): Promise<Response> => {
  const windowMs = PURGE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - windowMs;

  const purged: Array<{ email: string; deletedAt: string; deletedBy?: string }> = [];
  const failed: Array<{ email: string; error: string }> = [];

  try {
    const all = await listAllUsers();
    const candidates = all.filter((u) => {
      if (!u.deletedAt) return false;
      const t = Date.parse(u.deletedAt);
      return Number.isFinite(t) && t < cutoff;
    });

    console.log(
      `[scheduled-purge-deleted] considering ${candidates.length} candidate(s) older than ${PURGE_WINDOW_DAYS} days`
    );

    for (const u of candidates) {
      try {
        await deleteUserRecord(u);
        purged.push({
          email: u.email,
          deletedAt: u.deletedAt as string,
          deletedBy: u.deletedBy,
        });
        console.log(
          `[scheduled-purge-deleted] purged ${u.email} (soft-deleted ${u.deletedAt} by ${u.deletedBy ?? 'unknown'})`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        failed.push({ email: u.email, error: message });
        console.error(`[scheduled-purge-deleted] failed on ${u.email}:`, err);
      }
    }
  } catch (err) {
    console.error('[scheduled-purge-deleted] fatal', err);
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      windowDays: PURGE_WINDOW_DAYS,
      purgedCount: purged.length,
      failedCount: failed.length,
      purged,
      failed,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
};

export const config: Config = {
  schedule: '@daily',
};
