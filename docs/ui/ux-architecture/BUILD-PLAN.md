# Build plan: the whole set, interactive and automated

Ranked by value to Isaiah. Each slice fits one helper session. Every session: claim the slice, build it, use it in the built site at 1440 x 900 and 390 x 844 the way Isaiah would and try to break it, run `npx tsc --noEmit` and `npx vitest run`, keep a throwaway `PLOT_JOBS_ROOT`, and write app words by `docs/ui/writing-rules.md`. Design: `README.md`, `generated-pages.md`, `tables.md` and the page files.

## Order at a glance

| # | Slice | Size | Needs | Wave |
|---|---|---|---|---|
| 1 | Never drop his notes with a page (done) | S | none | 1 |
| 2 | "Made by Plot" card and one double-click rule (done) | M | none | 1 |
| 3 | Show on… links and one selection | M | 2 | 2 |
| 4 | Docked table under the canvas | S | none | 1 |
| 5 | One TableSpec for every table | M | 4 | 2 |
| 6 | Excel round trip and CLI on every table (done) | M | 5 | 3 |
| 7 | Pages known by what they show; one numbering rule; anchored notes (done) | L | 1 | 3 |
| 8 | One overrides store with marks and Reset | M | 2, 7 | 4 |
| 9 | `plot page list|show|render` for agents | S | none | 1 |
| 10 | Wall layout gear overrides | M | 8 | 5 |
| 11 | Panel port and supply overrides | M | 8 | 5 |
| 12 | Schedules automatic, one placement, print columns | M | 5, 6, 7 | 5 |
| 13 | Lock, Update, Compare, Detach | L | 7, 8, 9 | 6 |
| 14 | Revisions in one place (done) | S | 1 | 2 |
| 15 | Legend rewording, Cable Types table, live note references, notes library | M | 5, 8 | 5 |
| 16 | Selection bar on picks from any page | S | 3 | 4 |
| 17 | Custom tables | S | 5 | 4 |
| 18 | Hand wall and panel layouts from an Equipment Stencil | M | 10 | 6 |
| 19 | "In the set" switch and attachment rows | S | none | 6 |
| 20 | Agent playbook for an existing set | S | 6, 9 | 6 |

**Waves.** Slices in one wave touch no file in common, so they run as parallel helper sessions; start a wave when the slices it needs have merged.

- **Wave 1:** 1, 2, 4, 9. Only slice 1 edits `src/document/model.ts`; only slice 4 edits `src/main.ts`.
- **Wave 2:** 3, 5, 14. Slice 14 edits `model.ts` (parse step only); 3 and 5 do not.
- **Wave 3:** 6, 7. Slice 7 owns `model.ts` and the section reconciles; slice 6 owns `schedule-ui.ts` and `commands-schedule.ts`.
- **Wave 4:** 8, 16, 17. Slice 8 owns `model.ts`; 17 owns `sheet.ts` and `schedule-ui.ts`; 16 owns the selection bar.
- **Wave 5:** 10, 11, 12, 15. Slice 12 owns `model.ts`, `schedule-ui.ts` and `commands-schedule.ts`; 10 owns the wall files and `commands-closet.ts`; 11 the panel files; 15 the front files.
- **Wave 6:** 13, 18, 19, 20. Slice 13 owns `model.ts`, `print.ts` and `title-bar.ts`; 19 owns `sheet.ts` and `print-ui.ts`; 18 owns `sheet-add.ts` and `stencil.ts`; 20 owns `commands-plan.ts` and the agent docs.

## The slices

