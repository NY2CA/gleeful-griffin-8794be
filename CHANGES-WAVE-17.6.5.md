# Wave 17.6.5 — Nuclear header fix · inline styles + class rename

**Shipped:** December 19, 2026
**Scope:** One file. Fixes the header-stays-cream problem definitively.

## Why 17.6.4 still didn't fix it

CSS cascade / specificity was supposed to let my `#market-score-app .ms-header { background: var(--navy) }` win, but something in the site's rendering pipeline is beating it — the header kept rendering cream, logo + title invisible, inactive tabs (Rankings/Method) invisible because they were white text on a cream background, BACK TO DASHBOARD button invisible too.

Diagnosing further through screenshots and CSS inspection would take more rounds. Faster: **force the colors via inline `style=""` attributes with `!important`**. Inline styles beat every stylesheet rule, period.

## What changes

1. **Class renamed:** `.ms-header` → `.ms-chrome` (dodges any site rule matching `[class*="header" i]`).
2. **Inline background + border on the header div:**
   `style="background:#0f1e3d !important; color:#fff !important; border-bottom:3px solid #b8945a !important; ..."`
3. **Inline typography on the title + subtitle:**
   Title → 24px bold white inline; subtitle → 14px tan `#cdb988` inline.
4. **Inline height on the logo:** 52px bold display.
5. **Inline background + color on BACK TO DASHBOARD:** gold `#b8945a` bg + navy text, all `!important`.
6. **Tab buttons** (`.ms-tab`) styled via CSS with `!important` since hover + aria-pressed need pseudo-state handling — but every property is `!important` to beat anything else.

Once the strip is actually navy:
- "Rescia Market Score" (white) + subtitle (tan) render against navy — visible
- Rankings / Method inactive tabs (white text, transparent bg) render against navy — visible
- Market Report active tab (gold bg, navy text) — visible
- BACK TO DASHBOARD (gold bg, navy text) — visible

## Files changed

### Replaced
```
src/components/MarketScoreShell.ts      ← inline styles on <div class="ms-chrome">
```

Everything else is unchanged from 17.6.4.

## Deploy

Zip is already in `~/Downloads/`.

```bash
cd ~/Downloads
unzip -o multifamily-platform-wave-17.6.5.zip
cd ~/Documents/multifamily-platform
cp ~/Downloads/wave-17.6.5/src/components/MarketScoreShell.ts src/components/
cp ~/Downloads/wave-17.6.5/CHANGES-WAVE-17.6.5.md .
grep -c "ms-chrome\|Wave 17.6.5" src/components/MarketScoreShell.ts
git add src/components/MarketScoreShell.ts CHANGES-WAVE-17.6.5.md
git commit -m "Wave 17.6.5: nuclear inline-style fix for header colors"
git push
```

## Test after refresh

Dark navy strip at the top — 52px Rescia logo on the left, "Rescia Market Score" + subtitle in white/tan, all three tabs readable (Market Report filled gold, Rankings + Method outlined with white labels), BACK TO DASHBOARD solid gold on the right. All four visible, no camouflage.

If ANY element still disappears after 17.6.5, open browser DevTools, right-click the invisible element, Inspect — the "Computed" panel will show which CSS property wins and where it came from. That tells us the exact override to defeat. But inline styles with !important should be bulletproof here.
