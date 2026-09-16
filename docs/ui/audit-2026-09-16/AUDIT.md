# Plot adversarial UX audit — 2026-09-16

Written from evidence collected in this folder by a prior session. No app run, no new screenshots.
Sources: `walk-digest.txt`, `measure-titleblock.json`, `measure-shapes-scroll.json`, `measure-walk.json`,
`measure-verify.json`, the `impeccable-detect-*.txt` files, the `desktop-*` / `phone-*` / `tb-*` /
`shape-*` / `scroll-*` / `verify-*` screenshots, and `docs/research/survey-draw-and-scroll.md` §10.
Root causes are cited as `file:line` or `file:function` against the tree at audit time. Nothing under
`src/` was modified.

---

## 1. Verdict

Isaiah is right and the previous audits were measuring the wrong thing. Plot is a correct document
model wearing almost no interface. There is no toolbar — there is one 436×39 px dark pill in the top
left corner holding nine unstyled text labels, and 1,120 px of empty desk beside it
(`desktop-06-sheet-b.png`, `sheet.boxes`). There is no left rail and no right rail; the Stencil and
Layers are absolutely-positioned overlays that cover the paper instead of living beside it
(`styles.css:205-231`, `desktop-15-stencil-open.png`). The desk is the same near-white as the paper,
so nothing on screen says "this rectangle is the work." The title block is worse than ugly: double-
clicking it re-zooms and re-pans the whole desk (0.3698 → 0.3948, `scrollLeft` 279 → 645), hides every
printed value behind `visibility: hidden`, and replaces a 8.6–21.6 pt type hierarchy with a grid of
identical cream input boxes at one flat 0.14 in / 10.08 pt — which at fit zoom renders as **5.3 px of
on-screen text** you cannot read, rotated 90° so you type sideways, positioned up to 0.49 in away from
the text it replaced, and there is no way back out except Esc, which leaves the camera where the edit
moved it. Drawing is a demo, not a tool: no undo, no redo, no move, no resize, no rotate, no endpoint
drag, no keyboard nudge; selecting a line gives you a single 7 px circle at its midpoint and nothing
else (`shape-10-selected-shape-handles.png`); every shape is the same 0.015 in hairline navy with no
fill and no lineweights; the arrowhead is twelve times the line weight and ignores zoom. Scrolling is
raw unstyled Chrome scrollbars whose travel is mostly the 40 vmin of dead padding around the paper
(`styles.css:1864-1869`), with the horizontal bar tucked under the bottom chrome
(`verify-06-real-chrome-desk.png`), no zoom control of any kind anywhere in the UI
(`scroll.zoomControls: hasPercent false, hasFitWord false`), and panning that silently requires a held
Space bar with no hint and no hand tool (`desk.ts:748`). The engine is good. The desk does not exist
yet, and every surface a contractor actually touches — title block, shapes, scroll, chrome — needs to
be designed rather than adjusted.

---

## 2. Findings

Severity: **P0** blocks use · **P1** feels broken · **P2** ugly · **P3** nit.

### 2.1 Title block

| ID | Sev | Area | What is wrong | Evidence | Root cause | What right looks like |
| --- | --- | --- | --- | --- | --- | --- |
| TB-1 | P0 | Title block | You cannot double-click out. Double-click inside the strip is a no-op; double-click on the paper outside the strip is also a no-op. Esc is the only exit and nothing says so. | `dblclickOut.stillEditing {before:true,after:true}`, `dblclickOnPaperOutsideStrip.stillEditing true`, `focusAfterOutsideDblclick "titleBlock"` | `desk.ts:788-794` returns early when `input.focus === "titleBlock"`; paper outside the strip and outside `[data-viewport]` matches no branch | Double-click anywhere off the strip commits and returns to Sheet; a visible Done button in the strip does the same. |
| TB-2 | P0 | Title block | Entering edit re-zooms and re-pans the entire desk. Zoom 0.3698 → 0.3948, `pxPerIn` 35.5 → 37.9, `scrollLeft` 279 → **645** (+366 px), `scrollTop` 336 → 365. The drawing jumps out from under you. | `view.measure` vs `edit.measure`; `tb-01-view-desk-1440.png` vs `tb-03-edit-desk-1440.png` | `desk.ts:651-659` `fit("titleBlock")` calls `fitBox()` on the strip box, reached from `startCamera()` at `desk.ts:686` on every focus change | Editing happens in place at the current camera, or in a proper panel; the paper never moves because you clicked a field. |
| TB-3 | P1 | Title block | Esc returns focus to Sheet but leaves the camera where the title-block fit put it. You are stranded at the wrong zoom and scroll position. | `escape.focus "sheet"`, `escape.cameraZoomBackToSheet 0.3948`, `afterEscape.measure` still `scrollLeft 645`; `tb-08-after-escape.png` | `desk.ts:688-692` — `camera.fitted` is already `true` from `fitBox()`, so the `focus === "sheet"` path falls through to `applyCamera()` and never refits | Leaving a mode restores the camera you had when you entered it. |
| TB-4 | P0 | Title block | Every painted value in the strip is set to `visibility: hidden` on edit and replaced by absolutely-positioned inputs. The printed sheet becomes a web form. | `titleBlock.visibleInEditMode {valuesHidden:"hidden", revTableCellsHidden:"hidden"}`; all ten painted fields go `visible` → `hidden` in `edit.measure`; `tb-02-view-strip-clip.png` vs `tb-04-edit-strip-clip.png` | `styles.css:2307-2318`; inputs built by `title-block.ts:titleBlockEditFields` | Edit in place on the painted text (contenteditable or an input styled to match exactly), so the sheet still looks like the sheet. |
| TB-5 | P0 | Title block | Input text renders at **5.3 px on screen** at desktop fit zoom (5.0 px on phone). It is physically unreadable. | `titleBlock.inputScreenFontPx {cssFontPx:13.44, onScreenFontPx:5.3}` (phone: 5.0) | `styles.css:2546-2557` `.tb-field input { font: 0.14in … }` is a paper-space size scaled by `camera.zoom` ≈ 0.39 | Edit-mode type is sized in screen pixels with an 11 px floor, or edit happens at a zoom where the paper size is legible. |
| TB-6 | P0 | Title block | Type hierarchy collapses to one size. Painted values run 8.6 pt to 21.6 pt across six distinct sizes; every input is a flat 0.14 in (10.08 pt). Drawing Title drops to 47 % of its painted size, Project name to 52 %, while the legal line *grows* to 117 %. | `edit.measure` fields: painted 21.8–54.7 pt-equivalent, inputs all 25.5; `styles.css:2394`, `:2416`, `:2420`, `:2425`, `:2433`, `:2529`, `:2534` vs `:2553` | One shared `font: 0.14in` rule in `styles.css:2553` for all `.tb-field input, .tb-rev-input` | Each input inherits the exact `font` of the value it replaces. |
| TB-7 | P1 | Title block | Fields physically move on the page between view and edit — up to 0.49 in. Strip is rotated −90°, so an x-shift in inches is vertical movement on screen. | `view.measure`/`edit.measure`: REVISION heading y 9.178 → 9.671 in (+0.493); Project name x 33.839 → 33.444 (−0.395); Site x −0.287; Drawing Title x +0.214, y +0.120 | Edit inputs are laid out from hand-tuned constants in `title-block.ts:titleBlockEditFields` (`left:${titles.x + 0.16}in` etc., lines 163-238) that are independent of the painted layout in `titleStripHtml` | One layout table drives both the painted strip and the edit fields. |
| TB-8 | P1 | Title block | Text alignment flips. `Systems Description` and every metadata cell are `center` painted and `start` in the input, so values slide to the left edge of their cell. | `view.measure` `.systems .val` / `.meta-cell .val` `align:"center"` → edit inputs `align:"start"` | `.tb-field input` (`styles.css:2546`) sets no `text-align`; painted rules set `text-align:center` (`styles.css:2537-2538`) | Inputs carry the same `text-align` as the value. |
| TB-9 | P1 | Title block | Long values are clipped in edit but fit in view. `Systems Description` = `ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM` measures 287/287 painted (fits) and 537/290 in the input — 46 % of it is behind an ellipsis while you are editing it. | `longValue.viewOverflow {scrollWidth:287, clientWidth:287}`, `longValue.inputScrollVsClient {scrollWidth:537, clientWidth:290}`; `tb-10-long-systems-edit.png`, `tb-11-long-systems-view.png` | `styles.css:2555-2556` `overflow:hidden; text-overflow:ellipsis` on a single-line input | Multi-line field that wraps the way the painted value wraps, or a field wide enough for the value it holds. |
| TB-10 | P1 | Title block | Inputs are rotated −90° with the strip, so you type sideways into a vertical box 8 px wide and 156 px tall. | `rotation.editTransform "matrix(0, -1, 1, 0, …)"` (identical to view), `titleBlock.inputScreenFontPx.onScreenBox {w:8,h:156}` | `.tb-inner, .title-edit` share the rotated container (`styles.css:2321-2325`); the edit layer is rotated with the paint layer | Edit the title block in an unrotated, upright panel; write the values back into the rotated paint. |
| TB-11 | P1 | Title block | Entering edit mode focuses a `DIV`. No field is focused, so the first thing you must do is hunt for a 5 px target with the mouse. | `edit.focusedElement "DIV"` | No focus call on mode entry; `desk.ts:788-793` only calls `input.onFocus("titleBlock")` | Entering edit focuses and selects the Drawing Title field. |
| TB-12 | P1 | Title block | Tab order skips three editable fields and visits `number` twice. Order is `projectName, site, address, drawingTitle, tb-for-record, number, date, description, by, number` — `systemsDescription`, `companyAddress` and `legalLine` are unreachable by keyboard. | `tabOrder` | DOM order in `title-block.ts:titleBlockEditFields` — `systems` is emitted first but the company block (`:230-238`) and revision inputs (`:219-228`) are appended after the titles, and the disabled metadata inputs break the run | Explicit, complete, single-pass tab order matching reading order. |
| TB-13 | P2 | Title block | Disabled and editable fields are visually identical — same `#fffbe8` fill, same blue border. Only the grey text hints that `Sheet in Set`, `Drawing Number`, `Drawing Size`, `Drawing Scale` are read-only. | `disabledFields`: disabled entries share `bg:"rgb(255, 251, 232)"` with editable ones, differ only in `color` `rgb(84,84,84)` vs `rgb(0,0,0)` | `.tb-field input` (`styles.css:2546`) has no `:disabled` rule | Read-only fields render as plain painted text, not as a filled input. |
| TB-14 | P2 | Title block | Two fields are labelled `Address` and two are labelled `Site`, with no qualifier. Project address vs company address; project site vs `easterndatacomm.com`. | `disabledFields` labels; `tb-03-edit-desk-1440.png` | `COMPANY_FIELDS` labels in `title-block.ts` reuse the project field labels | `Project Address` / `Our Address`, `Project Site` / `Website`. |
| TB-15 | P2 | Title block | No live preview. The painted Drawing Title still reads `Sheet B1` while you type `FIRST FLOOR SECURITY PLAN` — and the painted text is hidden anyway, so you never see the result until you Esc. | `typing.viewTextWhileTyping "Sheet B1"`, `typed.measure.drawingTitleInput.text "FIRST FLOOR SECURITY PLAN"`; `tb-07-typed-drawing-title.png` | Painted layer hidden (`styles.css:2307-2318`) and not re-rendered per keystroke | The painted value updates as you type, because you are typing on it. |
| TB-16 | P2 | Title block | The toast on entering edit mode says `Sheet B1`. It tells you nothing about the mode you just entered. | `edit.toast "Sheet B1"` | `main.ts:1404` and the focus handler at `main.ts:539-540` reuse the sheet-title status string | Either no toast or `Title block · Esc to finish`. |
| TB-17 | P2 | Title block | The edit-mode affordance is a 0.045 in solid orange outline around the whole 2.32 in strip — a colour used nowhere else, at a weight three times the paper's line weight. | `styles.css:2302-2305` `outline: 0.045in solid #c45c26` | same | Mode is shown in a HUD chip and by the fields themselves, not by a heavy paper-space outline. |
| TB-18 | P3 | Title block | The REVISION heading loses 41 % of its height between states (1.141 in → 0.669 in) and the company contact line drops from weight 700 to 400, so the brand block de-emphasises on edit. | `view.measure` vs `edit.measure` for `.tb-rev .revision` and `.tb-brand .contact` | `.tb-rev-label` (`styles.css:2580-2584`) is a different element from the painted `.revision` | One element, one style, two behaviours. |

