# Schneider fidelity audit

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. Goal: a Plot set that looks as professional as a Schneider set. Isaiah's rulings (`docs/spec/v2/typicals-decisions.md`) win over Schneider's mistakes.

## How

- **The job.** A realistic two-floor school built only with `plot` on a throwaway jobs root: Maple Street Elementary (job 26-114, submittal SEC-001, "Up to Addendum 2"). The plans are the test site's school plans (`scripts/demo/make-school-plan.mjs`) at 1/8" = 1'-0". MDF 120 on floor 1, IDF 2 (210) upstairs. Doors on A1, A5 and an A9 intercom main entry; cameras on N1 (interior dome), N4 (wall arm), N5 (corner), N6 (pole); Wi-Fi on W1; LENS IP head end, expansion, lockdown buttons, a 4-button box, interior and exterior strobes; Nyquist head end (V17), an amplifier and speakers in three zones (V11); Sapling master, classroom, gym and two-sided clocks. All five set schedules on their own Sheets, revision 0 recorded, then Issue. 85 Devices, 29 pages before the fixes, 27 after.
- **The look.** Every page at 100 dpi (`pdftoppm -r 100`), close crops at 200 to 300 dpi, against the Schneider pages and crops in `docs/reference/schneider/study/` and the text of SE-011 (`pdftotext`).
- **Crops** (Plot before, Plot after, Schneider): `schneider-fidelity/`.

## Differences by sheet type

### Cover (A01)
- Fixed: the basis line, "(Up to Addendum 2)", was missing. `plot front revision` without `--basis` wrote a blank basis over the cover's, which the Issue dialog never does. `05-cover.png`.
- Same as Schneider: title stack, submittal, systems, date, project number, revision. Plot's stack is set larger on Arch D (fine).

### Legend (A02)
- Fixed: two "Card reader, interior" rows with a product description squeezed into a model, "(cardreadere.g.HIDSignoVerkadaAD34)" and "(readerSE-011terminalstripOSDP24VDC)". Now one "Card Reader" row. `02-legend-symbols.png`.
- Fixed: the Typicals table printed a bare "Detail" for N4, N5 and N6 (Typicals made from a wiring file had no subtitle). Now "Detail, Verkada Outdoor Dome – Wall Arm" and so on.
- Left: Schneider's legend carries subtype marks ("T: P-Panic; R-Door Release") and boxed-abbreviation symbols for head-end gear (JB, PS, UPS, NVR). Plot's Switch symbol prints "IDF" in its box. A1's part number truncates to "2413009...". Cable rows with no part number repeat the gauge ("18/2") in Part No. (Isaiah's ruling; it reads like a duplicate of Description).

### Drawing List (A03)
- Matches SE-011's layout (number, description, an X per revision, a cloud on the newest column, a Revision Log). Fixed with the cover: the Revision Log's "Reflects Changes Up To" was blank.
- Left: titles differ in small ways from Schneider's ("Cover" for "Cover Page", "Security System Riser" for "Security Systems Riser"). Low.

