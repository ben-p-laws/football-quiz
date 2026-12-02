# Golf: the first-time "How to play" overlay is an emoji list in a 340px box that closes on any tap outside
status: verified
severity: P3
type: ui
area: golf-solo
source: ui-reviewer · run 2026-11-28-1722
change: Clearer golf How to Play sheet on phones

## Problem
New players from Instagram and TikTok see this overlay before their first shot (`components/FootballGolf.tsx:3291-3312`). It is the only explanation of the game, and:
- The four rules use emoji as icons (👥 ⚽ 🏌️ 🎯), which render differently per platform and break the line-icon rule.
- It is a centred `#111827` box, radius 12, max 340px, with a 75% black scrim. On a phone the "Got it" button sits mid-screen, away from the thumb; on desktop it is a small box in a large dark page (`rules-desktop.png`).
- Tapping anywhere on the scrim closes it and sets `golf_rules_seen`, so an accidental tap means a new player never sees the rules again (the `?` in the HUD reopens it, but that button is 22px at 30% white, see proposal 007).
- No title role or focus handling: focus stays on the page behind, Escape does nothing, screen readers get no dialog.
- Rule text is 14px at 75% white (fine), but the most important rule, "Their combined stat = shot distance in yards", has the same weight as the others.

Scores today: consistency 2, quality 3.

## Evidence
1. `/football-golf` at 390x844 with `golf_rules_seen` unset. Solo round, Tee Off.
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/rules-mobile.png`, `rules-desktop.png`
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Modals and toasts" (firmed up this run), "Buttons", icon rule, type scale (`design-system.md` section 5). Use `components/ui` `Dialog`/`Sheet` from proposal 001 if built.

**Protected:** the overlay is `position:fixed` and does not affect layout. No change to `CourseView` or its container. Calibration check must still pass.

1. **Mobile (under 720px): bottom sheet.** Full width, `--color-paper-2`, radius 20 on the top corners, 1px `--color-rule` top border, padding 20px 20px `calc(20px + env(safe-area-inset-bottom))`, 36x4 grab handle `rgb(255 255 255 / .2)` at the top. Slides up 220ms `--ease-out`; scrim `rgb(0 0 0 / .6)` fades in. Reduced motion: fade only.
2. **Desktop: centred dialog,** 420px wide, radius 16, same surface, shadow `0 24px 50px -16px rgb(0 0 0 / .6)`.
3. **Content:** eyebrow "FOOTBALL GOLF" 10/700 uppercase `--color-muted`; title "How to play" 22/800 -0.03em `--color-ink`. Four rows, each a 36px icon tile (radius 12, golf hue green tile from design-system 1.2 with `--h: 150`) holding a 20px line icon, then text 15/500 `--color-ink-2`, gap 12, row gap 14. Rule 2 gets the key phrase in `--color-ink` 700: "Their **combined stat is the shot distance** in yards". Icons: users, ball (or chart), flag with "300" cap, target.
4. **Button:** primary pill full width "Got it", 15/800, min-height 48.
5. **Closing:** "Got it", Escape, and a ✕ icon button (44px hit area, top right) close it. A scrim tap closes it but does **not** set `golf_rules_seen`; only "Got it" does.
6. **Accessibility:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby` on the title, focus moves to "Got it" on open and returns to the `?` button on close; focus trapped inside.
7. **H2H guest:** UX Tester 007 (approved) shows these rules to the guest too. Same component.

States: first visit (auto open), reopened from `?`, closing via each route.

## Acceptance check
- At 390x844 the rules show as a bottom sheet with the button within 120px of the bottom edge; at 1440x900 as a 420px centred dialog.
- No emoji in the rules UI.
- Tapping the scrim, then reloading, shows the rules again; tapping "Got it", then reloading, does not.
- Escape closes it; focus lands on "Got it" when it opens.
- Before/after screenshots at both viewports in the branch notes.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
Overlaps ux-tester 007 (approved: show rules to the H2H guest). Not a duplicate: 007 is when the rules show, this is how they look. Build together on one branch, or 007 first.

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.