### 2.2 Shapes and drawing

| ID | Sev | Area | What is wrong | Evidence | Root cause | What right looks like |
| --- | --- | --- | --- | --- | --- | --- |
| SH-1 | P0 | Shapes | No undo and no redo anywhere in the app. Ctrl+Z after a delete does nothing; the shape is gone. | `select.ctrlZ {before:13, after:13}`, `keyboard.Control+z {changed:false}`, `keyboard.Control+y {changed:false}`; `shape-11-after-delete-and-ctrlz.png`; `rg "history\|undo\|redo" src/main.ts` returns nothing | No history stack exists; every action is `applyAction` → `persistOpen` (survey §10.9) | Ctrl+Z / Ctrl+Shift+Z over a capped `PlotDocument` snapshot stack, one entry per gesture. |
| SH-2 | P0 | Shapes | You cannot move, resize, rotate, or drag the endpoint of a drawn shape. Ever. Drawing is one-shot: get it right or delete it. | survey §10.2 — no `moveShape` action exists in `src/document/`; `renderResizeLayer` / `[data-resize-handle]` are Device-only (`select-ui.ts:56`) | No document actions for shape transform | Standard 8-handle box + rotation arm for closed shapes, 2 endpoint handles for line/arrow. |
| SH-3 | P0 | Shapes | Selecting a shape gives one 7 px hollow circle at its midpoint and no other feedback — no bounding box, no endpoint markers, no highlight, no readout. You cannot tell what is selected. | `select.clickOnShape {selectedCount:1, handles:{bend:1, resize:0}}`; `shape-10-selected-shape-handles.png` | `draw-ui.ts:303` emits only `.bend-handle` at `r = max(7, screenFloor(zoom,7))` | Selection reads instantly: highlighted stroke, handle set, and a length/size readout. |
| SH-4 | P1 | Shapes | Lines and arrows are click-click, not drag-out. Drag from A to B commits a line from the *drag origin*, then the tool immediately arms a second line from that point, so a natural drag leaves a stray segment. | `line.dragToDraw {shapesBefore:0, shapesAfter:1}` then `line.afterSecondClick {shapes:1}`; `shape-02-line-after-drag-attempt.png`, `shape-03-line-committed-from-drag-origin.png` | `CLICK_DRAW_TOOLS` in `draw-ui.ts:44`; pointer binding in `desk.ts` (survey §10.1) | Drag-out commits on pointerup; a sub-threshold drag falls back to "first point placed". Both paths coexist. |
| SH-5 | P1 | Shapes | Clicking the same point twice commits a zero-length line and toasts `Drew a Line`. | `line.samePointTwice {before:2, after:3, toast:"Drew a Line"}` | No click-vs-drag threshold and no minimum-length gate on commit (survey §10.1.5-6) | A degenerate gesture produces nothing and says nothing. |
| SH-6 | P1 | Shapes | The arrowhead is twelve times the line weight — 0.18 in head on a 0.015 in line — which is why arrows read as clip-art. | survey §10.3.1; `arrow.headAtFitZoom {lenIn:0.259, widthIn:0.219}` against `arrow.strokeWidthAtZooms {paperWeight:"0.015"}` | `DEFAULT_ARROW_IN = 0.18` (`shapes.ts:30`), used unconditionally at `draw-ui.ts:354` | Head size derives from weight (≈3×) with a screen-px floor, capped at the line's own length. |
| SH-7 | P1 | Shapes | The arrowhead does not change size between fit zoom and 2.5× zoom — identical `points` attribute at 0.3698 and 0.9156 — so it grows relative to the drawing as you zoom out and shrinks as you zoom in. | `arrow.headAtFitZoom.pointsAttr` === `arrow.headZoomedIn.pointsAttr`; `shape-05-arrow-at-fit-zoom.png`, `shape-06-arrow-zoomed-in-head-shrinks.png` | `draw-ui.ts:262` `Math.max(sizeIn * px, screenFloor(zoom, 10))` — the screen floor dominates at every tested zoom | Head is a world quantity with a modest screen floor, so it looks the same relative to the line at any zoom. |
| SH-8 | P1 | Shapes | The head polygon's tip sits exactly on the endpoint and the full-length line is drawn underneath it. Fine for a solid triangle, wrong the moment an open head exists. | survey §10.3.2-3 | `draw-ui.ts:260-265` `arrowHead()` | Head is centred on the endpoint with a body inset, per the Survey frame. |
| SH-9 | P1 | Shapes | Every shape is the same 0.015 in hairline in the same navy `#16324f`. No lineweights, no colours, no fill, no dash control in the UI. A shop drawing needs at least three weights. | `arrow.strokeWidthAtZooms {paperWeight:"0.015"}`; `shape-09-all-shapes-drawn.png` shows nine shapes at one indistinguishable weight | `DEFAULT_WEIGHT_IN = 0.015`; `StrokeStyle` has no `fill`/`opacity` and closed shapes render `fill="none"` unconditionally (survey §10.5.1) | A weight/colour/fill control in the Draw rail, with sensible shop-drawing presets. |
| SH-10 | P1 | Shapes | `Erase` and `Trim` are different tools that show the same hint. Picking Trim in the shape run printed `Erase · Click deletes a Shape or Device · Swipe carves Pen only`, and clicking then *erased* the shape (13 → 12, toast `Erased`). | `trim.hint` in `measure-shapes-scroll.json` equals `erase.hint`; `trim.clickOnShape {toast:"Erased"}`; `shape-13-after-trim-click.png` | Hint dispatch does not distinguish the two tools; `main.ts` hint selection falls back to the erase string | Each tool owns its own hint and its own behaviour. |
| SH-11 | P1 | Shapes | Trim's failure message is CAD jargon with no recovery path: `Trim needs another Shape as a cutting edge`. On the phone run the same click said `Trim · click the part to throw away` and nothing happened. | `trim.clickResult` desktop `{before:1, after:1, toast:"Trim needs another Shape as a cutting edge"}` vs phone `{before:0, after:0, toast:"Trim · click the part to throw away"}` | `trim.ts:trimShapeOn` returns no-change; messaging in `main.ts` | Trim greys out until a valid cutting edge exists, and says what to draw first. |
| SH-12 | P1 | Shapes | Erase swipe across a vector shape reports success and changes nothing. `Carved Pen` toast, shape count 13 → 13. | `erase.swipeAcrossVector {before:13, after:13, toast:"Carved Pen"}`; `shape-12-after-erase-swipe.png` | `partialEraseOn` is pen/freehand-only; eligibility is implicit, not named (survey §10.6.2) | Swipe over an ineligible shape either whole-deletes it or says nothing. |
| SH-13 | P1 | Shapes | Shapes drawn in the lower ~10 % of the Viewport are permanently hidden behind the `.viewport-tools` bar. The polyline and polygon in the shape run are clipped mid-figure. | `shape-09-all-shapes-drawn.png` (figures cut at the white bar); `.viewport-tools` box `{x:7,y:813,w:1426,h:48}` over `.paper` `{y:24,h:852}` in `sheet.boxes` | `.viewport-tools` is `position:absolute; bottom:2.45rem` over the desk (`styles.css:2100-2116`) | Chrome occupies its own band; the paper is never underneath it. |
| SH-14 | P1 | Shapes | No keyboard nudge for shapes. Arrow keys scroll the desk instead (scrollLeft 359 → 399). | `keyboard.ArrowRight {changed:true, scrollL: 359 → 399}` with `shapes:0` unchanged; survey §10.2 "arrow keys nudge the Underlay only" | `nudgeUnderlay` is the only arrow-key consumer | Arrow = 1/16 in, Shift+arrow = 1/4 in, Ctrl+arrow = 1/64 in on the selection. |
| SH-15 | P2 | Shapes | Shift 15° snap only engages near existing geometry. Away from geometry the measured angle was 0°; near geometry it snapped to 15°. The constraint behaves like a snap. | `shift.awayFromGeometry {deg:0}` vs `shift.nearExistingGeometry {deg:15}`, `shift.snapAperturePaperInches {apertureIn:0.451}`; `shape-07-shift-15-two-cases.png` | `resolveDrawPoint` in `draw-ui.ts` composes snap *then* `constrainSegmentTo15`, so a snapped point wins over the angle lock | Shift is a hard angle lock everywhere, independent of snap candidates. |
| SH-16 | P2 | Shapes | The revision cloud is a uniform zigzag, not scalloped arcs. It reads as a torn stamp rather than a cloud. | `shape-09-all-shapes-drawn.png` (right-hand figure) | Cloud geometry in `shapes.ts` emits a sawtooth polyline | Arc scallops sized to the box, the way every other CAD tool draws them. |
| SH-17 | P2 | Shapes | Freehand previews as a polyline during the drag and only becomes a curve on commit, so the ink you see is not the ink you get. | `draw.freehand {previewDuringDragWasPolyline:true}` | Preview builds a synthetic draft `Shape` rather than calling the commit geometry (survey §10.1.7) | Preview calls the same geometry function the commit uses. |
| SH-18 | P2 | Shapes | Callout requires a modal dialog to type its text, then a second click to place it; the tool itself refuses to commit (`shapes 12 → 12`, toast `Callout · tip, then box · not a Note`). | `draw.callout {shapes:"12 -> 12", drew:false}`, `callout.textPrompt`; `desktop-23-callout-text-prompt.png` | Callout text is collected in a dialog in `main.ts` rather than inline | Draw the leader, then type in place. |
| SH-19 | P2 | Shapes | The Draw menu is a 224×521 px single-column list of twelve equal text buttons with no grouping, no icons, and no keyboard shortcuts shown. | `drawMenu.layout {box:{w:224,h:521}, gridCols:"204.406px", buttons:[12]}`; `shape-14-draw-popover.png` | `renderDeskHudHtml` / draw menu markup in `chrome-ui.ts:231` | A persistent icon rail with grouped tools and visible shortcuts. |
| SH-20 | P2 | Shapes | A picked tool stays armed after commit (correct) but nothing on the paper says so — no armed cursor over the Viewport, no crosshair. The only signal is a pressed 47 px text button in the corner pill. | `stencil.armedFeedback {armedMarkPresent:false, cursorOverViewport:"auto"}`; `shape-01-viewport-mode.png` | No cursor rule for the armed state on `[data-viewport]` | Armed tool changes the cursor and shows a live preview anchor. |
| SH-21 | P2 | Shapes | Tool hints are full sentences in an 11.52 px low-contrast string at the bottom-left of the desk, e.g. `Line · Click two points · Shift locks 15° · Esc cancels`. They read as instructions for a first-time user, every time. | `line.hintOnPick`, `a11y.contrast.hint {color:"rgb(184,174,162)", fontPx:"11.52px"}` | `.desk-hint` (`styles.css:2586-2592`) | Short status text near the cursor, or nothing once the tool is understood. |
| SH-22 | P2 | Shapes | Delete on a shapes-only selection works but is inconsistent with the Device path, which opens a resequence dialog. Same key, two very different consequences. | `select.deleteKey {before:14, after:13, dialog:0, toast:"Deleted the pick"}`; survey §10.2.10 | `promptDeleteSelection()` gating in `main.ts` | Gate the dialog on selection kind and say which it will be before you press. |
| SH-23 | P2 | Shapes | No eraser cursor ring. Erase is invisible until something disappears. | `erase.hint`; survey §10.6.3 | `ERASE_RADIUS_IN` is fixed and unvisualised | A live ring at `ERASE_RADIUS_IN * px`, with an adjustable radius. |
| SH-24 | P3 | Shapes | A thick rectangle's preview and commit differ because `shapeBox` pads by the half-weight but the preview does not inset. | survey §10.5.3 | `paintDrawOverlay` vs `applyAction` geometry | One documented stroke convention, used by both. |
| SH-25 | P3 | Shapes | Circle's hint asks you to "Pick a construction" before the tool will work — a mode inside a mode, with no visible construction picker in the pill. | `draw.circle.hint "Circle · Pick a construction, then click in the Viewport"` | Circle construction state in `draw-ui.ts` | Default to centre-radius; expose the alternatives as a modifier or a sub-control you can see. |

