# UI and print audit, round 18

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 17's Left list first, then a fresh pass over the printed set and the desk against the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and Rayon (`docs/ui/rayon-parity-audit.md`). Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 18").

## How

- **Printed set.** The Sample School written to a throwaway jobs root in the worktree (`scripts/audit-ui-18-job.ts`), then a pole ENC-1 in a "Parking Lot" building and the lot cameras C-1-21 and C-1-22 sent to it with the command line. Issued with `plot job issue` (26 pages, 11x17), read with pdftotext and rendered with pdftoppm.
- **A second copy** with a second pole, a Switch Device placed in it, and five cameras (two NetWays).
- **Desk.** The dev server on the same throwaway root, at 1440 x 900 and 390 x 844, driven by `scripts/audit-ui-18-look.mjs`: every check passed, no console errors, no sideways scroll at 390.
- **Pictures** (`round-18/`): `p*` print, `d*` desk.

## Round 17's Left list

| # | Round 17 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | A home run drawn to the wrong closet prints a length with "(not counted)". | **Fixed.** Issue warns, with Show me on the first cable: "Cable C-01-22 on B02 rides a home run to MDF, but it lands in ENC-1 (Pole P1), and no plan shows both closets. The Cable Schedule counts only the home run's feet. Draw its home run to ENC-1, or send it to MDF." One line per Sheet and pair of closets. **Made by Claude.** | `issue-checks.ts` (`otherClosets`), `sheet/print-ui.ts` | `d01-issue-other-closet-1440.png` |
| 3 | The pole riser hangs the surge protector off the NetWay. | **Fixed.** The riser draws the box's surge protector and switch in line: the camera feed lands on Surge, then a short run with its tick to SW. Room closets keep the patch panel over the switch. **Made by Claude.** | `riser/riser-bands.ts` (`surgeInLine`, `stackSlots`), `riser/riser-box.ts` | `p01-c03-surge-in-line.png`, `d02-c03-pole-riser-1440.png` |
| 4 | A Switch Device in a pole is not a 4-port NetWay to Land all. | **Fixed.** Placing the Switch Device and then the cameras already worked (the pole's auto-land made the NetWay and the Device adopted it). The gap was Land all on cables that waited while the Switch Device stood in the pole: it made a generic switch with no port count. Now that Device is the NetWay: 4 ports, its model, its tag; a fifth camera takes "SW-1-04-2". **Made by Claude.** | `pole-switch.ts` (`poleLands`), `land-all.ts`, `links/actions.ts` (a Device target can carry ports and model) | |
| 1 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged; Issue still flags it. | | |
| 5 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass

### Found and fixed

- **The pole elevation on Section G showed no ports and no patches.** The NetWay box said "2 of 4 PoE ports used" and the surge protectors stood alone on the ground bar, wired to nothing. Now the switch draws its four ports along its foot, each with the camera landed on it ("PoE 1" over "C-1-21"), and a patch runs from each surge protector straight up to its port. Camera, surge, port reads on the page as the cable runs. Checked with two NetWays on one pole too. **Made by Claude.** `wall-fields/draw-enclosure.ts` (`portRow`, one spacing for ports and surges). `p02-g04-pole-ports.png`, `d03-g04-pole-ports-1440.png`
- **A home run's "TO MDF" printed at 3.2 pt, and a route's words at 2.7 pt**, under half of Schneider's 6.29 pt plan note: their sizes were set before the canvas went to 11x17, as bare numbers. Now both are `canvasPt(TYPE.planNote)`, so they print at 6.29 pt and show at that size on the desk, beside the 6.19 pt tags. **Made by Claude.** `pathway-scene.ts`. `p03-b02-before.png`, `p03-b02-to-mdf-and-callout-head.png`
- **A callout's arrowhead printed 0.54 in on the canvas (about 18 pt on paper)**, three times the default arrow, on the desk and in the PDF: the default arrow size went where a stroke weight goes, and a head is three times its stroke. On B02 it covered the home run. Now it is 0.18 in, the default arrow. `drawing-geometry.ts` (`CALLOUT_HEAD_WEIGHT_IN`), `print-shape-geometry.ts`, `sheet/draw-ui.ts`.
- **The Bill of Materials' Head End said "SP-1 in ENC-1 (Pole P1), SP-2 in ENC-1 (Pole P1)".** Now "SP-1, SP-2 in ENC-1 (Pole P1)"; two closets part with a semicolon. **Made by Claude.** `set-schedules/bom.ts` (`whereWords`).

### Looked at and working

- **Issue's Show me** on the new warning picks C-1-22 and zooms B02 to it.
- **The Cable Schedule, the Enclosure Schedule, the wall layouts and the rack elevation** read as round 17 left them; the Cable Schedule's "(not counted)" row now has its Issue line.
- **The desk chrome at 1440** (page tabs, dock, right panel, Issue dialog): no new gap against Rayon's 12 px chrome. **390 wide**: no sideways scroll.

### Found, not fixed

- **The sample's site cameras print as indoor ceiling mini-domes.** On N01, C-1-17 to C-1-23 (on the building's outside corners and in the lot) read "Indoor, Ceiling, Acoustical, Recessed", Axis P3265-LV with a recessed kit, because the sample gives them Typical N1. A real job would use an outdoor Typical (Q1 on a wall, N12 on a pole). It is the sample's data, not Plot's rule, and changing it moves the rebuild proof and many tests, so it is left for its own pass.
- **A pole's riser page (C03) uses its top quarter.** One band for one floor; Schneider's campus risers do the same.

## Overlaps with the other helpers

- **Control sweep 4** owns dead controls and `scripts/control-sweep*`; nothing shared this round.
- **Bug hunt 16** changed `set-schedules/bom.ts` (two closets' switches named by what they are) and `land-all.ts`'s neighbours. This round's `whereWords` and the pole Switch Device change sit beside theirs; merged with no conflict.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah. Recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **The sample's site cameras use the interior Typical N1.** Recommend giving the building-corner cameras Q1 and the lot cameras N12 in `scripts/demo/site-plan-sheet.ts`, then refreshing the rebuild proof's reader.
3. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
4. **C01, C03, O02, G01 and K01** use little of their pages. Notes only; Schneider does the same.

## Tests and checks

`test/ui-audit-18.test.ts`: the Issue words for C-01-22's home run to the MDF, and none on the sample as it ships; the riser's surge and switch in line, with a room closet still stacked; the pole elevation's four ports, each surge patched straight up to its port; the Head End's Where naming each closet once; "TO MDF" at 6.29 pt on 11x17 and the callout's head at the default arrow size; a Switch Device in a pole made its NetWay by Land all (4 ports, its model, tied to the Device) with a fifth camera on "-2". `scripts/audit-ui-18-look.mjs` drives the desk: the Issue line, Show me picking C-1-22, C03, G04 and B02, no console errors, no sideways scroll at 390. `test/gear-overrides.test.ts` gets a 60 s suite timeout: its first test builds the sample and timed out at 5 s once, while the rebuild proof and the walk ran at the same time.

Gates: tsc clean on every merge; full vitest with one worker, 351 files passed, 3 skipped, 3770 tests passed (the one failure was the timeout above, which passes on its own and now has room); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; `npm run test:rebuild` 23 of 23.
