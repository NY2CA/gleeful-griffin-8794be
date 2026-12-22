import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import {
  isAdminEmail,
  listAllUsers,
  hasActiveAccess,
  getProgress,
  type UserRecord,
} from './_lib/store';
import { json, error, handleOptions } from './_lib/response';
import { COURSES } from '../../src/data/courses';

// Wave 17.22 · Mastery-only roster. Filter out Foundations / other tracks.
const MASTERY_COURSES = COURSES.filter(c => c.id === 'multifamily-mastery');

/**
 * GET /api/admin/student-progress
 *
 * Admin-only. Returns a roster with per-user completion rolled up across
 * every known course. No password hashes or Stripe ids.
 */

interface StudentRow {
  id: string;
  email: string;
  name: string;
  plan: string | null;
  subscriptionStatus: string;
  lifetime: boolean;
  hasAccess: boolean;
  createdAt: string;
  lastActive: string | null;
  overallPercent: number;
  completedModules: number;
  totalModules: number;
  courses: Array<{
    courseId: string;
    title: string;
    completed: number;
    total: number;
    percent: number;
  }>;
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'GET') return error('Method not allowed', 405);

  const session = await requireSession(req);
  if (!session) return error('Not authenticated', 401);
  if (!isAdminEmail(session.email)) return error('Forbidden', 403);

  try {
    const users: UserRecord[] = await listAllUsers();
    const rows: StudentRow[] = await Promise.all(
      users.map(async (u) => {
        let progress: Record<string, Record<string, boolean>> = {};
        try {
          progress = await getProgress(u.id);
        } catch { progress = {}; }

        // lastActive lives in the progress blob under a special key
        const lastActive = (progress as unknown as { _lastActive?: string })._lastActive ?? null;

        let totalModules = 0;
        let completedModules = 0;
        const courses = MASTERY_COURSES.map((c) => {
          const modDone = Object.keys(progress[c.id] || {}).filter(
            (k) => !k.startsWith('_') && (progress[c.id] as Record<string, boolean>)[k]
          ).length;
          const modTotal = c.modules.length;
          totalModules += modTotal;
          completedModules += Math.min(modDone, modTotal);
          return {
            courseId: c.id,
            title: c.title,
            completed: Math.min(modDone, modTotal),
            total: modTotal,
            percent: modTotal ? Math.round((Math.min(modDone, modTotal) / modTotal) * 100) : 0,
          };
        });

        const overallPercent = totalModules
          ? Math.round((completedModules / totalModules) * 100)
          : 0;

        return {
          id: u.id,
          email: u.email,
          name: u.name,
          plan: u.plan ?? null,
          subscriptionStatus: u.subscriptionStatus ?? 'none',
          lifetime: Boolean(u.lifetimePurchasedAt),
          hasAccess: hasActiveAccess(u),
          createdAt: u.createdAt,
          lastActive,
          overallPercent,
          completedModules,
          totalModules,
          courses,
        };
      })
    );

    rows.sort((a, b) => (a.lastActive && b.lastActive
      ? (a.lastActive < b.lastActive ? 1 : -1)
      : (a.createdAt < b.createdAt ? 1 : -1)));

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const activeLast7 = rows.filter(
      (r) => r.lastActive && new Date(r.lastActive).getTime() >= sevenDaysAgo
    ).length;

    const avgCompletion = rows.length
      ? Math.round(rows.reduce((s, r) => s + r.overallPercent, 0) / rows.length)
      : 0;

    return json({
      rows,
      summary: {
        totalStudents: rows.length,
        avgCompletionPercent: avgCompletion,
        activeLast7Days: activeLast7,
      },
      courses: MASTERY_COURSES.map((c) => ({ id: c.id, title: c.title, moduleCount: c.modules.length })),
    });
  } catch (err) {
    console.error('[admin-student-progress] error', err);
    return error('Unable to load student progress', 500);
  }
};

export const config: Config = {
  path: '/api/admin/student-progress',
};
