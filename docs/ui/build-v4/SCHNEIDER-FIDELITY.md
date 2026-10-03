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

## Left, ranked by how much they cost the set's look

1. **Wall layouts and panel layouts print at about 5 pt in the top half of an Arch D sheet** (G02, H02, H03, G01, H01). The single biggest gap: Schneider's walls read at 6 to 7 pt on 11 x 17, and a set printed at 11 x 17 (Isaiah's set-wide option) halves Plot's to 2.5 pt. Recommend: two columns per G Sheet (one closet's wall and rack), drawings scaled to fill the height, and the H drawing scaled to fill its page; tables at the detail sheets' 9 pt.
2. **Head-end gear on the plan gets "-- --" bubbles** (ACP, SW, LENS, EXP, AMP crowd the MDF on B01). Schneider draws a boxed code and leaves the closet to G and C. Recommend: no split bubble for a Device homed to a closet's wall layout; print its tag beside the box, or a "See G02" note on the closet.
3. **Title block weight and labels** (`09-title-block.png`). Recommend: 1.5 to 2 pt outer frame, bold field labels and revision headers, an APP column (Schneider's approver), project lines centered. Needs Isaiah's look, since he approved the current strip.
4. **Plan sheet furniture**: no NOTES list, north arrow or key plan by default. Recommend: a NOTES frame on every plan Sheet with three standard notes (cable home runs, mounting heights per typicals, "See C01 for riser"), and a north arrow Block.
5. **Bubble type**: Schneider's words fill about a quarter of the ring, bolder. Plot's are a fifth, regular Arial Narrow. Recommend: 10 pt tags by default, or a medium weight; check against a printed 11 x 17 before changing.
6. **Riser**: wireless clocks drawn as "No cable" runs; callouts not bold; IDF's generic "AMP" box. Recommend: leave cableless Devices off the riser, bold callouts.
7. **Detail sheets with one typical in three columns** (O02). Recommend: let the last page of a kind split its width among what it holds when that stays under the scale cap.
8. **Legend gaps**: subtype marks, boxed head-end symbols, the Switch symbol reading "IDF", the truncated A1 part number.
9. **Cable schedule**: empty Pathway and Length columns take a fifth of the width (hide when the job has no pathways), "PA-yy-zz" on the paging head end, "MDF 120" beside "MDF (120)".
10. **Small words**: terminal names mix "-" and "–", "Typ. of 1" (Schneider says it too), drawing titles a word off Schneider's.

## How to see it again

The job scripts are throwaway (scratchpad); the recipe is the list under How. `plot job issue`, then `pdftoppm -r 100` and compare with `docs/reference/schneider/study/img/`.
