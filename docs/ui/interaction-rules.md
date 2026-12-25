# How Plot should behave: rules from AutoCAD, Visio, Excel and the open source tools

Written Oct 20, 2026, from the Plot repo (branch `claude/gallant-brahmagupta-12ilw6`) and the research already in it. No code was changed.

## Where the tool list came from

The open source list Isaiah asked for lives in the repo at `docs/research/oss-building-blocks.md` (checked Sep 25-29). It names, per area:

- **Floor plan / viewports:** QCAD Pro (layouts + viewports), LibreCAD (snap order only; it has no paper space), AutoCAD as the reference.
- **Visio-like drawing:** diagrams.net / draw.io, maxGraph (draw.io's engine), JointJS; tldraw ruled out.
- **Excel-like tables:** Jspreadsheet CE (already Plot's grid), Univer, FortuneSheet, Handsontable, SheetJS, Papa Parse.
- **Walls and openings:** react-planner, polygon-clipping, polylabel, draw.io floorplan stencils.
- **Survey** (Isaiah's own app) as the model for zoom, pan and marquee feel: `docs/research/survey-interaction-model.md`, `survey-zoom-select-callout.md`, `survey-draw-and-scroll.md`.

Deeper notes in the same folder: `autocad-zoom-select-draw.md` (Autodesk Help links), `visio-draw-tools.md` (Microsoft support links), `docs/ui/viewports/DESIGN.md`.

**How to read the sources below.** "[repo: file]" means the rule is already written up with its own primary links in that repo file. "[Autodesk]" / "[Microsoft]" links are official help pages. Rules marked **(check)** come from common knowledge of the app and were not re-checked against a help page in this pass; someone should confirm them before building.

## Recommendation on wall layouts and typicals

Isaiah guessed Visio for both. That holds up, with one change:

- **Wall layouts → Visio.** A wall layout is boxes (racks, panels, backboards) placed on a wall face and dragged around, with labels inside. That is Visio's model: click a shape to pick it, drag it, type into it, snap to a grid and to other shapes. Schneider's own wall field sheets are drawn this way [repo: docs/reference/schneider/study/wall-fields-and-racks.md].
- **Typicals → Visio, but with draw.io's connector rules.** A typical is parts joined by wires that must stay joined when a part moves. Visio does this with glued connectors [Microsoft: https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a]. draw.io (open source, Apache-2.0) does the same, and its code is readable, so it is the better source for exact edge and waypoint behavior. Plot already took draw.io's waypoint grips [repo: survey-interaction-model.md].
- Both are generated pages today, so the first rule for both is the one from `docs/ui/ux-architecture/README.md` "Hit map": **one double-click on a generated item opens that item**, never "first enter the viewport, then double-click again".

---

## 1. Floor plan → AutoCAD (layouts and viewports)

| Question | Rule | Source |
|---|---|---|
| What does one click select, outside the viewport (paper space)? | Only paper things: the title block items, notes, and the **viewport itself** (its border). Model objects seen through the viewport (devices, walls, routes, tags) cannot be picked from paper space. | [Autodesk, About Panning and Zooming: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm]; QCAD layouts work the same [https://www.qcad.org/en/tutorial-working-with-layout-blocks-and-viewports]; [repo: autocad-zoom-select-draw.md §"How AutoCAD words map"] |
| When do you double-click? | Double-click **inside** a viewport to work the model through it (MSPACE). Double-click **outside** any viewport to go back to paper (PSPACE). Nothing else needs a double-click to "get in". | Same Autodesk page; [repo: viewports/DESIGN.md table] |
| What does one click select inside the viewport? | The object under the cursor. A plain click or drag starts a new set, Shift adds, Alt takes away (Survey, KAL-989). Drag left to right = window (fully inside, blue), right to left = crossing (touching, green). | [Autodesk SELECT / About Selecting Multiple Objects, URLs in repo: autocad-zoom-select-draw.md §2] |
| What moves when you select? | **Nothing moves.** Picking shows grips and a highlight on the object; text, leaders and nearby labels stay exactly where they are. Moving a label is a separate grip drag. | **(check)** — standard AutoCAD grip behavior; draw.io and Visio do the same (labels never move on select). Survey: select draws handles only (`SVGAnnotationLayer.jsx`) [repo: survey-zoom-select-callout.md] |
| Does zoom inside the viewport stick? | **Yes.** Zoom and pan done inside a viewport change that viewport's view and stay after you leave. To stop that, you lock the viewport ("Display Locked"); then zoom moves the whole sheet instead. | [Autodesk, About Panning and Zooming, URL above]; [repo: viewports/DESIGN.md: "Display locked stops a pan or zoom from changing the scale"] |
| Wheel and pan | Wheel zooms about the cursor ("the cursor is a magnifying glass"); press and drag the wheel pans. Plot already chose Survey's version (plain wheel/two-finger scroll pans, pinch or Ctrl+wheel zooms), which Isaiah likes. Keep Survey's. | [Autodesk ZOOM, MBUTTONPAN in repo: autocad-zoom-select-draw.md §1]; [repo: survey-interaction-model.md, Survey `PdfjsViewerContainer.jsx` onWheel] |
| How do tags and annotations scale with zoom? | On paper they are a fixed **paper** size (e.g. 3/32" text) whatever the viewport's scale ("annotative" objects). On screen they grow and shrink with zoom like ink on paper. Only **chrome** (grips, selection box, marquee) stays a fixed screen size. | Annotative scaling **(check)**: Autodesk "About Scaling Annotations"; Survey: stroke width is a world size, chrome uses `non-scaling-stroke` and a screen floor on hit pads and arrowheads [repo: survey-draw-and-scroll.md §2.1, lines ~239-300, ~556, ~963] |
| One size for all tags? | Yes. Every tag of one kind prints at one text height set by the drawing standard. Size never depends on the symbol's size. | Schneider type table [repo: docs/design/schneider-guide/README.md]; AutoCAD text styles **(check)** |
| How do labels avoid each other? | In AutoCAD, they do not move by themselves. The drafter places them; automatic moves only happen when the drawing is regenerated, never on hover or select. | **(check)**. Plot's own layout rule (try below, right, above, left) runs at layout time, which fits this [repo: src/sheet/device-tags.ts header] |

## 2. Riser diagrams → Visio

| Question | Rule | Source |
|---|---|---|
| One click | Picks the top shape under the cursor. If it is in a group, the first click picks the **group**; a second click (not a double-click) picks the shape inside. | [Microsoft, Group or ungroup shapes: https://support.microsoft.com/en-us/visio/group-or-ungroup-shapes-in-visio]; subselect click **(check)** |
| Double-click | Edits the shape's **text** in place (or runs the shape's own double-click action, such as opening its properties). It is never needed to "enter" the page. | [Microsoft, Add, edit, move, or rotate text: https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio] |
| Type with a shape picked | Typing replaces the shape's text. | Same Microsoft page |
| Move | Drag a shape; connectors glued to it follow. A label's text block can be dragged off its shape with the text-block tool / yellow control handle and stays tied to it. | [Microsoft, Add connectors, URL above]; text handle **(check)** |
| What cannot move | Nothing is locked by default; a shape is locked only through Protection. Plot's generated riser is closer to a locked drawing: say so on hover ("generated from closets, drag the label only"). | Protection **(check)**; Plot today [repo: ux-architecture/risers.md] |
| Zoom / pan | Ctrl+wheel zooms at the cursor; wheel scrolls up/down; Shift+wheel scrolls sideways; Ctrl+Shift+drag zooms to a box **(check)**. Same as Survey's rule, so keep Survey's. | [Microsoft keyboard shortcuts: https://support.microsoft.com/en-us/accessibility/visio/keyboard-shortcuts-for-visio] |
| Text size with zoom | Text is a page size in points and zooms with the page. No screen-size text. | Visio shape text in points **(check)** |
| Labels overlapping | Visio does not move labels on its own except connector labels and the layout ("Re-Layout Page") command, which runs only when asked. | **(check)**; draw.io: labels move only with their cell or by drag (maxGraph `mxGraphHandler`, `mxVertexHandler`) **(check)** |

## 3. Schedules → Excel (Plot already uses Jspreadsheet CE)

| Question | Rule | Source |
|---|---|---|
| One click | Picks a cell. Drag or Shift+click picks a range; click a column/row header to pick the whole column/row. | Excel basics **(check)**; Jspreadsheet CE does all of this [repo: oss-building-blocks.md §5, ux-architecture/schedules.md "Excel keys, range select, fill handle"] |
| Typing | Typing into a picked cell **replaces** it. F2 or double-click edits **inside** it. | Excel **(check)** |
| Keys | Enter moves down, Tab moves right, arrows move, Esc cancels the edit, Ctrl+Z undoes. | Excel **(check)** |
| Fill, copy, paste | Drag the fill handle to copy down; paste a block from Excel lands cell for cell. | [repo: schedules.md; Papa Parse in oss-building-blocks.md §5] |
| What cannot change | Cells that come from the plan (tag, location) are read-only and look it (grey). Only white cells edit. | Plot's own rule [repo: schedules.md]; Excel's locked cells **(check)** |
| Zoom | Ctrl+wheel zooms the grid; plain wheel scrolls; row heights and text scale together. | Excel **(check)** |
| Schedule on a sheet | Double-click a schedule placed on a sheet opens the grid with that row picked. | [repo: schedules.md "Missing" line 34] |

## 4. Wall layouts → Visio

Same rules as section 2, plus:

| Question | Rule | Source |
|---|---|---|
| One click | Picks a rack, panel or backboard. | Visio, as above |
| Double-click | On a closet column: open its card (already the rule). On a rack: edit its label. | [repo: ux-architecture/wall-layouts.md line 11, 30] |
| Move | Drag along the wall; snaps to the wall's edges and to other shapes. Shapes cannot leave the wall face. | Visio snap and glue to guides **(check)**; react-planner keeps a hole on its wall at a distance along it [repo: oss-building-blocks.md §4] |
| Labels | Inside the shape, fixed point size, never move on select. | As section 2 |

## 5. Typicals → Visio + draw.io connectors

| Question | Rule | Source |
|---|---|---|
| One click | Picks a part or a wire. | Visio / draw.io |
| Double-click | On a detail column of a typicals sheet: open that typical, in one double-click from sheet mode. On a part inside the editor: edit its text. | [repo: ux-architecture/typical-details.md lines 30-31, 42] |
| Move | Drag a part; wires stay glued to its terminals and reroute. Drag a wire's middle to bend it (draw.io waypoints). | [Microsoft connectors URL above]; draw.io `mxEdgeHandler` [repo: survey-interaction-model.md] |
| What cannot move | A terminal stays on its part. A wire cannot be left loose (Plot's circuit checker flags it). | [repo: typical-details.md] |
| Text | Point size on paper, zooms with the page. | As section 2 |

## 6. Fields: what you may type

Full table, sources and the list of every field: repo `docs/ui/field-kinds.md`. Code: `src/shell/field-kinds.ts`, `src/shell/field-guard.ts`.

| Question | Rule | Source |
|---|---|---|
| A wrong key in a number field | It does not go in, and a small tip under the field says what the field takes ("Numbers only"). The field never looks frozen, and never shakes or jumps. | Windows number box (`ES_NUMBER`) [https://devblogs.microsoft.com/oldnewthing/?p=101060]; GOV.UK on silent number boxes [https://technology.blog.gov.uk/2020/02/24/why-the-gov-uk-design-system-team-changed-the-input-type-for-numbers/] |
| Masks | None. The caret never jumps and Plot types nothing for you. | Adam Silver [https://adamsilver.io/blog/the-problem-with-input-masks-and-what-to-do-instead/]; Baymard [https://baymard.com/blog/input-masking-form-field] |
| Paste | Keeps what fits, drops the rest with the same tip. `$`, thousands marks, the field's own unit and outer spaces come off in silence. | Excel takes "$1,234.50" in a number cell; Windows' unchecked paste is a known hole |
| Undo, Tab, Enter | Unchanged. A cleaned paste is one undo step; a refused key is none. | Checked in Chromium, Nov 9 |
| Min, max, empty | Checked when you commit, with a sentence that names the range. Blank means what the placeholder says. | Excel Data Validation stops on commit |
| Formatting | On leaving the field, never while typing. Money: `$1,234.50` at rest, bare number while edited. Dates: 01/02/26. Phones: ten bare digits become 201-555-0100, a typed style is kept. | Excel's cell format against its edit line |
| Old odd values | Load as they are. A field holding one takes any key until the value is good again. | Plot rule |
| A value refused on Enter or Tab | The old value comes back, picked, with the reason in a tip under the field (one short line, two at most; it floats, so no row moves); the next Tab moves on. Never left in the field in red. | WCAG 2.1.2 No Keyboard Trap; repo docs/ui/field-kinds.md |
| Schedule cells | Excel's way: type anything, a bad value is refused on Enter with the reason. A column that holds only a number (Qty, Mount Height, Tap, Data rate, FPS, Motion %, Days) refuses a letter as typed, with the tip; Tap takes the letters of W, watts and V. Port and IP mix numbers and words and keep the Enter rule. | Section 3 |
| New fields | Every `<input>` names a `data-kind`; a test fails without it. No browser number boxes. | `test/field-kinds.test.ts` |

---

## Plot against the rules: gaps, worst first

1. **Viewport zoom snaps back on purpose.** `src/sheet/desk.ts:377-386` clears the viewport camera whenever you leave viewport mode, with the comment "zoom inside Viewport mode is a look-around". `docs/ui/viewports/DESIGN.md:69` says the same. AutoCAD does the opposite: zoom inside a viewport is kept unless the viewport is locked. This is Isaiah's complaint 4 exactly. Fix: keep the zoom when he leaves, save it as the viewport's view (one undo step), and honor the existing **Lock** so a locked view does not change. The printed scale then needs a rule: either the zoom changes what part of the plan shows at a fixed scale (AutoCAD with a set scale), or it changes the scale. Recommend: pan and zoom change the view, the scale picker stays the only way to change the printed scale, as AutoCAD does when the scale is set.
2. **Things can be picked from outside the viewport.** Devices and routes are guarded (`desk.ts:2065`, `pathway-drag.ts:55`: a press on them picks the frame), but `layer-match.ts:151` and the frame pick show the rule is enforced item by item, not as one rule. Isaiah says he can still select things from sheet mode. In AutoCAD, paper space can pick only paper items and the viewport border. Fix: one gate: in sheet mode, any press inside the viewport frame picks the viewport only; hover shows "Double-click to work in the plan". Needs a quick audit of every pick path (shapes, text boxes, dimensions, callouts, tags, zones).
3. **Tags jump when a device is picked.** `src/sheet/device-tags.ts:352-363` moves a picked device's tag out past its selection frame (`PICKED_FRAME_PX = 12`). No reference app moves labels on select. Fix: never move the tag on select; draw the selection frame and grips so they skip over the tag, or draw them on top. If a move is kept, animate it (~120 ms ease), but the research says remove it.
4. **Tags come in two sizes.** `device-tags.ts:327`: a tag with a set print size uses that (`paperTagPx(sizePt)`); a tag without one is sized at 40% of its symbol, 8-11 px (`tagPxFor`). So a big symbol gets a big tag. AutoCAD and Schneider: one text height per tag kind, never tied to the symbol. Fix: every tag uses the standard's point size.
5. **Annotation zoom feel.** Plot zooms tags and text with the paper, which matches AutoCAD and Survey. Isaiah says Survey feels better. Likely causes, from Survey's code: Survey keeps hit targets, grips and arrowheads a fixed screen size (`screenFloor`, `non-scaling-stroke`) and previews zoom with a CSS transform then re-renders sharp after 110 ms [repo: survey-draw-and-scroll.md, survey-zoom-select-callout.md §1]. We need Isaiah to name one annotation that feels wrong (blurry, too small zoomed out, jumps, slow) before fixing; this is a question for him.
6. **Generated pages need two double-clicks.** Typicals and schedule sheets: a double-click lands in the viewport first, so opening the item takes a second one [repo: typical-details.md:31, schedules.md:34]. Visio rule: one double-click opens the thing under the cursor.
7. **Riser: double-click on a closet box opens the viewport, not the closet** [repo: risers.md:35]. Visio rule: double-click acts on the shape.
8. **Riser: no first-click group / second-click member.** Today a click on a riser group picks devices; there is no Visio-style drill-in. Lower priority.
9. **Schedules: two edit styles.** Some schedules edit in the grid, others only export, two are missing from the pane [repo: schedules.md]. Excel rule: every table edits the same way.

## Questions for Isaiah

- Viewport zoom: should zooming inside a view change only what part of the plan shows (scale fixed), or also the printed scale? (Recommend: scale fixed, as AutoCAD with a set scale.)
- Annotation zoom: which annotation feels worse than Survey, and how (blurry, size, jump, lag)?
