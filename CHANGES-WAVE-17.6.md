# Wave 17.6 — Market Score Mastery-themed + thin bar + B/C/D defenses

**Shipped:** December 19, 2026
**Scope:** Re-theme Market Score to the Mastery brand (navy #0f1e3d + gold #b8945a instead of the artifact's orange), scope every CSS rule under `#market-score-app` so nothing bleeds into site chrome, shrink hero typography, strip the artifact's over-sized header. Add a thin companion-tool bar under the 12-module grid on `/dashboard`. Layer on three replication defenses: iframe block (B), diagonal student watermark + access logging (C), 30 req/user/hour rate limit (D).

## Files changed

### Added
```
src/components/MarketScoreBar.tsx                    ← thin bar for the dashboard
netlify/functions/_lib/market-score-usage.ts        ← rate limit + access log helpers (Netlify Blobs)
```

### Replaced (from Wave 17.5)
```
src/components/MarketScoreShell.ts                   ← re-themed + scoped CSS, shrunk header, Mastery palette
src/pages/course/market-score.tsx                    ← + watermark overlay, 429 handling, CSP meta
netlify/functions/market-score-data.ts               ← + rate limit, access log, iframe-block headers
```

### Edited (two small inserts)
```
src/pages/dashboard.tsx                              ← 2 lines added: import + <MarketScoreBar />
```

Unchanged from Wave 17.5:
```
netlify/functions/_lib/market-score-data.json        (361 KB · the dataset)
public/market-score-logo.png                         (Rescia logo)
```

## Visual changes

**The artifact's own `<header>` (full-width navy band, 56px logo, 26px title) is gone.** It was competing with the site Navigation and reading as "a separate app" rather than "a Mastery tool". Replaced with a tighter sub-header strip:

- Logo shrunk 56px → 32px
- Title "Rescia Market Score" → just "Market Score" at 16px
- Subtitle font 14px → 12px
- Nav buttons padding 10×14 → 7×12, font 14 → 12, uppercase-tracked (matches Mastery button convention)
- Gold accent bar (3px top border on the sub-header) ties it to the Mastery palette

**Hero scores** shrunk 52px → 34px, verdict 22px → 17px, h2 30px → 22px, h3 18px → 15px.

**Max-width** 1240px → 1100px (matches member page conventions).

**Color remap** (every artifact color token re-scoped to the Mastery palette inside `#market-score-app`):

| Artifact token | Artifact value | Wave 17.6 value | Resolves to |
| --- | --- | --- | --- |
| `--navy` | `#1F3864` | `#0f1e3d` | Mastery `--navy` |
| `--or` | `#C0561F` (orange) | `#b8945a` (gold) | Mastery `--gold` |
| `--or2` | `#E8895A` | `#d4b276` | Gold-bright |
| `--bg` | `#ffffff` | `#faf7f2` | Mastery `--cream` |
| `--lb` | `#EAF0F8` (cool blue) | `#f3ede0` (warm cream) | Mastery warm surface |
| `--line` | `#d5ddea` | `#e6dfd0` | Mastery warm border |
| `--card` | `#ffffff` | `#ffffff` | unchanged |

Every artifact selector (`h2`, `nav button`, `.card`, `table`, `tr`, etc.) prefixed with `#market-score-app` so the artifact can't restyle the site's own navbar, tables, or buttons.

## Defense (B) — iframe block

**Server response** (`market-score-data.ts`) sends:
- `X-Frame-Options: DENY`
- `Content-Security-Policy: frame-ancestors 'none'`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`

**Page response** (`market-score.tsx` `<Head>`) sends:
- `<meta httpEquiv="Content-Security-Policy" content="frame-ancestors 'none'">`

A third-party site attempting `<iframe src="https://resciapropertiesmentorship.com/course/market-score">` is refused by the browser before the page runs.

## Defense (C) — prevent credential sharing

**Visible watermark:** A fixed-position overlay renders 12 rows of diagonal text reading `Licensed to [Name] · [email@domain]` across the viewport, at 5.5% opacity so it is unobtrusive while still visible on a screenshot. `pointer-events: none` means clicks pass through to the UI underneath — no interactivity cost.

A student sharing a screenshot of their Market Score with a non-member carries their own email in the image. They have to deliberately edit it out, raising the social cost of casual sharing.

**Server-side access log:** Every `/api/market-score/data` request appends `{ ts, ip, ua }` to a per-user log in Netlify Blobs under key `log/<userId>`. Rolling trim at 100 entries per user. Admins can review suspicious patterns — same account hitting the endpoint from 3 cities in one hour is the sharing signal.

A Phase-2 admin usage view can expose these logs; Wave 17.8 territory.

## Defense (D) — stop API scraping

30 requests per user per hour on `/api/market-score/data`, enforced in `_lib/market-score-usage.ts` via Netlify Blobs atomic-ish counter keyed by `rate/<userId>/<yyyy-mm-dd-hh>`.

Over the limit: returns `429` with `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`. The client page catches 429 and shows a friendly "You have hit the hourly rate limit — try again in a bit" message.

Normal use (opening the page, browsing 15 markets, running a few calculations) stays well under 30. A scraping loop trips immediately.

## Thin bar placement

Rendered as a slim navy strip with a gold accent bar on the left and a gold "Open →" button on the right. Full width of the dashboard content column. Sits directly beneath the 12-module grid.

**Copy:**
> **Course companion tool**
> Rescia Market Score · Score any U.S. metro on eight drivers
> **[Open →]**

For members without active access, the CTA reads `Unlock` and points at `/pricing` (consistent with the modules-grid locked-card behavior).

## Deploy (GitHub Desktop)

Same workflow as Wave 17.5.

1. Unzip `multifamily-platform-wave-17.6.zip` into `~/Downloads/wave-17.6/`.
2. Copy files into the repo:
   ```bash
   cd ~/Documents/multifamily-platform
   cp -R ~/Downloads/wave-17.6/netlify .
   cp -R ~/Downloads/wave-17.6/src .
   cp ~/Downloads/wave-17.6/CHANGES-WAVE-17.6.md .
   ```
3. **Hand-edit `src/pages/dashboard.tsx`** — two small inserts:

   **Insert A (import, after the existing `useAuth` import — around line 8):**
   ```tsx
   import { useAuth } from '@/hooks/useAuth';
   import MarketScoreBar from '@/components/MarketScoreBar';    // ← add this line
   ```

   **Insert B (the thin bar, right before the WEEKLY READS comment — around line 455):**
   Find this block:
   ```tsx
             </section>

             {/* ─── WEEKLY READS · admin-curated, fetched live (Wave 16.1) ── */}
   ```
   And add the bar between the `</section>` and the comment:
   ```tsx
             </section>

             {/* ─── Market Score · course companion tool (Wave 17.6) ──────── */}
             <MarketScoreBar hasAccess={hasAccess} />

             {/* ─── WEEKLY READS · admin-curated, fetched live (Wave 16.1) ── */}
   ```

4. Verify:
   ```bash
   grep -n "MarketScoreBar" src/pages/dashboard.tsx
   ```
   Should return 2 lines (the import + the component mount).

5. GitHub Desktop → commit `Wave 17.6: Market Score Mastery theme + thin bar + B/C/D defenses` → push.

## Three access tests (same as Wave 17.5, plus one new)

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Active student | Page loads, Mastery palette throughout, watermark diagonal visible, data loads |
| 2 | Lapsed student | "Access ended" screen; direct `/api/market-score/data` → 403 |
| 3 | Signed-out | `/course/market-score` → `/login`; direct API → 401 |
| 4 | **Rate limit** | Refresh the page rapidly 35 times → the 31st request returns 429 with retry-after |

Rate-limit test is easy to verify by watching the Network tab in DevTools and hitting Cmd-R rapidly.

## Known follow-ups

- **Wave 17.7 (next):** Admin bulk-delete for users — soft delete, 30-day recovery window, typed "DELETE" confirmation, self + admin protection.
- **Wave 17.8 (queued):** Admin usage dashboard — read the `log/<userId>` blobs and surface the "suspicious sharing" signal (same user, multiple IPs, same hour).
- **Rate limit tuning:** 30/hr is a starting point. If it bites real usage, bump to 60/hr. If scraping still gets through, add a cumulative-bytes-per-day secondary limit.

## Net result

- ✅ Market Score reads as a Mastery tool, not a separate product (navy + gold throughout, scoped CSS)
- ✅ No more full-width navy masthead stealing space from the actual content
- ✅ Thin bar under the 12-module grid routes members directly to it
- ✅ Can't be iframe-embedded on third-party sites
- ✅ Student email watermark on every screen and server-side logs for admin forensics
- ✅ API capped at 30 req/user/hr so a scraper trips immediately
- ⏭ Admin usage dashboard + bulk delete queued as Waves 17.7 and 17.8