### 2.3 Scroll, zoom, pan

| ID | Sev | Area | What is wrong | Evidence | Root cause | What right looks like |
| --- | --- | --- | --- | --- | --- | --- |
| SC-1 | P0 | Scroll | There is **no zoom control anywhere in the UI**. No percentage, no `Fit`, no `+`/`−`. Zoom exists only as Ctrl+wheel and Ctrl+0, neither of which is discoverable. | `scroll.zoomControls {hasPercent:false, hasFitWord:false}` and its full button list — none is a zoom control; `scroll.ctrlWheelZoom {z0:0.3698, z1:0.4142}`, `scroll.ctrl0Refit 0.3698`; `scroll-01-after-ctrl-wheel-zoom.png` | No zoom UI is emitted by `chrome-ui.ts`; zoom lives only in the wheel handler at `desk.ts:735` | A zoom group in the chrome: `−  38%  +  Fit  1:1`, always visible. |
| SC-2 | P1 | Scroll | The scrollbars are raw browser scrollbars, unstyled, 15 px, sitting at the window edge over a near-black desk. There is no scrollbar CSS anywhere in `src/`. | `realChrome.deskScrollbarGutter {gutterX:15, gutterY:15}`; `verify-06-real-chrome-desk.png`; `rg "::-webkit-scrollbar\|scrollbar-" src/` returns nothing; survey §10.8 | `.desk { overflow: auto }` at `styles.css:1830-1840` with no scrollbar styling | Custom overlay bars scoped to `.desk` — 12 px rail, 36 px minimum thumb, fade after use (survey §10.8.2-4). |
| SC-3 | P1 | Scroll | Most of the scroll travel is dead space. Hidden content is symmetric and equal on both sides — `hiddenLeft 279` / `hiddenRight 279`, `hiddenTop 336` / `hiddenBottom 336` — so dragging the bar moves you through empty desk, not toward anything. | `scroll.deskChrome`; `scroll.paperVsDesk` shows `clippedLeft/Right/Top/Bottom` all 0 — the paper is fully visible and you can still scroll 558 px horizontally | `.desk-space { padding: 40vmin }` (`styles.css:1864-1869`) — 360 px of padding per side at 900 px tall | Padding sized to a working margin (one or two inches of paper), not 40 % of the viewport. |
| SC-4 | P1 | Scroll | The horizontal scrollbar is partly occluded by the `.viewport-tools` bar and the sheet tabs, both of which are absolutely positioned over the bottom of the desk. | `verify-06-real-chrome-desk.png`; `.viewport-tools {y:813,h:48}` and `.sheet-tabs {y:867,h:27}` vs desk `ch:900` in `sheet.boxes` | `styles.css:2100-2105` (`z-index:22`), `.sheet-tabs` (`styles.css:1981`) | Scroll rails own an inset band nothing else draws into. |
| SC-5 | P1 | Scroll | Panning silently requires a held Space bar. Mouse drag on empty desk does nothing, there is no hand tool, and no hint says Space. | `scroll.leftDragNoSpace {before:298, after:298}`, `scroll.panRequiresSpace {cursorDefault:"auto", hintText:""}` | `desk.ts:748` `const allow = spaceHeld \|\| pointerType === "touch" \|\| "pen"` | Middle-drag and Space-drag both pan, a Hand tool exists in the chrome, and the cursor changes to a grab hand. |
| SC-6 | P1 | Scroll | Plain wheel scrolls vertically only. There is no horizontal wheel or Shift+wheel path, and horizontal is exactly where an Arch D sheet overflows. | `scroll.plainWheel {before:{l:279,t:336}, afterWheel:{l:279,t:672}}` — `scrollLeft` unchanged | Wheel handler at `desk.ts:~700-739` only maps deltaY | Shift+wheel and trackpad horizontal both pan the desk sideways. |
| SC-7 | P1 | Scroll | Arrow keys scroll the desk in 40 px steps horizontally and do nothing vertically. ArrowRight moved `scrollLeft` 359 → 399; ArrowDown changed nothing. | `keyboard.ArrowRight {changed:true}`, `keyboard.ArrowDown {changed:false}` | Arrow handling in `desk.ts` keydown / `nudgeUnderlay` | Arrow keys act on the selection; pan is Space-drag, wheel, or the scrollbars. |
| SC-8 | P1 | Scroll | Resizing the window does not refit the sheet. Narrowing desktop to 893 px left `.paper` at **4401×2934** inside an 893×900 desk — a 5× zoomed fragment — and `.viewport-tools` disappeared entirely (`null`). | `resize.narrow`; `desktop-34-narrowed.png` | `startCamera()` (`desk.ts:672-693`) runs once per focus change; `camera.fitted` stays `true` so the resize path falls through to `applyCamera()` | A `ResizeObserver` on the desk re-fits, or at minimum keeps the same visual scale and centre. |
| SC-9 | P2 | Scroll | Narrowing to 242 px clips the tool pill horizontally with `overflow:hidden` — `sheet-tools` scrollWidth 261 in clientWidth 229 — so tools become unreachable rather than collapsing. | `resize.narrow.boxes[".sheet-tools"] {sw:261, cw:229}` | `.sheet-tools { flex-wrap: nowrap; overflow-x: hidden }` (`styles.css:408-425`) | Overflow collapses into the More menu at every width, or the rail scrolls. |
| SC-10 | P2 | Scroll | `.desk` sets `touch-action: none`, disabling native touch scrolling and pinch. All touch panning goes through the app's pointer handler, and pinch-zoom is not implemented. | `styles.css:1838`; `startPan` allows touch (`desk.ts:748`) but no pinch path exists | same | Pinch-to-zoom and two-finger pan on touch, matching every other drawing app on a tablet. |

