# TopBins design system

Source of truth for colours, type, spacing, radii, shadows, motion and components. Every UI proposal cites the tokens and components below.

- **Reference screens:** the landing page (`components/LandingPage.tsx`, `components/LandingPage.module.css`) and the golf lobby (`SetupScreen`, `components/FootballGolf.tsx:5160`, the `setupStep === 'home'` branch).
- **Written:** run 2026-11-28-1417. Values are copied from the code. Hex values next to `oklch()` tokens are approximate sRGB conversions.
- **Evidence:** `agents/ui-reviewer/log/evidence/2026-11-28-1417/` (`landing-*.png`, `football-golf-*.png`, `golf-*.png`).
- **State of the code today:** only `LandingPage.module.css` and `Wordmark.tsx` read these tokens. Every game, and the golf lobby itself, hardcodes the same values inline. Proposal `001-tokens-and-ui-kit.md` fixes that.

---

## 1. Colour

### 1.1 Tokens in use (from `app/tokens.css`)

| Token | Value | ~Hex | Use |
|---|---|---|---|
| `--color-paper` | `#0a0f1e` | `#0a0f1e` | Page background everywhere. NavBar background. |
| `--color-paper-2` | `oklch(16% 0.04 265)` | | Card surface (landing `.card`, lobby `.fg-card`, `.fg-daily`). |
| `--color-paper-3` | `oklch(21% 0.042 265)` | `#0f182c` | Raised surface (unused today; use for inputs and popovers). |
| `--color-ink` | `oklch(95% 0.012 265)` | `#eaeff7` | Primary text, card titles. |
| `--color-ink-2` | `oklch(87% 0.016 265)` | `#cfd4df` | Secondary text that must stay readable (result lines). |
| `--color-muted` | `oklch(65% 0.022 265)` | `#898f9d` | Descriptions, meta text, section blurbs. |
| `--color-rule` | `rgba(255,255,255,.07)` | | Hairlines: NavBar bottom border, footer top border, card borders (landing uses `.06`, lobby `.07`; standard `.07`). |
| `--color-accent-2` | `oklch(88% 0.195 115)` | `#d5e51b` lime | **Primary action** (landing "Tee off"), "Daily"/"Today" tags, trending pill, highlighted numbers. |
| `--color-accent-ink` | `#0a0f1e` | | Text on `accent-2`. |
| `--color-accent` | `oklch(66% 0.215 40)` | `#f85200` orange | Start of the progress gradient (`.pvBar`). Use sparingly. |
| `--color-focus` | same as `accent-2` | | `:focus-visible` outline, 2px, offset 2 to 3px. |
| `--color-success` | `oklch(76% 0.13 150)` | `#6fc884` | Good outcome text ("on the green"). |
| `--color-error` | `oklch(72% 0.15 27)` | `#f47c70` | Error text. |
| `--color-brand-red` | `#E3232C` | | **Brand only:** the "Bins" in the wordmark, `themeColor`. Not a button colour (see 1.4). |
| `--color-brand-ink` | `#17110F` | | Brand kit ink. Not used on the site. |

Brand red: `#E3232C` (matches the code, `app/layout.tsx` `themeColor` and the v2 kit). Settled 2026-11-30.

### 1.2 Hue-tinted cards
Landing and lobby cards take a per-game hue `--h` (0 to 360) and derive every tint from it:
- card wash: `linear-gradient(100deg, oklch(60% 0.14 var(--h) / .10), transparent 55%)` over `paper-2` (hover `.18`)
- hover border: `oklch(72% 0.14 var(--h) / .45)`
- icon tile: `linear-gradient(145deg, oklch(55% .15 var(--h) / .45), oklch(35% .1 var(--h) / .35))`, border `oklch(75% .13 var(--h) / .3)`, icon colour `oklch(88% .12 var(--h))`

