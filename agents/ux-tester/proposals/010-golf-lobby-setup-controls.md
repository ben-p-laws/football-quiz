# Golf lobby: vs Friend setup controls are small, unlabelled and zoom the page on iPhone
status: approved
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
