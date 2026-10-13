# Bughunt 21: an industrial plant, built through the new right rail

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. A new kind of job, built only from the desk: the right rail, its More popover, the Project window, Search (Ctrl K) and the left panels by Alt 1 to Alt 9. No `plot` command built anything; it was used only to read the saved job.

How: the Vite dev server on 127.0.0.1 with a throwaway jobs root inside the worktree (deleted after), one headless Chromium driven step by step through Playwright at 1440 x 900, 1366 x 768 and 390 wide. Three made-up architect plans (vector PDFs, 42 x 30 in) stood in for the plant: the first floor and the mezzanine at 1/16" = 1'-0", and the site at 1" = 40'-0". The issued set (25 pages) was read with `pdftotext`; B01, C02, C03 and G06 were drawn with `pdftoppm` and looked at.

- **Job:** "North Plant", job 26-210, Systems "Access Control, Video Surveillance and Network". P1 is not used.
- **B01 First Floor Plan:** an office wing (lobby 100, offices, the MDF 110, conference, break), the production hall 150 and the warehouse 180 with IDF 1 (190) in its corner. ACP-1-01 and SW-1-01 in the MDF, SW-1-02 in the IDF. Card readers at the lobby, the MDF, the production entry and the warehouse dock door. CD53 domes in the lobby, on three production lines and two warehouse aisles, a CB53-E bullet at the loading dock, five WAPs.
- **B02 Mezzanine Plan (floor 2):** a dome, a WAP and the control room's reader.
- **B03 Site Plan:** the guard shack (S100) at the vehicle gate: a gate reader on D1 (the roll-up door operator Typical, the library's only one that drives an operator), the gate intercom (TD53 on A9), a dome and SW-1-03 in the shack; four fence-corner domes on poles over fiber (N13) and one more pole over copper (N12).
- **Closets:** MDF (110), main; IDF 1 (190) fed by one N1 fiber backbone; Guard Shack (S100) in the building "Guard House", fed by N1. The warehouse Devices and the shack's Devices were sent to their closets by hand (Closets panel, Send to).

## Found and fixed

Tests: `test/bughunt-21.test.ts` (9). Fixed in: 870b6ef (items 1 to 7) and 6fc078a (item 8).

### 1. A big site plan went on with no scale, and nothing said so (Medium)
- Steps: Place floor plan on B03 with the site PDF, which prints "SCALE: 1" = 40'-0"".
- Expected: the "Place at ...?" question, as on B01, at the largest standard scale that fits.
- Got: no question; the plan went on fitted to the page at NTS. The 1,680 x 1,200 ft page fits no Viewport at 1" = 100'-0", the largest scale Plot knew, so it fell through silently.
- Now: the engineering scales run on to 1" = 200', 300', 400', 500' and 600'-0" (the engineer's rule's faces times ten). The site PDF is offered at 1" = 200'-0" (`scale.ts`, `map-place.ts` comment).

### 2. The rail called a switch a "Switche" (Low)
- Steps: pick SW-1-03.
- Got: the Device header read "Switche": the group name lost its last "s".
- Now: "Switch"; "Clocks IP" reads "Clock IP"; a name in capitals (LENS) stays (`shell/kind-word.ts`, `selection-panel.ts`).

### 3. Every closet's rack on a floor was RACK-1-01 (Medium)
- Steps: MDF and IDF 1 on floor 1, plus the guard shack's closet on floor 1 of the Guard House.
- Got: G02, G03 and G04 each drew "RACK-1-01". Three racks with one label.
- Now: a rack takes its closet's place among the closets on its floor: MDF RACK-1-01, IDF 1 RACK-1-02, Guard Shack RACK-1-03 (`wall-fields/rack-fill.ts`, `gear.ts`). A floor with one closet keeps RACK-1-01.

### 4. A pole camera turned to fiber kept its copper switch port (Medium)
- Steps: drop a CD63 on the fence (it lands on SW-1-01 by itself), then set its Typical to N13 (fiber).
- Got: G05 "C-01-09 | N1 | ... | SW-1-01 port 16": a fiber on a copper port. D01 left the port blank, so the two pages disagreed, and Issue said nothing.
- Now: when a cable changes between copper and fiber, it lets go of its port; Issue lists it as not landed, and Land all puts it on "SFP 1" (`links/slots.ts syncDeviceRuns`). Its pathway stays.

### 5. 365 ft of CAT6 went out without a word (Medium)
- Steps: WAP-1-02 across the production hall, homed to the MDF, no route drawn.
- Got: G05 "W-01-02 ... Estimate: no route drawn | 365 ft". The 295 ft check covered drawn routes only.
- Now: Issue warns: "W-01-02 (WAP-1-02) on B01 is about 365 ft by Plot's estimate. CAT 6 stops at 295 ft. Draw its route to measure it, or send WAP-1-02 to a nearer closet." with Show me (`max-run.ts estimatesOver`, `issue-checks.ts`, `print-ui.ts`).

### 6. Warehouse and production domes printed a drop ceiling and a tile mount (Medium)
- Got: N01 "Warehouse Aisle 1 | Ceiling | Acoustical | Recessed | ACC-MNT-REC-2", and G06 bought eight tile mounts. A warehouse or production hall has no drop ceiling.
- Now: a camera whose location or room says warehouse, production, manufacturing, factory, shop floor, plant floor, loading dock or hangar reads Ceiling Type "Open to Structure", Installation "Surface", no tile mount, and the Bill of Materials buys none (`set-schedules/camera.ts inOpenStructure`). What he types still wins.

### 7. Search found nothing for "backbone", "land all" or "rack" (Low)
- Got: Ctrl K listed nothing for the words of the closet work.
- Now: those words, "fiber", "send to closet", "MDF" and "IDF" open the Closets and riser panel; "library" and "cable types" open Typicals (`command-registry.ts`).

### 8. A cable stayed on the MDF's switch after its nearest closet changed (Medium)
- Steps: bughunt 22 (merged during this hunt, c608fe3) homes a Device to the nearest closet tag on its Sheet. Reopened, the plant's C-1-07 (Production Line 3) now belongs to IDF 1; separately, a camera dropped before its IDF's tag was placed.
- Got: Issue: "Wrong closet: C-1-07 belongs to IDF 1, but its cable lands on SW-1-01 in MDF." Land all offered only the fiber cameras and never moved it. Placing or dragging a closet tag never moved a cable either: only a Device, closet or floor-rule change did.
- Now: placing or dragging a closet tag moves the cables whose closet it changes, as sending a Device does; and Land all also moves a cable that lands on another closet's switch or patch panel (`land-all.ts rehomeLanded`, `strayIn`).

## The new rail: what felt hidden or slow (not changed, recommendations)

1. **No Typical for several Devices.** Five pole cameras picked at once show Layer, Renumber and Align only. Setting N13 meant five picks. Recommend: show Typical, Status and Location for a pick of one kind, as Rayon's multi-pick shows shared fields.
2. **The rail's Typical list holds only the job's Typicals.** N12 and N13 were not there; they come in from Alt 5, EDC library, Add. Recommend: a last row "From the EDC library…" that opens the Typicals panel's library filtered to the Device's kind.
3. **A pole camera's Typical goes into More at 1366 x 768.** With a Typical set by hand the section is 177 px and 175 px are free, so it moves behind More, though it is what he changes on a pole. Recommend: put Reach and "Show view cones" on one row in View, which frees about 34 px.
4. **Search finds no Device by tag.** "C-1-09" lists nothing. Recommend: list Devices by tag and Location, and pick the Device on its Sheet.
5. **Shift-click near a group pick grabs its corner handle.** At the guard shack, SW-1-03 sat under the picked group's corner handle, so Shift-click resized nothing and added nothing. Recommend: let Shift-click on a Device win over a handle.

## Left, with a recommendation

1. **Two closets on one plan (bughunt 20's Left 1): fixed meanwhile by bughunt 22.** During the walk the warehouse's six Devices went to the MDF, 300 ft away, until sent by hand. Bughunt 22 (c608fe3, 19cd522) now homes each Device to the nearest closet tag on its Sheet; item 8 above moves the cables that change with it. Still left: the floor rule's "Nearest (MDF (110))" names one closet, which reads as if the whole floor went there. Recommend: "Nearest closet tag".
2. **No mezzanine floor (Low).** The floor field takes 1 and up or P1; "M" and "Mezzanine" are refused, so the mezzanine is floor 2 and C02 prints "2nd Floor". Recommend: let a plan Sheet name its floor line ("Mezzanine") while it keeps its number for tags.
3. **Guard shack Devices on the site plan draw under the Main Building (Medium).** B03 belongs to the Main Building, so C02 draws C-1-08 and IC-1-01 under the MDF with lines off to the Guard House, and C03 shows only "To Main Building" runs. Recommend: draw a Device under the building of the closet it was sent to when its Sheet is a site plan.
4. **No vehicle gate Typical (Medium).** The library's D1 (roll-up door operator) stood in for the gate; the gate intercom used A9, which wires a strike and a lock supply in the MDF, 400 ft away. Recommend: a gate Typical from the gate operator maker's and Verkada's documents (reader and intercom on a pedestal, the relay to the operator's open input), researched before it is drawn.
5. **A door 575 ft from its panel (Low).** CR-1-04 (warehouse dock) homes to IDF 1 but lands on ACP-1-01 in the MDF; its L composite reads 575 ft with no word. Recommend: warn when a door is in another closet than its panel, and suggest a panel there.
6. **Indoor cable over the site (Low).** The gate reader's L1 to L4 and D1 ride the guard shack backbone to the MDF as "Plenum, Indoor" cable. Recommend: warn when a cable crosses between buildings on an indoor Cable Type.

## Checked and fine

- **Bad names:** Create Project refused a blank folder, ":", "/", "CON" and a trailing dot; the Project window refused a blank name and ":", and refused renaming the copy to the other PLT's name in other capitals.
- **Closets:** a blank closet name, "mdf" and "IDF 1" twice refused; backbone "fiber", "N9" and "(0)N1" refused with plain words.
- **Rename then reopen:** "North Plant" to "North Plant Phase 2" renamed the PLT and the Patching xlsx; it reopened from the Projects list by its new name.
- **Two PLTs in one folder:** both listed; the copy opened by its own file name, shown under the Project name.
- **Undo and redo:** a Location typed on CR-1-04, Ctrl Z and Ctrl Shift Z, on disk and in the rail.
- **Refresh mid-edit:** a Location typed and not entered is gone after a reload; the job reopened.
- **Short window:** at 1366 x 768 every Sheet and ten picks fit with no scroll; only the pole camera moved a section into More (above).
- **Phone width:** B01, B03, C02, C03, G02, G05 and I01 at 390 px, no sideways scroll.
- **Pages:** A01 to A03, B01 to B03, C01 to C03, D01, G01 to G06, H01, H02, I01, K01, L01, N01, O01, O02 and T01 read right apart from the items above. No page names P1.
- **Same spot:** two cameras dropped on one spot were caught by Issue with Show me.

## Gates

tsc clean; full vitest with --maxWorkers=1: 376 files passed, 3 skipped (3,954 tests); `npm run test:walk` 97 steps, 0 failures; `npm run test:rail` 31 states, none scrolls; `npm run site:build` built; `npm run test:rebuild` every page matched (no drawText failure on this run).
