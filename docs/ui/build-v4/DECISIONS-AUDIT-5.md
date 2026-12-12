# Decisions audit 5: the 2026-10-03 rulings, against the code since audit 4

Run 2026-10-03 on `claude/gallant-brahmagupta-12ilw6`, the same way as audits 3 and 4 (read first; nothing below repeats them). Scope: the 15 commits after audit 4 (aaa502e..36ac5a6): the AC41, PIMs chained on Door 1 of the AC42 and AC12 with "Door 1 A (chained)", Plot's AC42 pick for PIM doors, amplifiers on the head end's TL-SG1016PE, reused Sheet numbers, ATS default X8, one switch name everywhere, a closet change moving the cable, one 70 V line per amplifier zone, the long-tag warning, no Esri, and today's app words.

## Summary

| Status | Count |
|---|---|
| Rulings checked | 17 |
| Built as ruled | 14 |
| Fixed in this audit | 3 |
| Left open, with a recommendation | 2 (both fixed 2026-10-03, see below) |

## What I fixed

Tests: `test/decisions-audit-5.test.ts`.

1. **Plot's own pick of two AC42s warned about its own fifth PIM.** A blank-Model Verkada panel with two wired doors and five C2 doors: Plot picks two AC42s (ruling: the AC42 where it would pick the AC43), then chained all five PIMs on the first AC42's Door 1 and warned "Too many PIMs ... Move 107 to another controller", while the second AC42 sat empty. Verkada allows four PIMs per controller ("Can wire up to 4 PIM Hubs per ACU"), so the later ruling's pick meant to take them. Now each AC12 or AC42 of the panel takes up to four PIMs on its own Door 1, in door order; PIMs past the last board's four stay on it and still warn. A board with a PIM keeps Door 1 free of wired doors; a board with none keeps all four ports. The warning counts one board at a time. A typed AC42 is one board, so five PIMs there still warn with the ruled words. `panel-layout/build.ts` (`pimBusBoards`, `pimBusOf`), `panel-layout/check.ts`. H02 rendered: board B's PIM prints "Door 1 A", not "(chained)", and the budget gives it 250 mA as the first on its chain.
2. **An amplifier on zones "3, 4" ran lines tagged ZN-01-01 and ZN-01-02.** The ruling says "1, 2" is two lines, ZN to zone 1 and ZN to zone 2, on the cable schedule and the labels. The To column followed the zone (bughunt 7), but the tag kept the channel number, so zone 3's line read ZN-01-01 while the zone 3 speakers carry ZN-01-03. The tag now takes the zone the Zone field gives that channel ("3, 4": ZN-01-03, ZN-01-04); with no zone it keeps the channel's. `links/resolve.ts` (`zoneChannelLabel`).
3. **A riser Plot adds went in front of the riser C01.** The ruling: a Sheet Plot makes takes the lowest free number and sits in number order. Deleting C02 and C03 and adding the clock riser gave C02 the right number but put it before the Security Systems Riser C01; a Sheet he then added also went before C01 (Section C read C02, C01, C04, C03). The move step counted only plain Sheets, so its place landed before the riser Sheets, which lead Section C. A plain Sheet now goes after the riser Sheets (`clampMoveIndex` in `sheet-actions.ts`). Section C now reads C01 riser, C02 paging, C03 his, C04 clock, C05 his.

## Built as ruled (checked, no change)

