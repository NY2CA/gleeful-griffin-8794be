# Submarket data source adapters

Each file in this directory is a self-contained adapter for one data source.
An adapter must export:

```ts
export const SOURCE_NAME: string;
export async function fetchForZip(zip: string, opts?: FetchOpts): Promise<Payload>;
export function scoreContribution(payload: Payload): Partial<SubmarketScore>;
```

- `fetchForZip` fetches raw data and returns a typed payload.
- `scoreContribution` turns that payload into a partial SubmarketScore that
  the scorer merges into the final record.

Adapters never write directly to the `submarket-scores` store; the scorer
(wave 17.14+) orchestrates fetch → cache raw → merge → write.

## Status of each adapter (Wave 17.12 baseline)

| File                     | Status | Ships in |
|--------------------------|--------|----------|
| census-acs-tract.ts      | stub   | 17.13    |
| hud-socds-permits.ts     | stub   | 17.14    |
| city-permits-ie.ts       | stub   | 17.16    |
| city-permits-dallas.ts   | stub   | 17.16    |
| city-permits-miami.ts    | stub   | 17.16    |
| city-permits-charlotte.ts| stub   | 17.16    |
| city-permits-phoenix.ts  | stub   | 17.16    |
| yardi-matrix.ts          | stub   | 17.17    |
| zumper-listings.ts       | stub   | 17.18    |
| apartments-listings.ts   | stub   | 17.18    |
