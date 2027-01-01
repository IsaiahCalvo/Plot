# One table model

Every table in Plot (schedules, the Enclosure and Board schedules, Cable Types, abbreviations, backbones, the set's issues, a panel's terminations, custom tables) follows one spec and one set of rules, on screen, on paper, in Excel and on the command line. Read with `README.md` and `schedules.md`.

## What exists to build on

- **Grid:** Jspreadsheet CE 5.0.4 (MIT), already in `src/sheet/schedule-grid.ts`. It brings Excel's keys, range select, fill handle, sort, column resize, and has header filters (`filters: true`), merged cells and nested headers we do not use yet. Keep it (AGENTS.md: do not invent grids).
- **Excel bytes:** SheetJS CE (`xlsx`), loaded on first import; **Papa Parse** for CSV and the clipboard (`document/delimited.ts`).
- **Disagreement rules:** Survey's three-way match by key, already in Patching (`patching-sidecar.ts`) and Camera/Door import (`applyScheduleExcel`), with the clash dialog in `schedule-ui.ts`.
- **Paper:** the set schedule layout (`set-schedules/layout.ts`, `columnWidths`) and the Patching table (`patching.ts`). Paper stays our own SVG and PDF drawing, matched to Schneider (oss-building-blocks: "Keep ours").
- **Columns already carry edit kinds:** `SetColumn.edit` (`field`, `link`, `patch`, `runLabel`) in `set-schedules/table.ts`.

## The spec

```ts
type TableSpec = {
  id: string;                       // "camera", "cable", "patching", "enclosure", "board", "cableTypes", "custom:<sheet>"
  title: string; unit: string;      // "Cable Schedule", "cable"
  rows(doc): Row[];                 // Row = { key, refs: Ref[], group?, cells: Record<colKey, string> }
  columns: ColumnSpec[];
  groupBy?: string;                 // "closet" on Patching
  defaultOrder: string[];           // column keys in Schneider's order
  defaultSort?: { col: string; dir: "asc" | "desc" };
  paper?: { section: SectionLetter; split: "height" | { rows: number }; keepGroups?: true; repeatHeader: true };
  excel?: { matchBy: string; sheetName: string };   // "Tag", "Cable Tag"
};
type ColumnSpec = {
  key: string; header: string; weight: number; align?: "center"; stack?: true;
  edit?:
    | { kind: "field" | "link" | "patch" | "runLabel"; field?: string }   // writes the model (today's SetCellEdit)
    | { kind: "override" }                                              // a derived cell he may set by hand
    | { kind: "custom" };                                               // a custom table's own cell
  why?: string;                     // why a cell is read-only, in plain words: "Plot sums this from the door hardware."
  choices?(doc): string[];          // drop-down list from the model (Types, Typicals, closets, switches)
};
// Per job, saved in the PLT: what prints. Per browser: what he hides while working.
tableViews?: Record<string, { printColumns?: string[]; order?: string[]; sort?: { col: string; dir: "asc" | "desc" } }>;
```

Today's `SetTable`, the Camera/Door `GridView` (`schedule-grid-map.ts`) and the Patching rows each become a `TableSpec`. The grid, the paper layout, the Excel writer and reader, and the CLI all take a `TableSpec`, so a new table gets all four at once.

## The rules

1. **The grid never owns a value.** Every edit is a Plot action; the grid's own history stays off; Ctrl+Z walks Plot's one timeline (as today).
2. **Three kinds of cell, and you can tell them apart.** White: you type, the model changes. Grey: Plot works it out; hover says why. Grey with a dot: Plot works it out, but this one is set by hand; the cell menu offers "Use Plot's value".
3. **One gesture, one undo step.** A fill-down, a paste, an import or a multi-row change is one step with one name ("Paste 12 cells into Cable Schedule").
4. **Paste from Excel** works on every table with white cells: by position inside the grid (`planGridPaste`), or by key through Import. Cells that cannot take typing are skipped and counted: "Pasted 10 cells. 2 were Plot's own values and stayed."
5. **Excel round trip** on every table with white cells: Export writes the job's view (every column, the printed ones first in print order, the rest after; rows in the print sort; ruling 2026-10-06); Import matches rows by the table's key and uses Survey's rules (the base is the last export or import, as `scheduleCopies` holds for Camera, Door and Patching today). A cell changed on both sides stops with the clash dialog: keep mine or keep Excel. New keys come in as Unplaced Devices only on Device tables (Camera, Door, Patching); other tables list them under "Not imported". Read-only tables export only.
6. **Sort and filter** are how you look, so they stay on screen, per browser. "Print in this order" saves the sort into `tableViews` for the paper and the Excel.
7. **Columns:** Hide on screen stays per browser (as `schedule-columns.ts` does now). "Columns to print" is per job, in the table's right-panel settings, and the CLI can set it. Tag (the key) never hides.
8. **Splitting across Sheets** is the recipe's job: by page height (or a row count for Patching), closet groups kept together, header repeated, "Continued on N02" at the foot and "Continued from N01" at the head. A table that fits on less than a third of a Sheet can share a Sheet with another of the same Section, as Schneider does on G01.
9. **Rows know their model items.** Each row carries its Refs; picking a row picks them everywhere (README, "One selection"). A row with several Refs (a cable: its Device, its switch port) offers each in its menu.
10. **Adding and deleting rows:** on Device tables, typing a new key on the blank last row adds an Unplaced Device of that table's Block; Delete row deletes the Device, after a confirm (today's row menu). On derived tables (Cable, BOM, Enclosure) there is no blank row: "Add a cable on the plan or the Device."
11. **Checks inline:** duplicate tags and invalid values outline the cell red with the reason (`duplicateCells`, `invalidCells` in `schedule-link.ts`), and the same findings show in Links and Issue.
12. **Drop-downs come from the model:** Types, Typicals, closets, switches, Cable Types, panels. Typing filters the list (as the Type column does today).
13. **Docked, not floating.** The table opens in a resizable dock under the canvas (Bluebeam's Markups list, Revit's schedule beside the sheet), so the plan stays in view. Full width remains for heavy editing.

## Custom tables

A `custom:<tableId>` table stores its own columns and rows on the Sheet: `sheet.customTable = { id, title, columns: {key, header, weight}[], rows: string[][] }`. The id ("t1") is the table's own, not the Sheet's, so a renumber never breaks its print view or its Excel copy (built 2026-10-06, `src/document/tables/custom*.ts`). Its later pages are Sheets marked `sheet.customPage = { table, page }`. Same grid, paste, Excel round trip (matched by row number when there is no key column), same paper style. For the lists Plot does not model: owner-furnished equipment, a door hardware set copied from the architect, a training schedule. Labelled "Your table" in the Schedules pane so nobody mistakes it for a live view.

## Command line

```sh
plot schedule list <job>                                   # every table, Custom ones too
plot schedule show <job> cable [--csv]
plot schedule set <job> cable --row C-01-01 --col Location --value "Corridor 104"
plot schedule set <job> cable --row C-01-01 --col Location --reset
plot schedule import <job> camera --file cams.xlsx [--keep mine|excel]
plot schedule export <job> cable --out cable.xlsx
plot schedule columns <job> cable --print "Cable Tag,From,To,Length" [--sort From]
plot schedule sheets <job> cable [--off]
```