- **AC41**: "AC41" picks it; the PIM doors land on AUX, no PIM message; H01 and H02 say it has no FAI ("No FAI: power fire alarm locks from a lock power supply"). Never picked by door count.
- **PIMs on Door 1, "(chained)"**: H02, the cable schedule and the right panel print "Door 1 A (chained)", "Separate 12 VDC supply +"; no "Door 1 A, chained" is left in the code. Wired doors take Doors 2 and 3.
- **AC42 pick with a PIM door**: blank Model, wired plus C2 doors gives AC42s; a typed AC43 with a C2 door still warns.
- **Riser words**: "To Card Readers with PIM (Typ. of 5)"; an M4 reads as a gateway.
- **Paging head end's switch**: Land all puts PA-1-01 on SW-1-01 port 5 and AMP-1-01 on PA-1-01 port 7; the cable schedule reads "PA-1-01 TL-SG1016PE port 7"; V18 reads "To Paging Switch in Head End Cabinet (Type V17)". An amplifier sent to another closet stays on PA-1-01.
- **One switch name**: the paging riser "School network: SW-1-01 (by others)", the clock riser "SW-1-01, network switch (by others)", G02, the Patching Schedule and the cable schedule all say SW-1-01 or SW-1-02.
- **Closet change moves the cable**: C-1-02 sent to IDF 1 with no switch waits ("Send C-1-02 to IDF 1"); after SW-1-02 is placed, Land all lands it; C-1-01 sent there lands on SW-1-02 port 1 at once.
- **One 70 V line per zone**: "1, 2" gives (2)U1; "3" gives one; the count follows the Zone field.
- **ATS default**: the ATS Block takes X8 by itself.
- **Sheet numbers**: a riser re-added takes the lowest free number; his own Sheet takes one past the highest (now in number order, fix 3).
- **Long tag**: Issue warns once with the ruled words; on B01 the long tag prints small inside its ring.
- **No Esri**: `pdftotext` and `strings` of the 27-page set find no "Esri". Only the map picker's own labels name Esri; nothing prints it.
- **History names**: "Delete WAP-1-01", "Delete Sheet C02".
- **Words**: about 70 new app strings since audit 4 (`git diff aaa502e..HEAD -- src`) read. They are active and plain ("Plot doesn't know AC99, so it draws a Verkada AC43 instead.", "No data cables homed to MDF wait for a switch port."). None needed a change.

## Rulings that contradict each other

- **Plot's AC42 pick against Door 1's four PIMs** (fix 1): the later pick ruling (two AC42s) and the earlier Door 1 ruling (four PIMs per controller) met only on the first board. The later ruling wins: Plot's second AC42 takes the overflow.
- **"Door 1 A, chained" against "Door 1 A (chained)"**: the amendment is built everywhere.
- **The TD53 as an AC12 (2026-10-02, round 2) against the TD53 needing no AC12 (same day, later)**: the later one is built.
- No other dated rulings disagree where they meet.

## Left open, with a recommendation

1. **Fixed 2026-10-03 (`test/audit-5-left.test.ts`): PIM runs now number across the floor, PIM-02-01 and PIM-02-02.** **A C2 door and an M4 gateway on one floor share a cable tag.** CR-2-01 (C2) and GW-2-01 (M4) both run PIM-02-01, and Issue says "2 cables are tagged PIM-02-01. Give each its own label." Both use the rule PIM-xx-yy with yy the Device number, and each Block numbers from 01. Recommendation: number PIM runs across both (one PIM count per floor, as the panel counts PIMs), so the labels read PIM-02-01 and PIM-02-02. It changes labels on issued jobs, so I left it.
2. **Fixed 2026-10-03 (`test/audit-5-left.test.ts`): the M4 lands on the AC41's AUX cassette and takes no door port, as Verkada's AD Series setup page says.** **An M4 gateway takes a door port on an AC41.** On an AC41 with three C2 doors and one wired door, the M4 gets "No port: 1 door (GW-2-01) can't land on ACP-2-01". The AC41 ruling says the PIM lands on the AUX cassette and "the PIM door still counts one of the four door ports"; a gateway is no door. Recommendation: on an AC41, an M4 lands on AUX and takes no door port (its locks still count in the four-PIM limit). Needs the coordinator to confirm the reading.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`, after the last code change: 249 files passed, 3 skipped (env-gated); 3004 tests passed, 3 skipped, 0 failed. New: `test/decisions-audit-5.test.ts` (4).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 13.04 MB).

## How it was checked

- Read `typicals-decisions.md` (every dated ruling, closely the 2026-10-03 lines), audits 3 and 4, BUGHUNT-7, `AGENTS.md` and `writing-rules.md`; read `git diff aaa502e..HEAD -- src` and its new strings.
- A throwaway jobs root under the worktree (`.audit5/root`, not committed), `plot` only: "Audit Five" with three closets, two Switch Devices, a blank-Model ACP with two A6 and five C2 doors, an AC41 ACP with three C2 doors, an M4, a C1 lock and a wired door, a head end, two amplifiers (zones "1, 2", "3, 4", "3"), speakers, a master clock and clock, an ATS, cameras, a WAP and a 44-letter tag. Then `device set --closet`, `closet land-all`, `sheet diagram --system paging|clock`, `sheet delete`, `sheet add`, `device delete`, `history`, `panel show`, `schedule show cable`, `schedule sheets patching|cable`, and `job issue` (27 pages). Each PDF went through `pdftotext -layout` and `strings`; B01, H01 and H02 were looked at with `pdftoppm -r 100`.