### 1. Never drop his notes with a page
- **What:** when a step would remove a generated Sheet that has Shapes, Notes, Markers or a typed title, keep it as a plain Sheet and say so in the step's reply and a toast: "IDF 3 is gone. G06 had your notes, so Plot kept it as a plain Sheet." Refuse `duplicateSheet` on a riser with words, as G and H already refuse.
- **Files:** `src/document/generated-keep.ts` (new: `keepHandWork(before, after)`), `src/document/model.ts` (call it after `wallsInStep`, `risersInStep`, `setSchedulesInStep`, `detailsInStep`, `patchingInStep`; the riser case in `duplicateSheet`), `src/agent/changes.ts` (the "kept" line), `test/generated-keep.test.ts`.
- **Done when:** the CLI walk in `wall-layouts.md` gap 1 and `panel-layouts.md` gap 1 keeps G06 and H03 with their Text boxes; `plot sheet duplicate <job> C01` replies with a plain refusal; undo still restores the closet and removes the kept Sheet in one step.
- **Done (2026-10-04):** `keepHandWork` runs once after the whole sync chain in `applyAction` (it sees every Sheet any sync dropped); `keptWords` gives the CLI's `changes.kept` line and the desk toast (`src/shell/kept-toast.ts`, watching the one history; hooked from `bindHistoryPanel`, so `main.ts` is untouched). Walked on the CLI and on the built site at 1440 x 900 and 390 x 844: a note on G03 then IDF 1 deleted, a note on H02 then ACP-1-01 deleted, undo, redo, reload, riser duplicate refused. Also fixed: plain Sheets in detail Sections print at their number; a save on a Sheet that just went no longer fails. Rulings at the end of `typicals-decisions.md`. Left: a title typed on a G or riser Sheet is still reset by the reconcile (typing sets the Sheet's name too, so it reads as Plot's); slice 7's keys will fix pages whose content shifts when a middle closet goes.

### 2. "Made by Plot" card and one double-click rule
- **What:** on every generated Sheet the right panel shows "Made by Plot from…" (links to the sources), the page's own settings (riser: main closet, systems shown, reset labels; G: the closet's choices), and no "Duplicate sheet". Double-click opens the editor of what is under the pointer: cover field, legend row, riser closet box (closet card), G column (closet card, as today), H board or door row (that Device), detail column (its Typical, one double-click), schedule Sheet row (the grid at that row).
- **Files:** `src/document/page-sources.ts` (new: sources and settings per kind), `src/shell/page-card.ts` (new), `src/shell/selection-panel.ts` (one hook; drop the Duplicate button on generated kinds), `src/shell/title-bar.ts` (menu item), `src/sheet/desk.ts` (double-click dispatch on generated Sheets), `src/sheet/riser-sheet-view.ts`, `src/sheet/detail-sheet-view.ts`, `src/sheet/set-schedule-sheet-view.ts`, `src/sheet/front-sheet-view.ts` (hit attributes), `test/page-card.test.ts`.
- **Done when:** on the Sample School every Sheet from A01 to T01 shows the card; a double-click on C01's MDF box, H02's board A, L01's A5 column and I01's second row each opens the right editor in one double-click; no generated Sheet shows Duplicate.
- **Done (2026-10-04):** `page-sources.ts` answers each Sheet's recipe, sources and hint; `page-card.ts` draws the card (riser settings inline) and `src/sheet/page-go.ts` opens a link or a hit. Each view draws hits (`data-open-closet|typical|device|row|field|legend`, stroke 0 so neighbours never overlap); panel boards and Termination rows come from `Ink.hit` and `Table.rowRefs`, never printed. Checked on the built site at 1440 x 900 and 390 x 844: all 20 Sheets show the card, the four double-clicks open the MDF closet card, ACP-1-01 on B01, the second door Typical (A5, now numbered A2 in the sample), and the Access grid at Exterior door 1; no generated Sheet shows Duplicate. Rulings in `typicals-decisions.md` (2026-10-04).

### 3. Show on… links and one selection
- **What:** a Device's card lists every page and table that shows it ("Camera Schedule row 5", "Riser C01: MDF cameras", "Wall layout G02", "Panel H02, board B, Reader 2", "Detail O01") from one `whereShown(doc, ref)`. Each link opens the page with the item outlined. A pick on the riser, a G box or an H port picks the same Device and shows the same card.
- **Files:** `src/document/where-shown.ts` (new), `src/shell/show-on.ts` (new), `src/shell/selection-panel.ts` (one hook, after slice 2), `src/sheet/riser-trace.ts`, `src/sheet/detail-sheet-view.ts` (outline), `src/sheet/schedule-link.ts` (`revealDevice` takes a Ref), `test/where-shown.test.ts`.
- **Done when:** from CR-1-01 on B01 you reach its Access row, its riser group, its G02 box, its H02 port and L01, and from each back to B01, without the Sheets pane.