Game hues (`LandingPage.tsx` `SECTIONS`; reuse them inside each game as its accent): Grid 145, Minimise 200, Stat Clash 25, Teammates 265, Tenable 330, Bingo 95, Perfect 10 55, FPL Draft 160, Around the World 220, Casino 0, Countdown 285, Population Circle 190, Population Challenge 235, Population Guesser 175. Golf 150.

### 1.3 Hero surfaces and page glow
- Landing featured card: `radial-gradient(120% 90% at 100% 0%, oklch(52% .13 150 / .55), transparent 60%), linear-gradient(160deg, oklch(26% .07 160), oklch(17% .045 230))`, border `oklch(70% .12 150 / .18)`, shadow `0 20px 50px -20px oklch(40% .12 150 / .55)`.
- Page glow: landing `.lp` has two radial glows over `paper`; lobby has `radial-gradient(700px 360px at 50% -80px, rgba(34,197,94,.16), transparent 70%)`. Game screens use one glow in their own hue: `radial-gradient(700px 360px at 50% -80px, oklch(55% .14 var(--h) / .16), transparent 70%), var(--color-paper)`.

### 1.4 Colour roles
- **Primary action:** `accent-2` lime pill, `accent-ink` text. One per screen.
- **Secondary action:** ghost pill, `rgb(255 255 255 / .06)` fill, 1px `--color-rule` border, `ink` text.
- **Destructive / give up:** text button in `--color-error`, no fill.
- **Brand red** is the wordmark accent and `themeColor`. Not a button colour. Today most games use red `#dc2626` filled CTAs; they move to lime (proposal 004).
- **Gold** `#c9a84c` is reserved for golf Tournament / majors.
- Status: success `--color-success` (text) or `#22c55e` (fills), error `--color-error`, warning `#f59e0b` (golf "Max 300 yds"; add as `--color-warning`).

### 1.5 Contrast (computed, WCAG 2.x, on `#0a0f1e` unless stated)

| Pair | Ratio | Result |
|---|---|---|
| `ink` on `paper` | 16.5 | pass AAA |
| `ink-2` on `paper` | 12.9 | pass AAA |
| `muted` on `paper` | 5.9 | pass AA |
| `muted` on `paper-2` | 6.0 | pass AA |
| `accent-ink` on `accent-2` (lime CTA) | 13.7 | pass AAA |
| `#0a0f1e` on `#22c55e` (lobby green CTA) | 8.4 | pass AAA |
| white on `#E3232C` | 4.6 | pass AA, only just |
| `#E3232C` text on `paper` | 4.1 | **fail** AA for normal text; pass at 18px+ bold |
| `success` on `paper` | 9.4 | pass |
| `error` on `paper` | 7.2 | pass |
| `rgb(255 255 255 / .45)` on `paper-2` (lobby descriptions) | 4.5 | pass AA, borderline |
| `rgb(255 255 255 / .35)` on `paper` ("Today's challenges" label) | 3.2 | **fail** (10px text) |
| `rgb(255 255 255 / .3)` on `paper` (footer links, back links) | 2.7 | **fail** |
| `rgb(255 255 255 / .25)` on `paper` (solo setup labels, vs-friend sub lines) | 2.2 | **fail** |

Rule: text uses `ink`, `ink-2` or `muted`. No `rgb(255 255 255 / <.45)` for text. Disabled controls may go lower but must not carry information.

---

## 2. Type

### 2.1 Fonts
| Role | Landing today | Lobby today | Standard |
|---|---|---|---|
| UI font | Inter via `next/font` (`--font-inter`), set on `.lp` | Instrument Sans via a runtime `@import url(fonts.googleapis.com…)` in a `<style>` tag | **Inter via `next/font`** for all UI text |
| Wordmark | Instrument Sans 700 via `next/font` (`--font-instrument`) | same | Instrument Sans 700, wordmark only |
| Numbers | Inter `tabular-nums` (`.num`) | Instrument Sans `tabular-nums` inline | Inter `tabular-nums` |

