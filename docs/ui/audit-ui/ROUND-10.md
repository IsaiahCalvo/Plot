# UI and print audit, round 10

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 9's Left list first, then a fresh look at the printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 10").

## How

- **Printed set.** The Sample School seed copied to a throwaway jobs root in the worktree (deleted after) and issued with `plot job issue`: 23 pages on 11x17, rendered with PyMuPDF and compared with the Schneider guide (`docs/design/schneider-guide/`).
- **Desk.** The built test site in Chromium at 1440 x 900 and 390 wide: `scripts/audit-ui-10-look.mjs` (search with two words, Space after a short name, every table from search, the Fill list and its toast, the notes page picker, the page tabs and the mode strip). 22 checks pass; no console errors; no sideways scroll at 390.
- **Pictures** (`round-10/`): `d*` are desk shots, `p*` are print shots.

## Round 9's Left list

| # | Round 9 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Space in search runs the top match, so "move plan" cannot be typed. | **Fixed.** Space runs an action only when the field holds exactly its short name (its key "L", or its AutoCAD name "RO", "DIM"); any other Space types a space. Search also matches word by word: "cable sched", "zoom to sel". **Made by Claude.** | `shell/command-line.ts` (key handling only), `shell/command-registry.ts` (`exactShortName`, the word-by-word match) | `d01-search-move-plan.png` |
| 2 | Move plan cannot be found in search. | **Fixed,** and every other canvas menu row with it: Copy to clipboard, Cut, Paste, Paste in place, Duplicate, Edit text, Select same kind / Layer, the four Arrange rows, Hide and Lock of a Layer, Move to Layer…, Show all Layers, Unlock all Layers, Resize everything by ratio…, Move plan, Lock / Unlock plan, Zoom to selection, Resize this Block…, Put tag back. Search runs the menu's own row, so a greyed row is greyed in both. Already in search: the Transform tools, Group, Ungroup, Delete, Select all, Move to Sheet, Renumber. Left in the menu only: Delete point, Add point, Straighten (they need the spot you clicked). **Made by Claude.** | `sheet/menu-commands.ts` (new), `main.ts` | `d02-move-plan-from-search.png` |
| 3 | Concrete and Sand previews look blank. | **Fixed.** Dots draw on a heavier pen in the tile, and a pattern drawn at a building's size gets drawn smaller in its tile until it has enough ink. The sheet and the PDF do not change. **Made by Claude.** | `shell/fill-type-menu.ts` (`hatchPreviewSvg`), `styles/fill-style.css` | `d04-fill-list.png` |
| 4 | The fill toast says "Hatch changed". | **Fixed.** "Fill: Brick hatch", "Fill: Solid light gray", "Fill: None", "Outline: red". **Made by Claude.** | `shell/fill-style-bind.ts` (`describeStyleEdit`) | `d05-fill-toast-brick.png` |
| 5 | G05 holds five Cable Schedule rows. | **Note only**, as before. | | `p00-set-contact.png` |

## Fixed: the fresh look

| What was wrong | Now | Where |
|---|---|---|
| **Dead controls in search:** Camera, Door and Patching Schedule clicked a card that exists only while the Schedules panel is open, so with the panel shut they sat greyed and did nothing. The other ten tables were not in search at all. | Every table opens from search, panel open or not (`d03`). | `main.ts` (one command per table), `shell/command-registry.ts` |
| The page card said "It counts in Sheet N of M …", which reads like a blank left unfilled. | "It is in the page count and the Drawing List, and Issue prints it." | `shell/page-card.ts` |

## The newest landings

| What | Verdict | Picture |
|---|---|---|
| Notes page picker and live page numbers (slice 15 leftovers) | **Good.** "{" opens "Insert a page" in groups (Front, Riser, Typicals …) with each page's number; typing filters; Enter puts `{sheet:riser}` in; a toast says "Note 4 now points at the riser. It prints C01."; the paper shows "See C01". The picker stays inside the window. One thing is left (below): the note field shows the raw token. | `d06-notes-pane.png`, `d07-notes-picker.png`, `d08-notes-picked.png` |
| Termination Schedule table, panel letters, Patching print columns, Excel print order | **Good.** `plot schedule show <job> termination` lists each door with its board letter, board, port, Typical, cables and lock output. `schedule set … --col Port --value "Reader 1"` moves Exterior door 1 onto Reader 1 and swaps the Corridor door to Reader 2; a port the board lacks is refused in plain words ("Board C is an MR52. It has Reader 1 and Reader 2."). Patching takes `schedule columns … --print`, and `--sort "Switch port"` prints in port order (`p04`). Two things are left (Left 2, 7). | `p02-h02-terminations.png`, `p04-d01-patching-columns.png`, `p05-h02-after-swap.png` |
| Slice 20 agent playbook docs | **Not on origin** when this round closed. The agent doc lines that did land (Termination, Patching columns) were tried as written and work. | |
| Tab card fit, all-blue mode strip, seam-free strips | **Good, after three fixes made here** (below): the card grows to the right panel, a short job's card makes room for the strip's whole line, and the search row's divider fades out with its height instead of popping. | `../tab-card-fit/w-*.png`, `../tab-card-fit/smooth-*.png` |

