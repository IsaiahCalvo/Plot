# Wall fields and rack elevations

## What I built

Section G now builds itself from the job: per closet, a wall layout and a rack elevation, four to an Arch D sheet, scale None, as in Schneider's G sheets.

- **Closets** come from the ACPs and switches on the plan, named by their room. Each Device with a home run goes to its floor's closet, the one its switch names, or one you pick.
- **Wall layout:** plywood (by others) 6 in above the floor, a 4x4 trough, incoming cable counts, and each box at real size with tag, key bubble and HxWxD. Below it: key, current table, terminations.
- **Gear rules:**
  - Verkada controllers by door count: AC62 by 16, AC42 by 4, AC12 for one.
  - An Altronix AL600ULACM per 8 locks on a supply; a LifeSafety Power enclosure for non-Verkada doors.
  - Patch panels and switches from the drops, ACP drops included, 24-port panels around 48-port switches.
  - The smallest Chatsworth wall rack that fits (12U, 20U, 40U), else a 45U floor rack.
- **Rack elevation:** drawn by the U1 rack's drawer. Makers' fronts show when the vendor art is loaded; otherwise you get plain labeled bars.
- **Existing closets** print "Existing conditions, field verify" with only EDC's gear, its size and amps.
- **Double-click a column** to set the wall and who furnishes the network gear, and to see what to check. Edits undo and save.

Code: `src/document/wall-fields/`, `src/sheet/closet-card.ts`.

## How I proved it

- `tsc` is clean. Vitest: 1862 pass, 13 new in `test/wall-fields.test.ts`. The same 5 browser tests fail before and after (this VM lacks Playwright's headless shell).
- `scripts/wall-fields-walk.mjs`, throwaway jobs folder, 13 of 13 pass. It covers the card, existing closets, undo and redo, a deleted camera updating the count, a refresh, and phone width.
- Screenshots: `walk/desk-g01.png`, `walk/desk-card.png`, `walk/desk-existing.png`, `walk/phone-card.png`, and the issued page `g01-issued.png`.

## What is left

- Panel layouts (Section H) and the enclosure schedule.
- Paging and LENS head ends are only reserved rack space.
- Photo to wall field (KAL-499).
- Switch amps and the LifeSafety enclosure's amps are estimates.

## Questions for Isaiah

1. Should Section G appear only once an ACP or switch is on the plan? I recommend yes.
2. Should 5 to 8 doors get two AC42s rather than one AC62? I recommend two AC42s.
3. Should the default wall rack be Chatsworth's swing gate? I recommend yes until you name EDC's usual rack.
4. Should switches default to by EDC? I recommend yes, with "by others" one click away.