### 2026-12-02 (Builder run 2026-12-02-0215)
- branch: `agent/ui-reviewer-011-golf-rules-dialog` (1 commit, 30469f8, off main e91afd9). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-011-golf-rules-dialog`.
- What changed: new `components/GolfRulesDialog.tsx` (bottom sheet under 720px, 420px centred dialog above; four line icons in golf-hue tiles, rule 2 key phrase bold ink, lime "Got it" pill 48px, 44px close button, Escape, focus to "Got it" on open, Tab trapped, focus returns to the opener on close, reduced motion fades only). `components/FootballGolf.tsx` `rulesOverlay` now renders it (+2/-19 lines). Only "Got it" sets `golf_rules_seen`; scrim, Escape and close don't. Same component serves solo, H2H game and the H2H guest lobby (ux-tester 007).
- Protected: overlay is `position:fixed`; `CourseView` and its container untouched. Hole box same on main and branch: mobile [250.8,225,111,340], desktop [801.6,148,170,522].
- `npx tsc --noEmit`: 0 errors. `npx eslint components/GolfRulesDialog.tsx`: clean. FootballGolf.tsx eslint 66 errors / 38 warnings, same as main.
- Calibration: 89 passed, 1 failed (mobile wii-golf hole 9, known flaky); rerun of wii hole 9: 2 passed.
- `agents/builder/log/scripts/golf-rules-dialog.mjs` at 390x844 and 1440x900: opens on first visit; mobile sheet box [0,458,390,386], Got it 20px from bottom; desktop box 420 wide centred; no emoji; role=dialog, aria-modal, aria-labelledby; focus on Got it; Tab stays inside; Escape, scrim and close each close and leave `golf_rules_seen` unset, rules auto-open again on the next Tee Off; ? reopens; Got it sets it and focus returns to ?; no auto-open after. Before (main): centred 340px box, emoji, no dialog role.
- Screenshots: `agents/builder/log/evidence/ui-reviewer-011/` rules-mobile.png, rules-desktop.png, rules-*-before.png, play-*.png, demo.png, demo.webm.
- Unsure: built off main, not on ui-reviewer 007 (built, unmerged). They touch different lines; 007 adds `data-testid=golf-rules-btn` to `?`, which the script already looks for. Ben merges (FootballGolf.tsx is protected).
- Over to UI Reviewer to verify.

### 2026-12-02 (UI Reviewer verify run 2026-12-02-0240)
Verified. Branch `agent/ui-reviewer-011-golf-rules-dialog` (30469f8) on :3103, fresh player, solo Augusta. Script `agents/ui-reviewer/log/scripts/verify-011-rules.mjs`.
- 390x844: bottom sheet [0,458,390,386], top radius 20, 36x4 handle, scrim rgb(0 0 0/.6), no horizontal scroll. Got it 48px high, 20px from the bottom edge (spec: within 120).
- 1440x900: 420px centred dialog [510,258], radius 16, shadow on, handle hidden.
- Type: eyebrow 10/700 uppercase muted (6.0:1), title 22/800 -0.03em (16.9:1), rows 15/500 ink-2 (13.1:1), rule 2 key phrase 700 ink. Tiles 36px radius 12 golf hue, row gap 14. Lime primary pill 15/800. Inter.
- No emoji; 4 line icons + close icon. role=dialog, aria-modal, labelled by "How to play". Focus on Got it on open; Tab and Shift+Tab stay inside.
- Escape, scrim tap and close (44x44) each close and leave `golf_rules_seen` unset; after a page reload the rules auto-open again. `?` reopens; Got it sets it, focus returns to `?`, no auto-open after reload.
- Hole box mobile [250.8,225,111,340], desktop [801.6,148,170,522], same as the Builder's main baseline.
- Screenshots: `agents/ui-reviewer/log/evidence/2026-12-02-0240/` rules-mobile.png, rules-desktop.png, play-*.png. demo.png already in builder evidence.
- Not checked here: H2H guest lobby path (same `rulesOverlay`, code-checked at FootballGolf.tsx:3784), real safe-area inset on an iPhone, reduced-motion visual.
- Nit, not blocking: rule 3 icon is a plain flag, without the "300" cap the spec mentioned.
Scores after: consistency 4, quality 4. Ready for Ben to merge (FootballGolf.tsx is protected).