### 2.4 Chrome and layout

| ID | Sev | Area | What is wrong | Evidence | Root cause | What right looks like |
| --- | --- | --- | --- | --- | --- | --- |
| CH-1 | P0 | Chrome | There is no top toolbar. There is a 436×39 px dark pill in the top-left holding nine text labels — `Plot Select Draw Notes Layers Stencil B1 File More` — and 1,004 px of unused width beside it. `.topbar` is `null` in every measured state. | `sheet.boxes {".sheet-tools":{x:7,y:6,w:436,h:39}, ".topbar":null}`, `sheet.chromeMap.topbar []`; `desktop-06-sheet-b.png` | `.sheet-tools` is an absolutely-positioned flex pill (`styles.css:408-425`); no toolbar element exists | A full-width toolbar band with grouped, labelled, icon-bearing controls and a right-hand zoom/status group. |
| CH-2 | P0 | Chrome | There is no left stencil rail. The Stencil is a `display:none` absolute overlay that covers the paper when opened — 7 % of the desktop viewport, **56 % on phone** — and does not reserve layout space. | `stencil.layout` desktop `{box:{x:0,y:45,w:208,h:817}, coversViewportPct:7}`, phone `coversViewportPct:56`; `desktop-15-stencil-open.png`, `phone-15-stencil-open.png` | `.stencil { position:absolute; display:none; z-index:28 }` (`styles.css:205-231`) | A persistent left rail that the paper lays out beside, collapsible to icons. |
| CH-3 | P0 | Chrome | There is no right rail. Layers, properties, and the schedule list are all transient popovers. Layers is a 204×333 px floating panel with its own internal scroll over twelve rows. | `layers.palette {box:{x:213,y:49,w:204,h:333}, rows:12, internalScroll:{sh:331,ch:331}}`; `desktop-19-layers.png` | `.layers-panel` is a popover (`styles.css:885`), portaled and clamped by `chrome-ui.ts:clampPopovers` | A persistent right rail: selection properties, layers, sheet metadata. |
| CH-4 | P0 | Chrome | The desk and the paper are near the same value, so there is no figure/ground. The paper edge is barely findable and nothing says "this rectangle is the work." | `desktop-06-sheet-b.png`, `verify-06-real-chrome-desk.png`; `empty.chromeMap.accentColorsUsed` and `sheet.chromeMap.accentColorsUsed` — `rgb(251,250,247)` chrome on the pale desk | `--desk-deep` in `styles.css` against `--sheet` | A distinctly darker desk with a drop shadow and a crisp paper edge. |
| CH-5 | P1 | Chrome | All chrome floats on top of the paper rather than beside it. On desktop the tool pill, toast, bottom strip and tabs overlap the paper's own box; the paper is `{x:81,y:24,w:1278,h:852}` and chrome sits at y 6-45 and y 813-894. | `sheet.boxes`; `desktop-06-sheet-b.png` | `.sheet-tools`, `.viewport-tools`, `.sheet-tabs` are all `position:absolute` over `.desk` | Chrome is laid out in bands; the desk gets the remainder. |
| CH-6 | P1 | Chrome | Phone chrome covers ~18 % of the screen and sits directly on the paper. Tool row y 6-41, viewport-tools y 729-805 (two rows, 76 px), tabs y 811-838 — 151 px of 844 — while the paper starts at y=8. | phone `sheet.boxes`; `phone-06-sheet-b.png` | same absolute positioning; `.viewport-tools { flex-wrap: wrap }` grows to two rows at 390 px | Phone gets a compact top bar and a bottom bar with the paper between them. |
| CH-7 | P1 | Chrome | The bottom strip mixes four unrelated control types in one row: an outlined button (`Place Underlay`), a disabled button (`Calibrate Drawing Scale`), a sentence of prose (`Drop a PDF or image into the Viewport, or choose a file`), and a status chip (`Drawing Scale · None`). On phone the prose truncates to `Drop a PDF or image into the V…`. | `sheet.chromeMap.viewportTools` (4 items, `13.6px`/`16px`/`13.12px`/`12.48px`); `desktop-06-sheet-b.png`, `phone-06-sheet-b.png` | `renderDeskHudHtml` (`chrome-ui.ts:231`) emits the mixed row | Actions in the toolbar, status in a status bar, instructions in an empty state. |
| CH-8 | P1 | Chrome | Every chrome control is text-only with no icon, at 11.2-12 px, and the only selected-state signal is a 14 %-white wash — `Select` pressed is white on `rgba(255,255,255,0.14)`. Pressed and unpressed are nearly indistinguishable at a glance. | `sheet.chromeMap.sheetTools` (all `tag:"button"`, `fontPx:12`, only `pressed:"true"` distinguishes the active tool); `a11y.contrast.tool`; `desktop-06-sheet-b.png` | `.sheet-tools button { font-size:12px }` and `--hud-press` (`styles.css:428-449`) | Icons plus labels and a selected state you can see from across the desk. |
| CH-9 | P1 | Chrome | Nine distinct chrome font sizes on desktop and ten on phone — 11, 11.2, 11.84, 12, 12.16, 12.48, 12.8, 13.12, 13.6, 16 px — with the smallest sitting right on the 11 px legibility floor and no size carrying a consistent meaning. | `sheet.chromeMap.fontSizesUsed` (both viewports) | No type scale; sizes set per rule across `styles.css` | A four-step type scale with an 11 px floor, one size per role. |
| CH-9b | P1 | Chrome | Body text on the pale desk fails AA contrast: 4.2:1 for `#6b7785` on `#f4f7fb`, against a 4.5:1 requirement. | `impeccable-detect-live.txt` `[low-contrast] 4.2:1 (need 4.5:1) — text #6b7785 on #f4f7fb` | Muted-ink token against the light desk background in `styles.css` | Every text/background pair clears 4.5:1, or 3:1 for large text. |
| CH-10 | P1 | Chrome | The toast pill covers the Stencil panel's heading and close control. `Drawing Scale 1" = 6'-2" on B1` renders at the top-left over the open Stencil. | `desktop-15-stencil-open.png`; `.stencil {top: var(--sheet-tools-bottom)}` at `styles.css:205-211` | Toast z-index exceeds `.stencil`'s 28 (`styles.css:211`) | Toasts land in a reserved corner nothing else uses, and never over an open panel. |
| CH-11 | P1 | Chrome | The Stencil gives no armed feedback. After clicking a Block, no armed mark exists and the cursor over the Viewport stays `auto` — you cannot tell whether the tool took. | `stencil.armedFeedback {armedMarkPresent:false, cursorOverViewport:"auto"}` | No armed-state rendering in `stencil.ts` / no cursor rule | Armed Block shows a ghost at the cursor and a pressed state in the rail. |
| CH-12 | P1 | Chrome | The Stencil renders ten separate full-width `Unplaced` buttons, one per Block row, each an empty section header. The earlier audits flagged this at Pass 2, Pass 3 and Pass 4 and it is still here. | `stencil.layout {unplacedButtons:10}`; `desktop-15-stencil-open.png`; `UI-REVIEW-desk-chrome.md:338`, `:546`, `docs/UI-REVIEW-adversarial.md:204` | Per-row `Unplaced` markup in `stencil.ts` | One `Unplaced` well at the bottom of the rail. |
| CH-13 | P1 | Chrome | Every Stencil block prints its name twice — `C  C`, `CR  CR · Doors`, `Switch  SW` — and all ten figures are placeholders, not symbols. | `stencil.layout.blocks`, `figuresArePlaceholders:10`; `desktop-15-stencil-open.png` | Name + series both rendered in `stencil.ts` (`.stencil-name` / `.stencil-series`, `styles.css:294-302`) | One name, one series tag, and the real device symbol. |
| CH-14 | P1 | Chrome | Device symbols are 11×11 px on desktop and **6×6 px on phone**, with a 12 px tag label — the label is twice the size of the thing it labels, and adjacent tags collide. | `devices.labelLegibility` desktop `{deviceBoxPx:{w:11,h:11}, tagFontPx:12}`, phone `{w:6,h:6}`; `verify-06-real-chrome-desk.png` shows `C-2-01` / `C-2-02` labels colliding | Device size is a paper quantity scaled by `camera.zoom`; the tag is a screen-space font | Symbol and tag scale together, with collision avoidance or a leader line. |
| CH-15 | P1 | Chrome | The sheet tabs are 35×24 px at 11.84 px type, tucked under the bottom strip at the very bottom-left corner. The primary way to move between Sheets is the smallest target on screen. | `sheet.chromeMap.sheetTabs`; `sheet.boxes {".sheet-tabs":{x:8,y:867,w:1424,h:27}}` | `.sheet-tabs` (`styles.css:1981`) | A real tab strip at 32 px minimum with the active sheet clearly current. |
| CH-16 | P1 | Chrome | The focus ring is the UA default, `outline: auto 1px rgb(16,16,16)` — a near-black 1 px ring, invisible on the dark chrome where most of the controls live. | `a11y.focusRing {outline:"auto 1px rgb(16,16,16)", boxShadow:"none"}` | No `:focus-visible` rule for chrome buttons in `styles.css` | A 2 px high-contrast focus ring that works on both the dark chrome and the white paper. |
| CH-17 | P2 | Chrome | The Schedules replace the desk entirely: the dock is 1424×808 over a 900 px desk, so the paper is gone while you read a table. | `schedule.cameraLayout {dock:{x:8,y:51,w:1424,h:808}, deskH:900}`; `desktop-24-camera-schedule.png` | `.schedule-dock` (`styles.css:594`) covers the desk | The schedule is a panel or a sheet in the same tab strip, not a takeover. |
| CH-18 | P2 | Chrome | The phone Patching Schedule needs a two-axis hunt — table `scrollWidth` 768 in a 351 px wrap. The earlier audits raised this at Pass 2 (`P1-4`) and it is unchanged. | phone `schedule.patchingLayout {sw:768, cw:351}`; `phone-25-patching-schedule.png`; `UI-REVIEW-desk-chrome.md:514` | Fixed table layout in `patching.ts` rendered into a narrow dock | Column priority + horizontal scroll on the table only, with the tag column pinned. |
| CH-19 | P2 | Chrome | Three type families on the paper: Segoe UI in the Camera Schedule, Arial Narrow in the Patching Schedule, Arial in the title block. | `schedule.cameraLayout.tableFont "Segoe UI…14.08px"`, `schedule.patchingLayout.font "Arial Narrow, Arial"`, `view.measure` fields `family:"Arial"` | Per-surface font declarations across `styles.css` (`:698`, `:1429`, `:2333` per `impeccable-detect-src.txt`) | One paper face, one chrome face. |
| CH-20 | P2 | Chrome | `More` is a grab bag with no organising idea: `Schedules · Erase · Trim · Group · Ungroup · Floor · Duplicate` — two draw tools, two selection ops, a sheet setting and a sheet action in one list. | `B.morePopoverText`; `desktop-21-more-menu.png` | `fitSheetTools` (`chrome-ui.ts:346-450`) moves whatever overflows into the More popover, so contents depend on window width | Tools live with tools, sheet actions live with sheets; `More` holds only genuine overflow. |
| CH-21 | P2 | Chrome | At phone width `Layers` moves into the More popover, so the same control has two different homes depending on window size and there is no stable place to look for it. | `more.contents` on both runs contains only `popover layers-palette`; `phone-21-more-menu.png` | `fitSheetTools` overflow logic (`chrome-ui.ts:376-411`) | Fixed homes for primary controls; only secondary items overflow. |
| CH-22 | P2 | Chrome | The sheet picker duplicates its own label — the picker reads `B1` and the menu reads `B1 · Sheet B1`, and the tab list after reload shows `B1 · Sheet B1`, `B2 · Sheet B1`, `B1`, `B2`, `+`. | `sheet.pickerDuplication 2`, `D.allTabs`; `desktop-27-after-duplicate.png` | `renderSheetPickerHtml` (`chrome-ui.ts:63`) and `renderSheetTabsHtml` (`:122`) both emit the id and the title | One label per sheet, one place to switch. |
| CH-23 | P2 | Chrome | The `Plot` wordmark sits inside the tool pill as a 35×16 px bold `<p>`, taking the highest-value spot in the toolbar for branding the user does not need. | `sheet.chromeMap.sheetTools[0] {label:"Plot", tag:"p", box:{w:35,h:16}, weight:"700"}` — absent on phone | Wordmark markup inside `.sheet-tools` | Wordmark in a title bar or nowhere; the toolbar is for tools. |
| CH-24 | P2 | Chrome | An empty Notes frame renders a bare period. Frame text is `Note: | .` | `notes.frame {text:"Note: | ."}`; `desktop-18-notes-frame.png` | Notes frame body renders a `.` placeholder in the notes markup | Empty state says `No notes yet`, or renders nothing. |
| CH-25 | P2 | Chrome | The Notes popover mixes a real verb with an unexplained one: `Add Note · Place Marker · Puff · Note 1 · Delete Note`. `Puff` is not a word a contractor will guess. | `notes.popoverText` | Notes menu markup in `main.ts` / notes UI | Every menu item is a verb the user already owns. |
| CH-26 | P3 | Chrome | The Underlay file input is rendered but invisible — `display:block`, `opacity:0`, 19.6 px box — so it is a screen-reader target with no visual. | `underlay.inputHidden {display:"block", opacity:"0", box:19.59375}` | `.underlay-file input` (`styles.css:2125-2131`) | Visually-hidden pattern that keeps the label as the only visible control. |
| CH-27 | P3 | Chrome | The Create button changes width by role, not by content: 74 px on desktop, 154 px on phone, from the same label. | `create.dialogBox` `#create` `{w:74}` desktop vs `{w:154}` phone; `desktop-02-create-dialog.png`, `phone-02-create-dialog.png` | Dialog footer layout rules | One button sizing rule; full width on phone is fine if it is intentional and consistent. |
| CH-28 | P3 | Chrome | The Calibrate flow arms with an empty hint string and relies on a floating form with only a `Cancel` — no visible step counter for a two-point operation. | `calibrate.armedUi {formText:"Click the first point on the Underlay | Cancel", hint:""}`; `desktop-11-calibrate-armed.png` … `desktop-13-calibrate-two-points.png` | Calibrate form markup in `main.ts` | `Step 1 of 2` in the form, with the placed point visible. |

