/**
 * Market Score usage helpers · Wave 17.6
 *
 * Centralises the rate limit (D) + access log (C) logic so the
 * market-score-data endpoint stays focused on guard + response shape.
 *
 * Storage: Netlify Blobs. Two shapes live in the same store:
 *
 *   • `rate/<userId>/<hourBucket>`  → number of requests this user made
 *     during that hour bucket. hourBucket = `YYYY-MM-DD-HH` (UTC).
 *     Expires naturally by never being read again; a sweeper cleanup is
 *     optional but not required (each key is < 100 bytes).
 *
 *   • `log/<userId>`                 → rolling array of recent accesses,
 *     oldest trimmed when the array exceeds LOG_KEEP. Each entry:
 *     { ts: ISO8601, ip: string, ua: string }. Admin can read this to
 *     eyeball sharing — same account from three IPs across three cities
 *     in the same hour is a strong tell.
 *
 * Why Netlify Blobs rather than a counter header?
 *   Headers don't survive across function cold starts, and we need the
 *   rate limit to be enforced per user, not per edge node. Blobs are
 *   consistent and already in the project (weekly-reads uses them).
 */

import { getStore, Store } from '@netlify/blobs';

const STORE_NAME = 'market-score-usage';

const HOURLY_LIMIT = 30; // requests / user / hour
const LOG_KEEP = 100; // most-recent accesses retained per user

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  limit: number;
  resetAt: string; // ISO8601 start of next hour bucket
}

export interface AccessLogEntry {
  ts: string;
  ip: string;
  ua: string;
}

function store(): Store {
  return getStore(STORE_NAME);
}

function hourBucket(now: Date = new Date()): string {
  // UTC bucket · "YYYY-MM-DD-HH"
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}-${hh}`;
}

function nextBucketIso(now: Date = new Date()): string {
  const d = new Date(now.getTime());
  d.setUTCMinutes(0, 0, 0);
  d.setUTCHours(d.getUTCHours() + 1);
  return d.toISOString();
}

/**
 * Atomic-ish increment via get → +1 → set. Netlify Blobs doesn't offer
 * a primitive atomic increment, so a true concurrent burst could skip
 * a slot. For a 30/hr limit this is fine — the worst case is a user
 * squeaking past by one or two, which is immaterial. If this ever needs
 * to be tighter, swap in Netlify's conditional-write (`If-Match: etag`)
 * via the REST API.
 */
export async function checkAndIncrementRateLimit(userId: string): Promise<RateLimitResult> {
  const s = store();
  const bucket = hourBucket();
  const key = `rate/${userId}/${bucket}`;

  const raw = await s.get(key);
  const current = raw ? Number(raw) : 0;

  if (current >= HOURLY_LIMIT) {
    return {
      ok: false,
      remaining: 0,
      limit: HOURLY_LIMIT,
      resetAt: nextBucketIso(),
    };
  }

  await s.set(key, String(current + 1));
  return {
    ok: true,
    remaining: HOURLY_LIMIT - (current + 1),
    limit: HOURLY_LIMIT,
    resetAt: nextBucketIso(),
  };
}

/**
 * Append a single access record. Trims to the most-recent LOG_KEEP
 * entries. Never throws — a failure here should not block a legitimate
 * read of the dataset; it is logged and swallowed.
 */
export async function logAccess(userId: string, entry: AccessLogEntry): Promise<void> {
  try {
    const s = store();
    const key = `log/${userId}`;
    const prev = ((await s.get(key, { type: 'json' })) as AccessLogEntry[] | null) ?? [];
    prev.push(entry);
    while (prev.length > LOG_KEEP) prev.shift();
    await s.setJSON(key, prev);
  } catch (err) {
    console.warn('[market-score-usage] log append failed', err);
  }
}

/**
 * Read the most-recent access log for a user. Used by the admin review
 * surface (not yet built in this wave — this is the read side waiting
 * for the Wave 17.8 admin usage dashboard).
 */
export async function readAccessLog(userId: string): Promise<AccessLogEntry[]> {
  try {
    const s = store();
    const key = `log/${userId}`;
    return ((await s.get(key, { type: 'json' })) as AccessLogEntry[] | null) ?? [];
  } catch (err) {
    console.warn('[market-score-usage] log read failed', err);
    return [];
  }
}

export const RATE_LIMIT_CONSTANTS = {
  HOURLY_LIMIT,
  LOG_KEEP,
  STORE_NAME,
} as const;