Landing wins: `next/font` is self-hosted, no layout shift, no third-party request. The lobby moves to Inter; the visual change is small (both are grotesques at 800 with negative tracking).

**Leaks to remove** (confirmed in the browser this run, `log/scripts/fonts.mjs`):
- `app/tokens.css` declares `--font-display: "Bungee", "Impact"`, `--font-body: "Chivo"`, `--font-outlier: "Silkscreen"`. None of these is loaded. `app/base.css` applies `--font-display` to every `h1, h2, h3`, so every game that uses a heading tag renders it in **Impact** (Around the World, Minimise, Countdown, Bingo, Teammates, FPL Draft, Geography hub, Roulette).
- `app/globals.css:28-32` sets `body { background: var(--background); font-family: Arial }` unlayered, so it beats `base.css`. Computed body on every page: background `#ffffff`, font Arial. Pages paint their own dark box on top; white shows on iOS overscroll and below short pages.
- 22 runtime Google Fonts `@import`s across 10 game components (DM Sans in most, Instrument Sans in golf). Pages load 2 to 3 UI fonts each.

### 2.2 Type scale (px at 390 wide)
| Role | Size | Weight | Tracking | Line height | Example |
|---|---|---|---|---|---|
| Display | `clamp(2.3rem, 9vw, 3.6rem)` | 800 | -0.045em | 0.88 | "Football Golf" (`.featName`) |
| Screen title | 36 (lobby home), 28 (sub-screens) | 800 | -0.045em / -0.04em | 0.92 | "Pick your game", "Solo round" |
| Hero card title | 24 | 800 | -0.03em | 1.0 | "Solo round" hero |
| Section title | 17 | 800 | -0.02em | 1.2 | "Premier League brain-teasers" |
| Card title | 15 to 16 | 700 | -0.015em to -0.02em | 1.2 | game card names |
| Body | 13.5 to 15 | 400 to 500 | 0 | 1.5 | `.featDesc` |
| Description | 12 | 400 | 0 | 1.35 | `.cardDesc` (2-line clamp) |
| Eyebrow / pill | 10 | 700 | 0.08em uppercase | 1 | "TRENDING GAME", "TODAY'S CHALLENGES" |
| Tag | 9 | 800 | 0.07em uppercase | 1.6 | "DAILY", "TODAY" |
| Meta | 11 to 11.5 | 600 | 0.02em | 1.3 | "15 free games" |
| Button | 15 | 800 | -0.01em | 1 | "Tee off →" |
| Big number | 28 to 40 | 800 | -0.03em | 1 | scores, golf "E" |

The `--text-*` tokens in `tokens.css` (1.25 modular scale, `--text-display` clamps) are used by neither reference screen. Proposal 001 replaces them with this table.

---

## 3. Spacing and layout

- **Scale** (`tokens.css :root`): 2, 4, 8, 12, 16, 24, 40, 64, 96, 144 (`--space-3xs` to `--space-4xl`). Reference screens also use 6, 10, 14, 18, 20, 22 inline. New work snaps to the scale, except gaps inside cards where 6 and 10 are allowed.
- **Page gutter:** 16px (landing), 20px (lobby). Standard 16px under 720px, 24px above.
- **Content width:** landing 960; lobby 420. Standard: menus and forms 420, game boards up to 720, hubs and lists 960.
- **Grids:** landing cards 1 column gap 8, 2 columns from 720px gap 10. Lobby daily cards 2 columns gap 10.
- **Breakpoints in use:** 480 (landing hero), 720 (card grid), 900 (desktop preview), 1000, plus 40rem/60rem in `tokens.css`. Standard: `sm 480`, `md 720`, `lg 960`.
- **NavBar:** 56px, sticky, `paper` background, `rule` bottom border, padding 0 20px. Content starts 20 to 28px below.
- **Desktop:** both reference screens keep a centred column at 1440. The lobby's 420 column leaves most of the screen empty; fine for menus, not for boards.