### 2.5 State, persistence, and flow

| ID | Sev | Area | What is wrong | Evidence | Root cause | What right looks like |
| --- | --- | --- | --- | --- | --- | --- |
| ST-1 | P1 | State | After reload you land on the wrong sheet. The picker reads `B2` while the paper still shows `Sheet B1`, and the duplicate carried the source's drawing title. | `D.afterReload {sheetPickerLabel:"B2", drawingTitleOnPaper:"Sheet B1"}`, `D.perSheetAfterReload` both sheets titled `Sheet B1`; `verify-04-after-reload.png`, `desktop-30-after-reload.png` | Selected-sheet restore in `persistOpen`/open path; duplicate copies `titleBlock.drawingTitle` verbatim | Reopen restores the sheet you left; a duplicate gets a distinct default title. |
| ST-2 | P1 | State | The walk's reload reported zero surviving shapes and devices. The dedicated verify pass proves the file format is fine — `Reload Proof.plt` is 54,824 bytes with `deviceCount 6`, `shapeMentions 2`, and `D.afterReload` shows 3 devices / 2 shapes in the DOM. So this is a restore-path or sheet-selection bug, not data loss, and it needs a reproduction. | `reload.shapesSurvived 0`, `reload.devicesSurvived 0`, `reopen.result {shapes:0, devices:0}` vs `E.pltOnDisk` and `D.afterReload` | Unresolved — likely the same wrong-sheet restore as ST-1 | Reopen shows the work; if it does not, that is a P0 and should be chased first. |
| ST-3 | P1 | State | Duplicate Sheet behaved differently in two runs. In the walk the dialog was absent (`duplicate.dialog "missing"`) and tabs went to 4 with an empty toast; in the verify pass the dialog was present and produced `B2`. | `duplicate.dialog "missing"`, `duplicate.result {toast:"", tabs:4}` vs `B.duplicateDialogPresent 1`, `B.duplicateDialogText`; `desktop-26-duplicate-dialog.png`, `verify-03-after-duplicate-click.png` | Dialog mount timing in the duplicate handler in `main.ts` | Duplicate always confirms, always toasts, and the new sheet becomes current. |
| ST-4 | P1 | State | The toast doubles as a save log and as mode feedback, so it is always talking. `Saved`, `Sheet B1`, `Select`, `Opened`, `Drew a Line`, `Hid Cameras · C-1-01 unchanged`, `Trim needs another Shape as a cutting edge` all use the same green pill in the same corner. One of them, `B.toastAfterDuplicate`, is just the word `Select`. | `project.toast`, `edit.toast`, `B.toastAfterDuplicate "Select"`, `save.toast`, `layers.hideCameras.toast`, `trim.clickResult.toast` | `setStatus()` is the single channel for save state, mode changes, tool changes and errors (`main.ts:1404` and throughout) | Separate channels: a quiet save indicator, a status bar for mode, toasts only for things that need acknowledging. |
| ST-5 | P2 | State | The Open PLT dialog lists raw folder names with epoch timestamps: `Shapes-Audit-1789569133224 · Shape Test.plt`. | `open.dialog.text`; `desktop-32-open-dialog.png` | `renderOpenPlotsDialogHtml` (`chrome-ui.ts:207`) prints the folder key | Project name, last-opened date, and the folder as secondary text. |
| ST-6 | P2 | State | The Issue dialog shows an `Advanced` affordance with no disclosure state and puts three radio-ish options, a summary sentence and the footer in one 559 px column. | `issue.dialog.text`, `issue.dialog.footer {y:559}`; `desktop-29-issue-dialog.png` | Issue dialog markup in `main.ts` | Progressive disclosure with a visible expanded/collapsed state. |
| ST-7 | P2 | State | The Underlay fills 93 % of the Viewport on both viewports, so the Viewport frame and the paper margin are effectively invisible and you cannot tell the drawing area from the image. | `underlay.fitInViewport {fillsPct:93}` on desktop and phone; `desktop-10-underlay-placed.png` | Underlay fit logic sizes to the Viewport box | Fit with a visible margin, and keep the Viewport frame drawn on top. |
| ST-8 | P3 | State | The Viewport-mode gate is inconsistent by viewport. On desktop a double-click landed on `underlay-host` with `closestViewport:true`; on phone the same gesture reported `closestViewport:false`, and in both cases `document.activeElement` stayed `sheet`. | `viewportGate.dblclickTargetIsViewport` desktop vs phone; `viewportGate.focusAfterDblclick "sheet"`; `desktop-07-after-viewport-dblclick.png` | Hit target differs because the underlay host sits inside `[data-viewport]` on desktop and the phone fill camera changes the stacking | One hit target for "enter Viewport", identical on both. |
| ST-9 | P3 | State | Drawing still works while `document.activeElement` is the desk rather than the Viewport, so the "mode" is advisory. Drawing a line in Sheet focus succeeded and toasted `Drew a Line`. | `viewportGate.drawWorksInFocus {focus:"sheet", toast:"Drew a Line"}` | Draw handlers bind on the viewport element regardless of `state.focus` | Either the mode gates drawing or the mode should not exist. |

