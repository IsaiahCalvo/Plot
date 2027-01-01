# Schneider design guide

A measured style guide for every kind of page in a Schneider Electric security shop-drawing set, so Plot can print sets that look as good. Each page type has its own file with sizes, type, line weights, table metrics, wording, an annotated crop, and a list of where Plot's matching page differs today.

Machine-readable values: [`tokens.json`](tokens.json). Code and audits compare against it.

## How to use it

- **Building a page in Plot:** open the page type's file, match the type sizes and line weights in its tables, then check the "Plot today vs Schneider" list at the bottom.
- **Auditing a page:** issue the set (`plot job issue --paper 11x17`), measure the page the same way (below), and compare with `tokens.json`.
- **When Schneider and Isaiah disagree,** Isaiah's rulings win (`docs/spec/v2/typicals-decisions.md`, `docs/ui/build-v4/SCHNEIDER-FIDELITY.md`). This guide records what Schneider does; it does not overrule him.
- Every value is marked **[M]** measured (the file and how are given) or **[I]** inferred (judgement from looking, or a rule drawn from several measured values).

## Sources and method

- Main source: `references/schneider/Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf` ("SE-011"), the newest and most complete Schneider set. Page numbers below are PDF pages (p1 to p99), with the sheet number beside them (SEC-B05).
- Cross-checks: 550 Madison, Columbia Site O and Project Galaxy sets in the same folder, and the study notes in `docs/reference/schneider/study/` (what each page holds; this guide adds the numbers).
- Type: PyMuPDF 1.28 `get_text("dict")` gives each span's font, size and weight exactly; sizes are the printed size on the 11 x 17 sheet.
- Lines: PyMuPDF `get_drawings()` gives each stroke's width; Excel tables pasted into the set draw their rules as thin filled bars, measured by the bar's thickness. Spot-checked with `pdftoppm -r 600 -gray` and a pixel scan (scratch script `px.py`): the frame measured 10 px = 1.20 pt and the plan frame 6 px = 0.72 pt, the same as the vector widths.
- Positions: points (1/72 in) from the top-left of the sheet as it is read (landscape). Floor plan pages are stored portrait with a 270° turn; all positions here are after the turn.
- Crops: rendered at 110 to 300 dpi, red boxes mark what each file measures, saved as 8-bit PNG under [`img/`](img/).
- Plot: the Sample School (`scripts/demo/make-site-jobs.ts`) issued with `plot job issue` on a throwaway jobs root, once on Arch D (the default) and once with `--paper 11x17`. Plot's 11 x 17 print is its Arch D page scaled by 0.4583 (11/24), so every Plot size below is given as "11 x 17 (Arch D)". **Since 2026-10-04 Plot lays every page out for 11 x 17 at these sizes** (Arch D prints the same page scaled up); the "Plot today" lists below describe the old print, and [PLOT-11x17.md](PLOT-11x17.md) gives before, after and Schneider side by side.

## Page types

| File | Schneider sheets (SE-011) | Plot sheet in the Sample School |
|---|---|---|
| [title-block.md](title-block.md) | every sheet | every sheet |
| [cover.md](cover.md) | SEC-A01 Cover Page (p1) | A01 |
| [legend.md](legend.md) | SEC-A02 Legend Page (p2), SEC-A03 ACS Terminations Legend (p3) | A02 |
| [drawing-list.md](drawing-list.md) | SEC-A04 Drawing List, Revision Log, Pending RFI Log (p4) | A03 |
| [general-notes.md](general-notes.md) | notes on plans, risers, layouts, details; Columbia cover notes | notes on B01, B02 |
| [floor-plan.md](floor-plan.md) | SEC-B01 to B25 (p5 to p29) | B01, B02 |
| [riser.md](riser.md) | SEC-C01 to C05 (p30 to p34) | C01 |
| [system-diagram.md](system-diagram.md) | SEC-D01 Security Systems Diagram (p35) | none in the sample (`plot sheet diagram`) |
| [wall-layout.md](wall-layout.md) | SEC-G02, G03, G05 Wall Layouts, G04 Rack Elevations (p37 to p40) | G02, G03 |
| [panel-layout.md](panel-layout.md) | SEC-H03 to H14 Panel Layouts (p43 to p54) | H02 |
| [terminations.md](terminations.md) | SEC-J01 to J04 ACS Typical Terminations (p72 to p75) | inside H02 |
| [schedule-enclosure.md](schedule-enclosure.md) | SEC-G01 Enclosure Schedule (p36) | G01 |
| [schedule-board.md](schedule-board.md) | SEC-H01 ACS Board, H02 Power Supply and Distribution Board Schedules (p41, p42) | H01 |
| [schedule-point.md](schedule-point.md) | SEC-I02 to I08 ACS Point, I09 to I14 Wireless Lock Schedules (p56 to p71) | I01 |
| [schedule-device.md](schedule-device.md) | SEC-N01 to N05 Camera, SEC-K01 Intercom Schedules (p76, p90 to p94) | N01, K01 |
| [schedule-cable.md](schedule-cable.md) | none (Schneider prints no cable or patching schedule) | G04 Cable Schedule, G05 Device Count, patching |
| [typical-detail.md](typical-detail.md) | SEC-L01 to L08 Door, M01 Misc, K02 to K04 Intercom, O01 to O05 Camera Details (p78 to p99) | L01, O01, T01 |

