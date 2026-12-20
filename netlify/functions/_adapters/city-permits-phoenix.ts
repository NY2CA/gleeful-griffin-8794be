/**
 * Submarket adapter · city-permits-phoenix
 * STUB (Wave 17.12). Implementation ships in a later wave — see
 * `docs/SUBMARKET-ARCHITECTURE.md` build order.
 */

export const SOURCE_NAME = 'city-permits-phoenix';

export async function fetchForZip(zip: string): Promise<unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _unused = zip;
  throw new Error('city-permits-phoenix adapter not yet implemented');
}

export function scoreContribution(_payload: unknown): Record<string, never> {
  return {};
}