### 4. Docked table under the canvas
- **What:** the schedule opens in a resizable dock under the canvas instead of a card over it; Full width stays; the plan stays in view and the pick sync keeps working. Phone keeps today's full-screen sheet.
- **Files:** `src/sheet/schedule-ui.ts` (host), `src/shell/layout.ts`, `src/styles/panels.css`, `src/main.ts` (mount only), `test/schedule-dock.test.ts`.
- **Done when:** with the Camera Schedule open at 1440 x 900, B01's plan shows above it, a row pick outlines the camera on the visible plan, the dock height survives reload (per browser, try/catch).
- **Done (2026-10-04):** every schedule opens in a band under the canvas (`src/sheet/schedule-dock.ts`), the canvas shrinks by its height and the Sheet fits again, so B01 stays in view and a row pick outlines its camera above the band. Drag the top edge (or focus it and use the arrow keys; double-click resets): 168 px at least, 200 px of plan always left. The height is kept per browser (`plot.scheduleDockHeight`, try/catch). Full width runs it under the side panels. It stays up across Sheets; X and Esc close it. The phone keeps its full-screen sheet. Walk: `scripts/schedule-dock-look.mjs`; tests: `test/schedule-dock.test.ts`.

### 5. One TableSpec for every table
- **What:** `TableSpec` and `ColumnSpec` (`tables.md`); Camera, Door, Patching, every set schedule, Enclosure and Board become specs; the grid, paper and Schedules pane take a spec. Enclosure and Board open in the grid. Read-only cells say why on hover.
- **Files:** `src/document/tables/` (new: `spec.ts` and one file per table, wrapping `set-schedules/*`, `schedule.ts`, `patching.ts`, `gear-model/enclosure-schedule.ts`, `panel-layout/schedules.ts`), `src/sheet/schedule-grid-map.ts`, `src/sheet/schedule-grid.ts`, `src/sheet/schedule-ui.ts` (after slice 4), `test/table-spec.test.ts`.
- **Done when:** the Schedules pane lists 14 tables on the Sample School; each opens in the grid with the same header, sort, find and cell colours; the printed Sheets are byte-for-byte the same PDF as before (compare `job issue` output).
- **Done (2026-10-04):** `src/document/tables/` holds a `TableSpec` per table (`camera.ts`, `door.ts`, `patching.ts`, `set.ts` for the nine set schedules, `enclosure.ts`, `board.ts`; `index.ts` lists all 14 in the pane's order). The Schedules pane, the grid (`schedule-grid-map.ts` reads the spec's columns and rows) and the export of every read-only table take a spec. Enclosure (G01's rows) and Board and Power Supply (H01's three tables, one per group) open in the grid, all gray; a row finds its ACP, its menu never offers Delete, and Go to Sheets opens G01 or H01. Every gray column carries a `why` the cell shows on hover ("Plot measures this along the Pathways on the plan."). Paper is untouched: `plot job issue` on the Sample School gives the same PDF byte for byte before and after. Walk: `scripts/table-spec-look.mjs` (14 tables opened, sorted, hovered; Find; edit, undo, paste, undo) at 1440 x 900; tests: `test/table-spec.test.ts`. Left for slice 6 and 12: Excel import on every white-cell table, the CLI's `schedule set|export` over specs, print columns per job; paper still reads `set-schedules/layout.ts` directly.

