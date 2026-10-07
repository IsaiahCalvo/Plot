# UI and print audit, round 16

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 15's Left list first (the two cable-length errors before anything else), then a fresh pass that takes in Device Status and the pole and outdoor enclosures now on the branch. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 16").

## How

- **Printed set.** The Sample School issued with `plot job issue` (23 pages, 11x17), read with pdftotext and rendered with pdftoppm, against the Schneider guide (`docs/design/schneider-guide/`).
- **A renovation copy.** The same job in a throwaway jobs root with C-1-02 Existing, C-1-03 relocated, WAP-1-05 Remove, and a pole enclosure ENC-1 in a "Parking Lot" building with the two lot cameras homed to it. Issued: 27 pages.
- **Desk.** The dev server on a throwaway jobs root in the worktree (deleted after), at 1440 x 900 and 390 x 844. The Device Status helper's own look script (`scripts/device-status-look.mjs`) passed every check with no console errors. No sideways scroll at 390.
- **Pictures** (`round-16/`): `p*` print, `d*` desk.

## Round 15's Left list

| # | Round 15 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | G04 prints no Length or Pathway for most cables. | **Fixed.** Every cable on the sample now has a length. A drawn route measures as before. With no drawn route the length is an estimate, and its Pathway says so: "Estimate: home run to MDF". The estimate goes straight to the nearest home run to its closet and along it, else square across to the closet's place on the Sheet, else on over the backbone from another closet. It rounds up to the next 5 ft, so it claims no foot it cannot know. Schneider prints no cable schedule (`schedule-cable.md`), so the rule is Plot's own. **Made by Claude.** The Bill of Materials now gives feet for every cable line too, with no "N measured" short count. The sample's site plan gets a home run from the lot to the school, so the eight site cables measure off it. | `set-schedules/route-estimate.ts` (new), `where.ts` (`runRoute`), `cable.ts`, `scripts/demo/site-plan-sheet.ts`, `shell/page-card.ts` (the card's hint) | `p01-g04-every-length.png`, `p04-b02-site-home-run.png`, `d01-g04-card-1440.png` |
| 3 | CR-1-06 lands in the MDF, but its 26 ft and its riser line stop at IDF 1. | **Fixed.** Its four cables now read "Home run to IDF 1, backbone to MDF", 164 ft: the drawn 26 ft to IDF 1 plus the backbone leg to the MDF, measured between the two home runs' closet ends. On C01 the IDF 1 backbone tick counts "(1) A1, (1) L", and IDF 1's words say "Backbone: (1) A1, port by owner IT; (1) L on to MDF (120)". **Made by Claude.** | `route-estimate.ts` (`drawnRouteFeet`, `backboneFeet`), `riser/riser-model.ts` (`onward`), `riser/riser-draw-backbones.ts` (`onwardText`) | `p02-c01-l-on-to-mdf.png` |
| 1 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged; Issue still flags it. | | |
| 4 | Pendant cameras' Ceiling Type blank. | **Left**, as asked. No maker's document names a ceiling for a pendant. | | |
| 5 | N01's Device Description sits on its left rule. | **Fixed.** Schneider's 1.9 pt padding is now measured from the inside edge of the 0.75 pt rule, not its center, on every left-set column of every schedule. **Made by Claude.** | `set-schedules/layout.ts` (`LEFT_INSET`) | `p03-n01-padding.png` |
| 6 | C01, O02, G05, K01 page use. | **Note only.** Unchanged; Schneider does the same. | | |

The rebuild proof stays 23 of 23. Its reader now takes "Home run to IDF 1, backbone to MDF" as riding the IDF 1 home run, and only the Sheet's own cables, since the site plan now has its own home run to the MDF (`scripts/agent-rebuild/rebuild-closets.mjs`). A first try that rounded estimates to the foot read 21 of 23: two site estimates fell a hair under a whole foot in the rebuild. The 5 ft step fixed that, and it reads as an estimate anyway.

## Fresh pass

### Fixed

