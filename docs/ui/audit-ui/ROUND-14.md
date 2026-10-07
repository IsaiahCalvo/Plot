# UI and print audit, round 14

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 13's Left list first, then a fresh look at the parts no round has opened for a while: the Projects page, New Project, Open, rename, an empty job, the left panels, the shortcuts panel, the right panel's settings, error words and toasts. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 14").

## How

- **Printed set.** The Sample School issued from the built site (`npm run site:build`), 23 pages on 11x17, rendered with pdftoppm and read with PyMuPDF against the Schneider guide.
- **Desk.** The dev server with a throwaway jobs root in the worktree (deleted after), from an empty jobs folder: New Project with bad names, the empty job, rename, a second PLT in the same folder, each left panel, the shortcuts panel, bad values in the right panel. Then the built site's Sample School at 1440 x 900 and 390 x 844. No page errors; no sideways scroll at 390.
- **Pictures** (`round-14/`): `d*` desk, `p*` print.

## Round 13's Left list

| # | Round 13 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | The rebuild proof matched 10 of 23 pages. | **Fixed by the rebuild-proof helper.** Run again on this round's head: 23 of 23 pages match, 145 `plot` commands. | `scripts/agent-rebuild/` | |
| 2 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged: Issue flags it, the words print as Schneider wrote them. | | |
| 3 | Round 12's turned-view failure. | **Did not come back.** `scripts/turned-view-look.mjs` on a fresh build: marquee picks SW-1-01, library drop 0 px off, drag 0 px off, line on a 15° step, Move plan with the cursor, print unchanged (0 px), 90° drag 0 px off. **Found on the way:** a dev server can keep serving old code when its file watcher misses an edit (this round's did). A stale server or build is the likely cause of round 12's run. | | `d09-turned-30-marquee.png` |
| 4 | A note naming a deleted page prints "See the Legend" with no warning. | **Fixed by bug hunt 13**, which landed first. This round had the same fix and took theirs in the merge. Issue now says "Note 4 on B01 points at the Legend, and the set has none." | `note-refs.ts` | |
| 5 | D01's Location printed the Sheet number. | **Fixed by bug hunt 13** (blank, or "Unplaced"). Taken in the merge. | `patching.ts` | `p01-d01-blank-description.png` |
| 6 | N01's Ceiling Type is blank. | **Plot now reads it from the Typical when the Typical names its ceiling** (a tile clip, lay-in tile or T-bar is Acoustical; a slab mount is Concrete Slab; gypsum or hard lid is Gypsum). A Typical that names two ceilings, or none, leaves the cell blank, as Isaiah ruled on 2026-10-02 ("stays blank until typed"). A typed value wins. **Made by Claude.** Today's EDC camera Typicals name no ceiling ("Recessed or Surface Ceiling", "Pendant"), so the sample's N01 still prints blank. Left 3. | `set-schedules/camera.ts` (`ceilingTypeWord`) | `p03-n01-ceiling.png` |
| 7 | C01, O02, G05 page use. | **Note only.** K01 joins them: one Intercom row on a full page. | | `p02-k01.png` |
| 8 | `test/round7-walk.test.ts` failed 2 runs of 3. | **Fixed; three races found.** (1) The Description check held a Device mark's element handle while the desk drew the marks again after the plan loaded, so the handle had no box ("Cannot read properties of null"). (2) The flyout check ran before the dock had drawn ("no dock caret"). (3) Fixed waits after Enter, undo, Esc and before a menu was measured: the menu slides in, and a measure mid-slide reads the slide. The checks now read the mark's box in the page until it has one, wait for the dock, wait for each menu's pop-in to end, and wait on the Description's value and the Saved state. 3 of 3 passed before the change on a quiet machine; after it, 8 of 8 passed (4 of them while the site was building), and 3 of 3 at a 6x and 8x CPU throttle. Inside one full-suite run the 1440 resize check still found no dock caret within 10 s; the wait is now 30 s, and a miss reports what the page shows (desk, save state, every flyout button, any dialog) so the next failure names its cause. Left 6. | `scripts/lib/round7-edits.mjs`, `scripts/lib/round7-flyouts.mjs` | |

## Fresh look

### Fixed