### 6. Excel round trip and CLI on every table
- **What:** Import on every table with white cells, by key, with Survey's rules and the clash dialog; paste counts skipped cells; `plot schedule set|import|export`.
- **Files:** `src/document/excel-import.ts`, `src/document/set-schedules/excel.ts`, `src/document/tables/*` (base copies), `src/agent/commands-schedule.ts`, `src/sheet/schedule-ui.ts` (buttons), `test/table-excel.test.ts`, `docs/agents/plot-for-agents.md`.
- **Done when:** a Cable Schedule exported, edited in Excel (two Locations) and imported changes those two runs in one undo step; a cell changed on both sides stops with the dialog; the same through `plot schedule import --keep excel`.
- **Done (2026-10-04):** `src/document/tables/excel.ts` imports any table read off the model that has white cells (Access, Cable, AV, LENS, Amplifier, Station, Clock): rows match by the spec's key (`matchBy`: Cable Tag, Point Name, Amp Tag, Tag, Device Name; a key on two rows matches in order), each white cell by Survey's three-way rule against the base copy the last export or import left in `scheduleCopies.tables` (no copy yet: Excel wins). Gray cells never come in and are counted; unmatched keys are listed. The Cable Schedule's Location is now a white cell (locked on gear in a closet). The desk's Import button shows on those tables, the clash dialog is the Camera/Door one, and the import is one undo step ("Import 2 cells into Cable Schedule"); a pasted block with the key header goes through Import; a paste over gray cells says "Pasted 1 cell. 1 was Plot's own value and stayed." CLI: `schedule list` lists all 14 (Enclosure and Board too) with key, white columns and import; `schedule set|import|export` work over the specs (Camera, Door, Patching keep their Tag import with Unplaced Devices; `--keep mine|excel`). Camera, Door and Patching rulings untouched; paper untouched. Walk: `scripts/table-excel-look.mjs` (export, edit two Locations with the xlsx package, import, one Ctrl+Z, redo, clash, Take Excel, paste over a gray cell) at 1440 x 900; tests: `test/table-excel.test.ts`. Left: `schedule columns` (print columns, slice 12); custom tables (slice 17); on a keep-mine clash the next import of the same file takes Excel's value (the base moves to the import, as Camera and Door already do).

### 7. Pages known by what they show; one numbering rule; anchored notes
- **What:** `sheet.generated = { recipe, key }`; reconcile matches by key; one numbering rule per Section (his Sheets, then recipes in a fixed order); Shapes and Notes drawn on a generated Sheet take an `anchor` to the item under them and follow it.
- **Files:** `src/document/recipes/` (new: interface and the reconcile), `src/document/sheet.ts`, `src/document/shapes.ts` (anchor), `src/document/model.ts` (in-step syncs, parse), `src/document/riser/riser-sheets.ts`, `src/document/set-schedules/sheets.ts`, `src/document/detail-sheets.ts`, `src/document/wall-fields/sheets.ts`, `src/document/panel-sheets.ts`, `test/recipes-reconcile.test.ts`.
- **Done when:** the CLI walk that gave G04 Cable Schedule between wall layouts now gives wall layouts G02 to G05 then the Cable Schedule; a note on IDF 2's wall layout moves to its new page when a closet is added before it; old PLTs open unchanged.
- **Done (2026-10-04):** `sheet.generated = { recipe, key, title }` (`src/document/recipes/generated.ts`); `reconcilePages` matches pages by key and `numberSections` runs one numbering rule per Section after the syncs (`recipes/reconcile.ts`); the riser, G, detail, H and set schedule reconciles use them, so a page keeps his work when its number changes and a page whose key is gone goes plain with his work at its number (slice 1's `keepHandWork` now skips pages that only moved). Shapes on a detail or riser page anchor to the Typical column or closet box under them and follow it (`recipes/anchors.ts`, `Shape.anchor`). Old PLTs are marked by place on open (`recipes/stamp.ts`): the saved Sample School and two-story jobs open with the same Sheets. Panel Type keys are now the panel's id (`panelType:<ACP id>`), not the letter. Also fixed: a typed title on L, O, K, M, T, C, G, H or a schedule page is no longer wiped in the same step (Plot keeps the title it wrote), and counts as hand work for slice 1. Walked on the CLI (`page list|show`) and on the built site at 1440 x 900: typed titles on L01 and C01, a note on G03, Add closet (G04 wall layout before the Cable Schedule), Delete MDF (the note goes to G02 with IDF 1), undo, redo, reload. Rulings at the end of `typicals-decisions.md`. Left: closets in G keep the order you added them, so `closet add` never lands before IDF 2 (the walk used the Enclosure Schedule arriving and a closet deleted ahead instead); content pages still find what they draw by place among their recipe's pages (consistent with the keys, which follow the same order); Patching Sheets keep their own PS numbering (slice 12); the Notes frame and Markers move with their page, not with an item; issued numbers move without a warning (slice 13).

### 8. One overrides store with marks and Reset
- **What:** `PlotDocument.overrides`; migrate `riser.labelOffsets` and the Legend's hidden and added lists; the page card lists "Your changes on this page" with Reset; overridden fields show a dot and "Use Plot's value"; Links lists unused overrides; `plot override list|clear`.
- **Files:** `src/document/overrides.ts` (new), `src/document/closets.ts`, `src/document/riser/riser-model.ts`, `src/document/front-matter.ts`, `src/document/front-data.ts`, `src/shell/page-card.ts`, `src/document/links/check.ts`, `src/agent/commands-override.ts` (new), `test/overrides.test.ts`.
- **Done when:** a dragged riser label and a hidden Legend row show in the card, reset one at a time, survive reload and a closet added; an old PLT's offsets read the same.

### 9. `plot page list|show|render` for agents
- **What:** list every page with recipe, state and hand work; show a page's items with Refs and sources; render one page (PNG or PDF) through Issue's own drawing.
- **Files:** `src/agent/commands-page.ts` (new), `src/agent/commands.ts` (register), `src/agent/render.ts`, `docs/agents/plot-for-agents.md`, `.claude/skills/plot/SKILL.md`, `test/agent-cli-page.test.ts`.
- **Done when:** an agent renders C01, G02, H02, I01 and L01 to PNGs that match the issued PDF pages, and `page show C01` lists each riser group with its Devices.
- **Done (2026-10-04):** `src/agent/commands-page.ts` and `page-items.ts`; `page render` prints the one page through `renderIssuePdf` and draws it with pdf.js in Chromium (`render.ts`). On the Sample School, the one-page PDFs of C01, G02, H02, I01 and L01 match the issued set's pages pixel for pixel (same rasterizer), and the PNGs match them by eye and within 1 px of every line (only antialiasing differs between pdf.js and Poppler). `page show C01` lists 7 groups with their Devices, 2 closets, 1 backbone. Tests: `test/agent-cli-page.test.ts`. Found, not fixed: a typed title on an L, O, K, M, T or C riser Sheet is wiped in the same step (`makeDetailSheet` and `makeRiserSheet` read title equal to name as Plot's own, and `sheet title` sets both).

