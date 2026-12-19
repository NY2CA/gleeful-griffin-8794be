# Wave 17.5 — Rescia Market Score · members-only course tool

**Shipped:** December 19, 2026
**Scope:** Add the Rescia Market Score artifact to the Mastery site as a gated page at `/course/market-score`, behind the existing `useAuth` + `useBilling().hasAccess` checks the dashboard already uses. Data served through a Netlify Function that re-verifies the bearer token and recomputes `hasActiveAccess(user)` server-side, so a lapsed member cannot download it by hitting the endpoint directly. Self-Study site is NOT touched this wave.

## Files added

```
netlify/functions/_lib/market-score-data.json        ← 361 KB · the metro dataset (never served from /public)
netlify/functions/market-score-data.ts               ← gated endpoint at /api/market-score/data
src/components/MarketScoreShell.ts                   ← CSS/markup/JS from the artifact, exported as strings
src/pages/course/market-score.tsx                    ← the gated React page
public/market-score-logo.png                         ← Rescia Properties logo (not sensitive — /public is fine)
```

No existing file is modified in this wave. All five files are additions.

## What's inside, briefly

### `netlify/functions/market-score-data.ts`
- Imports `requireSession` from `./_lib/auth` (same as `auth-me.ts`)
- Imports `getUserByEmail` + `hasActiveAccess` from `./_lib/store` (same as `billing-status.ts`)
- Pipeline: `requireSession → getUserByEmail → hasActiveAccess → return JSON`
- Returns the dataset as a top-level JSON array (the artifact script expects that shape — it was `fetch('data.json').then(r=>r.json())` before)
- Headers: `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`
- CORS allow-list is tight: production + localhost. No wildcard. Prevents a leaked bearer from being usable from a third-party origin.
- Config path: `/api/market-score/data`

### `src/pages/course/market-score.tsx`
- Signed-out → `router.replace('/login')` (dashboard.tsx:74 pattern)
- Signed-in + `!hasAccess` → renders an "Access Ended" screen with Renew + Dashboard buttons
- Signed-in + `hasAccess` → fetches `/api/market-score/data` via the `api()` wrapper (auto-attaches bearer)
- Hands the data to the artifact script via `window.__MARKET_SCORE_DATA__`
- Mounts the artifact: inline CSS, dangerouslySetInnerHTML for the body markup, dynamically appended `<script>` for the artifact JS
- `<Head>`: `noindex, nofollow` for robots AND googlebot, `Cache-Control: private, no-store` meta hint
- 401 mid-session → redirects to `/login`
- 403 mid-session (access ended between the billing check and the data fetch) → shows access-ended inline

