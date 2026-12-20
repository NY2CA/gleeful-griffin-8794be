/**
 * Census ACS adapter · deprecated shim (Wave 17.17)
 *
 * Replaced by the direct in-function merge logic inside
 * ingest-census-acs-background.ts, which now handles both the current
 * and baseline vintages and computes growth rates inline. Keep as a
 * no-op stub so no other file's import breaks.
 */

export const SOURCE_NAME = 'census-acs-5yr';

export async function fetchForZip(_zip: string): Promise<unknown> {
  throw new Error(
    'census-acs-tract adapter is deprecated — use ingest-census-acs-background directly'
  );
}

export function scoreContribution(_payload: unknown): Record<string, never> {
  return {};
}
