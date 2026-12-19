# Wave 17.6.4 — Market DNA · radar → horizontal bar chart

**Shipped:** December 19, 2026
**Scope:** One file moves. One targeted replacement.

## What changed

The **Market DNA** visualization is now a horizontal bar chart. Each of the eight drivers (Population, Jobs, Income, Housing Wealth, Affordability, Rent Market, Supply, Safety) renders as a row with:

- Driver label on the left
- Horizontal bar — cream track, gold fill proportional to the 0-100 score
- Bold navy score pinned to the right

Reads as an instant ranking. No more squinting at polygon vertex positions.

### Before (radar polygon)

Austin's shape was a scattered polygon with vertices at 8 points — hard to read, hard to compare two drivers at a glance, and said less than the numbers below it.

### After (horizontal bars)

```
Population       ████████████████████  88
Jobs             ████████████████████  88
Income           █████████████         57
Housing Wealth   ███                   15
Affordability    █████████████         60
Rent Market      █████                 22
Supply           ████████              34
Safety                                 n/a
```

Immediately obvious: Austin is strong on Population + Jobs, decent on Income + Affordability, weak on Housing Wealth + Rent Market + Supply, Safety not scored.

## Files changed

### Replaced
```
src/components/MarketScoreShell.ts      ← radar() function replaced + container label updated
```

Everything else is unchanged from 17.6.3.

## Deploy

The zip is already in your `~/Downloads/` (dropped there automatically — benefit of the mount).

```bash
cd ~/Downloads
unzip -o multifamily-platform-wave-17.6.4.zip
cd ~/Documents/multifamily-platform
cp ~/Downloads/wave-17.6.4/src/components/MarketScoreShell.ts src/components/
cp ~/Downloads/wave-17.6.4/CHANGES-WAVE-17.6.4.md .
grep -c "Wave 17.6.4\|horizontal bar" src/components/MarketScoreShell.ts
git add src/components/MarketScoreShell.ts CHANGES-WAVE-17.6.4.md
git commit -m "Wave 17.6.4: Market DNA radar → horizontal bar chart"
git push
```

## Test on preview

After Netlify builds (~90s) and hard-refresh — scroll to the right side of the Austin report (or any metro). Where the radar polygon used to live, you now see 8 horizontal bars with labels on the left and scores on the right. At a glance you can rank the drivers.

Comparison mode (comparing two markets side by side via `cmp()` elsewhere) still works — the `radar(m, cmp)` signature is unchanged; the second argument is simply ignored in this version. If you want a stacked or paired-bar comparison visualization later, that's a small follow-on wave.

## Follow-ups queued

- **Wave 17.6.5:** ZIP code / submarket search (HUD ZIP → CBSA crosswalk, modify search handler)
- **Wave 17.7:** admin bulk-delete for users
- **Comparison-mode bar chart** if you want A vs B visual (optional)
- **"Book a strategy call" suppression** on member pages (if you want it hidden when signed in)