## 4. Radii, borders, shadows, motion

- **Radii today:** pill 100 (buttons, pills, chips); hero 20 (landing) / 16 (lobby); card 14 (landing) / 16 (lobby); daily card 14; tile 12; pick row 9; select 8 or 4; segmented 5 outer / 3 inner; tag 4.
  **Standard:** `pill 999`, `xl 20` (heroes, sheets), `lg 16` (lobby-size cards, dialogs), `md 14` (list cards), `sm 12` (tiles, inputs, popovers), `xs 8` (chips, segmented options), `2xs 4` (tags). Retire 3 and 5.
  `--radius-card: 4px`, `--radius-pill: 0` and `--shadow-card: 6px 6px 0 lime` in `tokens.css` are leftovers from a different template and contradict both screens. Delete.
- **Borders:** 1px `rgb(255 255 255 / .07)`; hue border on hover; dashed for empty slots (`.pvEmpty`).
- **Shadows:** hero `0 20px 50px -20px <hue / .55>`; CTA glow `0 8px 20px -8px oklch(88% .195 115 / .7)`; floating `0 24px 50px -16px rgb(0 0 0 / .6)`; tile highlight `inset 0 1px 0 rgb(255 255 255 / .08)`.
- **Motion:** `--dur-micro 120ms` (press, colour), `--dur-short 220ms` (lift, border), `--dur-long 420ms` (hero art). Easing `--ease-out cubic-bezier(0.16, 1, 0.3, 1)`. Card hover `translateY(-2px)`; tile `rotate(-6deg) scale(1.06)`; arrow `translateX(2px)`; press back to 0. Live dot pulse 2s. All off under `prefers-reduced-motion`.

---

## 5. Components

Screens: `landing-mobile.png`, `landing-desktop.png`, `football-golf-mobile.png`, `football-golf-desktop.png`, `golf-solo-setup-mobile.png`, `golf-play-mobile.png`, `golf-autocomplete-mobile.png` (all in `log/evidence/2026-11-28-1417/`).

### Header / NavBar
`components/NavBar.tsx`: 56px sticky bar, `←` + Wordmark 20px, links home. Landing has its own top bar (Wordmark 26 left, meta right, not sticky).
Gap: `/geo`, `/geo/circle`, `/geo/population`, `/geo/challenge` and Social Minimise render no NavBar and roll their own back-arrow header. Standard: every non-landing page renders `NavBar`; the page title sits below it.

### Wordmark
`components/Wordmark.tsx`: "Top" `ink`, "Bins" brand red, Instrument Sans 700, -0.035em. Muted variant for the footer. Never re-draw it as "Topbins" or in another font (Casino does both: `components/Blackjack.tsx:62-69`, and the "Topbins Casino" title).

### Screen header (eyebrow + title)
Lobby home: eyebrow pill (10/700 uppercase, hue text, hue `/.1` fill, hue `/.22` border, radius 100, padding 4px 10px, optional icon or dot) over title 36/800/-0.045em/0.92. Sub-screens: "← Back" text link (13/600), eyebrow as plain text (11/700 uppercase `muted`), title 28.
Standard component `ScreenHeader({ eyebrow, title, sub?, onBack? })`.

### Buttons
| Variant | Spec | States |
|---|---|---|
| Primary | Pill, `accent-2` fill, `accent-ink` text, 15/800, padding 12px 24px inline or 14px full-width, CTA glow | hover `translateY(-1px)` + stronger glow; active back to 0; focus 2px `focus` outline offset 3; disabled/loading `rgb(255 255 255 / .08)` fill, `rgb(255 255 255 / .35)` text, label "Loading…" |
| Secondary | Pill, `rgb(255 255 255 / .06)` fill, 1px `rule` border, `ink`, 14/700 | hover border `rgb(255 255 255 / .16)` |
| Text / back | No fill, `muted`, 13/600 | hover `ink` |
| Destructive | Text button, `--color-error` | hover underline |