### 2.6 Counts

| Cluster | P0 | P1 | P2 | P3 | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Title block | 5 | 7 | 5 | 1 | 18 |
| Shapes and drawing | 3 | 11 | 9 | 2 | 25 |
| Scroll, zoom, pan | 1 | 7 | 2 | 0 | 10 |
| Chrome and layout | 4 | 13 | 9 | 3 | 29 |
| State and flow | 0 | 4 | 3 | 2 | 9 |
| **All** | **13** | **42** | **28** | **8** | **91** |

---

## 3. Title block: exact shift between view and edit

All numbers from `measure-titleblock.json` (`view.measure` vs `edit.measure`), desktop 1440×900.
The strip is rotated −90° (`rotation.innerTransform "matrix(0, -1, 1, 0, -1099.2, -111.359)"`), so an
`x` change in inches is **vertical** movement on screen and a `y` change is horizontal. Font sizes are
reported two ways: the absolute CSS declaration from `src/styles.css`, and the measured on-paper
pt-equivalent, which scales with camera zoom — so compare measured values **within the same state**.

### 3.1 The camera moves before you type a character

| Property | View | Edit | Delta |
| --- | ---: | ---: | ---: |
| Camera zoom | 0.3698 | 0.3948 | +6.8 % |
| `pxPerIn` | 35.5 | 37.9 | +2.4 |
| Desk `scrollLeft` | 279 | 645 | **+366 px** |
| Desk `scrollTop` | 336 | 365 | +29 px |
| Desk `scrollWidth` | 1998 | 2085 | +87 |
| Desk `scrollHeight` | 1572 | 1630 | +58 |
| Zoom after Esc | — | 0.3948 | **not restored** |
| `scrollLeft` after Esc | — | 645 | **not restored** |

### 3.2 Type: six painted sizes collapse to one

| Field | Painted CSS | Edit input CSS | Ratio | Measured painted (edit state) | Measured input |
| --- | ---: | ---: | ---: | ---: | ---: |
| Drawing Title (`.proj-title`) | 21.6 pt / 1.05 | 0.14 in = 10.08 pt | **0.47×** | 54.7 | 25.5 |
| Project name (`.proj-name`) | 19.5 pt / 1.08 | 10.08 pt | 0.52× | 49.4 | 25.5 |
| Systems Description (`.systems .val`) | 19.5 pt | 10.08 pt | 0.52× | 49.4 | 25.5 |
| Address (`.proj-addr`) | 17.2 pt / 1.08 | 10.08 pt | 0.59× | 43.6 | 25.5 |
| Site (`.proj-site`) | 12.9 pt / 1.12 | 10.08 pt | 0.78× | 32.7 | 25.5 |
| Company contact (`.contact`) | 700 9.5 pt / 1.14 | 400 10.08 pt | 1.06× **and weight 700 → 400** | 24.1 | 25.5 |
| Legal line (`.legal`) | 8.6 pt / 1.12 | 10.08 pt | **1.17× (grows)** | 21.8 | 25.5 |
| Micro-label (`.tb-field span`) | — | 0.09 in = 6.48 pt | — | — | 16.4 |
| **Distinct sizes in the strip** | **6** | **1** | — | 21.8–54.7 | 25.5 flat |

On-screen result: `cssFontPx` 13.44 × zoom 0.3948 = **5.3 px of readable text** on desktop,
**5.0 px** on phone (`titleBlock.inputScreenFontPx`).

### 3.3 Box model, colour, and clipping

| Property | View (painted) | Edit (input) |
| --- | --- | --- |
| Visibility of every painted value | `visible` | **`hidden`** (10/10 fields) |
| Line-height | `28.08px` / `30.24px` / `18.576px` / `19.264px` / `24.768px` / `14.44px` / `12.84px` (explicit, 1.05–1.14) | **`normal`** (all fields) |
| Padding, Drawing Title | `12.48px 17.28px` | `1.92px 3.84px` |
| Padding, all other values | `0px` | `1.92px 3.84px` |
| Background | `rgba(0,0,0,0)` | `rgb(255,251,232)` cream |
| Border | `0px none` (Drawing Title: `1px solid #111`) | `1px solid rgb(138,168,196)` blue |
| `text-align`, Systems Description | `center` | `start` |
| `text-align`, metadata cells | `center` | `start` |
| `overflow` / `text-overflow` | `visible` / `clip` | `clip` / `ellipsis` |
| Long Systems Description fit | 287 / 287 — **fits** | 537 / 290 — **46 % clipped** |
| Disabled vs editable | n/a | identical `#fffbe8` fill, differ only by text colour |
| Rotation | `matrix(0,-1,1,0,…)` | **identical** — inputs are rotated too |
| Input on-screen box | n/a | 8 px wide × 156 px tall |

### 3.4 Position: fields move up to 0.49 in on the paper

| Field | View x (in) | Edit x (in) | Δx | View y | Edit y | Δy | View h | Edit h |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| REVISION heading | 33.310 | 33.320 | +0.010 | 9.178 | 9.671 | **+0.493** | 1.141 | **0.669** |
| Project name | 33.839 | 33.444 | **−0.395** | 16.120 | 16.060 | −0.060 | 3.90 | 4.03 |
| Site | 34.171 | 33.884 | **−0.287** | 16.120 | 16.060 | −0.060 | 3.90 | 4.03 |
| Drawing Title | 34.810 | 35.024 | **+0.214** | 15.900 | 16.020 | **+0.120** | 4.34 | 4.11 |
| Company contact † | 34.274 | 34.104 | −0.170 | 1.255 | 0.670 | **−0.585** | 2.64 | 3.81 |
| Legal line | 34.795 | 34.944 | +0.149 | 0.850 | 0.670 | −0.180 | 3.45 | 3.81 |

† The painted `.tb-brand .contact` holds the whole brand block (company name, address and phone) while
the edit state splits it into three inputs; this row pairs it with the `companyAddress` input, so treat
the delta as indicative rather than a strict one-to-one move.
| Systems Description | 33.524 | 33.404 | −0.120 | 20.350 | 20.330 | −0.020 | 2.99 | 3.04 |
| Address | 34.211 | 34.284 | +0.073 | 16.120 | 16.060 | −0.060 | 3.90 | 4.03 |

Root cause of the divergence: `titleStripHtml` (`src/sheet/title-block.ts:59`) paints from one set of
constants; `titleBlockEditFields` (`src/sheet/title-block.ts:153-238`) positions the inputs from a
second, hand-tuned set (`left:${titles.x + 0.16}in;top:0.12in`, `left:${titles.x + 0.12}in;top:${titleY + 0.08}in`,
and so on). Nothing keeps them in agreement. `tb-02-view-strip-clip.png` and
`tb-04-edit-strip-clip.png` are the same strip in both states: in edit the printed grid lines stay put
while the cream boxes land beside them, in a different rhythm, at one flat size.

### 3.5 Exit

| Gesture | Result | Evidence |
| --- | --- | --- |
| Double-click inside the strip | still editing | `dblclickOut.stillEditing {before:true, after:true}` |
| Double-click on the paper outside the strip | still editing, focus stays `titleBlock` | `dblclickOnPaperOutsideStrip.stillEditing true`, `focusAfterOutsideDblclick "titleBlock"` |
| Esc | focus → `sheet`, camera **not** restored | `escape.focus "sheet"`, `escape.cameraZoomBackToSheet 0.3948` |
| Visible Done / Close control | none exists | `tb-03-edit-desk-1440.png` |

---

## 4. Where the 24/24 audits were wrong

The two earlier documents are not sloppy. They are **precise measurements of a different question**,
and the score got read as a verdict on the product.

**1. The rubric only had one real axis: does the page force document scroll.**
`docs/UI-REVIEW-desk-chrome.md` states the test in its second line — "Page scroll to reach tools or
the Sheet is a failure. The desk must stay visible." Every pass then measures `documentElement`
scroll, desk height, paper-in-desk size, and whether chrome boxes intersect. Pass 5's entire evidence
table is four columns: `scroll`, `overflow`, `desk h`, `paper in desk`
(`UI-REVIEW-desk-chrome.md:42-48`). Plot passed that test completely — `html/body/#app/.app` are
`height:100dvh; overflow:hidden`, `window.scrollTo(0,9999)` does nothing
(`UI-REVIEW-desk-chrome.md:38`, `:59`). But "the page does not scroll" is a floor, not a ceiling, and
six pillars were all scored off it.

