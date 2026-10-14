# UI audit, round 27

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 26's Left item 2 (Search in the EDC library), then a fresh pass on the left rail's smaller panes: Schedules, Links, Notes, Markups and History, and the Keyboard shortcuts dialog. Links had never had a round of its own; Schedules was last looked at in round 10, Notes in round 14, Markups and History in round 19, the shortcuts dialog in round 1. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots). Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 27").

## How I checked

- **A dev server** with a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), restarted after every edit, deleted after.
- **`scripts/audit-ui-27-look.mjs`** at 1366 x 768 and 390 x 844 (touch): it opens the library, types "card", "a1" and "zzz", presses Esc, checks the caret stays in the field, then opens each smaller pane, Markups on B02 with a filter, and the shortcuts dialog. No page errors and no sideways scroll at either size.
- **Pictures** are in `round-27/`.

## Round 26's Left list

| # | Round 26 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | The EDC library has 84 rows and no search. | **Fixed.** A Search field sits at the library's head, "Search by code or name", in the same box as the Stencil's and Rayon's libraries. It filters as you type with no repaint, so the caret stays put. It matches the start of any word in the code, the name or the kind: "a1" finds A1 and A10 (and A3, whose name says "A1 with EDC's reader"); "card" leaves 6 of 84 rows, the four Card Reader Doors first. Esc clears it, a second Esc leaves it. With no match it says "Nothing in the library matches “zzz”." The words stay after an Add or any repaint. **Made by Claude.** | `sheet/typicals-pane.ts`, `typicals-bind-events.ts`, `styles/typicals.css` | `d01-library-search-1366`, `d02-library-card-1366`, `d03-library-none-1366` |
| 1 | L01's fail-secure sentence. | **Still waiting on Isaiah**, as asked. | | |
| 3 | Title block Expand at 390 px. | **Left**, as asked. | | |
| 4 | N01's pendant Ceiling Type. | **Left blank**, as asked. | | |
| 5 | The Typicals panel on a phone. | **Left**, as asked. | | |

The F10 and F11 switches in the Snap menu are unchanged, as asked. I stayed out of bug hunt 26's work (Typical codes N1 and N2, the empty-Sheet Issue warning, the Existing-device switch port, C01's patch panel count).

## Fresh pass: the smaller left panes and Keyboard shortcuts

### Found and fixed

- **Notes showed a grey "0" beside every note.** Nothing said what it counted (Markers pointing at the note; only a hover said so). A note with no Markers now shows nothing there; one with Markers still shows how many. **Made by Claude.** (`sheet/notes.ts`.) Picture: `d1-notes-1366`.
- **The page-number hint sat in the wrong section.** "Type { in a note, or press Insert page, to pick a page…" sat under EDC notes library, which has nothing to do with page numbers. It now sits under Page numbers in notes, above Make page numbers live. **Made by Claude.** (`notes-live-pane.ts`, `notes-library-pane.ts`.) Pictures: `d1-notes-1366`, `d4-phone-notes-390`.
- **Markups' filter box had no search glyph** and its own border rules, unlike the Stencil's, the library's new one and Rayon's. It is now the same box: the glyph, the clear button, the blue edge on focus. Its words are unchanged. A cut text in a row ("Pole camera…") now shows whole on hover. (`sheet/markups-panel.ts`, `styles/sheets-history.css`.) Pictures: `d2-markups-b02-1366`, `d3-markups-filter-1366`.

### Looked at and working

- **Schedules**: one card per schedule with its count ("23 cameras", "Card readers · 7 doors"), the template-card look the design system names (`d1-schedules-1366`, `d4-phone-schedules-390`).
- **Links**: the job's totals and "No problems" with what it checked (`d1-links-1366`, `d4-phone-links-390`).
- **History**: Undo and Redo in the head, "0 steps to undo", the Opened row with its time (`d1-history-1366`).
- **Keyboard shortcuts**: two columns, every row's keys on the right, nothing cut at 1366 x 768 (`d5-shortcuts-1366`).
- **Phone 390 x 844**: Notes, Schedules and Links in the Layers drawer's tabs fit with no sideways scroll.

### Found, not fixed

- **On a phone, a note's number sits a few pixels under its first line** when the note starts with a page chip ("3" beside "See Riser · C01"). Phone width only has to not break, so I note it only.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4135 passed, 3 skipped, 0 failed. Round 26's three known failures (workflow-ux, detail-sheets-generated, ui-audit-19) pass now. New: `test/ui-audit-27.test.ts` (the Search field's place, filter by code and name, the no-match words, the moved Notes hint).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.83 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Title block Expand at 390 px** is still too small to read, as Isaiah asked; noted only.
3. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.
4. **The Typicals panel on a phone** has no way in; noted only, since phone width only has to not break.
5. **A note's number on a phone** sits a little low beside a page chip; noted only.
