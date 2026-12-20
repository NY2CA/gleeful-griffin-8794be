# Submarket Score · Phase 1 Architecture

**Target:** ZIP-level market data with pipeline, supply, absorption, demand —
for Mastery Live students, gated and audited, backed by free + scraped public
sources with explicit source attribution on every data point.

---

## Data Schema

Every submarket is keyed by ZIP3 (first 3 digits, ~1000 clusters) at the index
level, and by full 5-digit ZIP at the detail level. ZIP3 lets us aggregate
Census tract data efficiently; ZIP5 is where pipeline and listing data live.

```ts
type SubmarketScore = {
  zip: string;                    // 5-digit ZIP
  cbsa: string;                   // parent CBSA (via zip-to-cbsa crosswalk)
  name: string;                   // "78701 · Downtown Austin, TX"
  as_of: string;                  // ISO date of newest contributing data

  pipeline: {
    permits_12mo: number | null;        // permits issued, trailing 12 months
    under_construction: number | null;  // units u/c
    delivered_12mo: number | null;      // units delivered, trailing 12 months
    delivered_24mo: number | null;      // units delivered, trailing 24 months
    source: string;                     // "HUD SOCDS", "Yardi Q4 2026 Austin"
    confidence: 'high' | 'medium' | 'low';
    last_refresh: string;               // ISO date
  };

  supply: {
    existing_units: number | null;      // multifamily inventory (5+ units)
    vacancy_rate: number | null;        // 0.045 = 4.5%
    active_listings: number | null;     // current listings count
    source: string;
    confidence: 'high' | 'medium' | 'low';
    last_refresh: string;
  };

  absorption: {
    units_per_month: number | null;     // 12-mo trailing average
    months_to_stabilize: number | null; // ppl / absorption pace
    direction: 'accelerating' | 'steady' | 'decelerating' | null;
    source: string;
    confidence: 'high' | 'medium' | 'low';
    last_refresh: string;
  };

  demand: {
    population: number | null;
    pop_growth_1y: number | null;
    employed: number | null;
    emp_growth_1y: number | null;
    median_income: number | null;
    median_rent: number | null;
    renter_share: number | null;        // ACS tract rollup
    source: string;                     // "ACS 5-year 2024"
    confidence: 'high' | 'medium' | 'low';
    last_refresh: string;
  };

  verdict: {
    score: number;                      // 0-100 submarket-level signal
    label: string;                      // "Absorbing faster than pipeline" etc.
    why: string;
  };

  meta: {
    coverage: number;                   // % of fields populated
    data_sources: string[];             // every source that contributed
    last_full_refresh: string;
  };
};
```

---

## Data Sources (Phase 1)

| Source                | Cadence   | Fields                                    | Priority |
|-----------------------|-----------|-------------------------------------------|----------|
| Census ACS 5-yr tract | Annual    | population, income, rent, renter-share    | P0       |
| HUD SOCDS / Census BPS| Monthly   | permits by jurisdiction (not ZIP)         | P0       |
| City open-data permits| Weekly    | permits by exact address (ZIP-precise)    | P1       |
|   · Riverside + SB    |           |                                           |          |
|   · Dallas            |           |                                           |          |
|   · Miami-Dade        |           |                                           |          |
|   · Charlotte         |           |                                           |          |
|   · Phoenix           |           |                                           |          |
| Yardi Matrix reports  | Quarterly | submarket pipeline + absorption + vacancy | P1       |
| Zumper listings       | Weekly    | active listings, median asking rent       | P2       |
| Apartments.com        | Weekly    | active listings, vacancy proxy            | P2       |

**P0** = ship first. **P1** = adds depth on launch cities. **P2** = polish.

---

## Storage

Netlify Blobs. Three namespaces:

- **`submarket-scores`** — one blob per ZIP5. Full SubmarketScore record.
- **`submarket-raw`** — raw fetched payloads per source, so we can re-score
  without re-fetching. Keyed by `{source}/{period}/{zip}`.
- **`submarket-refresh-log`** — one row per scheduled refresh run, for audit
  + alerting.

**Strong consistency** — reads must reflect writes immediately, since we
re-score on every data refresh.

---

## Refresh Strategy

Scheduled Netlify Functions, each on its own cadence:

- `scheduled-refresh-acs` — annual, pulls ACS 5-yr tract rollups for every ZIP
- `scheduled-refresh-hud-permits` — monthly, pulls HUD SOCDS / Census BPS
- `scheduled-refresh-city-permits` — weekly, pulls each launch city's permit feed
- `scheduled-refresh-yardi` — quarterly, parses latest Yardi Matrix PDFs
- `scheduled-refresh-listings` — weekly, scrapes Zumper + Apartments.com

Each run writes to `submarket-raw`, then a `scheduled-rescore` function
rebuilds `submarket-scores` from the latest raw data for affected ZIPs.

---

## Access Control

New Netlify Function `/api/submarket-score?zip=NNNNN`:
- Requires session (existing `requireSession` helper)
- Requires Mastery Live tier (new `requireMasteryLive` helper)
- Logs the read to `submarket-access-log` blob

---

## UI (Phase 4)

A new tab on `/course/market-score` labeled "Submarket drill-down" that
appears only for Mastery Live students. When they search a ZIP, the tab
lights up. Clicking it opens the submarket detail view beneath the metro
report: pipeline bar chart, absorption trend, supply/demand balance verdict,
and a methodology drawer showing source + last refresh + confidence per
data point.

---

## Build Order (what we ship, in order)

1. **Wave 17.12** (this one) — architecture + schema + Blobs helper + adapter stubs
2. **Wave 17.13** — Census ACS 5-year tract adapter + first ingestion run
3. **Wave 17.14** — HUD SOCDS / Census BPS permits adapter
4. **Wave 17.15** — Mastery Live access gate + `/api/submarket-score` endpoint
5. **Wave 17.16** — City permit adapters (Riverside IE, Dallas, Miami, Charlotte, Phoenix)
6. **Wave 17.17** — Yardi Matrix PDF parser
7. **Wave 17.18** — Zumper + Apartments.com scrapers
8. **Wave 17.19** — Submarket drill-down UI
9. **Wave 17.20** — QA against known markets + beta launch
