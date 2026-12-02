# Golf lobby: vs Friend setup controls are small, unlabelled and zoom the page on iPhone
status: verified
severity: P2
type: ux
area: golf-lobby
source: ux-tester · run 2026-11-28-1417
change: vs Friend setup is bigger, labelled, no iPhone zoom

## Problem
The vs Friend setup is the first screen a host sees before sending the link. On a phone:
- The hole count buttons (3 / 6 / 9 / 18) are 26x37px, squeezed next to the course dropdown, with no "Holes" label. Solo round has the same control at 85x38px with a "HOLES" label, so the two screens disagree.
- The course `<select>` is 12px and the name input is 14px. iOS Safari zooms the page when you focus a field under 16px, so the host has to pinch back out after typing their name.
- Mode descriptions ("Same course, take turns · lowest score wins") are 10px at 25% white. They are the only thing explaining Team Scramble and Team Alt Shot, and are hard to read.
- Picking Wii Sports Golf greys out 18 with no reason given, and tapping it does nothing.
- Leaving the name empty and tapping "Create game" makes a room named "Host" with no prompt. The guest then sees "Host" everywhere.

## Evidence
1. Open `/football-golf` at 390x844, tap "vs Friend".
2. Measure controls: holes 26x37 each, select font 12px, name input 14px, mode descriptions 10px.
3. Pick "Wii Sports — Golf", tap 18: nothing happens, no message.
4. Clear the name, tap "Create game →": room created as "Host".
- Screenshots: `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-vsfriend-390.png`, `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-wii-18-390.png`, `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-create-no-name-390.png`, `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-vsfriend-1440.png`, solo for comparison `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-solo-390.png`
- Viewports: mobile 390x844, desktop 1440x900 (same issues, just more space around them)

## Proposed change
In the vs Friend branch of `SetupScreen` (`components/FootballGolf.tsx:5459-5500`):
- Put Holes on its own row with a "Holes" label, full-width 4-way toggle like the solo screen (`components/FootballGolf.tsx` solo "Holes" block), each button at least 44px tall.
- Set font-size 16px on the course select and name input (keep the visual weight with font-weight if needed).
- Mode descriptions: at least 12px and 50% white.
- When Wii is selected, hide the 18 option or show "Wii Sports has 9 holes" under the toggle.
- Disable "Create game" until a name is typed, or focus the name field with "Add your name so your friend knows it's you".

## Acceptance check
- At 390x844 every control on the vs Friend screen is at least 44px tall, and select/input are 16px (check computed style).
- Holes row has a label and matches the solo screen.
- Empty name cannot create a room silently.
- With Wii selected, the player can see why 18 is unavailable.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Same screen as 011 (`SetupScreen` vs Friend branch and lobby). Suggest one Builder branch for 010 + 011. UI Reviewer 003 changes font strings in the same file; fine to build either order, but not in parallel.

### 2026-12-01 (Builder run 2026-12-01-2030)
- branch: agent/ux-tester-010-lobby-setup-controls (eec343a)
- worktree: /Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-010-lobby-setup-controls
- base: agent/ux-tester-008-h2h-join-dead-ends, merge after it (merge order 011, 008, 010). Same `SetupScreen` vs Friend code.
- What changed (`components/FootballGolf.tsx`, vs Friend branch of `SetupScreen` only, 44+/32-):
  - Course select on its own full-width row, 44px tall, 16px font.
  - Holes on its own row with a "Holes" label, full-width 3/6/9/18 toggle, 44px buttons.
  - Wii Sports selected: 18 is disabled and "Wii Sports has 9 holes" shows under the toggle. Switching to Wii while on 18 now drops to 9 (was 3).
  - Name input 44px, 16px font. Mode descriptions 12px at 50% white. Dataset buttons, Back and Join a game are 44px.
  - Empty name: "Create game" no longer creates a room as "Host". It focuses the name field, gives it an amber border and shows "Add your name so your friend knows it's you". The hint clears once a name is typed.
- Not touched: hole area, CourseView, anything in protected.md besides the setup screen in the same file. Calibration spot check below.
- Checks:
  - `npx tsc --noEmit`: no output, exit 0.
  - `npx eslint components/FootballGolf.tsx`: 104 problems (66 errors, 38 warnings), same as the baseline.
  - `agents/builder/log/scripts/h2h-setup-controls.mjs` (room create POSTs intercepted, nothing written): branch 390x844 28 pass / 1 fail, 1440x900 28 pass / 1 fail; main 10 pass / 19 fail at both. The one branch fail is the site nav "← TopBins" link (36px), outside this screen and not in scope.
  - `h2h-lobby-cfg.mjs` MODE=1v1 at 390x844 on the branch: 4/4 pass, host and guest hole box 251,376,111,291.
  - Calibration spot check `-g "hole (1|9)$"`: 12 passed.
- Screenshots: `agents/builder/log/evidence/ux-tester-010/` (before-/after-{390,1440}-{1-setup,2-wii,3-no-name}.png, demo.png).
- Unsure: the hint is amber (#f59e0b) because there is no warning token yet (ui-reviewer 007 adds `--color-warning`).
- Over to UX Tester to verify.

### 2026-12-01 (UX Tester verify run 2026-12-01-2040): verified
Worktree `agent/ux-tester-010-lobby-setup-controls` (eec343a), `next dev -p 3102`, room create POSTs intercepted (nothing written).
- `agents/builder/log/scripts/h2h-setup-controls.mjs`: 390x844 28 pass / 1 fail, 1440x900 28 pass / 1 fail. The fail is the site nav "← TopBins" link (36px), not part of this screen.
  - Every vs Friend control 44px+ (mode cards 64, Create 51). Course select and name input 16px. Mode descriptions 12px at rgba(255,255,255,0.5). "Holes" label present.
  - Wii: "Wii Sports has 9 holes" shows, gone again on Pebble.
  - Empty name: no create request, name field focused with amber border and "Add your name so your friend knows it's you", hint clears on typing, then create sends the typed name.
- `agents/ux-tester/log/scripts/verify-010-extra.mjs`, both viewports: Pebble on 18 then switch to Wii drops to 9; 18 is disabled and a forced tap does nothing. Holes row has the same layout and button widths as solo (85px at 390, 103px at 1440); vs Friend buttons are 44px, solo still 38px (solo is outside this proposal).
- Screenshots: `agents/ux-tester/log/evidence/2026-12-01-2040/` (verify-{390,1440}-{1-setup,2-wii,3-no-name}.png, extra-{390,1440}-{wii-from-18,solo}.png). Builder demo.png present.
- Merge order still 011, 008, 010.

- PM 2026-12-01: stacked branches. Merge order 011, 008, 010, 007 (each branch contains the ones before it). All touch FootballGolf.tsx, so Ben merges.