## Global rules

### Sheet [M]

- **Paper:** ANSI B, 17 x 11 in (1224 x 792 pt), landscape, on all 99 pages of SE-011 (`pdfinfo`; title block prints "ANSI B"). Every other Schneider set is the same.
- **Two templates.** Sheets made in Visio or Excel (sections A, C, D, G to O) have a 1.2 pt rounded frame from (54, 18) to (1204.4, 774) that also wraps the title block. Floor plans (section B, from AutoCAD) have a 0.72 pt frame from (54.1, 18.1) to (1119.7, 774.1) and the title block boxes drawn separately, also 0.72 pt.
- **Margins:** left 54 pt (0.75 in, the binding edge), top 18 pt (0.25 in), bottom 18 pt (0.25 in), right 19.6 pt (0.27 in).
- **Drawing area** (inside the frame, left of the title block): x 54 to 1119.6, y 18 to 774, so 1065.6 x 756 pt (14.8 x 10.5 in). The frame's corners are rounded, radius about 9 pt (corner arcs 9 x 9.5 pt).
- **Title block strip:** x 1128.4 to 1204.4 (76 pt, 1.06 in wide), 8.8 pt right of the drawing area, words turned 90° to read bottom to top. See [title-block.md](title-block.md).
- **Where content starts:** sheet titles and table titles sit 6 to 11 pt below the frame top (y 24 to 29). Tables start 5 to 27 pt in from the frame's left edge (x 59 to 81). Nothing is centered on the page except the cover stack and single drawings.

### Type scale (pt on the 11 x 17 sheet) [M]

| Size | Face and weight | Role | Where measured |
|---|---|---|---|
| 36 | Arial Bold | cover: project name, project number, revision, basis line | p1 |
| 24 | Arial Bold | cover: street, city, submittal, system, date | p1 |
| 18 / 12 | Arial Bold / Arial | cover: branch name / office address lines | p1 |
| 12 | Calibri, red | title block status word ("For Record") | every Visio page |
| 10 (9.96) | Arial Bold or Calibri Bold | drawing titles inside the frame (details, panel layouts, legend column heads) | p2, p43, p81, p95 |
| 10 (9.96) | Arial | drawing title in the title block | every page |
| 9 | Arial | project name in the title block | every page |
| 8 (8.04 to 8.26) | Arial; Calibri on the legend | title block values; G and H schedule text; drawing list; legend body; wall-layout and J titles (bold) | p2, p4, p36, p41, p37, p72 |
| 7 (6.96) | Arial | key notes and Notes on wall layouts and rack elevations | p37, p39 |
| 6.75 (6.74) | Arial | I-series point and lock schedules | p56, p66, p68 |
| 6.3 (6.29) | Arial Narrow | plan bubble words and plan notes | p5 to p29 |
| 6 | Arial or Calibri | title block labels and revision rows; legend subtype keys; part labels on details; diagram labels | every page, p2, p35, p81 |
| 5 (5.04) | Arial or Calibri | riser words; detail body, wiring words, cable labels; rack U numbers | p30, p81, p95, p39 |
| 4 to 4.7 | Calibri | legal line in the logo box | every page |

Rules [I, from the table]: one face family per sheet type (Arial for drawings and Visio sheets, Calibri where the sheet came from Excel or Visio labels, Arial Narrow only in plan bubbles and plan notes). Titles and table headers are bold; everything else is regular. Words are Title Case for titles and headers, sentence case for notes, capitals only for codes and the revision table header (`REVISION`, `DATE`, `DESCRIPTION`, `BY`, `APP`).

Some words print **twice in the same spot** (Visio export): title block labels, the revision header, the sheet number, riser callouts such as "A1 (Typ.)", box words such as "PP". They are regular Arial but look a little heavier on screen and paper. Plot can use a regular or medium weight there, not full bold. [M: duplicate spans with identical boxes, p30 and p41]

