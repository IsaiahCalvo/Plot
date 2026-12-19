# Sheet index: Drawing List (A03) and the Sheets pane

**In short:** there are two sheet indexes. The printed Drawing List (A03) builds itself from the Sheets and the recorded issues, which is right. The Sheets pane on the left rail is the working index. The two agree on numbers and titles, but generated Sheets take their numbers by the order they were made, so a Section can interleave (G04 Cable Schedule landed between two wall layout pages). Sheet numbers need one ordering rule.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Rows: drawing number and title | Every authored Sheet (`authoredSheets`, `sheet.ts`), its `titleBlock.drawingTitle` | Each Sheet's title (right panel, `plot sheet title`); generated Sheets name themselves until typed over |
| Issue columns and X marks | `PlotDocument.issues[].sheetIds` (`front-actions.ts`, `recordIssue`) | The Issue dialog's "Record this issue"; `plot front revision --sheets` |
| Cloud on the newest column, Revision Log | `front-layout-list.ts` | Not editable |
| Own Sheet or on the Legend | `front.combineLegendAndList` | Right panel on A02/A03; `plot front combine` |
| Running on to more Sheets | `addListSheet` | Right panel offers "Add a Drawing List Sheet"; Issue warns until it fits |

Generated. The order is the Sections' order, then each Section's Sheet order, which you can drag in the Sheets pane (`sheet-drag.ts`) and renumber (`renumberSheets`).

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works for rows and X marks. Numbers of generated Sheets follow creation order, not a rule (see gaps). | Generated Sheets take numbers by one rule per Section: hand Sheets first in his order, then each recipe in a fixed order (wall layouts, then enclosure and cable schedules, then BOM in G; board schedule then panel types in H). A number once issued never moves without a warning. |
| **From scratch** | Not needed as a page. You cannot type a row that is not a Sheet (good: it never lies). | Same. An outside document (a maker's cut sheet) is an excluded kind (`transmittal`, `cutSheet`, `attachment`) that does not count. Add a way to list such attachments on the Drawing List as "Attached" rows, off the count. Low. |
| **Modify** | Titles: yes, per Sheet. Order: yes, drag. Hide a Sheet from the set: no; the only way is a page range at Issue, which the Drawing List does not know about. | A per-Sheet "In the set" switch (Revit's "Appears in Sheet List"). Off: the Sheet stays in the job, prints only on request, has no row, and the X marks skip it. |
| **AI-pointed** | `plot sheet list`, `plot front show` (lists the Drawing List), `plot front revision --sheets`. | Same, plus `plot sheet set <job> G04 --in-set off` and `plot sheet order <job> G --by recipe` for the numbering rule. |

## 3. Navigation and flow

- The Sheets pane is the jump list; tabs along the top are the same list. Both work.
- Missing: clicking a row on A03 (the printed list) should open that Sheet, as a PDF bookmark would. The desk draws A03 as a picture; give its rows a hit map (README, "Hit map").
- Missing: each Sheet in the Sheets pane should say what drives it (a small "made by Plot" mark, and a lock mark when locked), so he can see at a glance which pages regenerate.

## 4. Tables

The Drawing List is a printed table with fixed columns (Schneider's). It is not edited as a grid. Its data (Sheets and issues) is edited in the Sheets pane and the Issue dialog. That is right: it should stay read-only paper.

## 5. Gaps found while walking it

1. **Generated numbering interleaves.** On the CLI walk job, adding two more closets after the Cable Schedule was on Sheets gave G02, G03 wall layouts, G04 Cable Schedule, then G05 and G06 wall layouts. The code comment in `set-schedules/sheets.ts` says wall fields keep their numbers "so adding a schedule never renumbers a wall field", but the reverse case (a new wall layout after a schedule) pushes wall pages past the schedule. The Sample School shows the intended order.
2. **Sheets pane lists an empty Section D "Schedules"** on the Sample School. D holds the Patching Sheets only when "Put on Sheets" is used; otherwise it is an empty heading.
3. **No "made by Plot" mark** in the Sheets pane or tabs. He cannot tell C01 (regenerates) from B01 (his).
4. **No per-Sheet "In the set" switch.** A draft or a working Sheet (a system diagram he is still arranging) always prints and always counts in "Sheet in Set". Fixed by slice 19 (2026-10-06): `Sheet.inSet`, the page card and Sheet menu switch, `plot sheet set --in-set off`.

## Target for this page

- Recipe `drawingList` (exists). Page key: `drawingList:<n>`.
- Sheet record gains `inSet?: false` and, for generated Sheets, `generated: { recipe, key }` (README). The numbering rule lives in one function used by every recipe's reconcile, replacing the per-recipe "lowest free number" logic in `riser-sheets.ts`, `set-schedules/sheets.ts`, `detail-sheets.ts`, `wall-fields/sheets.ts`.
- Issue warns before it moves an issued number: "G04 went out in Revision 1 as Cable Schedule. It becomes G06. Keep G04?"
