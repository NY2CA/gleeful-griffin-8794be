/**
 * Submarket adapter · yardi-matrix
 * STUB (Wave 17.12). Implementation ships in a later wave — see
 * `docs/SUBMARKET-ARCHITECTURE.md` build order.
 */

export const SOURCE_NAME = 'yardi-matrix';

export async function fetchForZip(zip: string): Promise<unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _unused = zip;
  throw new Error('yardi-matrix adapter not yet implemented');
}

export function scoreContribution(_payload: unknown): Record<string, never> {
  return {};
}
