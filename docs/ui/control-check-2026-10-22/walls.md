# Control check, 2026-10-22: wall layouts and Typicals

Area: every wall layout Sheet (G02, G03; G01 is the Enclosure Schedule and has no boxes), a wall layout you draw yourself, every Typical Sheet (L01, L02, O01 to O03, T01), the closet card, the Typicals pane and the terminal editor. Checked on the built test site at 1440 x 900 in headless Chromium, with the rules in `docs/ui/interaction-rules.md` (Visio for both, draw.io for glued wire ends).

How each control was judged: pressed in the browser; time from press to the last change on screen (aim under 100 ms); full paints (`__plotPaints`); console and page errors; and a film of each step (`scripts/flash-film-diff.py`) for any frame that blinks or jumps. Proof walk: `node scripts/check-walls-walk.mjs <base url> <shots dir>` (58 checks, all pass), with the older `visio-wall-walk`, `visio-hand-walk`, `visio-shape-menu-walk`, `visio-tab-walk` and `visio-terminal-walk` still passing.

## Wall layouts Plot draws (G02, G03)

| Control | Where | Result | Note |
|---|---|---|---|
| Click a box (rack, UPS, ACP, lock supply) | G02, G03 | ok | Picks the box, never the Viewport frame; 60 to 150 ms |
| Shift+click, Ctrl+click | G02 | ok | Adds a box, takes it out |
| Drag on empty paper (box select) | G02 | ok | Picks the boxes wholly inside |
| Click empty paper | G02 | ok | Lets go and picks the frame |
| Ctrl+A | G02 | ok | Every box |
| Tab, Shift+Tab | G02, G03 | ok | Box to box, round the end |
| Esc | G02 | ok | Lets go |
| Drag a box | G02 | ok | Drawn moving under the pointer, 2 in grid, stops at the plywood, no jump on drop |
| Shift+drag, Esc mid-drag | G02 | ok | One axis; puts it back |
| Arrows, Shift+arrows | G02 | ok | 2 in; one screen pixel |
| Delete | G02 | ok | Hides the box, one undo step |
| Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z | G02 | ok | 120 to 190 ms |
| F2, Enter, double-click a box | G02 | ok | Opens its row in the closet card |
| Double-click a closet column | G02, G03 | ok | Opens the closet card |
| Right-click a box: Show on plan, Mark by EDC / others, Move back to Plot's place, Closet settings…, Hide | G02 | ok | The box's own menu |
| Shift+F10 or the menu key on a picked box | G02 | fixed | Did nothing; now opens the box's menu under it |
| Right panel with a box that holds a Device picked | G02 | ok | The Device's panel |
| Right panel with a UPS, rack or patch panel picked | G02 | left | Shows the Sheet; see "Needs a decision" |
| Ctrl+wheel zoom, wheel pan | G02 | ok | Survey's glide |

## Closet card

| Control | Where | Result | Note |
|---|---|---|---|
| Wall, Rack, Switches, "Rack, switches, UPS and PDU" | G02 card | ok | One undo step each |
| Use Plot's choice | G02 card | fixed | The keyboard fell to the page when the button went; now it lands on that field |
| Card position while a change adds a row | G02 card | fixed | Slid up 34 px a frame after a tick on By others, a model swap or Hide (filmed 154 to 120 px and back); now it stays and scrolls inside |
| Model per box, By others, Move (in), Hide / Show, Use Plot's | G02 card | ok | |
| Box to add + Add a box, Use Plot's choices for every box | G02 card | ok | |
| Done, Esc, click away | G02 card | ok | Keyboard goes back to the Sheet |

## A wall layout you draw yourself (Add Sheet, "A wall layout you draw yourself")