### Title block (every Sheet)
- Fixed: Drawing Scale printed three words for one fact: "None" on details, "NTS" on the riser, blank on schedules. Every SE-011 page that is not a plan prints "None" (checked page by page with `pdftotext`). Now all print "None".
- Left (`09-title-block.png`): Schneider's frame and rules are heavier (about 2 pt), its field labels bold, its revision table has bold headers and an APP column, and its project lines are centered. Plot's are 1 px rules, regular labels, four revision columns, left-aligned. The Site line prints smaller than the Address line by design (Site is the building's name), which reads oddly when an estimator types the street there.

### Floor plans (B01, B02)
- Fixed: one head end's three cable codes ("A1,U1,U3" on PA-1-01) grew every bubble on B01 from 0.65 in to 1.07 in, so 85 bubbles carried 9 pt words in a 77 pt circle. Now the Sheet's size ignores a list of three, which prints counted ("A1+2", the schedules keep every code); bubbles are 0.64 in, words about a fifth of the circle, as Schneider's. `01-plan-bubbles.png`.
- Left: no NOTES list, north arrow or Plot-drawn scale bar on the plan (the school plan PDF brings its own scale bar); head-end gear in the MDF gets split bubbles reading "-- --" where Schneider draws a boxed abbreviation and "See G02"; Schneider's bubble words are larger and bolder (about a quarter of the circle) and its ring heavier.

### Riser (C01)
- Close to SE-011's riser band (closet boxes, PP, A1 patch cords, "To Cameras (Typ. of 4)"). Scale now "None".
- Left: wireless clocks get a riser run labelled "No cable" (they have no cable; Schneider would leave them off). Cable callouts are regular weight; Schneider's are bold. IDF 2 shows a generic "AMP" box with no tag.

### Wall layouts and rack elevations (G01, G02)
- Left, high impact (`08-wall-layout.png`): four columns on Arch D set the drawings at about 5 pt, and the bottom half of G02 is empty. Schneider gives one wall a half sheet with 6 to 7 pt words on 11 x 17. The Enclosure Schedule (G01) is a 4-inch table in the corner of an Arch D sheet at about 5 pt.

### Panel layouts (H01 to H03)
- Fixed: every conductor line in Typical Terminations ran through its "L1 White" words, so they read as struck out. The line now breaks for its words, as SE-011 J01 sets them. `03-panel-terminations.png`.
- Left: like G, the drawing fills the top half of the sheet at about 5 pt. H01's tables sit in a corner. Terminal names mix "TR-" (hyphen) with "Power –" (en dash).

### Schedules (G03 to G05, I01, K01, N01)
- Fixed: cable tags printed rule placeholders: "C-12-ZZ" (N6's C-YY-ZZ, which has no legend, took YY as the Device number), "ZN-yy-zz" on every speaker (V11's legend names the amplifier and the zone, which Plot never read). A placeholder the legend does not name now goes by its place (the last is the Device number, the one before the floor), and zone and amplifier placeholders read the Zone fields. `07-cable-tags.png`.
- Fixed: the door schedule's Sheet was "Access Point Schedule", a Wi-Fi word on a sheet of doors. Now "Access Control Point Schedule" (SE-011: "ACS Point Schedule").
- Left: "PA-yy-zz" stays on the paging head end's own runs (its rack and port are not known); the cable schedule's Pathway and Length columns print empty and take a fifth of the width; Location "MDF 120" beside Termination Location "MDF (120)".

### Typical detail sheets (L, O, T, V, X, Z)
- Fixed: a small detail took a whole Sheet and filled it. Z2 (a classroom clock) sat alone on Z02 with its words at 17 pt; Z3 and Z4 printed at 21 pt beside door details at 10 pt. A detail now never grows past the size door details print at (body words near 11.5 pt), and only a detail too small to read in its column (V17's cabinet) takes a Sheet of its own. Z01 now holds Z1 and Z2, X01 holds X1 and X4; the set went from 29 to 27 pages. `06-detail-sheets.png`.
- Fixed: "1kΩ" printed as "1k" and a box in A5's door contact. The PDF named the glyph "Omega", which Liberation Sans calls "Omegagreek", so viewers looked for the ohm sign U+2126 the face lacks. `04-ohm-sign.png`.
- Left: O02 holds only N6, in the first of three columns; A1 (lifted from SE-011, Calibri) and A9 (generated, Liberation) sit side by side in two type faces.

## Fixed

| # | What | Where |
|---|---|---|
| 1 | Plan bubbles keep their size; a list of three codes prints counted | `tag-bubble.ts` (`bubbleWordsIn`), `print-devices.ts`, `sheet/device-layer.ts` |
| 2 | Legend: one Card Reader row, no description posing as a model | `plan-symbols.ts` (`modelOf`) |
| 3 | Typical from a wiring file takes its title as subtitle | `agent/commands-typical.ts` (`wordsFromWiring`) |
| 4 | `plot front revision` keeps the cover's basis line | `agent/commands-front.ts` |
| 5 | Drawing Scale "None" on every non-plan Sheet | `sheet.ts` (`titleBlockScaleLabel`) |
| 6 | Typical Terminations: conductors break for their words | `panel-layout/draw-wiring.ts` |
| 7 | Cable tags: placeholders by place, zone and amplifier from Zone fields | `links/resolve.ts` (`cableTag`) |
| 8 | Detail scale capped, a Sheet of its own only when unreadable in a column | `detail-layout.ts`, `detail-sheets.ts` |
| 9 | Ω prints in Liberation Sans | `pdf-paper-fonts.ts` |
| 10 | "Access Control Point Schedule" | `set-schedules/index.ts`, `excel.ts`, `sheet/schedule-ui.ts` (one word) |

Tests: `test/schneider-fidelity-cli.test.ts` (the job built with `plot`: basis line, legend rows, subtitle, cable tags) and `test/schneider-fidelity-render.test.ts` (bubbles, scale word, schedule title, terminations, detail scale, the PDF's Ω). `test/scale-standard.test.ts` and `test/set-schedules.test.ts` now expect "None" and the new title.

## Round 2 (2026-10-03)

The same job rebuilt with `plot` (recipe under How, plus `plot sheet notes` on B01 and B02), issued, and compared page by page. 28 pages: Section G now takes a Sheet per closet. Crops (Plot before, Plot after, Schneider) are the `02x` files in `schneider-fidelity/`. Tests: `test/schneider-fidelity-2.test.ts` (render) and the new cable schedule case in `test/schneider-fidelity-cli.test.ts`.

| # | What changed | Where | Crop |
|---|---|---|---|
| 1 | G: one closet a Sheet, its wall layout and rack elevation side by side, one scale as large as the height allows, body words capped at 9 pt (were about 5 pt); each column as wide as its drawing. The Enclosure Schedule prints at 9 pt. G Sheets sort by number, so a wall Sheet added after the schedules prints in order. H: the panel views take the width the tables leave and the height the key and notes leave (they sat in the top half). | `wall-fields/layout.ts`, `wall-fields/sheets.ts` (`wallPageGroups`), `gear-model/enclosure-schedule.ts`, `panel-layout/pages.ts`, `sheet/detail-sheet-view.ts` | `020-wall-layout.png`, `021-panel-layout.png` |
| 2 | A Device on a closet wall or in its rack (ACP, SW, LENS, EXP, AMP) prints its tag over an uncut lower half reading "See G02", the closet's wall Sheet, instead of "-- --". A head end with codes of its own (PA, MC) keeps its split bubble. | `wall-fields/see-sheet.ts`, `tag-bubble.ts`, `print-devices.ts`, `sheet/device-layer.ts` | `022-head-end-bubbles.png` |
| 4 | A floor plan prints a north arrow in its frame's lower right corner (`plot sheet north --deg 20` turns it with the plan, `--off` hides it), and a key plan of its floor's Sheets with this one hatched when a floor takes more than one Sheet. `plot sheet notes` puts three general notes in the upper right of the drawing area, where SE-011 and 550 Madison set them. Schneider's own plans carry no north arrow or key plan (checked with `pdftotext` on every reference set), so placement follows drafting practice: lower right, clear of the notes. | `plan-furniture.ts`, `general-notes.ts`, `model.ts` (`setNorthArrow`, `addGeneralNotes`), `print.ts`, `sheet/desk.ts`, `agent/commands-job.ts` | `023-plan-furniture.png` |
| 5 | Bubble words sit closer to the ring and the cross line, so a short tag fills a quarter of the circle (C-6-01: 0.25, was 0.22; the longest tag on a Sheet still sets its size, LENS-1-01 gives 0.21), and print stroked 0.3 pt, a medium weight, on paper and desk. | `tag-bubble.ts`, `pdf-write.ts` (`strokePt`), `styles/draw.css` | `022-head-end-bubbles.png` |
| 6 | Riser: a Device with no cable (the wireless clocks) is left off; every cable callout and "A1 Patch Cords" print bold. | `riser/riser-model.ts`, `riser/riser-box.ts`, `riser/riser-draw-links.ts` | `024-riser.png` |
| 7 | The last detail page of a kind splits its width among what it holds: O02's N6 is centered on the page, still under the detail scale cap. | `detail-sheets.ts` (`detailColumnsOf`) | `025-detail-sheet.png` |
| 8 | The switch box reads SW, not IDF. A word wider than its Legend column (A1's 24130091000) breaks across lines instead of "2413009...". | `sheet/figures-edc.ts`, `front-layout-kit.ts` (`wrap`) | `026-legend.png`, `028-legend-switch.png` |
| 9 | Cable tags: a placeholder Plot cannot fill yet (the paging head end's rack and port) goes by its place, so "PA-yy-zz" prints PA-01-01 and "ZN-yy-01" ZN-01-01. A typed location that names a closet ("MDF 120") prints as Termination Location prints it, "MDF (120)". Pathway and Length fill from drawn pathways and run lengths as before, and drop off a job that has neither. | `links/resolve.ts`, `set-schedules/table.ts` (`locationOf`), `set-schedules/cable.ts` | `027-cable-schedule.png` |
| 10 | Terminal names print one minus sign ("TR–", as "Power –"). The cover Sheet is "Cover Page" and the riser "Security Systems Riser", SE-011's titles. "Typ. of 1" stays (Schneider prints it). | `panel-layout/draw-wiring.ts` (`minusSign`), `front-sheets.ts`, `riser/riser-pages.ts` | |

## Round 3 (2026-10-03)

The same job rebuilt with `plot` (the round 2 recipe), issued, and compared page by page: still 29 pages. Crops (Plot before on the left, Plot after on the right) are the `03x` files in `schneider-fidelity/`. Tests: `test/schneider-fidelity-3.test.ts`.

| # | What changed | Where | Crop |
|---|---|---|---|
| 4 | H views: supplies in their own boxes go in a row beside the enclosure, a column beside it, or a row under it, whichever draws largest (still capped at 1/2 scale). On H02 and H03 the two supply boxes now stand one above the other, so the enclosure grows from 0.44 to 0.50 scale and the band under it closes. A row under the enclosure wins only on a narrow, tall zone; on this job stacking under it drew smaller (0.37), so the column is the layout that fills the view. | `panel-layout/draw-enclosure.ts` (`supplyLayout`, `drawOutside`) | `030-panel-layout.png` |
| 5 | Plan bubbles: a Sheet's bubble is the size most of its tags need (the median need), no longer the size the longest tag needs. A longer tag (LENS-1-01, ST-E-1-01, AMP-1-01) prints its three words smaller, down to three quarters of the type and never under the 6.75 pt floor; only a tag too long even then grows the Sheet's bubble. Every bubble on a Sheet stays one size, as Schneider's are. On B01 the bubbles went from 0.69 in to about 0.53 in, so a short tag's words are again about a quarter of the ring (C-1-06: 9 pt in a 38 pt ring). The desk draws the same words at the same size. | `tag-bubble.ts` (`bubbleDiameterIn`, `bubbleWordsIn`, `longTagFloorPt`), `print-devices.ts`, `sheet/device-layer.ts` | `031-bubbles.png` |
| 6 | A generated detail alone on its Sheet that prints as a tall, narrow strip (under 40% of the Sheet's width) is cut at its widest clear band across and its two halves stand side by side, at no smaller a scale. O02's N6 now shows its pole mount and parts list beside its wiring; V03's V18 its cabinet beside its wiring. Both were already at the detail scale cap, so the words keep their size (about 11.5 pt). V11, which already fills its Sheet, keeps its stack. Details that share a Sheet never split. | `detail-bands.ts` (new), `detail-layout.ts` | `032-detail-sheet.png`, `033-detail-sheet-v18.png` |
| 3 | No change. See below. | | |
| 2 | Skipped. See below. | | |

**Why G01 and H01 stay as they are (item 3).** Schneider pastes each schedule at the top left of its sheet under a bold table title (`img/racks/rch-h01-board-schedule.jpg`, SE-011 SEC-G01 and SEC-H01), at one type size, and starts a new sheet only when the rows run out of room. Plot does the same at 9 and 8.5 pt, already larger on paper than Schneider's 6 to 7 pt on 11 x 17. The page looks empty only because the job is small. Each fix I looked at breaks something Schneider keeps: larger type would print the schedules in a size no other sheet uses; centering the table moves it off the corner Schneider and drafting practice read first; putting G01 and H01 on one sheet changes the set's drawing numbers (SE-011 keeps the Enclosure Schedule on G01 and the board schedules on H01 and H02). So no improvement is clearly right, and they stay.

**Why legend subtype letters wait (item 2).** Plot's plan symbols print no subtype letter ("T1", "T2"), so a key such as "T: P-Panic; R-Door Release" would explain marks no plan shows. It needs subtype letters on the plan symbols first, then on the Legend, the schedules' device lists and the desk. That is not cheap, and it touches every plan Sheet, so it is skipped this round.

## Round 4 (2026-10-03)

The Maple Street job (built with `plot`, the round 2 recipe) and the Sample School, issued and compared page by page at 100 dpi: 29 and 24 pages. Crops (Plot before, Plot after, Schneider) are the `04x` files in `schneider-fidelity/`. Tests: `test/schneider-fidelity-4.test.ts`. The title block (waits for Isaiah) and legend subtype letters (deferred, round 3) were out of scope.

| # | What changed | Where | Crop |
|---|---|---|---|
| 1 | Rack bars: a name that ran past its bar's edge or under the key bubble ("SW-1-01, PoE Switch, 48P (by others)") prints smaller to fit, down to three quarters of the body size, centered in the room right of the bubble. Only a name too long even then goes beside the rack on a leader. Schneider keeps each name inside its bar. | `typical-gen/net-rack.ts` (`barWords`) | `040-rack-words.png` |
| 2 | Cable schedule: each column takes the width its longest words need and the room left goes by weight, as Schneider's Excel schedules are sized. Short columns (Cable, Typical, Sheet) stop taking room the Terminations column needed, so far fewer rows wrap. When the words need more than the page, short columns keep their need and the long ones share the rest. A 70 V speaker's To reads its zone's amplifier and channel ("AMP-1-01, Ch 1"), as the Zone Schedule's Fed By does. A typed location "IDF 210" or "IDF 2" prints as the closet, "IDF 2 (210)". | `set-schedules/layout.ts` (`columnWidths`), `set-schedules/cable.ts`, `set-schedules/table.ts` | `041-cable-schedule.png` |
| 3 | Riser: a closet holding one switch Device (the rack switch G02 draws) shows it once, in the closet's stack as "SW-1-01 (by others)" under the A1 patch cords, as Schneider draws "SW (by others)". It no longer prints a second SW box beside the ACP. A closet with two switch Devices keeps both. | `riser/riser-model.ts` (`rackSwitch`) | `042-riser-switch.png` |

**Rechecked against today's set, no change needed:**
- Plan NOTES list, north arrow, scale bar: B01 and B02 carry the general notes upper right and the north arrow lower right (round 2). The plan PDF brings its own scale bar, so Plot draws none over it.
- Head-end gear in the MDF: ACP, SW, LENS and EXP print "See G02" under the tag with a boxed abbreviation on the plan (round 2). PA and AMP keep split bubbles because they carry cable codes of their own (round 2 ruling).
- Cable callout weight: bold on the riser (round 2).
- IDF "AMP" box with no tag: gone. IDF 2's speakers now read "To AMP-1-01 (MDF)" (CLI-E2E-2 and the paging rulings).
- G Sheets' words: about 7 pt on paper (measured with `pdftotext -bbox` on G02), within Schneider's 6 to 7 pt. Rack U numbers are about 5 pt, as Schneider's.
- Cable schedule's empty columns: Pathway and Length already drop off a job with no drawn pathways or run lengths (round 2). Item 2 above sizes the columns left.
- O02's two type faces: O02 now holds N6 alone, one face. On L01, A1 is SE-011's own picture (Calibri) and A5 and A9 print in Carlito, Calibri's twin, so they match. The words under A1's picture print in Helvetica, close to Arial. Left as is.

**Not changed (item 4): N1 on O01.** N1 is SE-011's picture (582 x 1360 px), as wide as its third of the Sheet allows, so its words print at about Schneider's own size, smaller than the generated N4 and N5 beside it. A Sheet of its own would print it larger, but as a narrow strip with two thirds of the Sheet empty. The real fix is a generated N1, like N4 to N6.

## Round 5 (2026-10-04)

A1 and N1 were the last two details printed as pictures copied from SE-011. A Maple Street job built with `plot` (A1, A5 and A9 doors; N1, N4, N5 and N6 cameras, N4 to N6 from the "Camera EDC library" wirings) and the Sample School, issued and read at 100 dpi page by page against SE-011 L01 and O01. Crops (Plot before, Plot after, Schneider) are the `05x` files in `schneider-fidelity/`. Tests: `test/schneider-fidelity-5.test.ts`. The title block (waits for Isaiah) and legend subtype letters (deferred) were out of scope.

| # | What changed | Where | Crop |
|---|---|---|---|
| 1 | A1 and N1 are drawn by Plot from their wiring, like A5, A9 and N4 to N6. The generator already reproduced both (`presets/door-a1.ts`, `presets/camera-n1.ts` with the `rc-n1` scene), so the shipped Typicals now point at it and the two SE-011 pictures, their seed module and the crop script are gone. Every label, note and part on SE-011 L01 and O01 is on the drawn copies (checked word by word, and by test): N1's two mounting views with "Ceiling Slab", "Finished Ceiling", "CAT6 Patch Cord", "Telecom Outlet", "CAT6 Cable thru J-hooks or 3/4" conduit", "Junction Box", the two Axis keys, "Reference to SEC-N series drawings for mounting type.", the C-yy-zz label and its legend, "To PoE Switch (By Others)", the junction box, outlet, patch cord and IP Camera; A1's two door views, 42" height, five keyed parts, Door Operation in Schneider's words, the four home runs (CR-, DC-, LU-, REX-D-xx-yy), the junction box, the power transfer hinge strip, every conductor color, the 10-terminal reader, the door contact "When the door is open" and the lock with its REX switch. Words print in the set's faces at the set's sizes: A1 in Carlito (Calibri) with Arial for Door Operation, as A5 and A9; N1 in Arial, as N4 and N5. The circuit checker passes both (`plot check`: no findings). | `typicals-builtin.ts`, `typical-seed-images.ts` (deleted), `scripts/typicals/crop-schneider.py` (deleted), `scripts/demo/make-site-jobs.ts` | `050-n1-detail.png`, `052-a1-detail.png` |
| 2 | A job or library copy that still carries one of the old pictures (source "SE-011 Rev2 p.81" or "p.95") and its wiring opens drawn. A picture he placed himself keeps; the picture path stays for that. | `typicals-parse.ts` (`upgradedDrawing`) | |
| 3 | One scale a detail Sheet. Drawn, N1 still printed smaller than N4 and N5 beside it: its two mounting views side by side make it half again as wide, so in an equal third it took a scale of 1.4 where they took 2.1. When every column on a Sheet holds a drawn detail and their scales would differ by more than a tenth, each column now takes the width its drawing needs at one shared scale, and the spare paper is shared alike. On O01, N1's column widens and N1, N4 and N5 print at one scale (about 1.8): the outlet, junction box and camera boxes are the same size in all three, and N1's words grow by a quarter. The desk draws the same columns, and a double-click opens the column it lands in. L01 keeps equal columns: A9's long notes make it height-bound, so a wider column would not grow it. | `detail-layout.ts` (`detailColumns`), `sheet/detail-sheet-view.ts` | `051-o01-sheet.png` |

**Compared with Schneider, still different (low):** Schneider sets "A1", "CAT6 Patch Cord" and the cable label legend bold on N1's wiring; Plot's are regular, as on N4 and N5. A1's entry and exit captions read "Entry (Unsecured Side)" where SE-011 prints "Entry (unsecured side)", the way A5 and A9 print them.

**Why a lone side-by-side detail keeps its empty lower half (round 3, item 6).** O02 holds N6 alone, its pole mount beside its wiring, already at the detail scale cap (body words near 11.5 pt). Filling the page would mean printing its words larger than every other detail in the set, which breaks the one-type-size rule this round and round 1 set. Stacking the halves again prints smaller. Centering it down the page moves it off the top, where Schneider starts every detail. So it stays; on a real job the Sheet fills as more N details come.

## Left, ranked by how much they cost the set's look

1. **Title block weight and labels** (`09-title-block.png`). Recommend: 1.5 to 2 pt outer frame, bold field labels and revision headers, an APP column (Schneider's approver), project lines centered. Waits for Isaiah's look, since he approved the current strip.
2. **Legend subtype marks.** Needs subtype letters on the plan symbols first (round 3).
3. **G01 and H01 are short tables on a whole Arch D sheet.** Left on purpose (round 3); they fill on a bigger job.
4. **Long tags print smaller words in their bubble** (round 3, item 5). Schneider's tags are shorter, so its bubbles never need this.
5. **A side-by-side detail leaves the lower half of its Sheet empty** (round 3, item 6). Left on purpose (round 5): filling it means larger words than the rest of the set.
6. **Bold callouts on drawn camera wiring.** Schneider bolds "A1", "CAT6 Patch Cord" and the cable label legend on N1; Plot prints them regular on every camera detail (round 5). Low.
7. **A height-bound detail prints smaller than its neighbors** (L01: A9's long notes). One scale a Sheet (round 5) cannot widen what is too tall; shorter notes or a Sheet of its own would.

Done in round 5: N1 and A1 are drawn, not pictures.

## How to see it again

The job scripts are throwaway (scratchpad); the recipe is the list under How. `plot job issue`, then `pdftoppm -r 100` and compare with `docs/reference/schneider/study/img/`.
