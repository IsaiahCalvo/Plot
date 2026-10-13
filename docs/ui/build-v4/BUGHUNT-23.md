# Bughunt 23: bughunts 21 and 22's left lists, then a gate yard on the desk

Run 2026-10-13 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on the ten "Left" items of bughunt 21 (the industrial plant) and bughunt 22 (the mid-rise). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 23"), and Isaiah may overrule it. Part 2 builds a short job that uses all ten and walks it on the desk.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-23-desk.mjs`, one step per run). The issued set (25 pages) was read with `pdftotext`; C02, C03 and L01 were drawn with `pdftoppm` and looked at.

Tests: `test/bughunt-23.test.ts` (11).

## Part 1: the left lists

### 1. No mezzanine floor (bughunt 21, Left 2)
- Now: the floor field takes "M1", "Mezzanine" or "Mezz" (and "M2" or "Floor 2 Mezzanine"). A mezzanine over floor n is held as n + 0.5, so it sorts between its floors everywhere by its number. The riser's floor line prints "Mezzanine" (no raised "st"), tags read C-M1-01, tables "M1", Level text "Mezzanine". A mezzanine's cables count half a floor ("up half a floor to MDF"). Old jobs hold whole floors only, so nothing about them changes (`floor-label.ts`, `riser-words.ts`, `riser-model.ts`, tag patterns in `tag-counters.ts`, `schedule.ts`, `links/tag-number.ts`).
- The riser fills plain floors between the lowest and highest as before; a mezzanine and the roof draw only where they have something, so a roof never draws 990 empty floors.

### 2. Guard shack Devices drew under the Main Building (bughunt 21, Left 3)
- Now: a Device on a site plan (a Sheet named or titled for the site) runs to the nearest closet tag on that plan, in whatever building the closet is, after a door's Panel field. On the riser it hangs under its closet's building. The gate yard's C03 (Guard House) draws the shack's camera, its door and the gate intercom; C02 no longer does (`closet-homes.ts siteShown`, `riser-model.ts`).