Lobby primary today is green `#22c55e`, landing primary is lime. Lime wins: it is the landing's, contrast 13.7 vs 8.4, and it stays distinct from success green, which golf uses for good-shot states.

### Cards
- **Game card** (`.card` / `.fg-card`): row, 46px icon tile radius 12, title + 2-line description, `›` at `rgb(255 255 255 / .2)`; padding 12px 14px 12px 12px; radius 14. States: default; hover (lift, hue border, wash .18, tile tilt, arrow nudge); active; focus-visible; disabled "Coming soon" (50% opacity, no hover, tag "Soon").
- **Hero card** (`.feat` / `.fg-hero`): hue gradient surface, art bleeding off the right edge rotated -18 to -22deg, live/trending pill, display title, CTA. Radius 20 (landing) or 16 (lobby).
- **Daily card** (`.fg-daily`): column; icon + tag row; title 15/700; sub 11. States: today (lime tag "Today"), played (green tint tag "✓ Played").
- **Info card** (Handicap / Clubs): compact row with chevron, expands a panel below.

### Icon tiles
Landing: 24px line icons, stroke 1.7, `currentColor` (`I` in `LandingPage.tsx`), in hue tiles. Lobby: emoji in hue tiles. Standard: line icons. Emoji are fine in content (shot results, share text), not as UI icons.

### Pills, tags, badges
Pill: radius 100, 10 to 11px, 600 to 700. Tag: radius 4, 9/800 uppercase, `accent-2` fill or tinted. Live dot: 5 to 6px circle with pulse.

### Segmented control
Lobby solo setup today: track `rgb(255 255 255 / .06)` radius 5 padding 2 gap 2; active option `rgb(255 255 255 / .12)` white 700; inactive transparent `rgb(255 255 255 / .4)` 400. Standard: track radius 12; option radius 8, min height 40; inactive text `muted`; active `paper-3` fill + `ink` 700; disabled 40% opacity.

### Inputs and selects
Lobby select today: `rgb(255 255 255 / .06)` fill, 1px `rgb(255 255 255 / .12)` border, radius 4 to 8, 14/600, custom ▼. Standard input: 48px tall, `paper-3` fill, 1px `rgb(255 255 255 / .12)` border, radius 12, 16px text (stops iOS zoom), placeholder `muted`; focus border `accent-2` + 3px `oklch(88% .195 115 / .2)` ring; error border `--color-error` + 12px message below in `--color-error`. Name gates use the same input.

### Autocomplete
Golf player picker today: dropdown fill navy `~#1e2d4a`, last row highlighted reddish. Standard: dropdown `paper-3`, radius 12, 1px `rule` border, floating shadow; rows min 44px, 14/600; highlighted row `rgb(255 255 255 / .06)` + 2px hue left bar; matched substring `ink`, rest `ink-2`; empty state "No players match" `muted`; loading: 3 skeleton rows.

### Pick rows
Landing preview `.pvPick`: radius 9, `rgb(255 255 255 / .05)` fill, `.08` border, name left, number right `accent-2` 800. Empty slot dashed, text `muted`. Golf's "Player 1 (required)" rows follow the same pattern with radius 8 and no fill.

### Score panel / HUD
Golf HUD: course logo, mini scorecard (HOLE / PAR / SCORE), "OVERALL E", help `?`. Then "HOLE 1 · PAR 4" eyebrow, "Shot 1 · 455 yds" 20/800, amber warning line. Standard: labels 10/700 uppercase `muted`; numbers Inter 800 `tabular-nums`; over par `--color-error`, under par `--color-success`, even `ink`.

### Progress bar
`.pvBar`: 6px, radius 6, track `rgb(255 255 255 / .08)`, fill `accent → accent-2` gradient.

### Modals and toasts
Audited in golf, run 2026-11-28-1722 (`components/FootballGolf.tsx`). What exists today:

