import type { Config } from '@netlify/functions';
import { requireSession } from './_lib/auth';
import { getUserByEmail, hasActiveAccess } from './_lib/store';
import { error, handleOptions } from './_lib/response';
import marketScoreData from './_lib/market-score-data.json';

/**
 * Members-only · GET /api/market-score/data · Wave 17.5
 *
 * Returns the Rescia Market Score dataset (~361 KB) to the authenticated
 * Mastery member who still has active access. The dataset itself is
 * bundled with the function at build time (see _lib/market-score-data.json),
 * so no outbound I/O is needed — the function is just the guard.
 *
 * Why not /public?
 *   Files under /public are served by Netlify's CDN without going through
 *   any auth check. Putting data.json there would make the entire dataset
 *   downloadable by any visitor who knew the URL, which defeats the
 *   current-student gate. Instead we serve it from a Netlify Function that
 *   runs requireSession() + hasActiveAccess() first.
 *
 * Why also check hasActiveAccess?
 *   requireSession() verifies the member is signed in. hasActiveAccess
 *   verifies the subscription is still live. A member whose subscription
 *   ends keeps a valid session cookie until it expires but should not
 *   keep access to the tool. Re-checking here matches the client-side
 *   useBilling().hasAccess gate on the course page — if either falls, the
 *   Market Score closes.
 *
 * Response:
 *   200 Array<MetroRecord>                  · same shape the artifact JS expects
 *   401 { error: 'Not authenticated' }      · no / invalid bearer
 *   403 { error: 'Access ended' }           · signed in but hasAccess=false
 *   404 { error: 'Account not found' }      · session valid but no user row
 *   405 { error: 'Method not allowed' }     · non-GET / non-OPTIONS
 *   500 on unexpected failure
 *
 * Headers:
 *   Cache-Control: private, no-store   · never cached by shared caches
 *   X-Robots-Tag: noindex, nofollow    · not indexed even if URL leaks
 *
 * CORS: GET-only, Authorization header allowed, Origin echoed. Unlike
 * /api/weekly-reads this endpoint does NOT use wildcard CORS — it's
 * meant for the mentorship site itself, served same-origin. Narrowing
 * the allow list avoids a leaked token being usable from a third-party
 * origin in a user's browser.
 */

const ALLOWED_ORIGINS = new Set([
  'https://resciapropertiesmentorship.com',
  'https://www.resciapropertiesmentorship.com',
  // Netlify deploy previews follow the pattern deploy-preview-*--<site>.netlify.app
  // We allow the production app host, the apex, and local dev; previews that need
  // to test should be opened on the deploy URL directly (same-origin).
  'http://localhost:3000',
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://resciapropertiesmentorship.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export default async (req: Request): Promise<Response> => {
  const origin = req.headers.get('origin');
  const cors = corsHeaders(origin);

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
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
        ...cors,
      },
    });
  }

  try {
    const user = await getUserByEmail(session.email);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Account not found' }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
          ...cors,
        },
      });
    }

    if (!hasActiveAccess(user)) {
      return new Response(JSON.stringify({ error: 'Access ended' }), {
        status: 403,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
          ...cors,
        },
      });
    }

    // Everything checked out. Return the dataset. The artifact JS expects
    // a top-level JSON array; marketScoreData is already that shape.
    return new Response(JSON.stringify(marketScoreData), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        ...cors,
      },
    });
  } catch (err) {
    console.error('[market-score-data] error', err);
    return new Response(JSON.stringify({ error: 'Unable to load Market Score' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
        ...cors,
      },
    });
  }
};

export const config: Config = {
  path: '/api/market-score/data',
};
