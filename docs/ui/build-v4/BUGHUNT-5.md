# Bughunt 5: the new Blocks fold, the closet switch, Renumber Typicals, and real-user flows

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. The built test site (`npm run site:build`, served with `python3 -m http.server`), Chromium at 1440 x 900 through Playwright, one browser at a time, plus `plot` on a throwaway jobs root. I read BUGHUNT-1 to 4 first; nothing below repeats them.

Walked: the Blocks panel's "More cameras" fold (open, fold, arm a hidden camera, search, clear, Enter, fold the group, undo the drops); the closet card's By EDC / By others choice against the Closets pane's Inside words (undo, redo, typed "by others" in lower case, blank Inside); every Closets pane field with Enter and with Tab, counting undo steps; Renumber Typicals in Issue, undo, renumber again; `plot` after renumbering (`device add --typical N14`, `block typical`, undo four times, redo); delete a Typical that Blocks hand out; a second PLT in the Sample School folder, rename it onto the other's name, rename it again, reload with a half-typed Sheet name; a 60-letter tag and tags that differ only by capitals; callout, measure, a Shift line, undo; map background code and every place a map file name can print; phone width (390 px: no sideways scroll).

Tests: `test/bughunt-5.test.ts` (8).

**Count:** 10 findings. Fixed 10 (9 and 10 in a follow-up the same day).

## Fixed

### 1. Every Closets pane edit made two undo steps (Medium)
- Steps: Closets pane, type a room number, Enter. Press Ctrl Z once.
- Was: nothing seemed to happen; a second Ctrl Z undid the edit. Name, Room, Floor, Building and Inside all did it, with Enter or Tab. The closet card's By EDC / By others choice rewrites the Inside words, so this hit that setting too.
- Why: the pane repaints while it saves, which removes the focused field, and the browser sends its own change from inside that repaint. The value was marked as sent only after the save, so the second change saved again.
- Now: the value is marked as sent before the save (put back if Plot refuses it). One edit, one undo step, checked on every Closets field (`src/sheet/closets-bind.ts`).

### 2. `plot` undo stopped after two steps (High, for agents)
- Steps: `plot device add` three times, then `plot undo` three times.
- Was: the third undo said "changed outside this command line since that step (the desk saved it)" with no desk open.
- Why: the file is saved as the edit made it, but read back with its keys in another order, so writing the step before gave other bytes and another revision than that step had recorded.
- Now: a command-line step saves the document as it reads back (`src/agent/session.ts`), so undo and redo walk the whole history.

### 3. `plot --typical N14` failed after Renumber Typicals (Medium)
- Steps: a job with N1 and Verkada CD53 (N14). Renumber Typicals (N14 becomes N2). `plot device add ... --typical N14`.
- Was: "Typical N14 is not in this Project", though the 2026-10-03 ruling says `--typical` reads the library code. `plot block typical` and `block add --typical` failed the same way.
- Now: the job's own code wins (N2), else the library code finds the job's copy (`jobTypicalCode`, `typicalByCode`).

### 4. A Verkada camera dropped on a sample job had no Typical (Medium)
- Steps: `?reset`, search "cd53", click the tile, click the plan.
- Was: "Typical: Same as the Block (none)" and "Give this camera a Typical to see its view". The samples are built without EDC's Block defaults, so every Verkada camera, speaker, strobe and clock Block there gave no Typical.
- Now: the samples' Blocks get EDC's defaults as a New Project's do; the samples' own A1, N1 and W1 stay (`scripts/demo/make-site-jobs.ts`). The dropped CD53 takes N14 and shows its view. A sample already saved in a browser keeps the old Blocks until `?reset`.

### 5. "Fewer cameras" on a folded group after a search (Low)
- Steps: Blocks, type "verkada", press Enter (arms CD43), clear the search.
- Was: the group folded back to six tiles but its button still said "Fewer cameras".
- Also: with a hidden camera armed, the first paint said "More cameras (7)" while six were hidden.
- Now: the button's words follow the fold every time (`syncMore`), and the count is what is hidden (`src/sheet/stencil.ts`).

