# UI and print audit, round 17

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 16's Left list first, then control sweep 3's three findings handed over mid-round, then a fresh pass. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 17").

## How

- **Printed set.** A renovation copy of the Sample School in a throwaway jobs root: a pole enclosure ENC-1 in a "Parking Lot" building, and the lot cameras C-1-21 and C-1-22 sent to it with `plot device set --closet`. Issued with `plot job issue` (26 pages, 11x17), read with pdftotext and rendered with pdftoppm, against the Schneider guide.
- **A parking lot job** built with the command line: three, then five, then six pole cameras on ENC-1, and a fiber pole camera homed to the MDF.
- **Desk.** The dev server on a throwaway jobs root in the worktree (deleted after), at 1440 x 900 and 390 x 844. Round 16's Device Status look script (`scripts/device-status-look.mjs`) passed every check, then a round 17 script drove the Status menu, the Issue dialog's Show me, a view's Layers and B02's home run. No console errors. No sideways scroll at 390.
- **Pictures** (`round-17/`): `p*` print, `d*` desk.

## Round 16's Left list

| # | Round 16 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | A pole camera's cable has no port to land on; G04 says "PoE Switch (By Others)". | **Fixed.** The pole's NetWay is now a real switch in its closet, "SW-ENC-1": Altronix NetWaySP4BTWPX, 4 ports from its datasheet. A camera placed in the pole or sent there lands on the next free port by itself, and Land all does the same. A fifth camera makes "SW-ENC-1-2". G04's To reads "SW-ENC-1 port 1", the "Not landed" warning is gone, and Section G's NetWay box lists the camera on each port ("C-1-01 PoE 1"). The parts list still buys one NetWay per four cameras, and no extra rack switch. **Made by Claude.** | `pole-switch.ts` (new), `land-all.ts`, `links/actions.ts` (a new switch can carry its ports and model), `wall-fields/enclosure-gear.ts` | |
| 3 | Pole cameras draw on the main building's riser page. | **Fixed.** A camera homed to a pole or outdoor enclosure draws on that enclosure's building page, beside it: C03 "Security Systems Riser, Parking Lot" shows "To Cameras (Typ. of 2): C-1-21, C-1-22", (2) A1 into the NetWay, the surge protector, and the N1 backbone "To MDF (120), 1st Floor, Main Building (See C02)". C02 keeps only the backbone "To ENC-1 (Pole P1), 1st Floor, Parking Lot (See C03)". That reads as Schneider's campus risers do: each building's page shows what is in it. **Made by Claude.** | `riser/riser-model.ts` (merged with bug hunt 15's site-plan building rule) | `p01-c03-pole-riser.png`, `p03-c02-to-enc-1.png` |
| 4 | A Sheet with no home run, closet tag or closet gear prints blank lengths. | **Fixed.** Issue lists them, one line per Sheet, and Show me picks the first: "Cable C-01-21 on B02 prints no length on the Cable Schedule. B02 shows no home run and no tag for ENC-1 (Pole P1), so Plot has nothing to measure from. Draw a home run to it, or place its tag on B02." **Made by Claude.** | `issue-checks.ts` (`noLength`), `sheet/print-ui.ts` | `d03-issue-no-length-1440.png` |
| 5 | Home runs are hard to see on a color aerial. | **Fixed.** On a photo plan a home run wears a white edge under its line and arrow, on the desk and in the PDF, and prints at the desk's full weight. A dark line cased in white is how maps draw a route over a photo. A PDF floor plan is unchanged. **Made by Claude.** | `pathway-scene.ts` (`haloIn`), `sheet/pathway-layer.ts`, `print-pathways.ts`, `styles/draw.css` | `p02-b02-home-run-edge.png`, `d05-b02-desk-1440.png` |
| 7 | The Status menu shows no tick. | **Fixed.** The tick was there for a shared status. A mixed pick now shows a dash on each status it holds, and the rows without a mark keep its room, so the labels line up. **Made by Claude.** | `sheet/selection-bar.ts`, `sheet/context-menu.ts`, `styles/edit.css` | `d01-status-tick-1440.png`, `d02-status-dash-1440.png` |
| 1 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged; Issue still flags it. | | |
| 6 | Pendant cameras' Ceiling Type. | **Left**, as asked. | | |
| 8 | C01, O02, G05, K01 page use. | **Note only.** | | |

## Control sweep 3's three

- **Termination Enclosure took a name no panel has (HIGH).** Typing "ACP-1-01 2" in the Access grid snapped the cell back with no word, but the job kept the name: H02 and G01 printed an empty "ACP 2" and the door lost its board. **Fixed.** The grid now refuses it in the status line and stores nothing: "No panel has the tag ACP-1-01 2. Type a panel's tag, or clear the cell to use the nearest panel. Panels here: ...". Any case matches ("acp-1-01" is fine). A job opened with such a name on a door drops it, so the door lands on its nearest panel again; a job with no panel yet keeps what he typed, and Issue says no ACP has that tag. Paging and clock Devices, whose Panel field holds other words, are left alone. Offering to create the panel was not built: a typo is the common case. **Made by Claude.** `sheet/schedule-grid-map.ts` (`checkPanelName`), `panel-layout/dangling.ts` (new), `model.ts` (on open).
- **The fire alarm clash at Issue had no Show me.** **Fixed.** It picks the door. `set-schedules/access.ts` (the clash carries its door), `sheet/print-ui.ts`.
- **A view's card listed all 23 Layers.** **Fixed.** It lists the Layers with something inside the view, plus any hidden in it; the rest fold under "Show all (22 empty)". On the sample's B01 view that is just Underlay. **Made by Claude.** `sheet/viewport-card.ts` (`layersInView`), `styles/enlarged-plans.css`. `d04-view-layers-1440.png`

## Fresh pass

### Found and fixed

- **Bug hunt 9's source check failed on the branch head**: bug hunt 15 changed the bar's "Sent ... to" words to name the building when two closets share a name (`closetLabelIn`), and the check still looked for the old call. Updated the check, not the words.
- **A Schlage wireless lock on a PIM (C2) on a Verkada AC41 warned "Two systems: ACP-1-01 is a Verkada panel, and door ... uses a Mercury Typical"**, from bug hunt 15's new one-system check, and failed `test/verkada-ac41.test.ts`. A C2 door wires only its PIM, which lands on either kind of board, so the check now leaves PIM doors out. `panel-layout/index.ts` (`namesSystem`).

### Looked at and working

- **Device Status on the desk**, round 16's look script: every check passed, no console errors.
- **A camera moved off a building switch to the pole** comes off SW-MDF and lands on the NetWay's next free port in the same step.
- **A fiber pole camera (N13)** homed to the building still lands on the building switch's SFP port.
- **390 wide**: no sideways scroll.

### Found, not fixed

- **C-1-22's drawn route still says "Home run to MDF, backbone to ENC-1 (not counted)", 174 ft.** In the sample its home run was drawn to the MDF before it went to the pole; the words say the leg is not counted, which is honest, but a route drawn to the wrong closet could warn at Issue.
- **The pole riser draws the surge protector hanging off the NetWay**, not between the camera and the port as the cable runs. It reads, but Schneider-style it would sit in line.
- **A Switch Device placed on the plan and homed to a pole** stays a generic switch for Land all (no port count). Rare; the NetWay is the pole's switch.

## Overlaps with the other helpers

- **Control sweep 3** (finished): its three findings were handed to this round and are fixed above. No other shared code.
- **Bug hunt 15** (campus and healthcare): both rounds changed `riser/riser-model.ts`'s building rule the same hour. Merged by hand: a pole or outdoor enclosure's cameras take the enclosure's building and floor; otherwise bug hunt 15's rule (a site plan that names no building hangs its Devices in their closet's building). Their `closetLabelIn` change broke bug hunt 9's source check, and their one-system panel check warned on C2 PIM doors; both fixed here (above).

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah: keep Schneider's words (flagged at Issue) or drop the sentence.
2. **A drawn home run to the wrong closet** prints a length with "(not counted)". Recommend an Issue warning when a cable's drawn home run ends at a closet it does not land in and no backbone joins them.
3. **The pole riser's surge protector** hangs off the NetWay. Recommend drawing it in line, camera to surge to port, as the cable runs.
4. **A Switch Device homed to a pole** is not a NetWay to Land all. Recommend treating any switch in a pole as a NetWay (4 ports).
5. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
6. **C01, O02, G05 and K01** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-17.test.ts`: a pole camera lands on SW-ENC-1 by itself, a 4-port Altronix NetWaySP4BTWPX, with G04 To "SW-ENC-1 port 1", no "Not landed", and Section G's "C-1-01 PoE 1"; a fifth camera makes SW-ENC-1-2; a camera sent from the MDF to the pole moves to the NetWay; pole cameras group on the Parking Lot riser page; the no-length warning's words, and none on the sample; the white edge on a photo and not on a PDF plan; the Termination Enclosure refusal's words, any case accepted; a dangling panel name dropped on open; a view's Layers. `test/bughunt-9.test.ts` follows the new closet label. The device Show me at Issue uses its own `data-print-device` mark, so `test/typicals-issue-library.test.ts` still counts only the TBD rows.

Gates: tsc clean on every merge; full vitest on the merged head 350 files passed, 3 skipped (3753 tests; the first full run caught the three failures fixed above); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; `npm run test:rebuild` 23 of 23.
