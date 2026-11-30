# Site: move the design tokens into the Tailwind theme and build a shared components/ui kit
status: approved
severity: P2
type: tech
area: site
source: ui-reviewer · run 2026-11-28-1417
change: No visible change yet; groundwork for consistent buttons

## Problem
Only the landing page reads the design tokens. Every game, and the golf lobby itself, hardcodes the same colours, radii and fonts as inline `style={{}}` objects (for example `#0a0f1e` appears in 20 files, `#22c55e` in 18). Any restyle has to be repeated by hand in 20 components, which is why the games have drifted apart. `app/tokens.css` also still holds tokens from an unrelated template (Bungee/Chivo/Silkscreen fonts, `--radius-card: 4px`, `--radius-pill: 0`, a hard lime offset `--shadow-card`) that contradict the real design.

Consistency 2/5, quality 3/5 for the codebase's styling layer.

## Evidence
- `grep -rlE 'var\(--(color|font|space|radius)' components app` returns only `components/LandingPage.module.css`, `components/Wordmark.tsx` and the three CSS files.
- Tailwind 4 is installed (`@import "tailwindcss"` in `app/globals.css`, `@theme static` in `app/tokens.css`) but no game uses its utilities for colour or type.
- Before screenshots of the two reference screens: `agents/ui-reviewer/log/evidence/2026-11-28-1417/landing-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/landing-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/football-golf-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/football-golf-desktop.png`.
- Spec source: `agents/ui-reviewer/design-system.md`.

## Proposed change
Infrastructure only. No visual change to any page in this proposal (that comes in 003 and 004, which use this kit).

1. **Tokens** (`app/tokens.css`, `@theme static`): keep the colour tokens listed in `design-system.md` section 1.1. Add `--color-warning: #f59e0b`. Add `--font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif` and `--font-wordmark: var(--font-instrument), system-ui, sans-serif` (leave `--font-display`/`--font-body` alone here; proposal 003 removes them, because removing them changes how headings look). Add radius tokens `--radius-2xs: 4px; --radius-xs: 8px; --radius-sm: 12px; --radius-md: 14px; --radius-lg: 16px; --radius-xl: 20px` and change `--radius-pill` to `999px` (grep first: nothing reads `--radius-pill` or `--radius-card` today). Delete `--radius-card`, `--shadow-card`, `--font-outlier`, `--color-crt-*` and `--color-shade` after a grep confirms nothing reads them. Add shadows `--shadow-hero`, `--shadow-cta`, `--shadow-float` with the values in section 4. Because they live in `@theme`, Tailwind generates `bg-paper-2`, `text-muted`, `rounded-md`, `font-sans`, `shadow-float` and so on.
2. **Kit** in `components/ui/`, one file each, styled with Tailwind classes or a CSS module that reads the tokens. No inline hex values.
   - `Button.tsx`: `variant: 'primary' | 'secondary' | 'text' | 'destructive'`, `size: 'md' | 'lg'`, `fullWidth`, `loading` (shows "Loading…", disabled). Spec: design-system "Buttons".
   - `Card.tsx`: `hue?: number`, `as: 'button' | 'a' | 'div'`, `variant: 'row' | 'hero' | 'tile'`, `disabled`. Spec: "Cards". Accepts `icon` and `trailing` slots.
   - `IconTile.tsx`: hue tile with a 24px line icon. Move the `I` icon set and `Icon` from `components/LandingPage.tsx:10-57` into `components/ui/icons.tsx` and import them back into the landing page.
   - `Pill.tsx` and `Tag.tsx`: eyebrow pill (optional live dot) and 9px tag.
   - `ScreenHeader.tsx`: `eyebrow`, `title`, `sub?`, `onBack?`, `hue?`. Spec: "Screen header".
   - `Input.tsx`: label, hint, error; 48px, 16px text. Spec: "Inputs and selects".
   - `Segmented.tsx`: `options`, `value`, `onChange`, per-option `disabled`. Spec: "Segmented control".
   - `GameScreen.tsx`: page wrapper that renders `<NavBar />`, sets `min-height: calc(100dvh - 56px)`, the hue glow background (section 1.3), the 16px gutter and a `width: 'menu' | 'board' | 'hub'` max width (420 / 720 / 960).
3. Refactor `components/LandingPage.tsx` to use `Card`, `IconTile`, `Pill`, `Tag`, `Button` so the kit is proven on the reference page. The landing must look identical before and after.
4. Do not touch `components/FootballGolf.tsx` in this proposal.

## Acceptance check
- `components/ui/` exists with the files above; none contains a hex colour literal (`grep -E '#[0-9a-fA-F]{3,6}' components/ui` is empty, except comments).
- Landing page screenshots at 390x844 and 1440x900 on the branch match `main` by eye (and pixel diff under 1% if the Builder runs one). Hover and focus states on a card and the CTA still work.
- `npm run build` passes. `npm run lint` has no new errors.
- No other page changes visually (spot-check `/football-golf`, `/grid`, `/geo/circle`).

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build order: first of the UI Reviewer set. 004, 005, 006 use this kit; 003 does not need it. Depends on Ben's lime vs green vs red primary call (run report question 2) for `Button variant=primary`.

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.
