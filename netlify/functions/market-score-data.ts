import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getUserByEmail, hasActiveAccess } from './_lib/store';
import { error, handleOptions } from './_lib/response';
import {
  checkAndIncrementRateLimit,
  logAccess,
  RATE_LIMIT_CONSTANTS,
} from './_lib/market-score-usage';
import marketScoreData from './_lib/market-score-data.json';

/**
 * Members-only · GET /api/market-score/data · Wave 17.6
 *
 * Wave 17.5 shipped the auth-guarded endpoint. Wave 17.6 layers on:
 *   • (B) iframe-block headers so a hostile site cannot wrap the data
 *     endpoint (or its response) inside a cross-origin frame
 *   • (C) per-request access logging (IP + UA + timestamp) so admins
 *     can spot credential sharing after the fact
 *   • (D) 30 requests / user / hour rate limit so a scraping loop
 *     doesn't siphon the dataset en masse. Normal use (opening the
 *     page, refreshing a handful of times, comparing markets) stays
 *     well under the cap.
 *
 * Pipeline, top-to-bottom:
 *   OPTIONS → CORS preflight
 *   Non-GET → 405
 *   requireSession() → 401 if no / invalid bearer
 *   getUserByEmail() → 404 if the session's email has no user row
 *   hasActiveAccess() → 403 if subscription has lapsed
 *   checkAndIncrementRateLimit() → 429 if over 30 req/hr for this user
 *   logAccess() → fire-and-forget, never blocks the response
 *   Return the dataset with private cache + iframe-block headers
 */

const ALLOWED_ORIGINS = new Set([
  'https://resciapropertiesmentorship.com',
  'https://www.resciapropertiesmentorship.com',
  'http://localhost:3000',
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allow =
    origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://resciapropertiesmentorship.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/**
 * Security headers applied to every non-OPTIONS response. The CSP's
 * frame-ancestors directive is the modern replacement for X-Frame-Options
 * but we send both for older-browser coverage.
 */
const SECURITY_HEADERS = {
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

function clientIp(req: Request): string {
  // Netlify preserves the real client IP in x-nf-client-connection-ip and
  // also in x-forwarded-for (first entry). Fall back to the Fetch API's
  // connection info if available.
  return (
    req.headers.get('x-nf-client-connection-ip') ||
    (req.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim() ||
    'unknown'
  );
}

export default async (req: Request): Promise<Response> => {
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin);
  const baseHeaders = {
    'Content-Type': 'application/json',
    'Cache-Control': 'private, no-store',
    ...SECURITY_HEADERS,
    ...cors,
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== 'GET') {
    return error('Method not allowed', 405);
  }

  const session = await requireSession(req);
  if (!session) {
    return new Response(JSON.stringify({ error: 'Not authenticated' }), {
      status: 401,
      headers: baseHeaders,
    });
  }

  try {
    const user = await getUserByEmail(session.email);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Account not found' }), {
        status: 404,
        headers: baseHeaders,
      });
    }

    if (!hasActiveAccess(user)) {
      return new Response(JSON.stringify({ error: 'Access ended' }), {
        status: 403,
        headers: baseHeaders,
      });
    }

    // Rate limit check (D). Bumped per-user, per-hour. Admin accounts are
    // NOT exempt — if an admin somehow manages 30 reads/hr, something is
    // off and the 429 forces it to the surface.
    const rl = await checkAndIncrementRateLimit(user.id ?? session.email);
    if (!rl.ok) {
      return new Response(
        JSON.stringify({
          error: 'Rate limit exceeded',
          limit: rl.limit,
          resetAt: rl.resetAt,
        }),
        {
          status: 429,
          headers: {
            ...baseHeaders,
            'Retry-After': String(
              Math.max(1, Math.ceil((new Date(rl.resetAt).getTime() - Date.now()) / 1000))
            ),
            'X-RateLimit-Limit': String(rl.limit),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rl.resetAt,
          },
        }
      );
    }

    // Access log (C). Fire-and-forget — never block the response on a log
    // write failure. The void operator makes the floating promise intent
    // explicit for linters that flag unhandled promises.
    void logAccess(user.id ?? session.email, {
      ts: new Date().toISOString(),
      ip: clientIp(req),
      ua: req.headers.get('user-agent') ?? 'unknown',
    });

    return new Response(JSON.stringify(marketScoreData), {
      status: 200,
      headers: {
        ...baseHeaders,
        'X-RateLimit-Limit': String(rl.limit),
        'X-RateLimit-Remaining': String(rl.remaining),
        'X-RateLimit-Reset': rl.resetAt,
      },
    });
  } catch (err) {
    console.error('[market-score-data] error', err);
    return new Response(JSON.stringify({ error: 'Unable to load Market Score' }), {
      status: 500,
      headers: baseHeaders,
    });
  }
};

export const config: Config = {
  path: '/api/market-score/data',
};

// Re-exported so callers (tests, future admin-surface readouts) can find
// the same source-of-truth limit without string-matching the middle of
// this file. The 30-per-hour isn't magic, but it's the knob we'd turn.
export { RATE_LIMIT_CONSTANTS };