### Line weight scale (pt) [M]

| Weight | Role | Where measured |
|---|---|---|
| 3.0 | physical network connection (system diagram legend) | p35 |
| 1.2 | sheet frame and title block boxes (Visio sheets); rule under legend column heads | every Visio page, p2 |
| 1.0 | details: heavy device outlines, J-box sides; diagram dashed types | p81, p35 |
| 0.75 | every schedule table rule (Excel "thin"), all the same weight, no heavier header rule | p4, p36, p41, p56, p90 |
| 0.72 | plan frame and title block; revision grid; revision triangles; closet boxes on risers (dashed 10.8 / 6.48); enclosure outlines on wall layouts; detail cell borders on J and O sheets | p9, p30, p37, p72, p95 |
| 0.6 | termination schedule on panel layouts | p43 |
| 0.54 | plan bubble ring and its split lines | p5 to p29 |
| 0.5 | details: device bodies; column dividers on L sheets; conduit on wall layouts | p81, p37 |
| 0.25 | cable runs on risers; wires and conductors; detail line work; plywood; junction box (dashed 1.75 / 1.25) | p30, p81, p95, p37 |
| 0.24 | dimension lines; architectural underlay on plans in grey #BABABA | p37, p9 |
| 0.14 | terminal-board art on J sheets | p72 |

### Spacing scale (pt) [M]

| Value | Use |
|---|---|
| 9 | gutter between legend columns; revision table row height |
| 11.25 | schedule row height (Excel's 15 px default) on G, H, I and the drawing list |
| 12 / 15 | camera schedule row / intercom schedule row |
| 13.5 | revision table header row |
| 14.4 | termination schedule row on panel layouts |
| 1.8 to 2 | left padding of left-aligned table text |
| 15 | line pitch of plan notes (6.3 pt words, 2.4 x) |

### Color [M]

Black on white everywhere, with five exceptions: plywood backboards on wall layouts are filled light grey (#F2F2F2); the status word in the title block is pure red (#FF0000); the Schneider logo is green; the architect's plan under the devices is grey (#BABABA, 0.24 pt); the system diagram and a few panel layouts carry product pictures and red "INPUT / OUTPUT" words. Revision triangles and clouds are black. No other fills, no zebra rows, no shaded headers on SE-011 (550 Madison and the RCH intercom sheets use a grey header row). [I] Plot should keep color off the printed page except the status word.

## tokens.json

One file, eight groups: `meta`, `sheet`, `type`, `line`, `spacing`, `color`, `titleBlock`, `pages`. Every leaf is `{"value": …, "src": "p41", "how": "measured"}` or `{"value": …, "why": …, "how": "inferred"}`; `src` page numbers are SE-011 PDF pages. Each page group carries a `plot11x17` entry with what Plot printed for the Sample School on 11 x 17, so an audit can diff the two. Sizes are points on the 11 x 17 sheet; for Plot's Arch D print divide Plot's values by 0.4583.

## Biggest gaps in Plot (from the page files)

1. **Schedules print at half Schneider's size on 11 x 17.** Plot's body type is 3.7 to 4.2 pt with 5.3 to 8.2 pt rows and 0.26 to 0.34 pt rules; Schneider's is 6.7 to 9 pt with 11.25 to 15 pt rows and 0.75 pt rules. Worst: the panel termination schedule (3.9 pt against 10.8 pt). The cause is one design for Arch D scaled by 0.4583. See the schedule files and [panel-layout.md](panel-layout.md).
2. **Title block and frame are a third of Schneider's weight** (0.3 to 0.4 pt against 1.2 and 0.72 pt), with no APP column, a left-aligned project block, and half the binding margin (27 against 54 pt). See [title-block.md](title-block.md).
3. **Plan bubbles are two thirds of Schneider's size on 11 x 17** (18.1 against 27.1 pt, words 3.7 against 6.3 pt), filled white, in Helvetica not Arial Narrow; device symbols are colored. See [floor-plan.md](floor-plan.md).
4. **Wall layouts draw 28 % smaller** with 4.1 pt words and one line weight for everything. See [wall-layout.md](wall-layout.md).
5. **Missing kinds of page:** no ACS Terminations Legend (A03), no J sheets with board pictures, no door view on panel layouts, no pictures or line-type legend on the system diagram, no Pending RFI Log.
6. **Close already:** cover (stack centered within 0.5 pt), drawing list (rows, rules and type match), riser marks and weights, detail drawings.
