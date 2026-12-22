import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getProgress, saveProgress } from './_lib/store';
import { json, error, parseJsonBody, handleOptions } from './_lib/response';

/**
 * POST /api/topic/mark
 *   Body: { moduleId: string, topicId: string, status?: 'opened' | 'completed' }
 *
 * Stamps _topicProgress[moduleId][topicId] = status (default 'opened').
 * Also updates _lastTopic for the Resume shortcut.
 */
interface Body {
  moduleId?: string;
  topicId?: string;
  status?: 'opened' | 'completed';
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return handleOptions();
  if (req.method !== 'POST') return error('Method not allowed', 405);

  const claims = await requireSession(req);
  if (!claims) return error('Unauthorized', 401);

  let body: Body;
  try { body = await parseJsonBody<Body>(req); } catch { return error('Invalid JSON', 400); }
  const moduleId = (body.moduleId || '').trim();
  const topicId  = (body.topicId  || '').trim();
  const status   = body.status === 'completed' ? 'completed' : 'opened';
  if (!moduleId || !topicId) return error('moduleId and topicId required', 400);

  try {
    const prog = await getProgress(claims.sub);
    const next = { ...prog } as Record<string, unknown>;

    const topics = (next._topicProgress as Record<string, Record<string, string>> | undefined) || {};
    topics[moduleId] = { ...(topics[moduleId] || {}) };
    topics[moduleId][topicId] = status;
    next._topicProgress = topics;

    next._lastTopic = { moduleId, topicId };
    next._lastActive = new Date().toISOString();

    await saveProgress(claims.sub, next as unknown as Record<string, Record<string, boolean>>);
    return json({ ok: true, lastTopic: next._lastTopic });
  } catch (err) {
    console.error('[topic-mark] error', err);
    return error('Unable to save topic progress', 500);
  }
};

export const config: Config = {
  path: '/api/topic/mark',
};
