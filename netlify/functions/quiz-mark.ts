import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getProgress, saveProgress } from './_lib/store';
import { json, error, parseJsonBody, handleOptions } from './_lib/response';

/**
 * POST /api/quiz/mark
 *   Body: { moduleId: string }
 *
 * Stamps _quizAttempts[moduleId] = true on the authenticated user's
 * progress blob. Idempotent — safe to re-send. Used by the course page
 * when the student reveals any quiz answer.
 */
interface Body { moduleId?: string }

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'POST') return error('Method not allowed', 405);

  const claims = await requireSession(req);
  if (!claims) return error('Unauthorized', 401);

  let body: Body;
  try { body = await parseJsonBody<Body>(req); } catch { return error('Invalid JSON body', 400); }
  const moduleId = (body.moduleId || '').trim();
  if (!moduleId) return error('moduleId required', 400);

  try {
    const prog = await getProgress(claims.sub);
    const next = { ...prog } as Record<string, unknown>;
    const attempts = (next._quizAttempts as Record<string, boolean> | undefined) || {};
    attempts[moduleId] = true;
    next._quizAttempts = attempts;
    next._lastActive = new Date().toISOString();
    await saveProgress(claims.sub, next as unknown as Record<string, Record<string, boolean>>);
    return json({ ok: true, attempts });
  } catch (err) {
    console.error('[quiz-mark] error', err);
    return error('Unable to save quiz attempt', 500);
  }
};

export const config: Config = {
  path: '/api/quiz/mark',
};