### 10. Wall layout gear overrides
- **What:** per box: model, by others, hidden, offset on the wall, and add a box from the catalog. The key, current table, rack and Enclosure Schedule read the result. Equipment table in the closet card; `plot gear list|set|add|hide|reset`; `closet wall --rack`.
- **Files:** `src/document/wall-fields/gear.ts`, `rack-fill.ts`, `layout.ts`, `src/document/gear-model/rules.ts`, `enclosure-schedule.ts`, `src/sheet/closet-card.ts`, `src/agent/commands-gear.ts` (new), `src/agent/commands-closet.ts`, `test/gear-overrides.test.ts`.
- **Done when:** on the Sample School he swaps MDF's UPS, marks the PDU by others and adds a fiber enclosure; G02, its tables and G01 agree; adding a door later keeps all three changes.

### 11. Panel port and supply overrides
- **What:** a door's board and port, a supply's model, a board hidden or added; the checker runs on the result; the door's "Lands on" and the Access schedule follow; `plot panel port|supply`.
- **Files:** `src/document/panel-layout/doors.ts`, `terminals.ts`, `budget.ts`, `check.ts`, `build.ts`, `src/sheet/panel-fields.ts`, `src/agent/commands-panel.ts`, `test/panel-overrides.test.ts`.
- **Done when:** moving CR-1-02 to Reader 3 shows on H02, in its Termination Schedule, in I01 and in the door's panel; a clash says "Reader 3 on board B already has CR-1-03".

### 12. Schedules automatic, one placement, print columns
- **What:** a schedule the job needs appears in its Section with its first row (as risers do), "Take off the set" turns it off; Patching becomes a recipe in its Section with normal numbers; the Door Schedule and the Camera grid print through the same recipe; print columns, order and sort saved per job; `plot schedule columns|sheets --off`.
- **Files:** `src/document/set-schedules/sheets.ts`, `src/document/model.ts` (`withPatchingSheets`), `src/document/sheet-table.ts`, `src/sheet/schedule-ui.ts`, `src/sheet/schedule-columns.ts`, `src/agent/commands-schedule.ts`, migration test.
- **Done when:** a new job with one camera has N01; the Schedules card shows one "Print" control; an old job's PS1 Sheets open as the Patching Schedule Sheets with their content unchanged.