- **The Notes pane's "Make page numbers live" said it works for the riser only.** It read "Turns a typed number like "See C01" into the riser's live number". It works for any page. Now: "Turns a typed page number like "See C01" into a live one that follows a renumber, when Plot is sure which page it means." `sheet/notes-live-pane.ts`. `d04-notes-live-hint.png`
- **A size of 0 or less said "Type a size above 0 in."** Now "Type a size above 0 inches." `shell/selection-panel.ts`. `d06-panel-bad-size.png`

### Looked at and working

- **Projects page, empty.** "No Projects in the jobs folder yet", with what New Project and Open each do. `d01-projects-empty.png`
- **New Project.** A blank folder, a slash, a trailing dot and CON each get a plain reason under the field; a good name opens B01 with "Created Oak Ridge MS · place the floor plan on B01". `d02-new-project-bad-name.png`
- **Rename.** Blank keeps the old name and says how ("press Esc to keep …"); a slash and CON are refused; a good name renames the PLT and the Patching Excel file and says so.
- **Two PLTs in one job folder.** Open lists both, marks the open one, and Esc closes it. `d03-open-two-plts.png`
- **Empty job.** B01 shows "Drop a floor-plan PDF or picture here, or pick one." with a real Place floor plan button; Schedules lists each with "0 cameras"; Links says "No problems"; Markups "Nothing drawn on this Sheet yet"; Typicals and Closets say what to do first; Issue names the blank Systems Description with Show me.
- **Layers.** Hide Notes hides the Notes frame and says "Hid Notes"; Show brings it back; New Layer opens its name for typing, and a blank name keeps "Layer 1"; a built-in Layer's menu greys out Delete with the reason.
- **Stencil** search with no match: "Nothing matches "zzqx"."
- **Shortcuts panel** (?): every row spelled from the one keymap, two columns, Esc closes. `d05-shortcuts.png`
- **Right panel** bad values: "abc", "-1", "0" and a 500 pt tag each get a reason that says what to type.
- **Desk at 390:** no sideways scroll. `d08-d01-390.png`

### Print, against the Schneider guide

- Cover, D01 and N01 read as round 13 left them. D01's Location is blank where Plot finds no room.
- **D01's Description column is blank on every row** (41 Devices, two pages). It is the second widest column. Left 2.
- **K01's Cable column runs codes together** ("A1,L2,L3,L4,E1,E2") while the Cable Tag column beside it spaces them ("IC-01-07, REX-D-01-07"). Left 5.
- **K01's intercom tags**: the intercom IC-1-01 carries IC-01-07 and the door's IC-D-01-07 (it takes the door's number since unique cable tags landed). Unique cable tags helper's ground; listed in Overlaps.

## Overlaps with the other helpers

- **Bug hunt 13** fixed round 13's Left 4 and 5 before this round could; this round's own versions were dropped in the merge.
- **Rebuild-proof fix** owns Left 1 of round 13.
- **Unique cable tags**: K01's IC-01-07 on IC-1-01 is theirs to judge.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah: keep Schneider's words (flagged at Issue) or drop the sentence.
2. **D01's Description is blank on all 41 rows.** Recommend printing the Block's name (as N01 prints the Typical's camera words) when he typed none, on paper only, so the Excel round trip does not change.
3. **N01's Ceiling Type stays blank for the sample's ceiling cameras**, because no EDC camera Typical names its ceiling. Recommend naming it in the Typicals that are only ever one ceiling (a tile clip is Acoustical), or Isaiah lifts the 2026-10-02 rule.
4. **D01's page card says "Rows 41 Devices"** on a page that shows 25. Recommend "41 Devices on 2 pages".
5. **K01's Cable column runs codes together** ("A1,L2,L3"); the other schedules space them.
6. **The round 7 walk's resize check** missed the dock once in a full-suite run (see round 13's Left 8 above). If it fails again, its report says what the page showed.
7. **The New Project error for "Oak/Ridge: "MS"?"** names only the slash. Recommend one line naming every character Windows refuses, the first time.
8. **C01, O02, G05 and K01** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-14.test.ts`: the deleted Legend's warning, "the riser" with no warning, Patching's blank Location, `ceilingTypeWord`, N01's Ceiling Type from the Typical and a typed one winning. `test/round7-walk.test.ts` 8 of 8 after the fix. Looks: `scripts/turned-view-look.mjs` on a fresh build; the round's own look scripts lived in the worktree's scratch folder and went with it. Gates on the final head: tsc clean; full vitest 340 files passed, 3 skipped (3689 tests); `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; the agent rebuild proof 23 of 23.
