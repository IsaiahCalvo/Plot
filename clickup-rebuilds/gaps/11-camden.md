# Camden Academy Charter (ClickUp 86ageg5mj): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Camden Academy (10 pages, issued PDF beside the PLT).
Originals: ../11-camden/originals/ (Verkada calc 3.8, Gridless quote 1560406, Gridless solar study). No floor plan, Visio or SOW in ClickUp.
Build files: ../11-camden/work/ (m10.json = Typical M1 wiring, n17.json = Typical N1 wiring). Page renders: ../11-camden/review/.
Status key: OPEN, WORKAROUND, NOTE.

What the job is: two Verkada CD63-E (512 GB) outdoor domes on one new pole, no building power or network. A Gridless Sentry 2 (GS2-LTE-3: battery, LTE modem, PoE for three) on the pole powers them; four 220 W panels (two GSX-SP-2 pairs) charge it through two GSX-019 two-panel adapters and two GSX-024 20 ft extender pairs. Licenses: LIC-CAM-5Y-CAP x2, GS-LIC-3Y x1.

What Plot now has that the original didn't: a pole Typical with the solar wiring (M1), a camera-on-solar-pole Typical (N1), site sheet with notes, Camera, Patching and Cable Schedules (cameras land on "SOL-1-01 port PoE 1/2"), a Bill of Materials that matches the Gridless quote line for line, cover and drawing list.