| Control | Where | Result | Note |
|---|---|---|---|
| Click a box | New G Sheet | ok | Picks it and opens its card |
| Drag, Shift+drag, Esc mid-drag | New G Sheet | ok | Moves under the pointer; rack gear rides with its rack |
| Arrows, Shift+arrows, rack gear Up / Down | New G Sheet | ok | |
| Delete, Ctrl+Z, Ctrl+Y | New G Sheet | ok | 60 to 90 ms |
| Double-click, F2, a typed letter | New G Sheet | ok | Edits the tag where the box sits |
| Enter on a picked box | New G Sheet | fixed | Did nothing; now edits the tag, as F2 does (Plot's Edit text keys) |
| Tab, Shift+Tab | New G Sheet | fixed | Sent the keyboard to the dock; now box to box, card shut |
| Right-click a box | New G Sheet | fixed | Showed the plan's Copy, Cut, Resize everything, none of which acts on a box; now picks it and offers Edit the tag, Mark by others / EDC, Duplicate, Delete |
| Ctrl+D | New G Sheet | fixed | Did nothing; now a copy one grid step down and right (or in the same rack), next tag, picked |
| Shift+F10 or the menu key | New G Sheet | fixed | Opens the box's menu |
| Card: Tag, Furnished by others, Move to, Delete, Done | Box card | ok | |
| Box select, Ctrl+A, Shift+click and Ctrl+click several | New G Sheet | fixed | One box at a time; now a drag on empty paper picks the boxes wholly inside it, Ctrl+A picks all, Shift or Ctrl+click adds or takes out; the card says "N boxes picked" |
| Drag, arrows, Delete, Ctrl+D on several | New G Sheet | fixed | A drag on any picked box moves them all live under the pointer (one undo step, no jump on the drop, Shift holds an axis, Esc puts them back); the arrows nudge them; Delete and Ctrl+D act on all |
| Ctrl+C, Ctrl+X, Ctrl+V; the menu's Cut and Copy | New G Sheet | fixed | Did nothing; now a rack keeps its gear (a cut takes the gear too), copies take the next tags and are picked; pasting again steps one grid on; a cut goes back in its own spot; another wall layout gets them at the same spot |
| Right panel with a box picked | New G Sheet | left | Shows the Sheet; the box's data is in its card; see "Needs a decision" |
| This is the wall for, Name, Floor, In the set | Right panel | ok | |
| Equipment Stencil: Search parts, click a tile, drag a tile, Scale | Left pane | ok | Scale makes a full paint; filmed, nothing blinks |
| Type a part number, its form | Left pane | ok | Clicked 0 to 120 ms after a drop and after a click-to-add, 28 times: it opened each time, and the pane is not rebuilt after a drop. The one "lost" click was the form already open from the Sheet before (it keeps its open state), so the click shut it |

## Typical Sheets (L01, L02, O01 to O03, T01)

| Control | Where | Result | Note |
|---|---|---|---|
| Click a detail | L01 | ok | Picks the detail, not the frame; about 60 ms |
| Tab, Shift+Tab | L01 | fixed | Sent the keyboard to the dock; now detail to detail |
| Enter, F2, double-click | L01, O01 | fixed | Opens it in Typicals. With the pane shut it rebuilt the whole app ("a words paint did not line up"): median 128 to 153 ms. Now the pane opens in place as a rail click does and the paint patches: 43 to 78 ms |
| Esc | L01 | ok | Lets go |
| Right-click: Open in Typicals, Select the N Devices that use it | L01 | ok | |
| Shift+F10 or the menu key | L01 | fixed | Opens the detail's menu |
| Drag on paper, Ctrl+A | L01 | ok | One detail at a time; no command acts on several details |

## Typicals pane (left rail)

| Control | Where | Result | Note |
|---|---|---|---|
| Close panel (X, Alt+0), Esc | Pane | ok | Inner page first, then the pane |
| Tags: Auto, Name, Bubble | Pane | ok | 80 to 110 ms |
| Kind of the new Typical, Add | Pane | ok | 90 ms |
| A Typical's row (9 in the Sample School) | Pane | ok | 30 to 50 ms |
| All Typicals (back) | Typical page | ok | 30 to 40 ms |
| Library: Search, Add / In job (82 rows) | Pane | ok | Sweep 7 pressed each |
| Heights (16 fields) | Pane | ok | |
| Cable Types: code, conductors, application, maker, part number, longest run, Delete, Add | Pane | ok | |
| Family, Number, Close gaps, Title, Subtitle | Typical page | ok | Enter keeps; Esc puts the saved words back |
| Generated, Picture, Other firm, Import picture | Typical page | ok | Patches (no full paint). Median 70 to 119 ms, from 87 to 146 ms; see "What is left" |
| Parts: description, maker, part no., By others, Delete, Add part | Typical page | ok | Median 57 to 68 ms (was 57 to 81 ms) |
| Edit terminals, Change the job's heights | Typical page | ok | |
| Ingress, Egress, Fire alarm, Notes, Default cable, Cable label rule | Typical page | fixed | A note sent with Tab went in twice (two undo steps, 120 ms); now once, 71 ms. A refused Default cable no longer makes the next edit a full paint |
| Default Typical for a Block: give, stop | Typical page | ok | |
| Pinned, Save back to library, Delete | Typical page | ok | |

## Terminal editor (Edit terminals)

| Control | Where | Result | Note |
|---|---|---|---|
| Add terminal, Delete terminal | Editor | fixed | The editor was rebuilt whole on each edit, and its focus trap set up again. Now it changes in place, drawn in the same task as the click: median 129 to 105 ms until the new row is drawn and focused |
| Pin, Name, Kind, Lead; grip drag and Alt+arrows | Editor | ok | |
| Lands on, Delete conductor, cable + color + Add conductor | Editor | ok | |
| Trace its circuit, the trace's X | Editor | ok | |
| Esc with a circuit traced | Editor | fixed | Closed the whole editor; now clears the trace first, the next Esc closes |
| Door Contact / Whole wiring diagram | Editor | ok | |
| Double-click a part in the whole diagram | Editor | ok | Opens that part's terminals (`visio-terminal-walk`) |
| Drag a wire end onto a terminal | Editor | ok | Every terminal shows; lands within 4 px (draw.io's tolerance); off a terminal it slides back; Esc calls it off |
| Drag a terminal along its box | Editor | ok | Its wire end stays glued on it (0 px off) |
| Zoom −, Fit, +; Ctrl+wheel; drag to pan; double-click fits | Editor | ok | |
| Ctrl+Z, Ctrl+Y in the editor | Editor | ok | About 135 ms |
| Use a library part, Save part to library…, Done, X | Editor | ok | |

## Fixed (15)

1. Typical Sheets: Tab and Shift+Tab move the pick from detail to detail (`detail-column-pick.ts`).
2. A wall layout you draw: Tab and Shift+Tab move the pick from box to box; Enter edits the tag (`hand-gear-desk.ts`).
3. A wall layout you draw: a right-click picks the box and opens its own menu (`generated-shape-menu.ts`).
4. A wall layout you draw: Ctrl+D and the menu's Duplicate (`hand-gear-pick.ts`).
5. Shift+F10 or the menu key opens a picked wall box's, detail's or hand box's menu (`generated-shape-menu.ts`, `context-menu-bind.ts`).
6. The closet card no longer slides 34 px when a change adds a row (`closet-card.ts`).
7. After Use Plot's choice or Use Plot's, the keyboard lands on the field it reset (`closet-card.ts`).
8. The terminal editor's Esc clears a trace before it closes (`terminal-editor-events.ts`).
9. A wall layout you draw: several boxes at once, by area drag, Ctrl+A, Shift+click or Ctrl+click; dragged, nudged, deleted and duplicated together (`hand-gear-group.ts`, `hand-gear-pick.ts`, `hand-gear-desk.ts`, reusing `area-select.ts`).
10. A wall layout you draw: Ctrl+C, Ctrl+X, Ctrl+V and the menu's Cut and Copy, on the same Sheet and across wall layouts (`hand-gear-clip.ts`; `context-menu-bind.ts` hands the keys to his boxes before the plan's).
11. Paste and Duplicate shut the box card before the step, so it is not built again for the old pick and faded out a second time.
12. Opening a Typical from its detail with the Typicals pane shut: the pane now opens in place as the rail opens it, so the paint patches instead of rebuilding the app (`typicals-bind.ts`).
13. The Typicals pane changes in place instead of being swapped (`paint-slots.ts`). The field or button he used keeps its node. A refused field no longer forces the next edit into a full paint, and the "node to be removed is no longer a child" errors on the old build are gone.
14. A note committed with Tab is one step, not two (`typicals-bind.ts`).
15. The terminal editor changes in place (`terminal-editor.ts`, with `morphInner` in `paint-slots.ts`). Its dialog and focus trap stay, and Add terminal draws in the same task. The morph compares unchanged SVG natively and reads attributes without copying them, so morphing a detail Sheet costs less.

Before and after (median of 5 to 6 tries, input to the next frame drawn, site build, 1440x900):

| Step | Before | After |
|---|---|---|
| Enter on a detail, pane shut | 128 ms, full paint | 43 ms, patch |
| Double-click a detail, pane shut | 153 ms, full paint | 78 ms, patch |
| Title + Enter | 89 ms | 75 ms |
| Picture | 146 ms | 119 ms |
| Other firm | 94 ms | 70 ms |
| Generated | 87 ms | 81 ms |
| Part maker + Tab | 69 ms | 68 ms |
| By others | 81 ms | 68 ms |
| Ingress + Tab | 120 ms (two steps) | 71 ms |
| Cable label rule + Tab | 97 ms | 59 ms |
| Add terminal, to the new row drawn and focused | 129 ms | 105 ms |

Sources: Microsoft, "Keyboard shortcuts for Visio" (Tab, Shift+Tab, Shift+F10, F2, Ctrl+A, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D, the arrows); Microsoft, "Select shapes on a page" in Visio (area select, Shift or Ctrl+click to add or remove, a drag moves the whole selection, Shift while dragging holds an axis); Plot's own no-jump rule; Plot's pane Esc rule (inner state first, 2861821).

Shared files touched (kept small): `paint-slots.ts` (`typicals-pane` joins the morphed slots; a faster morph; `morphInner`), `context-menu-bind.ts` (Shift+F10 branch; Ctrl+C, Ctrl+X, Ctrl+V go to his boxes first, and the plan's copy says so to the box clipboard), `generated-shape-menu.ts` (the menus for a picked box, detail and hand box), `terminal-editor-events.ts` (Esc). Tests: `test/hand-gear-clip.test.ts`.

## What is left, and why

- **Speed of a Typical's edits (most now under 100 ms).** Picture (about 120 ms) and Add terminal (about 105 ms) are still over 100 ms. What remains is in shared code:
  - the model step lays the set's schedules out again on every Typical edit, 20 to 45 ms (`setSchedulesInStep`, keyed on the whole Typicals list; the door rows' "see L01" depends on how the details page, so it cannot safely skip a Typical edit);
  - the detail Sheet is drawn again;
  - the desk takes the keys back after a click on a pane button, which forces a layout of 25 to 40 ms (`patchPaint` in `main.ts`, left as it is).
- **A click right after a box drop: not a bug.** Rechecked 28 times (0 to 120 ms after a drag drop or a click-to-add): Type a part number opened every time. The earlier "lost" click hit a form that was already open from the Sheet before, so it shut. (The change seen about 0.7 s after each edit in a pane is only the floating scroll bar hiding, `scrollbars.ts`; nothing is drawn again.)
- **Copying his boxes to the plan, or plan Devices to his layout.** The clipboard holds one or the other; Ctrl+V on his layout pastes boxes only after a box copy, and the plan's copy takes Ctrl+V back.

## Needs a decision

- **Right panel for a box without a Device** (a UPS, rack or patch panel on G02, or any box on a layout you draw). It shows the Sheet. Visio's Shape Data window shows the picked shape's data. Plot keeps that data in the closet card (F2 or double-click) and in the hand box's card. Recommend: leave it, since both cards are one key away; say if you want the box's model, maker and By others in the right panel too.
