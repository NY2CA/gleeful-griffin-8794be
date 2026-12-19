# Wave 17.6.1 — Hotfix · boxed bar + readable sub-header + back-to-dashboard

**Shipped:** December 19, 2026
**Scope:** Four small fixes on top of Wave 17.6, no backend changes. Only two files move.

## What the user said, mapped to the fix

| # | Issue | Fix |
| --- | --- | --- |
| 1 | "The card going underneath the grid is small — I'd like to see it boxed" | `MarketScoreBar.tsx` gets a 2px gold border, 6px radius, bumped padding (14→20 vertical, 20→24 horizontal), and a soft inner shadow. Reads as a defined card. |
| 1b | "Bring it up closer to the 12 module grid" | `marginTop` 20 → 8. Sits tight against the grid above. |
| 2 | "Top of that dashboard is inaccessible" + "color scheme, I can't even read" (Report/Rankings/Method) | Wave 17.6 sub-header was navy-on-navy against the dark site Navigation — the two bands merged and buried the tabs. Wave 17.6.1 flips the sub-header to **cream background + navy text**, with the three tabs as cream-background buttons with gold borders and navy bold text. Active tab remains solid gold with navy text. High contrast on both states. |
| 3 | "Book a strategy call takes you back to landing page — we ought to go right back to the dashboard" | The sub-header title + logo is now a clickable link to `/dashboard`. A separate small `← MENTORSHIP DASHBOARD` link renders above the title row for an unambiguous back path. Members never have to go through the site's "Book a strategy call" CTA to return. |

## Files changed

### Replaced
```
src/components/MarketScoreShell.ts      ← sub-header reskin + back-link markup
src/components/MarketScoreBar.tsx       ← boxed card
```

### Unchanged from Wave 17.6
```
src/pages/course/market-score.tsx       (watermark + 429 handling still live)
netlify/functions/market-score-data.ts  (rate limit + log + iframe block still live)
netlify/functions/_lib/market-score-usage.ts
netlify/functions/_lib/market-score-data.json
public/market-score-logo.png
src/pages/dashboard.tsx                 (import + <MarketScoreBar /> already in place)
```

## What the sub-header looks like now

```
┌────────────────────────────────────────────────────────────────────┐
│  ← MENTORSHIP DASHBOARD                                            │
│                                                                    │
│  🔱  Market Score                        [REPORT] [RANKINGS] [METHOD]
│      Every U.S. metro graded on one 0 to 100 scale…               │
└────────────────────────────────────────────────────────────────────┘
      (cream background, navy text, gold bottom-border)
```

The three tab buttons:
- **Inactive:** cream background, navy text, gold 1.5px border — reads as "clickable chip"
- **Hover:** warm cream background (`#f3ede0`), navy text
- **Active:** solid gold background, navy text — unmistakable

Everything else inside the Market Score (score tiles, verdict card, radar chart, driver cards, rankings, method tabs, calculators) is identical to Wave 17.6.

## Deploy (minimal — two files, no code edits)

1. Unzip `multifamily-platform-wave-17.6.1.zip` into `~/Downloads/wave-17.6.1/`.
2. Copy:
   ```bash
   cd ~/Documents/multifamily-platform
   cp ~/Downloads/wave-17.6.1/src/components/MarketScoreShell.ts src/components/
   cp ~/Downloads/wave-17.6.1/src/components/MarketScoreBar.tsx src/components/
   cp ~/Downloads/wave-17.6.1/CHANGES-WAVE-17.6.1.md .
   ```
3. Verify:
   ```bash
   grep -c "ms-back\|ms-title-wrap\|Wave 17.6.1" src/components/MarketScoreShell.ts
   grep -c "border: '2px solid" src/components/MarketScoreBar.tsx
   ```
   Expected: first grep shows a non-zero count (several Wave 17.6.1 markers in the shell), second shows `1`.
4. GitHub Desktop → commit `Wave 17.6.1: hotfix · boxed bar + readable sub-header + back link` → push.

Netlify auto-build ~90 seconds. Hard-refresh the browser (Cmd+Shift+R) after the build completes.

## Three tests on the live preview

1. **Thin bar on `/dashboard`:** Look under the 12-module grid. Should be a bordered gold-edged navy card sitting ~8px below the grid (not floating 20px away). Title + subtitle on the left, gold `OPEN →` button on the right.
2. **Sub-header on `/course/market-score`:** The strip at the top should be CREAM colored (not navy), with navy text. The three tabs (Report / Rankings / Method) should be clearly readable with gold borders. The title "Market Score" should underline on hover and route to `/dashboard` on click. The small `← MENTORSHIP DASHBOARD` link above should also go to `/dashboard`.
3. **Watermark + rate limit** still work (from Wave 17.6) — no change expected.

## Known follow-ups

- **"Book a strategy call" still shows in the site Navigation** on member pages — it's a `Navigation.tsx` concern, not scoped to Market Score. If you want that link suppressed for authenticated members, that's a separate small wave on `Navigation.tsx`. The Market Score back-link lands members at the dashboard regardless.
- **Wave 17.7 (admin bulk-delete)** still queued and specced out.

## Net result

- ✅ Thin bar is now a defined boxed card, snug against the module grid
- ✅ Market Score sub-header is high-contrast and visually separate from site chrome — tabs readable
- ✅ Members have an explicit one-click path back to `/dashboard` (both the back-link above the title AND the title itself)
- ✅ No backend changes, two files move, 60-second deploy
