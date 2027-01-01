# Cover (A01)

**In short:** the cover is already a generated page with a few typed facts. It fills itself from the Project, the title block and the newest issue. What it lacks is a clear "this page is made from these fields" card, a cover notes frame by default, and a way for an agent to see the page it just changed.

## 1. What drives it today

| Part of the page | Comes from | Edited where |
|---|---|---|
| Project name, site, address, Systems | The set-wide title block fields (`withSetWideTitle`, `sheet.ts`) | Right panel, Project and Sheet groups; `plot sheet title` |
| Submittal number, project (job) number, "Reflects" basis line, status word | `PlotDocument.front` (`front-matter.ts`) | Right panel, Cover group (`src/shell/front-panel.ts`); `plot front set` |
| Date and "Revision N" | The newest `SetIssue` (`front-actions.ts`, `recordIssue`) | The Issue dialog's "Record this issue"; `plot front revision` |
| Logo, company block | Fixed art (`print-logo.ts`) | Not editable (by design) |
| Layout | `front-layout-cover.ts`, drawn on desk by `src/sheet/front-sheet-view.ts` | Not editable |

Generated, not hand-drawn. The page is made with the job (`job new`, `createFrontSheets`). Hand Shapes and a Notes frame can sit on top; they live on the Sheet and survive every regeneration because the cover Sheet keeps its id.

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works. Every field fills from the job; blank optional fields print nothing (front decisions 7, 8). | Same. Add the cover Notes frame on a new job, as front decision 9 asks, so set-wide notes have a home from day one. |
| **From scratch** | Partly. `front add` re-creates A01 to A03 on a job that has none. There is no blank cover; a Sheet added in Section A is a `cover` kind with the generated layout. | Keep one cover recipe. "From scratch" means a hand-arranged cover: **Detach** gives a plain Sheet with the current words as Text boxes he can move. Rare; Schneider's covers never change layout. |
| **Modify** | Works for facts. Layout cannot move. Hand Shapes survive. | Same, plus a "Made by Plot" card in the right panel listing each printed line and where it is typed (one click jumps to that field). |
| **AI-pointed** | Works: `front set`, `front revision`, `sheet title`. The agent cannot see the page without issuing the whole set. | `plot page render <job> A01 --png` (generic, see README) so an agent checks the cover it set, and `plot page show <job> A01` lists each line with its source field. |

## 3. Navigation and flow

- The cover is the first tab (A01). Its facts are the same fields the title block prints, so an edit on either shows on both.
- Today you reach the cover's fields only by opening A01. The title block panel on any Sheet should show the shared facts with a note "Prints on the cover too".
- Cross-links: the "Revision N" line should link to that issue in the Drawing List panel (A03).

## 4. Tables

None on the cover. The set-wide notes frame is a list, not a table; it uses the Notes tool.

## 5. Gaps found while walking it

1. **No cover Notes frame on a new job.** Front decision 9 puts set-wide notes in a numbered Notes frame on the cover. The Sample School cover has none; a blank job's cover has none. You can add one, but nothing suggests it.
2. **The status strip shows a plan scale on the cover.** Walking from B01 to A01 left "1/8" = 1'-0"" in the bottom-right readout while the title block prints "None". Low, but it says the wrong thing.
3. **Nothing on the page says it is made by Plot.** The right panel explains it in a hint, but the page itself gives no cue. A first-time user tries to click "Sample School" on the paper to edit it.
4. **Double-click does nothing.** On a plan, double-click enters the Viewport. On the cover it should open the Cover group with the caret in the field under the pointer.

## Target for this page

- Recipe `cover` (exists as `front-layout-cover.ts`). Page key: `cover`. One per set.
- Overrides: none needed beyond the typed facts. A **Detach** state exists for the rare custom cover.
- Hit map: each printed line carries the field it shows (`data-source="front.submittalNumber"`), so double-click routes to that field. Same mechanism as every other generated page (README, "Hit map").
- CLI: `front show|set|revision` stay; add the generic `page show|render`.
