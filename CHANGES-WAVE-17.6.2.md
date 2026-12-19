# Wave 17.6.2 — Restore artifact's dark navy header + prominent back button + tighter bar

**Shipped:** December 19, 2026
**Scope:** Two files move. No backend changes. Three visual fixes.

## What the user said, mapped to the fix

| # | Issue | Fix |
| --- | --- | --- |
| 1 | "A little too much padding between the course companion tool box and the grid" | `MarketScoreBar` `marginTop` 8 → 2. Card now sits essentially flush with the module grid above. |
| 2 | "Make that print a little bigger… maybe a little bit more of a descriptor" | Dashboard bar eyebrow 11→12, title 16→18, subtitle 13.5→14.5 with expanded copy explaining what it does. |
| 3 | "I can see Rescia Market Score, every US Metro… on the left, market report rankings and method buttons on the right… dark background with white lettering" (standalone artifact, which you love) | **Restored the artifact's original dark navy header** at full size: 52px logo, 24px h1, 14px subtitle in white — now in Mastery colors (navy #0f1e3d + gold #b8945a instead of the artifact's original navy + orange). |
| 4 | "I'm still not seeing on the right side what takes me back to the dashboard… it's taking me back to a login" | Added a prominent gold **`← BACK TO DASHBOARD`** anchor on the far right of the nav row, after Market Report / Rankings / Method. Plain `<a href="/dashboard">` so it works even if the artifact JS hasn't booted. On mobile it drops to its own full-width row below the tabs so it never gets clipped. |

## Files changed

### Replaced
```
src/components/MarketScoreShell.ts      ← original dark header restored + gold back CTA
src/components/MarketScoreBar.tsx       ← tighter margin, bigger type, expanded copy
```

### Unchanged
```
src/pages/course/market-score.tsx       (watermark + 429 handling unchanged)
netlify/functions/market-score-data.ts  (rate limit + log + iframe block unchanged)
netlify/functions/_lib/market-score-usage.ts
netlify/functions/_lib/market-score-data.json
public/market-score-logo.png
src/pages/dashboard.tsx                 (import + <MarketScoreBar /> unchanged)
```

## What the header looks like now

```
┌────────────────────────────────────────────────────────────────────┐
│ ████  Rescia Market Score            [MARKET REPORT]              │
│ ████  Every U.S. metro graded on     [RANKINGS]                   │
│ logo  one 0 to 100 scale, from       [METHOD]                     │
│       public data                    [← BACK TO DASHBOARD]  ★     │
└────────────────────────────────────────────────────────────────────┘
      (Mastery navy background, white text, gold 3px bottom border)
```

Visually identical to the standalone artifact's hero strip, just with Mastery palette. The gold back-to-dashboard button is the biggest visual change — it's a solid-gold pill with navy text, same prominence as the active tab state.

## Deploy — two files, no code edits

```bash
cd ~/Documents/multifamily-platform
cp ~/Downloads/wave-17.6.2/src/components/MarketScoreShell.ts src/components/
cp ~/Downloads/wave-17.6.2/src/components/MarketScoreBar.tsx src/components/
cp ~/Downloads/wave-17.6.2/CHANGES-WAVE-17.6.2.md .
grep -c "ms-back-cta\|Wave 17.6.2" src/components/MarketScoreShell.ts
grep -c "marginTop: 2" src/components/MarketScoreBar.tsx
git add src/components/MarketScoreShell.ts src/components/MarketScoreBar.tsx CHANGES-WAVE-17.6.2.md
git commit -m "Wave 17.6.2: restore dark navy header + back CTA + tighter bar"
git push
```

Expected greps: ≥ 2 and 1.

## Test on preview

1. **`/dashboard`** — Market Score card sits right against the module grid, slightly larger type, more descriptor copy.
2. **`/course/market-score`** — dark navy header strip with white text, 52px Rescia logo on the left, big "Rescia Market Score" + subtitle, three tabs + gold `← BACK TO DASHBOARD` button on the right. Click the back button → lands on `/dashboard`.

## Known follow-ups

- **Wave 17.6.3 (queued):** ZIP code search. Bundles a HUD ZIP → CBSA crosswalk (~400 KB) with the dataset, modifies the search input to accept "Austin" OR "78701", resolves ZIP to its metro before filtering. ~45 min of work.
- **Wave 17.7 (queued):** admin bulk-delete for users.
- **Suppressing "Book a strategy call" in site Navigation for member pages** — small `Navigation.tsx` wave if you want it done.