- **A camera homed to a pole enclosure still printed Termination Location MDF.** With its cable unlanded, the Cable Schedule asked for the access panel on its floor, and the panel's last guess is "any ACP on the floor". Now only door Devices end at a panel's closet; anything else ends in its own closet ("ENC-1 (Pole P1)"). Found on the renovation copy. **Made by Claude.** `cable.ts` (`landingClosetOf`).
- **Issue asked to relabel the cable of a Device marked Existing.** "C-01-02 is gone (C-1-02). Its cable carries the old label from revision 0, so put a new one on." Now: "C-01-02 is off the Cable Schedule: C-1-02 is now Existing to remain." `cable-tag-changes.ts`, `issue-checks.ts`.
- **The Demolition List printed the Block code "WAP"** and a blank Description. Its Device column now reads "Wireless Access Point", as D01 and the Legend do. `set-schedules/demo.ts`. `p06-demolition-list.png`
- **The G04 card's Lengths hint** said only "rounds to whole feet". It now adds: "With no route drawn, Pathway says Estimate and the length rounds up to 5 ft."

### Looked at and working

- **Device Status on the desk**: the bar's Status menu, the card's Status, E and X marks, the relocated camera's dashed old spot and leader, one undo for two Devices. `d03-status-menu-1440.png`
- **Pole closet card**: Kind reads Pole enclosure, its help line names the NetWay and surge protectors, and the toast says Section G draws it. `d02-pole-closet-card-1440.png`
- **The BOM** lists the NetWay switch and one surge protector per pole camera, "in ENC-1 (Pole P1)".
- **390 wide**: the phone layout, no sideways scroll, no page errors. `d04-390.png`

### Found, not fixed (other helpers' ground)

- **A pole camera on the site plan draws on the main building's riser page** (C02) and runs "To Main Building (See C02 for Continuation)" into ENC-1 on C03. Its building comes from its plan Sheet, and the site plan is the main building's. On C03 the pole should show its own cameras. `p05-c03-pole-riser.png`
- **A pole camera's cable can't land.** After homing C-1-21 and C-1-22 to ENC-1, Issue says "Not landed: ... Land it on a port or a panel", but the pole's NetWay switch is drawn gear, not a switch in the closet, so there is no port to land on. G04's To reads "PoE Switch (By Others)" where the pole has its own NetWay.
- **The site plan's home run is hard to see on the aerial**: a thin gray line over a dark lot, with a small "TO MDF". `p04-b02-site-home-run.png`
- **The Status menu marks no current choice** when the picked Devices share one.

## Overlaps with the other helpers

- **Device Status and pole enclosures**: this round touched their ground in three places, all merged clean with their latest: the Demolition List's Device column (`demo.ts`; they changed the same file the same hour), the Existing tag-change words, and the camera-to-pole termination closet. The two riser and landing findings above are theirs.
- **Control sweep 3**: nothing shared in code. The G04 card's hint changed words only; the rounding control still does what it says (it rounds drawn runs; estimates keep their 5 ft step, and the hint now says so).

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah: keep Schneider's words (flagged at Issue) or drop the sentence.
2. **A pole camera's cable has no port to land on**, so every pole job warns at Issue and G04 says "PoE Switch (By Others)". Recommend the pole enclosure's NetWay becomes a switch in its closet with its ports, so Land all lands pole cameras on it.
3. **Pole cameras draw on the main building's riser page.** Recommend a Device homed to a closet in another building draws on that building's page, beside its closet.
4. **Estimates need a closet place on the Sheet.** A Sheet with no home run, no closet tag and no closet gear still prints a blank length. Recommend an Issue warning that names those cables and says to place the closet's tag or draw a home run.
5. **Home runs are hard to read on a color aerial.** Recommend a light halo under the line and its "TO" words on aerial plans.
6. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
7. **The Status menu shows no tick** for the current status.
8. **C01, O02, G05 and K01** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-16.test.ts`: every placed cable on the sample has a length and an Estimate or Home run Pathway, estimates in 5 ft steps; CR-1-06 at least 26 ft plus the backbone leg, to the MDF; a closet's place from its home run's end, closet names matched loosely, floors 14 ft apart; the riser's "(1) L on to MDF (120)"; the left inset off the rule; an unlanded pole camera ends at ENC-1; the Existing tag-change words; the Demolition List's Device in words. `test/agent-cli-plan-text.test.ts` counts only B01's home runs, since B02 now has one. Gates: tsc clean; full vitest 346 files passed, 3 skipped (3727 tests; the one failure in the first run was that home-run count, fixed and rerun); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; `npm run test:rebuild` 23 of 23.