| Overlay | Where | Surface | Scrim | Radius | Closes on |
|---|---|---|---|---|---|
| How to play | `:3291` | `#111827`, 1px `/.1` border, max 340, centred | `rgb(0 0 0 / .75)` | 12 | button or any scrim tap (sets "seen") |
| Tournament leaderboard | `:3324` | `#0d1f38`, 2px gold `#c9a84c` border, max 340 | `rgb(0 0 0 / .85)` | 20 | button |
| Hole result (solo) | `:3363` | `rgb(10 15 30 / .95)`, 3px outcome border + 60px glow | none, `pointer-events:none` | 20 | auto, 3s |
| Hole result (H2H) | `:3363` | same card | `rgb(0 0 0 / .6)` | 20 | button |
| Branch picker (Wii 9) | `BranchPickerModal` | protected, not reviewed for restyle | | | |

Three scrim values, three radii, three surfaces, no `role="dialog"`, no focus handling, no Escape. No toasts exist: "Copied!" and "✓ Link copied!" swap the button's own label for 2 to 2.5s (`:3031`, `:5908`). That pattern is fine and stays (no toast needed for copy confirmation).

**Standard:**
- **Dialog** (blocking choice or info): mobile under 720px is a bottom sheet (full width, radius 20 top corners, grab handle 36x4 `rgb(255 255 255 / .2)`, bottom padding includes `env(safe-area-inset-bottom)`); desktop a centred dialog 420 wide (560 for tables such as a leaderboard), radius 16. Surface `--color-paper-2`, 1px `--color-rule`, shadow `0 24px 50px -16px rgb(0 0 0 / .6)`. Scrim `rgb(0 0 0 / .6)` always. Header: optional eyebrow 10/700 uppercase `muted`, title 22/800. One primary pill at the bottom; optional ✕ (44px hit area) top right. `role="dialog"`, `aria-modal`, `aria-labelledby`, focus to the primary button, trap focus, Escape closes, focus returns to the opener. Enter: sheet slides up 220ms `--ease-out`, dialog scales from .96 with fade 220ms; reduced motion: fade only. Scrim tap closes only when closing loses nothing (never marks "seen", never submits).
- **Themed dialog:** a dialog may take a hue border (1px, `oklch(72% .14 var(--h) / .45)`) and a hue eyebrow. Tournament keeps gold `#c9a84c` this way; the surface stays `paper-2`.
- **Celebration pop** (non-blocking result, like the solo hole result): centred card, `--color-paper-2` at 96%, radius 20, 2px outcome border, floating shadow plus a glow in the outcome colour at `/.35`, no scrim, `pointer-events:none`, shown 2 to 3s. `aria-live="polite"` text so screen readers hear the result.
- **Toast** (background events only, e.g. "Opponent reconnected", "Saved"): `--color-paper-3` pill, 14/600 `ink`, optional 16px icon, bottom centre 16px above the safe area (above a sticky CTA if any), max 360, 3s, `role="status"`, `--z-toast`. One at a time; a new one replaces the old. Copy confirmations stay as in-button label swaps.

### Result and share cards
Audited in golf, run 2026-11-28-1722, from code; screenshotted in run 2026-11-29-1840 (`log/evidence/2026-11-29-1840/round-done-*.png`).

Today: solo round done (`DoneScreen`, `:5844`) uses DM Sans, 72/900 score in green/red/white, a navy `#1e2d4a` "Challenge a Friend" share button with emoji, a `#111827` hole table with 9px headers at 30%, a red `#dc2626` "Save" and red "Play Again", leaderboard rows with gold/silver/bronze rank numbers (`#fbbf24`, `#94a3b8`, `#cd7c3c`). Pin Hunt done (`DailyDoneScreen`, `:5568`) uses a 2px blue `#3b82f6` card and blue 36/900 distance. "Challenge from a friend" card in the lobby: `#0d1627`, green `/.3` border, radius 14. Shot result panel and hole result pop: see proposal 010.

