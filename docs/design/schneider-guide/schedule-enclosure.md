# Enclosure schedule (SEC-G01), and the rules every schedule shares

One row per enclosure: where it is, its name and part number, its panel type and the H sheet that draws it. SE-011 p36. The first section below holds the rules all Schneider schedules share; the other schedule files point here.

![Schneider SEC-G01 above Plot G01 at 11 x 17](img/schedule-enclosure.png)

Measured on SE-011 p36 with `table.py` (rules from Excel's filled bars, spans for text and alignment), and cross-checked on p4, p41, p42, p56, p66, p68, p76, p90.

## Rules every Schneider schedule shares [M, nine schedule pages]

- **An Excel range pasted at the top left of the drawing area.** Table title in bold above the table's left edge (y 19 to 27), table from y 29 to 36. Left edge x 58.9 to 81.3. The table is as wide as its columns need, not stretched to the sheet.
- **One type size per table**, regular body, bold headers and title. Sizes by sheet family: 8.24 pt Arial on G and H, 6.74 pt Arial on the I point and lock schedules, 9.0 pt Calibri on N (camera) and K (intercom). Never below 6.7 pt on 11 x 17.
- **Row height is Excel's default 15 px = 11.25 pt** on G, H, I and the drawing list (measured pitches 11.2 and 11.3). Camera rows 12 pt, intercom rows 15 pt. A wrapped cell makes a 22.5 pt (or 33.75 pt) row.
- **Header row** is two or three text lines (22.5 or 33.75 pt), words stacked by hand (`Enclosure` / `Name`), bold, centered, on white.
- **Every cell is boxed** with 0.75 pt rules (Excel "thin"), the outer edge 0.77 pt. No heavier header rule, no zebra rows, no shading on SE-011.
- **Alignment:** names, codes, numbers and part numbers centered; descriptions, device lists, terminations and notes left with 1.8 to 1.9 pt padding.
- **Merged cells** span the rows of a group in the first one to three columns (Location, Enclosure, Powered By), text centered vertically in the merge.
- **Grouping:** by where things terminate (closet, then enclosure, then board), sorted in floor order inside a group. No group heading rows, no totals row.
- **Splitting:** a long table continues in a second copy of the table to its right on the same sheet (title and header repeated), then onto the next sheet with a letter (`SEC-I05`, `I05A`, `I05B`).
- **Revisions:** a cloud around changed rows and a delta triangle (18 to 20 pt, 0.72 pt) beside the table.
- Notes go in the last column (`Refer to RFI 567`, `Bulletin 3 Enclosure`), never as footnotes; the one footnote in SE-011 is `* Doors are pending RFI response.` (I11).

## SEC-G01 table [M p36]

Title `Enclosure Schedule` at (82, 25), Arial Bold 8.26 pt. Table x 80.1 to 686.1 (606 pt), y 35.1 to 271.3.

| Column | Width (pt) | Header | Alignment | Example |
|---|---|---|---|---|
| Floor C(M) | 56.2 | `Floor C(M)` | centered | C, 27(28) |
| Location | 55.5 | `Location` | centered, merged per room | IT Room C-10, MDF 4-03 |
| Enclosure Name | 46.6 | `Enclosure Name` | centered | ACP-C-01 |
| Description | 165.7 | `Description` | left | Unified Access Control Enclosure |
| Enclosure Part Number | 106.5 | `Enclosure Part Number` | centered | FPO150/250-2C82D8PE8M3 |
| Panel Type | 27.7 | `Panel Type` | centered | A, G1 |
| Panel Layout Drawing | 69.0 | `Panel Layout Drawing` | centered | SEC-H03 |
| Notes | 78.8 | `Notes` | left | Refer to RFI 567 |

Header 22.5 pt, rows 11.25 pt, Arial 8.26 pt, rules 0.75 pt. 20 rows fill a third of the sheet; the rest stays empty (fidelity round 3: Schneider never stretches a short table).

## Plot today vs Schneider

Sample School G01, 11 x 17 (Arch D in brackets).

1. **Type is half Schneider's size:** body 4.1 pt (9), title 5.5 pt (12); Schneider 8.26 pt for both.
2. **Rows are 6.6 pt** against 11.25, header 11.9 pt against 22.5, rules 0.34 pt against 0.75.
3. **The table is 230 pt wide** (x 40.4 to 270.1) against 606 pt, so on 11 x 17 it reads as a small block in the corner. Set at Schneider's 8.26 pt it would be about the same width as his.
4. **Columns match one to one** (Floor, Location, Enclosure Name, Description, Enclosure Part Number, Panel Type, Panel Layout Drawing, Notes) and alignment matches (centered codes, left descriptions).
5. **Header `Floor`** where Schneider prints `Floor C(M)` (his contract and marketing floor); fine for jobs with one floor name.
6. **Panel Layout Drawing prints `H02`;** Schneider prints `SEC-H03` with the set prefix (see [drawing-list.md](drawing-list.md)).

## 2026-11-09: short schedules share a Sheet

Schneider never stretches a short table, and on a small package he never gives one its own sheet either. He stacks them down one sheet, each at its own size under its own bold title:

| Set | Sheet | Tables, top to bottom | Foot of one table to the next title row |
|---|---|---|---|
| Columbia | SEC-I02 (p50) | Enclosure Schedule, ACS Board Schedule, Power Supply, Power Distribution | 14.9, 18.4, 14.1 pt |
| Columbia | SEC-N01 | Camera Schedule, storage table under it | same band |
| Galaxy fitout P1 | "ACS Schedules" (p17) | point, board and enclosure tables, a second column once the first is full | 9 to 20 pt |
| SE-011 | H02 | two tables side by side | n/a |

Plot follows the same rule (`src/document/set-schedules/sheets.ts`, `sharedSchedules`):

- **Which share.** The set schedules of one Section that each fit one page: G's Cable Schedule, Device Count and Bill of Materials and Demolition List; K's intercom, LENS, zone, amplifier, station and clock schedules; N's Camera Schedule and Storage and Bandwidth. A schedule joins the Sheet above while it fits; one that does not fit starts the next Sheet.
- **G01 leads.** When the job has an Enclosure Schedule, the short G schedules sit under it on G01, as SEC-I02 leads with the Enclosure Schedule. The Sheet is then titled `Schedules` (Galaxy's "ACS Schedules"); alone it stays `Enclosure Schedule`.
- **Spacing.** 9 pt on 11 x 17 from one table's last rule to the next table's title band (`SHARE_GAP_IN`), which puts the next title about 15 pt under the table above: the middle of Schneider's 14 to 18 pt.
- **Order.** The Section's own order, never rearranged to pack tighter. A schedule on its own Sheets (two pages or more) ends the Sheet above it, so the set still reads in order.
- **What keeps its own Sheet.** A schedule of two pages or more; one with no rows; one he gave its own Sheet (Print, then "Give it its own Sheet", or `plot schedule sheets <job> bom --own-sheet`; `--share` undoes it); one whose Sheet holds his notes, Shapes or a typed title; a locked or detached page. A shared Sheet that holds his notes takes no new schedule, so nothing lands on them.
- **Revisions.** A recorded revision follows each schedule to the Sheet it prints on (`issuesFollowPages` in `model.ts`): a schedule that went out on G04 and now shares G01 puts G01 in that revision, and one split back off a shared Sheet takes the shared Sheet's revisions to its new Sheet.
- **Board Schedule.** When the job's Board Schedule is one page and fits under the Enclosure Schedule, its tables (ACS Board, Power Supply, Power Distribution) print under it on G01, as Columbia SEC-I02 stacks all four (`boardRide` in `src/document/panel-sheets.ts`). The H Section then starts at the Panel Type pages (H01), and every number that pointed at the old board Sheet follows: the Panel Layout Drawing column, `{sheet:boardSchedule:1}` in notes, recorded revisions. The short G schedules sit under the board tables. It keeps its own H Sheet when it runs to two pages, does not fit, holds his hand work, is locked or detached, or he unticks "Board Schedule on this Sheet" on the Enclosure Schedule's page card (`plot schedule sheets <job> board --own-sheet`; `--share` undoes it).
- **Guests from other Sections.** When a Section's schedules (I, K, N, S) fit one Sheet between them and a Section G schedule Sheet has room, they print there, under G's own, in place of a nearly empty I01, K01 or N01 (`guestSchedules`). Galaxy fitout P1's "ACS Schedules" gathers the point, board and enclosure tables on one sheet the same way. A Section's schedules move together and keep their order. They stay in their own Section when no G Sheet has room, when the G Sheet holds his notes or a lock, or when he gives one its own Sheet.
- **Patching Schedule (2026-11-10).** Up to 14 lines and one page, it prints on a Section G schedule Sheet with room, under the tables there, with its fill-in note; D01 goes. The host Sheet carries the mark `patching`. Own Sheet: `plot schedule sheets <job> patching --own-sheet`, or Print, then "Give it its own Sheet".
- **A long schedule's last page (2026-11-10).** The last page of a schedule that runs over takes the short schedules that follow, guests and the Patching Schedule, as Columbia SEC-I02's tables follow the one above wherever it ends. The long schedule keeps its "n of m" names. Davion's one-row Intercom Schedule left K01 for the Cable Schedule's third page.
- **Last pages (2026-11-10).** A last page under a fifth full first closes the rows up (2 to 8 %); failing that, the last two pages share their rows evenly.
- **Not done.** Schneider's second column of tables on a full sheet (Plot's set schedules run the full width); a one-row schedule beside a full one-page G Sheet (Fort Lee, Cape May Community Center keep D01).

## 2026-11-09: detail Sheets and the Patching Schedule (comparison items S4, S5)

**S4, detail Sheets.** Like for like, Plot's detail Sheets are as full as his: SE-011 K02, M01 and
O01 set two details to a sheet at his 5.04 pt body size, and Plot's O01 and V01 do the same. The
sheets that look fuller in his set are board termination sheets (K, pages 72 and 73), a different
drawing. The one real gap was a lone detail on a last Sheet: Kent Place's four camera details
printed three on O01 and one on a two-thirds empty O02. `detailPages` now moves the last detail of
a Sheet of three or more onto that last Sheet, so four print two and two. A detail that takes the
whole Sheet by its width stays alone. Not done: wide head-end details (V03) are drawn small inside
their Sheet; that is the drawing's own composition.

**S5, Patching Schedule.** Schneider's sets have no patching schedule; EDC's installers fill one in
on site. So the Sheet stays a worksheet with room to write, and now says so: when a printed column
is blank on every row, "Blank columns are filled in on site as the network is set up." prints at
the right of the title line, on screen and on paper. A column nobody wants on paper comes off in
Print.

## 2026-11-10: look pass 8, short tables alone

- **A long schedule's last page names its riders.** "Cable Schedule 2 of 2, Patching Schedule"; with two or
  more tables under it, "Cable Schedule 2 of 2 and other Schedules" (`setScheduleWants`). The Drawing List
  named the table nowhere (Watchung G13, Saddle River G03).
- **A Section's leftover short schedule rides G.** When a Section's last schedule Sheet holds only short
  tables and is under two fifths full, they ride a G Sheet with room (`TAIL_GUEST_SHARE`, `placeGuestsWith`).
  Kent Place's nine-row Amplifier Schedule sat alone on K03.
- **A last page of a fifth to a half of a Sheet stays as it is** (`ORPHAN_SHARE`, layout.ts, a fifth). Tried at 35 % for
  Kent Place I02 (four tall rows): Watchung's Cable Schedule then evened its pages and had no room for the
  Bill of Materials that rides its last page, which cost a Sheet.
- **The Patching Schedule comes back from D01 with one inch to spare**, not three (`PATCHING_BACK_ROOM_IN`):
  a job saved with D01 kept it though the table fit (Noor, Noor Add-on). Where no G Sheet has the room it
  keeps D01 (Fort Lee, YMCA, Cape May Community Center, St Leos).