**2. The six pillars were scored from box geometry, not from use.** `Typography` scored 4 on the
evidence "kbd glyphs stay gone. h2 / h3 stay sentence case. Times and Arial Narrow stay on the paper"
(`UI-REVIEW-desk-chrome.md:25`). Nobody measured a font size against a legibility floor. Five minutes
with `getComputedStyle` would have found the nine chrome sizes in `sheet.chromeMap.fontSizesUsed` and
the 5.3 px title-block inputs. `Visuals` scored 4 on "Desktop paper is 1059×706" — a size, not a
visual judgement. `Spacing` scored 4 on "File y=103 vs tools bottom 99 on phone" — a 4 px
non-intersection.

**3. The audits never used the product's core verbs.** Across five passes in
`UI-REVIEW-desk-chrome.md` and the full walk in `UI-REVIEW-adversarial.md`, the method sections list:
create a project, add a sheet, open File, open Layers, open Stencil, open the Schedules, duplicate,
open Print, force a page scroll. **No pass drew a line. No pass entered title-block edit mode. No pass
pressed Ctrl+Z. No pass selected a shape.** The three things Isaiah complained about first are the
three things the audits never touched. `Experience Design` scored 4 anyway
(`UI-REVIEW-desk-chrome.md:27`).

**4. "Chrome does not intersect the paper" was accepted as a proxy for "chrome is designed."**
`hitsTools false` appears as a pass condition in Pass 5 for both viewports. It is true and it is not
the point: the chrome still consists of one 436 px pill of nine text labels with no toolbar, no rails,
and no zoom control, and Pass 5's own note "File covers paper because that is a popover"
(`UI-REVIEW-desk-chrome.md:73`) waves off exactly the overlay-instead-of-rail architecture that is
finding CH-2 and CH-3 here.

**5. The scope caveat was in the title and got lost in the number.** The file is called
`UI-REVIEW-desk-chrome.md` and Pass 5 says "There is nothing left to build **for desk chrome**"
(`:30`). One line later it says "Next concrete fix list — **Nothing. Stop.**" (`:77`). That is the
failure. A scoped chrome pass produced a stop-work instruction for the whole UI.

**6. Repeat P2s were dismissed rather than closed.** `Unplaced` on every stencil row was raised in
Pass 2 (`:546`), Pass 3 (`:338`) and the adversarial audit (`UI-REVIEW-adversarial.md:204`). Pass 5
declares "Remaining P2 — None that a contractor hits on this desk" (`:73`). It is still shipping
(`stencil.layout.unplacedButtons 10`, `desktop-15-stencil-open.png`).

**7. Headless measurement hid the scrollbars.** Both earlier audits and this evidence folder's main
walk ran headless, where the desk reports `gutterX 0, gutterY 0`
(`scroll.deskChrome`, `F.headlessScrollbarGutter`). Only the deliberate real-Chrome check found the
15 px native gutters (`realChrome.deskScrollbarGutter`, `verify-06-real-chrome-desk.png`). A scrollbar
complaint is invisible to a headless rubric by construction.

**What to change in the method.** Score from a task list, not a box list: place an underlay, calibrate
it, draw six shapes, fix one that came out wrong, rename the sheet in the title block, get back out,
undo, reload, issue. Any pillar the task list cannot exercise does not get a 4. And never publish an
aggregate score from a scoped pass.

---

## 5. Interaction model as it exists today

Complete inventory for builders. Sources: `sheet.chromeMap` and `sheet.boxes` for both viewports in
`measure-walk.json`, `scroll.zoomControls` for the full clickable list, plus the walk digest.

### 5.1 Layout containers

| Element | Desktop 1440×900 | Phone 390×844 | Notes |
| --- | --- | --- | --- |
| `.app` | 1440×900, no scroll | 390×844, no scroll | Page is locked; `scrollWidth == winW`. |
| `.desk` | inset 0, `scrollWidth` 1998 × `scrollHeight` 1572 | 390×844, content 1554×1140 | `overflow:auto`, `touch-action:none`. The only scroller. Native scrollbars, 15 px gutters in real Chrome. |
| `.desk-space` | — | — | 40 vmin padding around the paper; source of most scroll travel. |
| `.paper` | x 81, y 24, 1278×852 (content 3456×2304) | x 8, y 8, 1242×828 | Scaled by `transform: scale(zoom)`. Phone uses `fillZoom`, so the paper is wider than the screen. |
| `[data-viewport]` | x 91, y 34, 1157×832 | x 18, y 18, 1125×809 | The drawing area. |
| `.title-strip` | x 1260, y 44, 82×813 | x 1153, y 27, 80×790 | 2.32 in wide, rotated −90°. Content 223×2198. |
| `.topbar` | **null** | **null** | Does not exist in any state. |
| Fit zoom | 0.3698 | 0.3594 (fill) | No control exposes or changes this. |

### 5.2 Sheet tools — the one chrome pill (`.sheet-tools`)

Desktop: `x 7, y 6, 436×39`, dark glass, `overflow:hidden`, `flex-wrap:nowrap`.
Phone: `x 6, y 6, 379×35`. `Plot` wordmark is dropped at phone width.

| Order | Control | Type | Desktop box | Phone box | What it does |
| ---: | --- | --- | --- | --- | --- |
| 1 | `Plot` | `<p>` 12 px / 700 | 22,18 · 35×16 | *absent* | Wordmark. Not interactive. |
| 2 | `Select` | button, `aria-pressed` | 68,14 · 47×23 | 17,13 · 40×21 | Default tool. Click a shape/device to pick; marquee drag for window/crossing/lasso. |
| 3 | `Draw` | `.tool-menu` → popover | 118,14 · 43×23 | 59,13 · 36×21 | Opens a 224×521 single-column menu: Line, Arrow, Polyline, Polygon, Rectangle, Circle, Arc, Pen, Freehand, Cloud, Text, Callout. |
| 4 | `Notes` | button + popover | 163,14 · 47×23 | 98,13 · 40×21 | `Add Note`, `Place Marker`, `Puff`, the note list (`Note 1`), `Delete Note`. Notes live in Viewport-relative space. |
| 5 | `Layers` | `.tool-menu` → popover | 213,14 · 49×23 | 141,13 · 42×21 | 204×333 palette, 12 rows with internal scroll: Cameras, Doors, Motions, Buttons, ACP, Intercoms, Switches, WAPs, Notes, Markers, Underlay, Shapes. Toggles visibility; `aria-pressed` marks hidden. At phone width this moves into `More`. |
| 6 | `Stencil` | toggle → overlay | 265,14 · 50×23 | 186,13 · 43×21 | Adds `.app.stencil-open`, showing the left overlay (5.4). |
| 7 | Sheet picker (`B1`) | `.tool-menu` → popover | 317,14 · 29×23 | 231,13 · 23×21 | `New Sheet`, building-floor field, the sheet list (`B1 · Sheet B1`), and `Add A/B/C/D`. Label duplicates the tab strip. |
| 8 | `File` | `.tool-menu` → popover | 349,14 · 33×23 | 257,13 · 28×21 | 280×218 popover: project name, a Rename field, `Rename`, `Save`, `Issue`, `Open another`. Prefers right-alignment (`chrome-ui.ts:527`). |
| 9 | `More` | `.tool-menu` → popover | 387,14 · 44×23 | 291,13 · 37×21 | `Schedules` (Camera / Door / Patching), `Erase`, `Trim`, `Group`, `Ungroup`, `Floor`, `Duplicate`. Contents vary with window width via `fitSheetTools`. |

### 5.3 Viewport tools — the bottom strip (`.viewport-tools`)

Desktop: `x 7, y 813, 1426×48`, one row, `z-index:22`, over the paper.
Phone: `x 7, y 729, 376×76`, **two rows**. Disappears entirely (`null`) below ~900 px width.

| Control | Type | Desktop | Phone | What it does |
| --- | --- | --- | --- | --- |
| `Place Underlay` / `Replace Underlay` | `<label>` wrapping a hidden file input | 15,821 · 114×31, 13.6 px | 15,737 · 114×31 | Chooses a PDF or image for the Viewport. Drop onto the Viewport also works. |
| `Calibrate Drawing Scale` | button, **disabled until an underlay exists** | 138,818 · 193×37, 16 px | 138,734 · 193×37 | Two-point flow: floating form `Click the first point on the Underlay | Cancel`, crosshair cursor, then a length field (placeholder `20' or 10'-6"`). Result: a chip such as `1" = 6'-2"`. |
| Instruction prose | `<p>` 13.12 px | 340,828 · 320×17 | 15,780 · 192×17, truncated to `Drop a PDF or image into the V…` | Static text. |
| `Drawing Scale · None` / `1" = 6'-2"` | status chip 12.48 px | 669,825 · 137×22 | 216,777 · 137×22 | Current scale. Also shows the underlay filename once placed (`woodland-l1.png`). |

### 5.4 Stencil overlay (`.stencil`)

Desktop: `x 0, y 45, 208×817`, `z-index:28`, covers 7 % of the viewport and the left of the paper, and
overlaps `.viewport-tools`. Phone: `x 0, y 41, 216×765`, covers **56 %**. Internal scroll 1221 in 817.

- Intro copy: `Drag a Block onto the Viewport. Plan label is only the Device name.`
- Ten blocks in categories with `IP` / `Not IP` pills: `C` (Cameras), `CR`, `D`, `DC` (Doors),
  `MD` (Motions), `PB` (Buttons), `ACP`, `IC` (Intercoms), `Switch/SW`, `WAP`.
- Each row prints its name twice and carries its **own** `Unplaced` button — ten in total.
- Pinned footer: `Unplaced · A switch or WAP can live here with no Viewport location. · None yet`.
- Drop produces sequential tags: `C-1-01`, `D-1-01`, `SW-1-01`.
- No armed state is rendered and the cursor over the Viewport stays `auto`.
- The toast pill renders over the panel heading and its close control.

### 5.5 Sheet tabs (`.sheet-tabs`)