**Standard:**
- **Result header:** eyebrow ("FINAL SCORE · 3 HOLES") 10/700 uppercase `muted`; big number 56 to 72/800 -0.04em tabular, coloured by outcome (`success` under par / win, `error` over par / loss, `ink` even); sub line 14/500 `muted` ("11 strokes · par 12").
- **Result card:** `--color-paper-2`, radius 16, 1px border in the game hue at `/.3` (golf green 150), padding 16. Holds the breakdown table: header 10/700 uppercase `muted`, rows 44px, 14/600 `ink-2`, numbers 14/800 tabular `ink`, outcome cells coloured as above, `--color-rule` dividers.
- **Share block:** one primary pill "Share result" (Web Share API where available, clipboard fallback with the in-button "Copied" swap) and, below it, the emoji strip preview (emoji allowed here, it is content). "Play again" is the secondary pill. Save-score name input uses the standard input; its "Save" button is primary only when it is the screen's main action, otherwise secondary.
- **Leaderboard rows:** 44px, rank 13/800 tabular `muted` (top 3 may use gold/silver/bronze), name 14/600 `ink-2`, score 14/800 tabular right-aligned; your row `rgb(255 255 255 / .06)` fill plus 2px `accent-2` left bar. Loading: 5 skeleton rows. Empty: "No scores yet. Be the first." `muted`. Error: one line `--color-error` plus a "Retry" text button.
- **Daily result:** same header and card; the game's daily metric (e.g. Pin Hunt distance) is the big number in `ink`, not blue.
- **Scores with no win or lose** (rank sums, distances, "lower is better" totals): the big number is `ink`. Outcome colour only when the result is clearly good or bad (under/over par, won/lost). Put the meaning in the sub line ("Average rank #10,381 · best #2,463"). Added run 2026-11-29-1840 after Population Challenge (`geo/ch-end-full-mobile.png`), where a red six-digit score read as failure every time.
- **Tier scale** (how close a guess was): four steps, `--color-success` (closest), `--color-accent-2`, `--color-warning`, `--color-error`. Tier colour goes on a rank pill or emoji square only, never as the fill of a whole row or card. Rank pill: min-width 64, radius 8, 14/800 tabular, text and 1px border in the tier colour, fill at `/.12`. Replaces `diffColor` fills in `lib/geo/city-data.ts:90-94`.
- **Breakdowns are rows in one card,** not one card per item. Ten rounds = one card of ten 52px rows.
- Checked against real screens in run 2026-11-29-1840: golf round done (`2026-11-29-1840/round-done-full-mobile.png`), Population Guesser gave up, Population Challenge end. Header, card and share block fit all three; the three bullets above were the gaps. Geography games use no modals or toasts, so "Modals and toasts" is unchanged.

### Loading
Most games show a hue-coloured skeleton of their board plus "Loading <Game>…" (Grid, Tenables, Teammates, Bingo, Countdown). Keep the pattern; text `muted` 12px.

---

## 6. Where the landing and the lobby disagree

| Topic | Landing | Lobby | Winner |
|---|---|---|---|
| UI font | Inter (`next/font`) | Instrument Sans (runtime Google import) | Landing |
| Primary CTA colour | Lime `accent-2` | Green `#22c55e` | Landing |
| Card radius | 14 | 16 | Landing for list cards; 16 for heroes |
| Card border alpha | .06 | .07 | Lobby (`--color-rule`) |
| Icons | Line SVG | Emoji | Landing |
| Focus ring | `--color-focus` lime | `#22c55e` | Landing |
| Gutter | 16 | 20 | Landing |
| Eyebrow pill colour | `accent-2` | `#bef264` | Landing token, same spec |
| Muted text | `--color-muted` | `rgb(255 255 255 / .25 to .45)` | Landing (contrast) |
| Desktop width | 960 column, 2-col cards | 420 column | Landing for hubs, lobby for menus |
| Page glow | two glows | one green glow | Lobby pattern, in the game's hue |
