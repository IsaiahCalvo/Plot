# Title block and revisions (every Sheet)

**In short:** the title block is the one frame every page shares. Most of its fields are now typed once for the set (site, address, Systems), and Issue writes each revision onto every Sheet. But each Sheet still keeps its own copy of the revision rows, which you can edit one Sheet at a time, so a Sheet's revision table can disagree with the Drawing List. Revisions should live once, on the set, and each title block should read them.

## 1. What drives it today

| Field | Comes from | Edited where |
|---|---|---|
| Systems Description, project name, site, address | Set-wide: new Sheets copy the first Sheet that has them (`withSetWideTitle`); edits on one Sheet spread (`sheet title` says "set-wide"); a Sheet can keep its own site (`ownSite`) | Title block mode (double-click the strip; HUD pill orange), right panel; `plot sheet title`, `sheet own-site` |
| Drawing title | Per Sheet; generated Sheets name themselves until typed over | Same |
| Drawing number, Sheet in Set, Drawing Size, Drawing Scale | Derived (`sheet.ts`, `sheetInSet`, `titleBlockScaleLabel`) | Not typed; scale comes from the plan ("None" on every non-plan Sheet) |
| Job number | `front.jobNumber`, prints only when typed (front decision 7) | Cover group; the Title block panel and the title block itself in Title block mode; `plot front set --jobNumber` |
| Status stamp ("For Review", red) | `front.status` copied to each Sheet's `forRecord` and `stamp` | Cover group; per-Sheet For Record switch in the right panel |
| Revision rows (5 slots) | `sheet.titleBlock.revisions`, a copy per Sheet. `recordIssue` adds the row to every Sheet in the issue (`front-actions.ts`) | The Issue dialog; the title block panel's revision list (add, delete, reorder per Sheet, `revisions-panel.ts`); `plot front revision` |
| Company lines, logo | Fixed | Not editable |
| Revision clouds | Shapes with a revision number (`cloud-delta.ts`) | Cloud tool; its panel's Revision field |

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works for derived fields and set-wide facts. Each issue lands on every Sheet. A cloud takes the Sheet's current revision. | Same, with revision rows **read from the set's issues** at draw time, never copied: a Sheet shows the issues whose `sheetIds` include it, newest five. |
| **From scratch** | Not applicable: every Sheet is born with the EDC title block. | Same. |
| **Modify** | Titles per Sheet, set-wide facts once, revision rows per Sheet (which can drift from the set). | Revision edits go to the issue (one place). A Sheet can be left out of an issue (the X on the Drawing List) from its title block panel; that edits the issue's `sheetIds`. A per-Sheet override exists only for the rare "this Sheet's row says something else" and shows a "set by hand" mark. |
| **AI-pointed** | `sheet title`, `sheet own-site`, `front revision [--sheets]`, `front show` (issues). | Same, plus `front revision --edit 1 --description "…"` to change a recorded issue everywhere at once. |

## 3. Navigation and flow

- **Works:** double-click the strip enters Title block mode; the caret goes into the field under the pointer (bughunt 10 fixed the Enter-then-type slip). Escape leaves.
- **Works:** the cover and every title block print the same project facts.
- **Missing:** the title block panel should say which fields are set-wide ("Prints on all 19 Sheets") and which are this Sheet's.
- **Missing:** a revision row in a title block should link to its issue in the Drawing List panel; a cloud's delta should list the Sheets that carry clouds for that revision (Bluebeam's Markups list does this by filter).

## 4. Tables

The revision table is a 4-column printed table (Schneider's has an APP column too; waiting on Isaiah's title block look). Edited as a list in the right panel. Under the target, the set's issues are one table (number, date, description, basis, by, Sheets) in the shared component, shown in the Drawing List panel, and the title blocks read it.

## 5. Gaps found while walking it

1. **Per-Sheet copies of revision rows.** `recordIssue` writes the same row into every Sheet (`withIssueRow`); the title block panel then lets him edit one Sheet's copy. Nothing reconciles it with the Drawing List.
2. **Five-row cap** drops the oldest row on the sixth issue (by design, with a word since bughunt 10). Read from the set, older revisions stay in the Drawing List's Revision Log.
3. **Status stamp is both set-wide (Cover) and per-Sheet (For Record switch).** Two places for one fact.
4. Title block look (heavier frame, bold labels, APP column, centered project lines) waits for Isaiah (Schneider fidelity, item 1).

## Target for this page

- Title block fields split into three groups in the model: **derived** (number, scale, Sheet in Set), **set-wide** (project facts, status, revisions read from issues), **this Sheet** (title, own site when on, rare overrides).
- Migration: on open, each Sheet's revision rows that match a set issue are dropped from the copy; rows that differ become per-Sheet overrides, so nothing he typed is lost.
- CLI: `front revision --edit`, `sheet set <job> B01 --in-issue 2 off`.