### 13. Lock, Update, Compare, Detach
- **What:** the three page states (`generated-pages.md`); out-of-date mark on the tab, the card and Issue; Compare clouds the changes; Detach turns items into Shapes; Issue offers "Lock the pages that went out".
- **Files:** `src/document/recipes/*`, `src/document/model.ts`, `src/shell/page-card.ts`, `src/shell/title-bar.ts` (tab mark), `src/document/issue-checks.ts`, `src/document/print.ts`, `src/agent/commands-page.ts`, `test/page-states.test.ts`.
- **Done when:** C01 locked after Revision 1 keeps its drawing when a camera is added, shows "Out of date", Compare clouds the new group, Update takes it; a detached C01 is plain Shapes he can move.

### 14. Revisions in one place
- **What:** title blocks read revision rows from the set's issues; editing a row edits the issue; leaving a Sheet out of an issue edits its X; migration keeps any row he typed that differs as a per-Sheet override.
- **Files:** `src/document/front-actions.ts`, `src/document/revisions.ts`, `src/document/print-title-block*.ts`, `src/shell/revisions-panel.ts`, `src/shell/title-block-panel.ts`, `src/agent/commands-front.ts`, `src/document/model.ts` (parse step only), `test/revisions-one-place.test.ts`.
- **Done when:** a revision described on B01's title block shows the same on A03 and every Sheet; the Sample School issues identically before and after.
- **Done (2026-10-04):** title blocks read their rows from `document.issues` at draw time (`sheetRevisions` in `revisions.ts`); `titleBlock.revisions` now holds only rows set by hand, with `revisionsFrom: "set" | "hand"`. Edits, Add revision, the row's X (leave the Sheet out), Put in, "Change on this Sheet only" and "Use the set's row" are front actions in `revision-actions.ts`; `plot front revision --edit N` with `--sheet`, `--leave-out`, `--put-in`, `--use-set`. Old PLTs migrate on open (matching rows dropped, differing rows kept as the Sheet's own, unreadable orders kept as a whole hand copy). Deleting a Sheet drops it from issues; Renumber carries issue Sheets. The Sample School's `plot job issue` PDF matched page by page (pdftotext and a pixel diff) for the old PLT, the regenerated job and a CLI-recorded Revision 1. Look: `scripts/revisions-one-place-look.mjs` at 1440x900. Rulings dated 2026-10-04 in `docs/spec/v2/typicals-decisions.md`.

### 15 to 20, in short
- **15. Legend and notes:** reword and reorder Legend rows (overrides), Cable Types as an editable table on A02's panel, live references in notes (`{sheet:riser}`), an EDC notes library in the jobs root. Files: `front-data.ts`, `src/shell/front-panel.ts`, `notes.ts`, `general-notes.ts`, `print-notes.ts`. Done when general note 3 follows the riser's number after a renumber.
- **16. Selection bar everywhere:** a pick of schedule rows, riser groups or wall boxes gets the same bar verbs. Files: `src/sheet/selection-bar.ts`, `selection-bar-html.ts`, `schedule-grid.ts`. Done when five rows Send to closet in one step.
- **17. Custom tables:** `sheet.customTable`, same grid, paper and Excel. Files: `src/document/tables/custom.ts`, `sheet.ts`, `schedule-ui.ts`, `sheet-add.ts`. Done when an owner equipment list pastes from Excel and prints in the schedule style.
- **18. Hand wall and panel layouts:** Add Sheet "A wall layout you draw yourself" with an Equipment Stencil from the catalog at real size; its tables fill from what is placed. Files: `src/sheet/sheet-add.ts`, `stencil.ts`, `wall-fields/catalog.ts`, new `src/document/hand-gear.ts`. Done when an owner's rack is drawn and its current table sums.
- **19. In the set:** `sheet.inSet`; off Sheets skip the Drawing List, Sheet in Set and Issue. Files: `sheet.ts`, `front-data.ts`, `src/sheet/print-ui.ts`, `sheets-panel.ts`. Done when a draft system diagram stays out of "Sheet 3 of 12".
- **20. Agent playbook for an existing set:** `plot plan text`, `schedule import --file csv`, and the recipe in `README.md` ("AI-pointed") proven on a sample set end to end. Files: `src/agent/commands-plan.ts`, `docs/agents/plot-for-agents.md`, `.claude/skills/plot/SKILL.md`. Done when an agent rebuilds the Sample School from its own issued PDF with only `plot`, and `page render` pages match.