`x 8, y 867, 1424×27` desktop; `x 8, y 811` phone. Buttons are 35×24 (`B1`) and 27×24 (`+`), 11.84 px,
`rgb(197,202,211)` on `rgba(18,16,14,0.78)`. Below the bottom strip, so partly under the horizontal
scrollbar in real Chrome.

### 5.6 HUD, toast, hints

- **Toast** — one green pill, top-left over the paper. Carries save state (`Saved`, `Opened`), mode
  (`Sheet B1`, `Select`), tool results (`Drew a Line`, `Placed a Callout`), layer feedback
  (`Hid Cameras · C-1-01 unchanged`) and errors (`Trim needs another Shape as a cutting edge`).
- **Desk hint** (`.desk-hint`) — 11.52 px, `rgb(184,174,162)`, bottom-left. A sentence per tool, e.g.
  `Line · Click two points · Shift locks 15° · Esc cancels`.
- **Mode markers** — Viewport focus draws a `#2b7bb9` 0.045 in frame
  (`title-block.ts:paperSvg`); title-block focus draws a `#c45c26` 0.045 in outline
  (`styles.css:2302`). There is no HUD text naming the current mode.
- **Snap** — `.snap-mark` badge with `data-snap-kind` during a draw; aperture 0.451 in at fit zoom.

### 5.7 Dialogs and docks

| Surface | Box | Contents |
| --- | --- | --- |
| Create Project | full-screen backdrop; fields at 563,403 / 563,466; `Create` 74×34 (desktop), 154×34 (phone) | `Job folder` (autofocused), `Project name`. Errors: `Job folder is required`, `Job folder cannot contain a path` — shown both inline and as a toast. |
| Open PLT | dialog | Lists `<folder>-<epoch> · <name>.plt`, plus `Cancel`. |
| Duplicate Sheet | dialog | `Copy B1 onto a new Sheet… Plot remembers Bring Devices` + `Building floor`, `Bring Devices`, `Duplicate`, `Cancel`. |
| Callout text | dialog | `Free text in the Viewport. This is not a numbered Note.` + `Text`, `Place`, `Cancel`. |
| Issue | 1440×900 / 390×844, footer at y 559 / 534 | `PAGES`, `Whole issued set`, `Page range`, `Advanced`, `This Issue is 2 Arch D Sheets.`, `Issue PDF`, `Cancel`. Outputs one PDF. |
| Schedule dock | 1424×808 desktop / 379×758 phone | Camera / Door / Patching Schedule. **Replaces the desk.** Two editable columns, Segoe UI 14.08 px (Patching uses Arial Narrow). Exports `.xlsx`. Phone Patching needs a two-axis hunt (768 in 351). |

### 5.8 Keyboard, as measured

| Key | Effect |
| --- | --- |
| Arrow Right / Left | Scrolls the desk 40 px horizontally |
| Arrow Up / Down | **Nothing** |
| Delete / Backspace | Deletes the pick (shapes: immediate; devices: resequence dialog) |
| Ctrl+Z / Ctrl+Y | **Nothing** |
| Esc | Cancels a draw; leaves Viewport or title-block focus (camera not restored) |
| Space (held) + drag | Pans the desk — the only pan gesture on a mouse |
| Ctrl + wheel | Zoom (0.3698 → 0.4142 per step) |
| Ctrl + 0 | Re-fit to 0.3698 |
| Shift (while drawing) | 15° lock — engages reliably only near existing geometry |
| Enter | Finishes a polyline |
| Tab (in title block) | Skips `systemsDescription`, `companyAddress`, `legalLine`; visits `number` twice |

### 5.9 Full clickable inventory on one sheet

From `scroll.zoomControls.buttons` — every button reachable on a sheet with the Stencil open:

`Select`, `Draw`, `Line`, `Arrow`, `Polyline`, `Polygon`, `Rectangle`, `Circle`, `Arc`, `Pen`,
`Freehand`, `Cloud`, `Text`, `Callout`, `Notes`, `Layers`, `Stencil`, `B1`, `B1 · Sheet B1`, `Add A`,
`Add B`, `Add C`, `Add D`, `File`, `Rename`, `Save`, `Issue`, `Open another`, `More`, `Schedules`,
`Camera Schedule`, `Door Schedule`, `Patching Schedule`, `Erase`, `Trim`, `Group`, `Ungroup`,
`Duplicate`, `Calibrate Drawing Scale`, `B1`, `+`, `Close`, then ten `<block> / Unplaced` pairs.

**Over forty named controls, and not one of them is a zoom, fit, pan, undo, redo, lineweight, colour,
or shape-transform control.** That is the gap a redesign has to close, and none of the features above
can be lost in the process.

---

## 6. Impeccable detector summary

The detector was run three ways. Its total yield is six anti-patterns, and it found **none** of
Isaiah's four complaints. Reported here for completeness, and as evidence that a slop detector is not
a UX audit.

| Run | Target | Findings |
| --- | --- | ---: |
| `impeccable-detect-src.txt` | `src/` static scan | 3 |
| `impeccable-detect-live.txt` | live app at `127.0.0.1:5180` | 1 |
| `impeccable-detect-full.txt` | `src/` + `prototype/` + live | 6 |

Counts by check (union of all three runs):

| Check | Count | Where |
| --- | ---: | --- |
| `overused-font` | 4 | `src/styles.css:698`, `:1429`, `:2333`; `prototype/sheet-sketch.html` primary font `arial` |
| `undersized-ui-text` | 1 | `prototype/sheet-sketch.html` — 10 px functional text `"Sheet"` |
| `tight-leading` | 1 | `prototype/sheet-sketch.html` — line-height 1.25× (needs ≥ 1.3) |
| `low-contrast` | 1 | live — 4.2:1, `#6b7785` on `#f4f7fb` (needs 4.5:1) |

Top 10 flagged items, in the detector's own order:

| # | Check | Item | File |
| ---: | --- | --- | --- |
| 1 | `overused-font` | `font-family: "Arial` | `src/styles.css:698` |
| 2 | `overused-font` | `font-family: Arial` | `src/styles.css:1429` |
| 3 | `overused-font` | `font-family: Arial` | `src/styles.css:2333` |
| 4 | `low-contrast` | 4.2:1 text `#6b7785` on `#f4f7fb` | live app (this is CH-9b) |
| 5 | `undersized-ui-text` | 10 px functional text `"Sheet"` | `prototype/sheet-sketch.html` |
| 6 | `tight-leading` | line-height 1.25× | `prototype/sheet-sketch.html` |
| 7 | `overused-font` | primary font `arial` | `prototype/sheet-sketch.html` |
| 8–10 | — | nothing further flagged | — |

Notes for whoever reads the detector next: three of the four `overused-font` hits are Arial **on the
paper**, which is correct for a shop drawing and should be suppressed by scoping the rule away from
paper-space CSS. Two of the six full-run findings are in `prototype/sheet-sketch.html`, which
`AGENTS.md` designates a throwaway visual contract, not app code. The one finding that matters is
`low-contrast`, and it is the same failure as CH-8. Meanwhile the detector had nothing to say about
5.3 px title-block inputs, nine chrome font sizes, a missing toolbar, or a missing undo — all of which
were found by measuring the running app against tasks.

---

## 7. Top 10 fixes, in priority order

1. **Rebuild the title-block edit path as one layout.** One constants table drives both `titleStripHtml`
   and `titleBlockEditFields`; each input inherits the exact `font`, `text-align`, `line-height` and box
   of the value it replaces; no `visibility: hidden` sweep. (TB-4, TB-6, TB-7, TB-8)
2. **Let the title block open and close without moving the paper.** Drop `fit("titleBlock")`, edit at
   the current camera, make double-click-outside and a visible `Done` both exit, and restore the camera
   on Esc. (TB-1, TB-2, TB-3)
3. **Make edit-mode type legible.** Size edit fields in screen pixels with an 11 px floor, and edit in
   an upright panel instead of a −90° rotated 8 px column. (TB-5, TB-10)
4. **Add undo and redo.** History over `PlotDocument` snapshots, `checkpointPolicy` per call site, one
   gesture = one entry, bound to Ctrl+Z / Ctrl+Shift+Z. Nothing else in the drawing model is safe to
   ship without it. (SH-1)
5. **Add shape transform.** `moveShapes`, `resizeShape`, `rotateShape`, `setShapeEndpoint`, a real
   handle overlay per geometry kind, and keyboard nudge at 1/16 in. (SH-2, SH-3, SH-14)
6. **Build the chrome architecture Isaiah described:** a full-width top toolbar band, a persistent
   left stencil rail the paper lays out beside, and a right properties/layers rail — with the desk a
   distinctly darker value than the paper. (CH-1, CH-2, CH-3, CH-4, CH-5)
7. **Ship the zoom and pan controls.** `−  38%  +  Fit  1:1` in the toolbar, a Hand tool, middle-drag
   pan, Shift+wheel horizontal, and re-fit on window resize. (SC-1, SC-5, SC-6, SC-8)
8. **Replace the native scrollbars** with overlay bars scoped to `.desk` (12 px rail, 36 px minimum
   thumb, fade after use), and cut `.desk-space` padding from 40 vmin to a working paper margin so the
   travel means something. (SC-2, SC-3, SC-4)
9. **Make drawing feel like drawing.** Drag-out for line/arrow/rect/circle alongside click-click, a
   click-vs-drag threshold so a degenerate gesture produces nothing, arrowheads at ~3× weight anchored
   the Survey way, and lineweight/colour/fill controls. (SH-4, SH-5, SH-6, SH-7, SH-9)
10. **Stop chrome from covering the drawing.** Put the tool row, the underlay strip and the sheet tabs
    in their own bands on both viewports, move the toast out of the paper and off the Stencil header,
    and give the Stencil a real armed state with one `Unplaced` well. (SH-13, CH-6, CH-7, CH-10,
    CH-11, CH-12)