### 3. No vehicle gate Typical (bughunt 21, Left 4)
- Now: library Typical D2, "Verkada Vehicle Gate, Video Intercom with Card Reader on a Pedestal, Slide Gate Operator". A Verkada TD53 with its built-in reader on a gooseneck pedestal (by others) is the gate's own controller, as A9's door is (TD53 install guide p.20), on PoE over A7 (outdoor CAT 6). Its dry relay 1 (30 VDC 1 A) lands on the operator's EXIT and COM: the LiftMaster CSL24UL manual draws an access control device there (p.30), a soft open that keeps the gate's safeties. The exit loop and the fire department key switch (Fire Dept Open, p.31) are the gate installer's.
- Sources and every fact used: `docs/reference/products/liftmaster.md` (new), `verkada-access.md`. No part number is new: the TD53 is Verkada's; the operator is named only as the maker whose input was read ("e.g. LiftMaster CSL24UL"). Verkada publishes no intercom height, so it is drawn at A9's 43 1/2" and the note says to set it at the driver's window.
- Checked: `plot spec check` passes (the one circuit finding, the exposed relay, is excepted as A9's is, with the reason); rendered and looked at beside the manual's p.30 figure.
- Independent look (a second session that did not build D2, after a restart, with `.claude/skills/plot-new-system/visual-check.md` as its brief, the issued L01 and the manual's p.30): landings match p.30 (E1 Red from relay 1 NO to EXIT, Black from relay 1 COM to COM, a normally open dry contact on a soft open); A7 is the outdoor CAT 6 and E1 the 22 AWG pair; every part in the key list is on the drawing; the words follow the writing rules. One fix: the entry view drew a door lever on the gate leaf. A slide gate has no handle, so D2 now draws none on either face (`door-verkada-gate.ts` trim). Two notes, left as they are: the issued L01 heads its notes "Door Operation", as every door Typical does (the preset's own "Gate Operation" prints only in `plot spec render`), and the intercom shows as its bubble and height beside the gate post, as A9's does, with no body drawn.
- Fixed while building the job: D2's two cables printed one tag (IC-D-01-07 twice); E1 now comes first, as A9 lists it, so A7 keeps IC-01-07. The intercom's PoE cable went to the MDF (panelFor guessed the floor's panel); an intercom that is its own controller now runs to its own closet. E1 ends at the gate ("Estimate: at the door") and stays off the riser. Issue asked the gate intercom for a back box; the pedestal now answers it (`door-verkada-gate.ts`, `set-schedules/cable.ts`, `door-ends.ts`, `spec-facts.ts`).

### 4. A door 575 ft from its panel (bughunt 21, Left 5)
- Now: a door's cables warn at Issue past Verkada's published lengths (Recommended Wires for Access Controllers): a reader 250 ft on 22 AWG, 300 ft on 20, 500 ft on 18; lock power 600 ft on 22 AWG, 1,500 ft on 18; a REX and a door contact 1,500 ft. A reader cable is held to its thinnest conductor, so L1 and the L and LW composites are 250 ft. "CR-D-01-05 (CR-1-05) on B02 is about 335 ft by Plot's estimate. A card reader on 22 AWG stops at 250 ft. Land CR-1-05 on a panel nearer the door, or draw its route to measure it." with Show me. A drawn route is checked the same way. The Typicals panel's Longest run shows 250 as its hint; a typed limit wins and 0 turns it off (`max-run.ts`).

### 5. Indoor cable over the site (bughunt 21, Left 6)
- Now: Issue warns when a Cable Type rated for indoors only ("Plenum, Indoor", "Riser, Indoor") runs between buildings: a door homed to the guard shack whose cables ride the backbone to its panel in the MDF, or a Device on one building's plan homed to another building's closet. "Indoor cable outdoors: CR-1-06's L is rated for indoors only, and it rides the backbone from Guard Shack in Guard House to MDF. Use a cable rated for outdoors, or land CR-1-06 on a panel in Guard Shack." with Show me (`indoor-outdoor.ts`, `issue-checks.ts`, `print-ui.ts`).

### 6. "Nearest (MDF)" read as the whole floor (bughunt 21, Left 1)
- Now: the floor rule's first choice reads "Each Device to its nearest closet" where the floor has two or more closets, and "Nearest closet: MDF (110)" where it has one (`closets-pane-parts.ts`).

### 7. The roof printed "9th Floor" (bughunt 22, Left 1)
- Now: the floor field takes "R", "RF" or "Roof". The roof sits over every floor, prints "Roof" on the riser and the Bill of Materials ("Roof: 1"), "R" in tags (C-R-01) and the Sheets list. Its cables count one floor over the job's top floor. A new Sheet's suggested floor skips it. A Sheet copied onto the roof retitles "Ninth Floor Plan" to "Roof Plan".

### 8. Parking-level Sheets numbered after the first floor (bughunt 22, Left 2)
- Now: "Number plan Sheets by floor" puts a Section's plan Sheets in floor order (P2, P1, 1, M1, 2 ... Roof) in the slots plan Sheets held and numbers them so, as one undo step. It is on the Section's menu in the Sheets panel (greyed when they already follow), in Search ("number plan", "sort floors") and `plot sheet number-by-floor`. Nothing renumbers by itself: adding P1 last leaves it last until you ask (`sheet-actions.ts plansByFloor`, `sheet-menu.ts`, `command-registry.ts`).

### 9. "No port" names the panel with room (bughunt 22, Left 3)
- Now: "No port: 2 doors (180, S101) can't land on ACP-1-01. Its AC42 has 4 door ports, and other doors take them. ACP-1-02 has 4 free door ports: set their Panel to ACP-1-02, or use a bigger controller." It names the panel of the same system with the most free ports, nearest floor first on a tie; with none free it reads as before (`panel-layout/check.ts`).

### 10. Excel import skipped the Mount Height check (bughunt 22, Left 4)
- Now: an imported Mount Height Plot can't read is left out, the rest of the row comes in, and the import's review list says "Mount Height kept as it was. Type a Mount Height above the floor, like 10 ft or 10'-0". Plot can't read "-3"." (a new row: "Mount Height left blank.") (`schedule.ts`, `excel-import.ts`).

## Part 2: the gate yard on the desk

Job "Gate Yard" (`scripts/bughunt-23-job.ts`): the demo plan as the first floor (MDF, IDF 1, two AC42 panels, five doors naming ACP-1-01, one at the warehouse dock 335 ft away), a site plan with the guard shack (in its own building "Guard House"), its door sent to the shack, the gate intercom on D2 and a dome, and three plan Sheets added out of order: a roof plan typed as floor 2, a mezzanine plan as floor 3, and a parking level P1.

- **Right rail (nothing picked):** Floor "R" on the roof plan saved floor Roof and retagged its camera C-R-01; "Mezzanine" on the mezzanine plan saved M1 and showed "M1"; "M0" was refused under the field with the new hint ("Type a building floor of 1 or more, P1 for the first level below grade, M1 for a mezzanine or R for the roof.").
- **Search (Ctrl K):** "number plan" listed "Number plan Sheets by floor" first; Enter numbered B01 P1, B02 First Floor, B03 Site Plan, B04 Mezzanine, B05 Roof, with the toast "Numbered Section B's plan Sheets by floor"; the desk stayed on the Sheet it showed. Ctrl Z put the old numbers back, Ctrl Shift Z took them again. The Section menu then showed the item greyed.
- **Closets panel (Alt 6):** "Floors run to" read Level P1, 1st Floor ("Each Device to its nearest closet"), Mezzanine, Roof, and the Guard House's 1st Floor ("Nearest closet: Guard Shack (S100)").
- **Project window (Search "project settings"):** opened with its sections; nothing in it changed in this hunt.
- **Gate intercom picked:** the rail's Typical list offers D2 with its words; More lists "Riser C03 Guard Shack (S100), Intercoms", "Access I01 row 1", "Detail L01 D2".
- **Issue:** lists the 335 ft door, the indoor cable on the shack's door and the No port finding with ACP-1-02; Show me on the indoor cable picked CR-1-06 on the site plan with its rail open.
- **Phone width (390):** B01 to B05, C01 to C03, I01 and L01: no sideways scroll.
- **Issued set (25 pages):** A03 lists B01 Level P1 Parking Plan to B05 Roof Plan in floor order. C02 (Main Building) bands Level P1, 1st Floor, Mezzanine, Roof, each labeled so. C03 (Guard House) draws the shack's camera, its door's L and the intercom's A7. G05: IC-01-07 (A7) to Guard Shack (S100); IC-D-01-07 (E1) "IC-1-01, Vehicle Gate" to the Slide Gate Operator, "Red: EXIT, Black: COM", at the door. G06 buys D2 as one TD53 and an operator by others; N14 counts "Level P1: 1, Floor 1: 2, Mezzanine: 1", Q1 "Roof: 1". I01: the gate as D-1-07, "The intercom controls it", D2(L01). L01 prints D2 beside A6.

## Left, with a recommendation

1. **D2's notes heading (Low).** The issued L01 prints "Door Operation" over a gate. Recommend: let a door Typical's operation heading follow its wiring's notes heading, then check the 25 rebuild pages still match.
2. **The intercom's Typical list hides A9 (Low).** An IC with no Typical shows "Same as the Block (none)" because A9 is not in the job yet; D2 appeared only after a Device used it. Recommend: the rail's last row "From the EDC library…" (bughunt 21's rail item 2).
3. **A mezzanine below grade (Low).** "M" takes floors 1 and up only; a garage mezzanine (between P2 and P1) is refused. Recommend: leave it until a job has one.

## Overlaps

- UI audit 22 and 23, rail follow-ups, control sweep 6 and green-the-branch ran beside this hunt; their files were left alone. Shared: `docs/spec/v2/typicals-decisions.md` (appended; one merge kept both sections), `test/duplicate.test.ts` (1.5 is now a mezzanine, so the refused floor is 1.25), `test/bughunt-17.test.ts` (the warehouse door at about 300 ft now warns as a long run once its blank-length warning goes).

## Gates

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1` (shared heavy slots, load 7 to 14): 399 files, 4,090 passed, 7 skipped, 7 failed. Fixed here: `agent-docs-commands` (the guide now lists `sheet number-by-floor`). Passed once the branch's later commits merged: `plan-legibility`, `ui-audit-10`, `title-block-pixels`, `title-block-expand-walk`. Still failing on a rerun, each on a different case than the first run (browser walks under load, files this hunt did not touch): `round7-walk` (a dock flyout) and `review7-leftovers-walk` (a keyboard walk). `test/bughunt-23.test.ts` (11) passes.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures (the first run under load had 1, the phone's line draw; the rerun had none).
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run site:build`: built (37 files, 13.82 MB).
- `npm run test:rebuild`: 25 of 25 pages match.