## Fixed: the tab card and the strips

Asked for during the round (Isaiah and the coordinator, 2026-10-06). Rulings in `typicals-decisions.md`, "The tab card's width and the strips' motion".

| What was wrong | Now | Where | Check |
|---|---|---|---|
| The tab card stopped 200 px short (x 968 on the Sample School, panel at 1176), so tabs scrolled beside empty room. | It stays anchored left and grows to 12 px short of the right panel, the folded panel's header (under 1280) or the pane's edge in split view; then the tabs scroll. A short job keeps a short card (Demo Office: 471). | `styles/chrome.css` (`--tabs-room`) | `scripts/tab-card-width-look.mjs`: Sample School, Two-Story and Demo Office at 1440 x 900, Layers open, split view, the panel folded at 1200 |
| On a short job the strip's line was cut ("Zoom here o…"). | While a strip is open the card is at least the strip's whole line and Done wide, never past that room. Viewport, Move plan and Title block read whole on all three jobs. | `shell/mode-strip-motion.ts` (`--strip-need`, `--tabs-rest`), `styles/edit-mode.css` | same look |
| The width jumped when the strip came and went, and the search row's divider rode the shape's top edge, then popped away. | The width moves with the strip's height on the same curve; the divider fades with the row. The tab card and the dock stay one shape each with a fixed radius; the last close frame equals the resting card and dock exactly (0 changed px, both jobs), and so does the first open frame of the card. | `styles/chrome.css` (`divider-fade`), `styles/edit-mode.css` (`tabs-widen`, `tabs-narrow`) | `scripts/tab-card-smooth-look.mjs`: 11 frames each way at 4x |

## Print against Schneider

- **Panel layout H02.** Termination Schedule with panel letters A to C, a Power Budget and Typical Terminations: close to Schneider's I-series. But see Left 1.
- **Patching Schedule D01, D02.** Six of eleven columns print empty on the Sample School (Description, Patch-panel port, VLAN, IP, Subnet mask, Gateway, MAC). Rows are in tag order, so on SW-1-01 port 20 comes before port 1 (C-1-16 is port 20, C-1-17 is port 1). The guide groups by closet, then switch, rows in port order, and asks for bold centered headers; these are regular and left. That is the Patching print columns and Excel order helper's ground.
- **Point Schedule I01.** Six doors on one sheet; Lock Type is blank for the five A1 doors while "Unlock on FA" says Yes; Device Power Terminations is empty. The door reads "D-1-06" here and "Corridor door" on H02.

## Dead controls

One set, fixed: the three schedule entries in search (above). Checked and working: Move plan from search and its Done, Space after "l", every table from search, the Fill list, the picker's Enter.

## Left, ranked by how much they cost

1. **H02's Typical Terminations print one input name for both wires of the door contact and the REX:** "Reader 1 IN1" on L3 Red and on L3 Black, "Reader 1 IN2" on L2 White and L2 Green. An installer reads that as both wires on one screw. Name the two sides (IN1 + and IN1 −, or IN1 and GND) as the board prints them. (Panel layout drawing, `document/panel-layout/`.)
2. **The Patching Schedule prints in tag order by default,** so on SW-1-01 port 20 comes before port 1; the guide wants each switch in port order. With `--sort "Switch port"` it is, but the rows with no port (ACP-1-01, SW-1-01) sort first. Its headers are regular and left-aligned where Schneider's are bold and centered.
3. **The note field shows the raw token** `{sheet:riser}`. Show it as a chip that reads "Riser · C01", as Notion and Bluebeam show a link, so he never edits code by hand.
4. **Move plan says the same thing twice:** the strip reads "Drag to move the plan and your unlocked work." and a toast under it reads "Drag the plan, or use the arrow keys. Done when it lines up." Put the arrow keys in the strip and drop the toast.
5. **A widened card leaves its + , Sheet list and split buttons at the end of the tabs,** not at the card's right end, so a short job in a mode shows white space after them (`w-demo-move-plan.png`). Small; Rayon's card never widens.
6. **I01 leaves Lock Type blank for the A1 doors** and names the door D-1-06 where H02 says "Corridor door".
7. **`schedule set … termination` does not say what else moved.** Its reply names "Your changes to pages Plot draws", not "Corridor door moved to Reader 2", so an agent must run `schedule show` again to learn of the swap.
8. **G05 holds five Cable Schedule rows.** A note, as Schneider does the same.

## Tests and checks

`test/ui-audit-10.test.ts`: short names for Space, word-by-word search, every menu row in search and greyed when the menu greys it, the fill toast words, the dots pen on Sand and Concrete. Looks: `audit-ui-10-look.mjs` (22 checks, 1440 and 390), `tab-card-width-look.mjs` (all pass on three jobs), `tab-card-smooth-look.mjs` (end frames 0 px), and the tab-card helper's `tab-card-fit-look.mjs` (all ok). Gates: tsc, full vitest, `npm run test:walk`, `npm run site:build`.
