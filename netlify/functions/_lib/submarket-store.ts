/**
 * Submarket Score · Netlify Blobs storage layer (Wave 17.12)
 *
 * Three namespaces, all strong-consistency since we re-score on every
 * refresh:
 *   - submarket-scores      · one blob per ZIP5
 *   - submarket-raw         · raw fetched payloads for re-scoring
 *   - submarket-refresh-log · audit trail
 */

import { getStore } from '@netlify/blobs';
import type {
  SubmarketScore,
  SubmarketRawRecord,
  RefreshLogEntry,
} from './submarket-types';

const scoresStore = () =>
  getStore({ name: 'submarket-scores', consistency: 'strong' });
const rawStore = () =>
  getStore({ name: 'submarket-raw', consistency: 'strong' });
const logStore = () =>
  getStore({ name: 'submarket-refresh-log', consistency: 'strong' });
const cbsaIndexStore = () =>
  getStore({ name: 'submarket-cbsa-index', consistency: 'strong' });

// --- SubmarketScore -----------------------------------------------------

export async function getScoreByZip(
  zip: string
): Promise<SubmarketScore | null> {
  const raw = await scoresStore().get(zip, { type: 'json' });
  return (raw as SubmarketScore | null) ?? null;
}

export async function saveScore(score: SubmarketScore): Promise<void> {
  await scoresStore().setJSON(score.zip, score);
}

export async function listScoreKeys(): Promise<string[]> {
  const out: string[] = [];
  const { blobs } = await scoresStore().list();
  for (const b of blobs) out.push(b.key);
  return out;
}

// --- Raw payload cache --------------------------------------------------

function rawKey(source: string, period: string, zip: string): string {
  return `${source}/${period}/${zip}`;
}

export async function getRaw<T = unknown>(
  source: string,
  period: string,
  zip: string
): Promise<SubmarketRawRecord<T> | null> {
  const raw = await rawStore().get(rawKey(source, period, zip), {
    type: 'json',
  });
  return (raw as SubmarketRawRecord<T> | null) ?? null;
}

export async function saveRaw<T = unknown>(
  source: string,
  period: string,
  zip: string,
  payload: T
): Promise<void> {
  const record: SubmarketRawRecord<T> = {
    source,
    period,
    zip,
    fetched_at: new Date().toISOString(),
    payload,
  };
  await rawStore().setJSON(rawKey(source, period, zip), record);
}

// --- Refresh log --------------------------------------------------------

export async function logRefresh(entry: RefreshLogEntry): Promise<void> {
  await logStore().setJSON(entry.run_id, entry);
}

export async function listRecentRefreshes(
  limit = 50
): Promise<RefreshLogEntry[]> {
  const { blobs } = await logStore().list();
  // list() returns by key; we store run_id as `{iso}-{source}` so string
  // sort is reverse-chronological if we prefix with timestamp.
  const keys = blobs
    .map((b) => b.key)
    .sort()
    .reverse()
    .slice(0, limit);
  const out: RefreshLogEntry[] = [];
  for (const k of keys) {
    const raw = await logStore().get(k, { type: 'json' });
    if (raw) out.push(raw as RefreshLogEntry);
  }
  return out;
}

export function makeRunId(source: string): string {
  return `${new Date().toISOString()}-${source}`;
}

// --- CBSA → ZIPs index (Wave 17.21 index) ------------------------------

export async function getCbsaIndex(cbsa: string): Promise<string[]> {
  if (!cbsa) return [];
  const data = await cbsaIndexStore().get(cbsa, { type: 'json' });
  return Array.isArray(data) ? (data as string[]) : [];
}

export async function saveCbsaIndex(cbsa: string, zips: string[]): Promise<void> {
  if (!cbsa) return;
  await cbsaIndexStore().setJSON(cbsa, zips);
}

// Wave 17.22 · tiered rankings stores
export const stateIndexStore = () => getStore({ name: 'submarket-state-index', consistency: 'strong' });
export const nationalTop250Store = () => getStore({ name: 'submarket-national-top250', consistency: 'strong' });

export async function getStateIndex(state: string): Promise<string[]> {
  try {
    const raw = await stateIndexStore().get(state);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function saveStateIndex(state: string, zips: string[]): Promise<void> {
  await stateIndexStore().set(state, JSON.stringify(zips));
}

export async function getNationalTop250(): Promise<Array<{zip: string; score: number}>> {
  try {
    const raw = await nationalTop250Store().get('top');
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function saveNationalTop250(list: Array<{zip: string; score: number}>): Promise<void> {
  await nationalTop250Store().set('top', JSON.stringify(list));
}

// Wave 17.22.12 · per-state top 250 by composite score
export const stateTop250Store = () => getStore({ name: 'submarket-state-top250', consistency: 'strong' });

export async function getStateTop250(state: string): Promise<Array<{zip: string; score: number}>> {
  try {
    const raw = await stateTop250Store().get(state);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function saveStateTop250(state: string, list: Array<{zip: string; score: number}>): Promise<void> {
  await stateTop250Store().set(state, JSON.stringify(list));
}
