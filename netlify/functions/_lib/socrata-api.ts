/**
 * Generic Socrata API client (Wave 17.18 revised)
 *
 * Many city open-data portals (Austin, Dallas, Miami-Dade, LA, SF)
 * run on Socrata. This client paginates SoQL queries so adapters can
 * pull full result sets regardless of row counts.
 *
 * No auth required for public datasets. Rate-limit polite: 5s pause
 * every 10 pages to avoid throttling.
 */

export interface SocrataQueryOptions {
  host: string;              // e.g. 'data.austintexas.gov'
  dataset: string;           // the 4x4 identifier, e.g. '3syk-w9eu'
  where?: string;            // SoQL $where clause
  select?: string;           // SoQL $select clause (defaults to *)
  order?: string;            // SoQL $order clause
  limit?: number;            // page size (max 50000 for Socrata)
}

export async function querySocrata<T = Record<string, unknown>>(
  opts: SocrataQueryOptions
): Promise<T[]> {
  const pageSize = opts.limit ?? 10000;
  const params = new URLSearchParams();
  if (opts.select) params.set('$select', opts.select);
  if (opts.where) params.set('$where', opts.where);
  if (opts.order) params.set('$order', opts.order);
  params.set('$limit', String(pageSize));

  const rows: T[] = [];
  let offset = 0;
  let pageCount = 0;

  while (true) {
    params.set('$offset', String(offset));
    const url = `https://${opts.host}/resource/${opts.dataset}.json?${params.toString()}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(url, { signal: controller.signal }).finally(() =>
      clearTimeout(timeoutId)
    );
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(
        `Socrata error (${opts.host}/${opts.dataset}): ${res.status} ${body.slice(0, 200)}`
      );
    }
    const page = (await res.json()) as T[];
    if (!Array.isArray(page) || page.length === 0) break;
    rows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
    pageCount += 1;
    // Rate-limit pause every 10 pages
    if (pageCount % 10 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  return rows;
}