### 6. Deleting a Typical that Blocks hand out said only "A1 deleted" (Medium)
- Steps: Typicals, A1, Delete, on the Sample School.
- Was: five doors lost their Typical with no word; only Devices pinned to A1 by hand stop the delete.
- Now: "A1 deleted. 5 Devices that took it from their Block have no Typical now. Ctrl Z brings it back." (`typicalDeletedWords`). I kept the one-click delete with undo, as the rest of the app does, rather than add a dialog.

### 7. A tag could differ from another only by capitals (Low)
- Steps: `plot device set ... --tag c-1-01` beside C-1-01 (or the Schedule grid).
- Was: allowed. Find and `plot` treat tags without regard to capitals, so the second one could not be named from the command line, and the set printed both.
- Now: "C-1-01 is already a Device in this Project" (`src/document/schedule.ts`). Changing a Device's own tag to other capitals still works.

### 8. A map picture's file name carried "(Esri)" (Low)
- Read in the code: a map background is placed as "Map, Aerial photo (Esri).jpg", and a set that cannot draw an Underlay prints its file name in the box instead. That would print an Esri credit, against the firm ruling.
- Now: "Map, Aerial photo.jpg" (`mapFileName`). Nothing else prints a map source's name; the "Outline from OpenStreetMap" line stays (ODbL).

## Left, now fixed (follow-up, 2026-10-03)

### 9. A very long tag grows every bubble on its Sheet (Low) - fixed
- Steps: `plot device set ... --tag CAMERA-NORTH-STAIRWELL-LEVEL-ONE-ENTRY-VESTIBULE-EAST-WALL-0001`, Issue.
- Was: every bubble on B01 grew to about 2.6 in, and the long tag's words ran into the ring's line: the fit kept a word off the ring's middle, not its inner edge, so at 6.75 pt the corners crossed the 1.15 pt line.
- Now: a tag set smaller than the Sheet's type keeps clear of the ring's line and its own stroke (`RING_CLEAR_IN` in `src/document/tag-bubble.ts`); the desk and the PDF read the same layout. Round 3's rule stays: short tags keep the Sheet's size and type, a long tag shrinks to the 6.75 pt floor, and only a tag too long even there grows the Sheet's bubble.
- Issue now warns, never stops, on a placed tag over 16 letters, one line a Sheet with a Show me: "CAMERA-NORTH-...-0001 is too long to print well: over 16 letters. It prints in small type, and every bubble on B01 grows to hold it. Use a short tag like C-1-01." (`longTag` in `src/document/issue-checks.ts`). With plain tags it says "It crowds the plan on B01." `plot check` lists it in its notes.

### 10. W,H on a callout or shape clip in the right panel (Low) - fixed
- Was: a callout on a 1/8" plan read "55'-1 1/..." and "21'-6 5/...".
- Now: when either size reads longer than 8 characters, Width and Height each take the full row, the way a Wall's Length and an opening's Width already do; short sizes keep the W,H pair. The field shows the full feet, inches and eighths, as every other length in the panel does (`sizeRows` in `src/shell/selection-panel.ts`, also used for library symbols in `src/sheet/symbol-panel.ts`). At 1440x900 a 56'-10 7/8" by 26'-2 7/8" callout reads whole.

Looked at on the built site at 1440x900 with `scripts/bughunt-5-left-look.mjs` (the long bubble drawn large, the callout's panel, the Issue box) and at 390 px (no sideways scroll). Tests: `test/bughunt-5-left.test.ts` (8).

## Checked and fine
- Closet card By EDC / By others: rewrites the Inside words in one step; undo, redo (Ctrl Shift Z and Ctrl Y); typing "SW (by others)" sets the card to By others; blank Inside reads as EDC's, as ruled.
- Renumber Typicals: A1, A5, A9 become A1, A2, A3; Ctrl Z is held while the Issue box is open (bughunt 3); undo outside puts A5 and A9 back; Issue lists the gap again; renumbering twice works.
- New Project in an existing job folder makes a second PLT; Open lists both; renaming onto the other PLT's name is refused in plain words and keeps the name; a good rename renames the file; reload keeps it; a half-typed Sheet name is dropped on reload with no error.
- Callout with its bend grip, measure (Total 102'-1"), Shift line, three undos clear them.
- Phone width: no sideways scroll. No console or page errors in any step.

## Tests
- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 237 files passed, 3 skipped; 2901 tests passed, 3 skipped. New: `test/bughunt-5.test.ts` (8).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: builds (34 files, 13.01 MB).