### `src/components/MarketScoreShell.ts`
- Three exported strings: `SHELL_STYLES`, `SHELL_MARKUP`, `SHELL_SCRIPT` + the small `SHELL_MUTATION_OBSERVER_SCRIPT`
- Patches applied vs. the raw artifact:
  1. Google Fonts `<link>` stripped (the site's own Inter is already loaded by `_document.tsx`)
  2. `src="logo.png"` → `src="/market-score-logo.png"`
  3. `fetch('data.json').then(r=>r.json()).then(d=>` → `Promise.resolve(window.__MARKET_SCORE_DATA__).then(d=>`

## Decisions baked in

- **No new /members/ route.** The site uses `course/` for curriculum pages, `live/` for Mastery Live surfaces, and `/dashboard` as the authenticated landing. The Market Score is a course companion tool, so it lives at `/course/market-score` next to `course/[id].tsx` and `course/dashboard.tsx`. This also makes the PLAN.md "Linked from Module 1 (MSA & Market Selection), next to the MSA Scorecard" link-in feel like a sibling, not a fork.
- **No second access check invented.** Reuse the same `hasActiveAccess(user)` the billing endpoint uses. One source of truth — when a student's access ends, Market Score closes with it, period.
- **Data bundled with the function, not stored in Netlify Blobs.** The Market Score dataset doesn't change frequently (quarterly refresh at most) and doesn't need an admin publish surface. Bundling it keeps the function cold-start cost low (~1 ms to parse) and removes one piece of ops surface area.
- **CORS allow-list, not wildcard.** This endpoint is for the mentorship site itself — same-origin on production. The wildcard CORS on `/api/weekly-reads` is intentional (it's shared with the Self-Study site). Gated data gets no wildcard.

## Three link-ins to add (Phase 2 — follow-up wave, not blocking)

These three UI touches surface the new page. They're intentionally NOT bundled into this wave because they each need a quick decision on placement and copy:

1. **Dashboard nav tile.** Add a "Market Score" tile to `src/pages/dashboard.tsx` next to the existing dashboard tiles. Likely near the Weekly Reads / Coaching Call region. Decide: full tile, text link in the quick-nav row, or both.
2. **Course Module 1 (MSA & Market Selection) companion-tool link.** Wherever the MSA Scorecard template is surfaced inside the Module 1 content — add a "Score any US metro with the Rescia Market Score" callout + link to `/course/market-score`.
3. **Top navigation.** If the site's `Navigation.tsx` has a "Tools" or similar menu for members, add Market Score. If not, skip — the dashboard tile + Module 1 link cover it.

## Three access tests (all must pass before production)

Per PLAN.md. Run on the Netlify deploy preview before promoting to production.

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Active student, signed in, hasAccess=true | Page loads, data loads, Market Score renders. |
| 2 | Student whose access has ended | Signed in, sees "Your Mastery access has ended" screen. Direct hit on `/api/market-score/data` returns 403 `{"error":"Access ended"}`. |
| 3 | Signed-out visitor | `/course/market-score` redirects to `/login`. Direct hit on `/api/market-score/data` returns 401 `{"error":"Not authenticated"}`. |

Admin accounts: if admin override of access is desired (admins see it even without an active subscription), add an `isAdminEmail(session.email)` short-circuit before the hasActiveAccess check in `market-score-data.ts`. Not included by default — admin users with no subscription currently see "access ended" like any other lapsed member.

## Deploy (GitHub Desktop)

The clipboard gauntlet from Wave 17.4 taught us well. GitHub Desktop is the path.

1. Unzip `multifamily-platform-wave-17.5.zip` to a fresh folder (e.g. `~/Downloads/wave-17.5/`).
2. Copy the files into `~/Documents/multifamily-platform/`:
   ```bash
   cp -R ~/Downloads/wave-17.5/netlify ~/Documents/multifamily-platform/
   cp -R ~/Downloads/wave-17.5/src ~/Documents/multifamily-platform/
   cp -R ~/Downloads/wave-17.5/public ~/Documents/multifamily-platform/
   cp ~/Downloads/wave-17.5/CHANGES-WAVE-17.5.md ~/Documents/multifamily-platform/
   ```
3. In Terminal:
   ```bash
   cd ~/Documents/multifamily-platform
   ls netlify/functions/market-score-data.ts
   ls netlify/functions/_lib/market-score-data.json
   ls src/pages/course/market-score.tsx
   ls src/components/MarketScoreShell.ts
   ls public/market-score-logo.png
   ```
   All five should list. If any say "no such file", re-copy.
4. Open GitHub Desktop → confirm it shows five new files + the CHANGES doc.
5. Commit message: `Wave 17.5: Rescia Market Score · gated course tool`
6. Push origin.
7. Netlify auto-builds a deploy preview. Watch the build log for any TS errors (most likely: `resolveJsonModule` setting in `netlify/functions/tsconfig.json` if the project has one — add `"resolveJsonModule": true` if the JSON import complains).
8. Run the three access tests on the deploy preview URL.
9. Promote to production.

## Known follow-ups (not blocking this wave)

- **Link-ins** (dashboard tile + Module 1 companion-tool link) → separate quick wave once placement is decided.
- **Admin override** for lapsed admins → one-liner addition to `market-score-data.ts` when needed.
- **Quarterly data refresh workflow** → the dataset is bundled; refreshing means dropping a new `market-score-data.json` and shipping a wave. If this becomes frequent, move to Netlify Blobs like `weekly-reads` with an admin publish flow.
- **Self-Study inclusion** → explicitly deferred. If Self-Study students should see this, it's a cross-site wave (separate repo, separate auth story).

## Net result

- ✅ Rescia Market Score lives at `/course/market-score`, gated the same way course modules are
- ✅ 361 KB dataset is NOT reachable from `/public` — only through the gated endpoint
- ✅ Same `hasActiveAccess` source of truth as the billing endpoint; lapses close the tool automatically
- ✅ `noindex, nofollow` + `Cache-Control: private, no-store` on both page and data
- ✅ Narrowed CORS; no wildcard on gated data
- ✅ No changes to Self-Study
- ⏭ Three link-ins (dashboard tile, Module 1 companion link, top nav) land as a Phase-2 wave once placement is confirmed