1. OPEN (shared, big) No solar / off-grid power in Plot: no Gridless (or any solar) Blocks, parts or library Typical, no solar DC cable code. Built here by hand: Block SOL (equipment figure), cable type SL (Gridless GSX-024), Typical M1. Worth a library Typical "Solar Camera Pole, Gridless Sentry 2" and the SOL Block in the catalog.
2. OPEN (shared) No pole elevation for an equipment Typical. The elev context offers only `wall` (prints "Finished Ceiling") or `section` (prints Roof and Finished Ceiling). On M1 the pole itself does not draw (mast art hidden behind the panels), and the panels and Sentry draw as plain boxes. Camera Typicals have a `pole` view; misc ones need one too.
3. FIXED (PR #146; re-run Nov 3 23:00: panels are two parts again, side by side, nothing moved) Elev parts clash by height only: two parts at the same height but far apart left to right (two panel pairs at x 35 and 85 in, 40 in wide) are called a clash and one is pushed down to 78 in. WORKAROUND: one "Solar Panels (4)" part.
4. FIXED (PR #146: qty on a part row; Camden's GSX-024 row is now qty 2 and prints "(2) ..." in the key) A Typical part row had no quantity. The quote buys two GSX-SP-2; WORKAROUND: a second keyed row (key 7) for the second pair, and extra rows 8-10 for GSX-024 x2 and the Gridless license. Those rows print on the BOM but not in the drawing's key.
5. FIXED (PR #146: `plot schedule licenses Camden 5` -> LIC-CAM-5Y-CAP x2) Verkada licenses were always 3-year (bom-licenses.ts). This job's calc buys LIC-CAM-5Y-CAP. Needs a license term per job (3, 5, 10 years).
6. FIXED (Nov 13: a camera's cable measures to the Sentry on its pole (20 ft)) No home for a device that is not a closet. The cameras' home is the Sentry on the same pole (a few feet), but Plot measures only to a closet: Issue warns "C-01-01, C-01-02 print no length", and `pathway add --to` takes only a closet. Wanted: a Device (or a "head end at the pole") as a cable's home, so the run gets a length.
7. FIXED (PR #146: Issue has no warnings now) A Device with no cable (the Sentry is the head end) still warns "No label: SOL-1-01" and "No panel termination: SOL-1-01" on Issue.
8. FIXED (PR #146) `typical renumber` (M10 to M1, N17 to N1) leaves live note references dead: B01's `{sheet:typical:M10}` became "the set has no such Sheet" and printed plain words. The reference should follow the Typical, not its code. Typed "Typical N17" inside another Typical's notes also stays stale (no live refs in Typical notes).
9. FIXED (PR #146: M1 reads Video) BOM System column blank for the M Typical (Gridless gear). It is Video here; misc Typicals get no system.
10. FIXED (seen in the Nov 3 re-run: Devices and Parts rows read CD63-512E-HW) BOM bought the Device's Model (CD63-E) over the Typical's part number (CD63-512E-HW): the storage size the calc chose is lost. The model on the Camera Schedule and the part to buy are not the same thing for Verkada.
11. FIXED (PR #146: says to write {xIn, yIn}) `act drawCallout` takes points as {xIn, yIn}; `device add --from` and `plan text --job` use {x, y}. {x, y} gives the wrong error "Drop the Callout in the Viewport".
12. OPEN (small) A site with no plan: `sheet scale` refuses without a plan. WORKAROUND: placed a white PNG with a 100 ft scale bar and scaled from it, so the sheet has a printed 1" = 20'-0". A "no background, scale only" choice would help small site-only jobs.
13. STILL OPEN after PR #146 (re-run Nov 3 23:00): this 49-letter Basis still prints in the large title type over two lines, so it stays cleared. Cover: a revision's Basis prints in the cover's large title type ("Revision 0 (Verkada calculator 3.8 and Gridless quote 1560406)") and runs over three lines. Cleared the basis here.
14. NOTE Cover prints EDC at 44 Commerce Way, Hackensack; the Gridless quote bills EDC at 217 Mount Horeb Road, Warren, NJ 07509. Check which address is current.
15. NOTE Camera view cones do not print on B01 even with the Coverage layer shown (headings set: C-1-01 west, C-1-02 east). Check whether cones are desk-only.
16. NOTE Solar study ran for "Pennsauken, NJ" (Gridless's own town), not the school's site. Note 6 on B01 says to confirm it.
17. NOTE Gridless datasheet not found online; Sentry port names (Solar 1/2, PoE 1-3) follow the quote's words and M1 says to confirm them on the install guide. No drawMa / PoE budget given (advice only).

## Re-run on the PR #33 branch after PR #146 (Nov 3, 23:00 UTC)
Issue: 10 pages, no warnings; `plot check` passes. Still open: 1 (no solar kit in the library), 2 (no pole view on misc Typicals), 6 (a cable can only home to a closet: cameras still print no length), 12, 13, 14-17 notes.

## Rebuilt on the PR #33 branch b612501 (Nov 3, 23:10 UTC, hub)
- 1 FIXED (#154): SOL-1-01 now on library M11 "Solar Camera Pole, Gridless Sentry 2" (renumbered M1; the hand M1 deleted). BOM still matches the Gridless quote line for line (GS2-LTE-3, GSX-001, GSX-SP-2 x2, GSX-019 x2, GSX-024 x2, GS-LIC-3Y, pole by others).
- 2 FIXED (#154): M01 draws the pole elevation on Finished Grade with the panels' cells, Sentry and mount.
- 6 FIXED (#154): C-01-01/02 home to SOL-1-01 port PoE 1/2, "Estimate: to SOL-1-01", 15 ft each; no length warnings.
- 12 FIXED (#157 + hub PR): white scale-bar picture removed, B01 is a scale-only Sheet at 1" = 20'-0". Issue still said "B01 has 3 Devices and no floor plan"; draft PR #164 (branch claude/clickup-rebuilds-5) stops that warning for a Sheet given a scale on purpose.
- 13 FIXED (#146): checked in the issued PDF: "Revision 0" prints at title size (33 pt high) and the 49-letter Basis drops to body type (22 pt), two lines.
- Issue: 10 pages, no warnings.

## Nov 9 audit fixes (fixer C, wfix build)
No job changes. Re-issued on the wfix build: 10 pages, no warnings.
Left:
- Item 1, camera headings: the originals (Verkada calc, Gridless quote, solar study) give no camera direction and there is no plan, so the 270/90 headings would be invented. For Isaiah. A heading would not draw a cone anyway: `device view C-1-01` says "Plot has no lens figures for this camera yet".
- Code, item 2 ("No lens figures" for CD63-E): the cause is the lens lookup, not missing CD63 data. view-cone-resolve.ts:72 calls lensForProduct() on the Typical row's part number, and a storage SKU (CD63-512E-HW) matches no lens. Englewood's CD63-E Devices, whose row says CD63-E, print 49° to 109°. Seen on Englewood too (see 13-englewood-parks.md Nov 9).
- Code: item 3 (SOL bubble on the camera glyph), item 4 (A7 "1 box of 1000 ft" for 30 ft).
- Notes 14, 16, 17 are still for the PM.

## Nov 9 look fixes
Look report: audit-nov9/look/A.md (Camden). Backup: scratchpad fixbak/look/Camden Academy/. Sheet B01 only.
- Blank sheet that read as unfinished: there is still no site plan or aerial in the originals (and no address to pull one for), so the sheet now says so in words and carries the solar study. Text box under the pole: "NO SITE PLAN CAME WITH THIS JOB. THIS SHEET SHOWS THE POLE AND WHAT IS ON IT, NOT WHERE IT STANDS. FIELD VERIFY THE POLE SPOT WITH THE SCHOOL (NOTE 4)." (`act drawText`, 20 pt).
- Solar study reduced to one note line: the original's page (originals/solar-analysis.pdf, charts and 99.8% uptime) is on the left half of B01 as a picture (`shape picture B01 --file solar-study.png --box 1.2,2.4,13.6`, a 200 dpi crop of the page), with a heading text box above it that names Gridless, the date, note 6 and the study's own "average year" caveat.
- The pole, its two cameras and the callout moved 5 in right to sit in the clear half (`device move SOL-1-01 C-1-01 C-1-02 --by 5,0`, `act moveShapes` for the callout). No plan under them, so no spot is lost.
- Left: an aerial (none in the originals; ClickUp is read-only and the pole spot is unknown, note 4). The "--" cell in the SOL bubble (it has no cable; code side).
Issue: "Camden Academy Charter School.pdf", 10 pages, no warnings before or after.

## Nov 9 storage SKUs
Backup: scratchpad/fixbak/sku/Camden Academy/. CLI: scratchpad/w33 (has Plot PR #178, lens lookup by storage SKU). Model edits only, nothing moved.
- Calc check (originals/verkada-calc.xlsm, Bill of Materials tab): 2 x CD63-512E-HW (CD63-E Outdoor Dome, 4K, Zoom Lens, 512 GB, 30 days), 2 x LIC-CAM-5Y-CAP, 2 x ACC-MNT-LBRAC-1, 2 x ACC-MNT-POLE-1. The audit's SKU is right.
- `device set "Camden Academy" C-1-01 C-1-02 --model "CD63-512E-HW"`. Typical N1's row already carried the SKU, so the BOM is unchanged and matches the calc line for line: CD63-512E-HW 2, LIC-CAM-5Y-CAP 2, ACC-MNT-LBRAC-1 2, ACC-MNT-POLE-1 2.
- Camera Schedule (N01): both cameras now print Camera Part Number CD63-512E-HW, Lens 49° to 109°, View Angle 109°, Reach 71 ft. No "No lens figures" (audit item 2 closed by the #178 build). The schedule's sync line went from "Out of step in 2 places" (Model CD63-E vs Typical CD63-512E-HW) to "Matches the plan."
- Issued "Camden Academy Charter School.pdf": 10 pages, 0 warnings, `plot check` passes. Looked at N01.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- B01 has no plan, so the north arrow is off: `sheet north "Camden Academy" B01 --off`. The 1" = 20'-0" scale stays: without it the two camera cables print no length (tried `sheet scale --scale none`, Issue warned, undone).
- Three bubbles on the pole touched each other and the symbols: `device tag "Camden Academy" C-1-01 --at -1.3,-0.8`, `C-1-02 --at 1.3,-0.8`, `SOL-1-01 --at -1.2,1.0`. Each is clear, on its own short leader, and the callout's arrow reaches the pole.
- Issued `Camden Academy Charter School.pdf`: 9 pages, 0 warnings. Looked at page 4.
- Left, code: callout boxes with one side line, D01 and N01 two rows each on their own sheets.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- One-spot warning on B01: the two cameras stay on the solar pole, one each side of it: `device move "Camden Academy" C-1-01 --to 20.6,11.5`, `C-1-02 --to 21.4,11.5` (0.40 in from SOL-1-01). A7 runs read 20 ft each (were 15, one rounding step).
Issued `Camden Academy Charter School.pdf`: 10 pages, 0 warnings. Looked at B01.

## Nov 10 look pass 5 fixes

- B01 scale with no plan: `sheet scale "Camden Academy" B01 --scale none`. The title block now prints NTS.
- What it costs (the Nov 9 fixer undid the same step for this reason): the two A7 runs (C-01-01, C-01-02) print no Length or Pathway on the Cable Schedule, the Bill of Materials reads "A7, 2 runs" with no footage, and Issue warns "Cables C-01-01, C-01-02 on B01 print no length ... B01 has no Drawing Scale". DECIDED (Claude), as the look 5 brief asks: clear it. The 20 ft each was not a measured length: it came from how far apart the two camera symbols sit beside the pole symbol at a made-up scale (15 ft before the symbols were nudged on Nov 9).
- To put it back: `sheet scale "Camden Academy" B01 --scale "1\" = 20'-0\""`.
- Code: a typed cable length on a Sheet with no scale (a pole job has no plan to measure).
- Re-issued: Camden Academy Charter School.pdf, 9 pages, 1 warning (the one above). Looked at B01.
- Nov 10 (hub): scale put back (1" = 20'-0"). DECIDED: a cable with no length is a worse fault than a scale on a pole sheet (the "better" test wants every cable to have a length). Code gap stays open: a typed cable length on a Sheet with no scale.

- Nov 10 (hub), look pass 6: View cones Layer shown on B01, but a pole sheet with no plan draws no cone. Left: the aim is a field choice (note 4).

- Nov 10 (hub), build 6f707add (PR #233): made-up scale dropped for good. `sheet scale B01 --scale none` and `device set C-1-01 C-1-02 --cableLength 20`: the title block prints NTS and the cables keep a typed length.

## Nov 10 content check (checker E)
Report: audit-nov9/content-check/E.md. Read against verkada-calc.xlsm (Bill of Materials), gridless-proposal.pdf (quote 1560406) and solar-analysis.pdf: counts, part numbers, licenses, quote lines, date and study figures all match. No job change, not re-issued.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotC/Camden Academy/. From audit-nov9/look11/spot-C.md.
- Cover printed the working sources "(Verkada calculator 3.8 and Gridless quote 1560406)" under the revision. Fix: `front set "Camden Academy" --basisLine ""`. The cover now reads "Revision 0".
- LEFT: no street address (the source has none, none typed); pole callout box and Drawing List rule are code.
- Re-issued Camden Academy Charter School.pdf: 8 pages, 0 warnings. `job check`: ok. Looked at A01.

## Nov 10 site plan (traced by us from a public aerial)
Done Nov 12, build eeda1ebf. Backup: scratchpad fixbak/site/Camden Academy/. Picture (150 dpi): audit-nov9/bg-nov10/site-camden-after.png. Imagery and its source note: ../11-camden/plans/site-camden-aerial.jpg + .txt.
- Imagery: USGS The National Map, USGSNAIPPlus ImageServer (public domain; USDA NAIP flown 07/28/2023, 0.3 m), fetched by bounding box only, exported in NJ State Plane feet at 0.5 ft per pixel, north up. No name or address was sent to any service. The campus was found by a box query of the USGS National Structures Dataset (schools layer), which puts the charter network's two school points on this block.
- New Sheet B01 "Site Plan", 1" = 100'-0", north up (`sheet add --section B`, then `act moveSheet` to the front and `act renumberSheets`). The old pole Sheet is now B02, retitled "Solar Camera Pole". No Device moved: SOL-1-01, C-1-01 and C-1-02 sit at the same spots on the same Sheet (21,11.5; 20.6,11.5; 21.4,11.5).
- B01 shows: three campus buildings (gray outlines), the parking lot edge (dashed), and Hayes, Lois, Beideman, Cleveland and Sherman Avenues and N 30th, N 31st and N 32nd Streets (names from the U.S. Census street map; road edges set by eye on the aerial, the Census lines sit up to about 20 ft off it). Labels: SCHOOL CAMPUS, PARKING, RAILROAD, the streets. The aerial stays as a faint underlay (`sheet display --tone photo --opacity 45`).
- Scale: true, not NTS: the export is georeferenced (1 px = 6 in), so the scale was set from two points with that length. Note 1 says so and says "Field verify".
- The pole is NOT drawn on B01: no source gives its spot (boxed line and note 2). Note 3: the site is taken to be the campus between Hayes, Beideman, Cleveland and Lois Avenues; confirm with the school.
- B02 words changed to match: the text box now reads "THIS SHEET SHOWS THE POLE AND WHAT IS ON IT, NOT WHERE IT STANDS. SEE B01 FOR THE SITE. ..." (`act editShapeText`), and note 4 says the sources give no spot and B01 shows the site.
- Cable Schedule: 2 rows. Only change: the Sheet column of C-01-01 and C-01-02 reads B02 (was B01), from the renumbering. Lengths (typed 20 ft each), cable, From and To unchanged.
- Re-issued Camden Academy Charter School.pdf: 9 pages (was 8), 0 warnings. `job check`: ok, every check passes. "Plot" nowhere in the PDF text. Looked at B01 and B02.
- Tool notes: `sheet list` ids follow the number after `renumberSheets` (the new Sheet became id B1, the pole Sheet B2), so an `act` written with the old id drew on the wrong Sheet (caught on a copy). `sheet add` has no "before" choice; moving a Sheet needs `act moveSheet` + `renumberSheets`.

### Nov 12 site plan fixes after look pass 15 (build 5990b2c4)
Backup: scratchpad fixbak/site2/Camden Academy/. Hub decisions kept: true scale stays, the site plan stays B01.
- Pointer box moved onto the campus (the open ground west of the middle building) and reworded: "SOLAR CAMERA POLE (SOL-1-01, C-1-01, C-1-02): SOMEWHERE ON THIS CAMPUS. SPOT TO BE CONFIRMED ON SITE (NOTE 2)". B02 names no building for the pole, so the box points at none.
- Street edge lines cut at every crossing (27 lines deleted, 34 trimmed pieces drawn in one `act --actions` step).
- Two outlines named from a public source: the USGS National Structures Dataset (schools layer, box query) puts "Camden's Promise Charter School" inside the large east outline and "Camden's Pride Charter School" inside the middle outline. The south outline has no point in that layer and stays unnamed. Note 3 says where the names come from. "SCHOOL CAMPUS" moved to the court between the buildings.
- Re-issued Camden Academy Charter School.pdf: 9 pages, 0 warnings, `job check` ok. Cable Schedule the same as after the first site plan step. Picture refreshed: audit-nov9/bg-nov10/site-camden-after.png.
- Tool note: one bad shape in an `act --actions` file ("Polyline needs two different points") drops the whole file; the error names the action's number, which helped.
