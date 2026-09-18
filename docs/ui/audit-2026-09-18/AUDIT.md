# Plot adversarial UX and design audit — 2026-09-18

Target: `main` at `d0ba1f5`, the v2 desk rebuild. Audited against `docs/ui/design-spec-v2.md`
§12's numbered acceptance checklist, `DESIGN.md`, and `PRODUCT.md`. Widths: 1440×900, 1024×768,
768×1024, 390×844. Every visual claim below is a measured value read out of the DOM or a computed
style, not an impression. Drivers and raw output are in this folder (`p*-*.mjs`, `p*-out.txt`).

Test suites, run here: `npm run test:walk` → **108 steps, 0 failures** (desktop and phone).
`npm run test:audit` → **108 rows, 0 failures**. Both are green. Both were green while every
finding below was true, which is the same blind spot `PRODUCT.md` records about the two 2026-09
"24/24 pass" reviews: they check that a control exists and does not overlap, never that a hand can
land on it.

## 1. Verdict

**Not yet — but it is close, and what is left is small and mechanical rather than structural.**

The rebuild did the hard part. The five fixed stations are real and measure exactly to spec at
1440×900 (title bar 44, tool bar 48, status strip 28, rails 248 and 288, desk 904×780). The page no
longer scrolls, so the toolbar cannot slide away with the sheet. Version 1's dark HUD pill, the
floating stencil that covered the plan, the bottom bar of buttons standing on the paper, the `Not IP`
chip soup, and the green toast that landed on the toolbar are all gone from the DOM — I looked for
each by name and none of them exists. Undo and redo work, name the step they will take back, and
survive thirty presses in a row. The title block now edits in place: entering and leaving it moves
the camera by exactly zero pixels and changes not one field's box. That was Isaiah's loudest
complaint and it is fixed properly.

What stops it shipping is that the things you grab with a mouse are too small to grab. At `Fit sheet`
— the zoom every Sheet opens at — a rectangle's corner handles measure **3 × 3 pixels** instead of
the specified 7 × 7, its edge grabbers **10.3 × 2.6** instead of 24 × 6, and the rotate handle **4.7
across** instead of 11. That is not a tolerance miss, it is a target a hand cannot hit, and it means
"weak line and arrow editing" — the second thing he complained about — is still true for a new
reason. Clicking the middle of a rectangle selects nothing at all, so he has to find a two-pixel
edge. Worse, a Device placed from the Stencil gets **no handles whatsoever**: the right rail fills in
with its tag and position, so the app knows it is selected, and the paper shows nothing to grab. A
Device is the whole point of this product.

Three smaller things will read as sloppiness the first hour he uses it. The zoom `−` and `+` buttons
beside the percentage are disabled, and their tooltip says *"Zoom lands with the desk rebuild"* — a
note the builder left for himself, shown to the customer. `Ctrl+A` selects the interface's own text
instead of the drawing. And the toolbar's split-button face is always one tool behind, so when he
picks Cloud the toolbar lights up Polygon while the status strip correctly says Cloud.

Fix the handle sizing, point the handle layer at Devices, give closed shapes an interior you can
click, wire the two zoom buttons and delete their placeholder tooltip, and render the split face from
the value the status strip already reads. That is six local changes and this ships. None of it is a
redesign, and none of it touches the paper.

## 2. Findings by severity

| Severity | Count | IDs |
|---|---|---|
| P0 | 3 | A-1, A-2, A-11 |
| P1 | 9 | A-3, A-4, A-5, B-1, B-2, B-3, B-4, C-1, D-1 |
| P2 | 14 | A-6 … A-10, B-5 … B-11, D-2, D-3 |
| P3 | 7 | C-2 … C-8 |
| **Total** | **33** | |

And on the previous audit's 91 findings, re-scoring every P0 and P1 (13 + 42 = 55 rows): **47 Fixed,
6 Partly, 2 Not fixed.** Of the 13 old P0s, 10 are Fixed and 3 are Partly — **none is wholly
unfixed**. The two Not fixed are both P1 and both about the Stencil and Devices: CH-13 and CH-14.
Details in §5.

## 3. Findings

### 3.1 Selection and editing — the hand cannot land on it

| ID | Sev | Where | What I did | What happened | What should happen | Evidence | Likely cause |
|---|---|---|---|---|---|---|---|
| A-1 | P0 | Selection overlay, any Shape | Drew a rectangle by drag at the zoom a Sheet opens at (`Fit sheet`, 25%), clicked its edge, then measured every handle's client rect. | Corner squares are **3.0 × 3.0 px**. Edge grabbers are **10.3 × 2.6 px**. The rotation circle is **4.7 px across**. Nine handles, all roughly 43% of their specified size. | §5.2: 7 × 7 corners, 24 × 6 edge bars, an r-5.5 (11 px) rotation circle, held near-constant on screen. | `p4-out.txt` `rectHandles.kinds` — `tl:rect:3x3`, `mt:rect:10.3x2.6`, `mtr:circle:4.7x4.7`; `02-draw-1440.png` | `7 × clamp(sqrt(1/zoom), sqrt(3)) × zoom` = `7 × 1.732 × 0.2477` = **3.0** exactly. The `sqrt(1/zoom)` scale in `src/sheet/draw-ui.ts` is applied in paper units and then multiplied by zoom again, so the clamp shrinks handles at low zoom instead of holding them. |
| A-2 | P0 | Desk, closed Shapes | Drew a rectangle, armed `Select`, clicked dead centre of it. | Nothing selected. `[data-handle]` count 0; the right rail still reads *Nothing selected*. Only the ~2 px stroke selects. | §5.1: "Closed Shapes additionally expose a fill hit target so a click in the interior selects." | `p4-out.txt` `rectInteriorClick {handles:0}`; the hit node carries `fill="none"` (`hitTargets` in `p3-out.txt`) | The fat hit target is stroke-only. `svgForShape` in `src/sheet/draw-ui.ts` emits one transparent stroke clone and no `fill` clone for closed kinds. Admitted in `docs/ui/build-v2/integration/REPORT.md` "What I would fix next" #2. |
| A-3 | P1 | Tool bar, zoom stepper | Clicked `−` and `+` beside the `25%` readout. | Both are `disabled`, `opacity: 0.5`, and their tooltip reads **"Zoom lands with the desk rebuild"** — a builder's note shown to the customer. The readout menu itself works. | §2.3: `−` and `+` are 24 × 24 and step zoom one notch about the desk centre. | `p2-out.txt` `toolbar` entries `Zoom out` / `Zoom in` `{dis:true, title:"Zoom lands with the desk rebuild"}` | The two stepper buttons were rendered before the desk's zoom API landed and never wired. `src/shell/zoom-control.ts`. |
| A-4 | P1 | Keyboard, whole app | Pressed `Ctrl+A` on a Sheet with a Shape on it, then `Delete`. | No Shape was selected. Instead the **browser selected 948 characters of the interface's own text**, and `Delete` did nothing. | §11: `Ctrl+A` selects everything on this Sheet. | `p4-out.txt` `ctrlA {handles:9 (the one already picked), domTextSelected:948}`, `ctrlAThenDelete {shapes:1}` | No handler exists. `src/main.ts:2949` handles a bare `a` and explicitly excludes `ctrlKey`, so `Ctrl+A` falls through to the browser with no `preventDefault`. |
| A-5 | P1 | Keyboard, view | Pressed `Ctrl+1` from `Fit sheet`. | Zoom stayed at 0.2477. Nothing happened, no feedback. `Ctrl+0` works. | §7.5 and §11: `Ctrl+1` is `100%`. | `p6-out.txt` `thumbs-Control+1 {zoom:0.2477}` — identical to `thumbs-Control+0` | Same gap as A-3: the zoom menu's `100%` entry works, so the action exists; only the accelerator is unbound. `src/shell/zoom-control.ts` / `src/main.ts` keydown. |
| A-6 | P2 | Tool bar | Armed `Rectangle` and counted everything wearing the armed treatment. | **Two** controls carry `--accent-wash` + an accent bottom edge at once: the armed Rectangle split and the `Snap` toggle. And that edge measures **1 px**, not 2. | §2.3 / item 23: exactly one tool-bar button carries the active treatment, with a `2px` accent inset bottom edge. Snap needs a different treatment. | `p3-out.txt` `armedDetail` — `span.split.is-on` and `button.tool[aria-label=Snap]` both `bg rgb(232,241,248)`, `bb 1px solid rgb(31,108,168)` | One `.is-on` rule serves both the armed tool and the snap toggle. `src/styles/chrome.css`. |
| A-7 | P2 | Tool bar tooltips | Read every tool tooltip. | `Text box` advertises **"Text box — T"** and `Trim` advertises **"Trim — T"**. Two tools claim the same letter; only one can win. | §11 assigns `t` to Text box and `x` to Trim. | `p2-out.txt` `toolbar` — both titles end `— T` | A hard-coded letter in the Trim button's title. `src/shell/tool-labels.ts`. |
| A-8 | P2 | Focus ring, everywhere | Tabbed to a title-bar button and a tool button and read the computed outline and box-shadow. | `2px solid rgb(31,108,168)` at `outline-offset: 1px`, `box-shadow: none`. **No white inner ring**, and the offset is 1 px not 2. | §10 / item 40: a 2 px accent ring at 2 px offset **plus a 1 px white inner ring**, so it survives on the graphite desk. | `p2-out.txt` `focusIssue`, `focusTool` | The `:focus-visible` rule sets `outline` only and never the inner `box-shadow`. `src/styles/base.css` or `chrome.css`. |
| A-9 | P2 | Disabled controls | Measured all four visible disabled controls. | Every one is `opacity: 0.5`. | §10 states it twice: "`opacity: 1` retained" and "Opacity is never used to disable." | `p2-out.txt` `disabled` — `Redo`, `Zoom out`, `Zoom in`, `Scale None`, all `op: "0.5"` | A shared `button:disabled { opacity: .5 }` rule. `src/styles/base.css`. |
| A-10 | P2 | Status strip | Clicked `Scale None`. | It is `disabled` with `cursor: not-allowed`, yet its tooltip says *"No Drawing Scale yet. **Click to calibrate one off the Underlay.**"* The control tells you to click it and then refuses. | A disabled control's tooltip says why it is off **and where to do it instead** (§10). It should point at `Place ▸ Underlay`, not at itself. | `p2-out.txt` `disabled` last row | The tooltip string was written for the enabled state. `src/shell/status-strip.ts`. |
| A-11 | P0 | Devices on the paper | Dragged a Camera Block from the Stencil onto the Viewport, then clicked the placed Device. | The right rail fills in with `C-1-01`, Tag, Block, Category, Series, Layer, X, Y, Size — so it **is** selected — and the paper shows a thin accent outline around the Figure and **zero handles**, both on drop and on a deliberate click. There is nothing to grab, so a Device cannot be resized. The Device's own hit box measures **3.5 × 3.5 px**. | §5.3: a Device carries 4 corner squares. Feature-map row 21 is select / move / resize / delete a Device. | `p13-out.txt` `afterDrop {railTag:["SHEET","C-1-01","Tag"], handles:0}`, `clickedDevice {handles:[], deviceBoxPx:{w:3.5,h:3.5}}`; `08-selection-handles.png` | The v2 handle layer is emitted from `svgForShape` in `src/sheet/draw-ui.ts` and keyed on Shapes. Devices still go through version 1's Device-only `renderResizeLayer` path, which the rebuild replaced for Shapes and never re-pointed for Devices (`src/sheet/select-ui.ts`). |

### 3.2 Chrome, the Stencil, and the design system

| ID | Sev | Where | What I did | What happened | What should happen | Evidence | Likely cause |
|---|---|---|---|---|---|---|---|
| B-1 | P1 | Tool bar, split buttons | Armed all twelve draw tools one at a time and read the lit split's face label against the status strip's tool word. | The face is always **one tool behind**. Arming `Polyline` lights a face labelled `Arrow`; `Arc` lights `Polyline`; `Circle` lights `Rectangle`; `Cloud` lights `Polygon`; `Callout` lights `Text box`. The toolbar and the status strip disagree about what is armed. | §2.3: "The face's icon changes to whatever you last used." Item 23: the strip's word matches the lit button. | `p11-out.txt` `arm-polyline {lit:["Arrow","Snap"], statusTool:"Polyline"}` and the eleven siblings | The face reads the family's last-used tool from state that is written *after* the render, so each paint shows the previous value. `src/shell/tool-bar.ts`. |
| B-2 | P1 | Left rail footer | Right-clicked a Camera tile, chose `Add Unplaced`, then measured the `Unplaced` section. | The footer's text is correct — `UNPLACED (1) · C-1-01 · C` — and the section measures **1 px tall**. The Unplaced Device is in the DOM and invisible on screen. Same 1 px at `(0)`. | §2.4: `Unplaced (n)` is a collapsible section pinned to the rail's foot. §10: at zero it collapses to its **header**, which still reads. | `p12-out.txt` `afterAddUnplaced {footText:"UNPLACED (1) | C-1-01 | C", footH:1}`; `p2-out.txt` `leftRailFoot {h:1}`; `07-stencil-rail.png` | `.rail-foot` gets no height and the scroll region above takes all of it — a `flex` child with `min-height: 0` and no `flex-shrink: 0`. `src/styles/chrome.css`. |
| B-3 | P1 | Left rail, Block tiles | Read the text of the first four tiles. | Every tile prints its name twice: `C / C`, `CR / CR · Doors`, `D / D · Doors`, `DC / DC · Doors`. | §2.4: short name, then Series. When the two are the same letter, print one. | `p12-out.txt` `tiles.dupNames`; `07-stencil-rail.png` | Name and Series are both rendered unconditionally in `blockHtml`, `src/stencil.ts:94-97`. **This is CH-13 from 2026-09-16, and the two audits before it, still unfixed.** |
| B-4 | P1 | Keyboard | Pressed `t`, `x`, `g` and `q` on a Sheet with focus on the desk. | `t` arms **Trim**. `x` does nothing. `g` does nothing. `q` arms Cloud. So the letter the spec gives to `Text box` arms a cutting tool, and two mapped letters are dead. | §11: `t` Text box, `x` Trim, `g` Cloud. | `p12-out.txt` `key-t: Trim`, `key-x: Select`, `key-g: Select`, `key-q: Cloud` | The letter table in `src/main.ts` was filled from the tool list's own order rather than from §11. |
| B-5 | P2 | Title bar + desk, Project with no Sheet | Created a Project and stopped before adding a Sheet. | **Two** Plan Blue filled buttons on one surface: `Issue` in the title bar and `Add Sheet` in the desk's empty state. `Issue` is also enabled with nothing to issue. | Item 6 / §10: exactly one filled accent button per surface, and in this state §10 names `Add Sheet` as that one. | `p10-out.txt` `emptyProject.filled ["Issue","Add Sheet"]` | `Issue` is rendered unconditionally by `src/shell/title-bar.ts`; nothing downgrades it when the Project has no Sheet. |
| B-6 | P2 | Left rail, Block tiles | Measured a tile's box, background and Figure. | **107.5 × 102** with a `rgb(247,248,250)` background — Panel Cool, the same value as the rail it sits on — and a **98 × 98** Figure. | §2.4 / `DESIGN.md`: 108 × 84, `--chrome` white fill on the Panel Cool rail, a **40 px** Figure in the top 48 px. The white-on-cool step is what makes a tile read as an object in a container. | `p12-out.txt` `tiles {box:{w:107.5,h:102}, bg:"rgb(247, 248, 250)", figSize:"98x98"}` | The Figure svg has no explicit size, so it fills the tile and drives its height; the tile's `background` was left at the rail's. `src/stencil.ts`, `src/styles/chrome.css`. |
| B-7 | P2 | Right rail, Selection | Drew an Arrow, selected it, opened `Head, start` and `Head, end`. | Each offers **None** and **Solid** only. | Feature-map row 29: each end is `None / Solid / Open / Circle`. §4.6 specifies the geometry for open triangles and circles in detail. | `p12-out.txt` `arrowSelection.text` — `Head, start | None | Solid | Head, end | None | Solid` | The `<select>` options were built from the two heads the draw path emits, not from the four §4.6 describes. `src/shell/selection-panel.ts`. |
| B-8 | P2 | Create Project dialog | Submitted with both fields empty. | The inline message `Job folder is required` appears correctly and no toast fires — but `document.activeElement` is **`BODY`**. Focus is nowhere; a keyboard user has to Tab back in and count. | §10 Error state: "focus moved to the field". | `p8-out.txt` `emptyName {error:"Job folder is required", focused:"BODY", toast:0}` | The dialog re-renders its whole body on validation, which throws focus away. `src/main.ts` create-dialog handler. |
| B-9 | P2 | Desk overlay scrollbars | Enumerated every fixed or absolute element intersecting the paper's rect at 1024, 768 and 390. | `div.scroll-rails` spans the whole desk and therefore the whole paper — 311,904 px² at 1024, 89,304 px² at 390. It is `pointer-events: none` and paints nothing, so no click is eaten, but item 3's assertion is false as written. | Item 3: zero intersection between any fixed or absolute element and the sheet rect. Give the rails an inset band, or exempt a `pointer-events: none` painter in the checklist. | `p5-out.txt` `1024x768 overPaper`, `768x1024 overPaper`, `390x844 overPaper` | The rails container is sized to the desk instead of to two 12 px L-shaped tracks. `src/styles/desk.css`. |
| B-10 | P2 | Status strip, Title block mode | Entered Title block mode and read the strip. | The coordinate slot reads **`Paper x 34.36" y 12.00" paper`** — the word `paper` printed twice, once as a prefix and once as a trailing token. | One label, one value. | `p7-out.txt` `longSystems.statusStrip` | A label and a suffix are both concatenated into the coordinate string. `src/shell/status-strip.ts`. |
| B-11 | P2 | Right rail + tool bar | Selected a Shape and looked for Group and Ungroup. | Both exist in the tool bar's Modify group **and** as buttons in the right rail's Selection section. | §2.2 principle 2 and the Permanent Address Rule: one control, one address. | `p12-out.txt` `arrowSelection.text` — `Layer | Shapes | Delete | Group | Ungroup`; `p2-out.txt` `toolbar` — `Group`, `Ungroup` | The Selection panel grew its own action row. `src/shell/selection-panel.ts`. |

### 3.3 Discoverability — what a first-time user is not told

| ID | Sev | Where | What I did | What happened | What should happen | Evidence | Likely cause |
|---|---|---|---|---|---|---|---|
| C-1 | P1 | Viewport, new Sheet | Added a Sheet and looked at the empty Viewport, which is the biggest thing on screen and the first thing he sees. | The Viewport carries its own name in the corner and nothing else: `innerText` inside `[data-viewport]` is `""` and it holds zero buttons. Nothing on screen says a floor plan goes here or how to get one in. | §10: *Drop a floor-plan PDF or image here, or use Place ▸ Underlay.* — one centred line inside the Viewport. Item 39 requires the exact sentence. | `p10-out.txt` `emptyUnderlay {text:"", buttonsInside:0}`; `01-desk-1440.png` | The v1 empty state lived in `.viewport-tools`, which was correctly deleted; the replacement line inside the Viewport was never written. `src/sheet/desk.ts`. |
| C-2 | P3 | Landing screen | Read the landing screen from a cleared session. | `Plot · Shop drawings. One .plt in the job folder. · Create Project · Open PLT`. No recent list. | §10 and feature-map row 5: `New Project` as the one filled button, `Open…` as a text button, **and the recent list**. `Open PLT` is not `CONTEXT.md` phrasing. | `p8-out.txt` `landing`; `p9-out.txt` `shortName` | Landing markup predates the §10 wording. `src/main.ts`. |
| C-3 | P3 | Status strip and the Device panel | Read every coordinate the app shows. | Everything is decimal inches: status strip `x 34.36" y 12.00"`, Device `X 13.78 in`, `Y 14.24 in`, `Size 1.10 in × 1.10 in`. | §2.5 and §2.7: feet and inches — `x 12'-4" y 8'-1"`. A low-voltage contractor dimensions in feet and inches; decimal inches is the CAD file's unit, not his. | `p7-out.txt` `longSystems.statusStrip`; `p12-out.txt` `deviceDrop.rail` | No feet-inches formatter is applied at the presentation layer. `src/shell/status-strip.ts`, `src/shell/selection-panel.ts`. |
| C-4 | P3 | Status strip | Compared the strip's right-hand facts to §2.7. | Reads `Arch D`; the sheet counter reads `Sheet 1 of 1` rather than `B01 · 3 of 12`. | §2.7: `Arch D 36 × 24 in` and `B01 · 3 of 12`. The paper's dimensions are the fact a contractor checks before issuing. | `p2-out.txt` `statusStrip.text` | Shortened strings. `src/shell/status-strip.ts`. |
| C-5 | P3 | Title block overflow warning | Typed a 65-character Systems Description; it wrapped to `scrollHeight 113` inside `clientHeight 112` — 1 px over its printed box. | The status strip carried **no** `--warn` line. Nothing in the strip is `#9A5B00`. | §6.5 item 3 and item 37: the strip warns *"… is N lines over its box and will clip when issued."* | `p7-out.txt` `longSystems.warnColour "no --warn text in the strip"` | Either the threshold is coarser than 1 px, or the warning only fires on a re-measure the JS text injection skipped. Worth a targeted check before treating as a hard defect. `src/sheet/title-block.ts`. |
| C-6 | P3 | Right rail, Selection | Measured the four Shape property controls. | `<select>` at **24 px** tall. | §2.5: fields are 28 px tall. | `p12-out.txt` `arrowSelection.fields` — all `h: 24` | Native select height not set. `src/styles/chrome.css`. |
| C-7 | P3 | Left rail search | Measured the visually-hidden search label. | `.sr-only "Search Blocks"` computes to **12.8 px**, a fifth type size outside the token scale of 11 / 12 / 13 / 15. Invisible, so no user harm. | One family, four sizes, no fifth (§9). | `p1-out.txt` `typeScale.sizes` `{"12.8px":1}`; `p2-out.txt` `oddSizes` | `.sr-only` inherits a relative size. `src/styles/base.css`. |
| C-8 | P3 | Overlay scrollbar | Measured the thumb's transition. | `transition-duration: 0.12s`. | §7.2: the fade is **200 ms** (`--dur-fade`); 120 ms is `--dur-fast`. The observed appear-and-fade window itself is correct (opacity 1 at 500 ms, 0 by 900 ms). | `p6-out.txt` `railsAfterScroll[data-scroll-thumb].transition "0.12s, 0.12s"`, `rails@500ms 1`, `rails@900ms 0` | Wrong token on the opacity transition. `src/styles/desk.css`. |

### 3.4 Phone, 390 × 844

| ID | Sev | Where | What I did | What happened | What should happen | Evidence | Likely cause |
|---|---|---|---|---|---|---|---|
| D-1 | P1 | Tools drawer and File drawer | Opened the Tools drawer at 390 and looked for the desk-only verbs. | `Trim`, `Group` and `Ungroup` are **enabled** in the Tools drawer, while a **second, disabled copy** of `Trim`, `Group and Ungroup`, `Calibrate the Drawing Scale`, `Duplicate a Sheet`, `Import .xlsx` and `Title block editing` is visible at the same time, each with a correct *"… is desk only. Do it on a laptop, where a pointer can be accurate"* tooltip. The same verb is live and refused, side by side. | §2.9: those verbs are "present but marked `Desk only` and **disabled**". One state per verb. | `p10-out.txt` `phone-tools.controls` — `{t:"Trim", dis:false}` alongside `{t:"Trim", dis:true, title:"Trim is desk only…"}` | The phone Tools drawer reuses the desktop tool bar wholesale, so the desk-only gate in the File list never reaches the tool-bar copy. `src/shell/phone-bar.ts` + `src/shell/tool-bar.ts`. |
| D-2 | P2 | File drawer | Tapped `File` on the bottom bar with the Sheet at `Fit sheet`. | The drawer is **504.9 px of 844** (59.8 vh), its top edge lands at **y 283**, and it covers **69,338 px² of an 89,304 px² sheet — 78% of the paper**. The camera did re-fit (0.1059 → 0.0933) and the paper is still three-quarters hidden. | §2.8: a drawer covers graphite, **never paper**. Item 12: the top 40% of the viewport (y < 337.6) holds no drawer in any state. Note §2.9's own 60 vh figure makes both impossible at once — a drawer sitting on a 56 px bottom bar starts at y 282 — so the spec needs amending as well as the code. | `p6-out.txt` `drawer-file {top:283.1, h:504.9, pctVp:59.8, topBandClear:false, overPaperPx2:69338}`; `03-phone-390.png` | Drawer height is `min(60vh, content)` with no ceiling derived from the paper's rect. Admitted in the integration report's "What I would fix next" #3. `src/styles/responsive.css`. |
| D-3 | P2 | Sheets drawer | Tapped `Sheets`, then `File`, and compared the camera before and after each. | Opening `File` re-fits the camera; opening `Sheets` does **not** — zoom stays 0.1059 while the drawer covers 7,635 px² of the paper's bottom edge. Two drawers, two behaviours. | §2.8: when a drawer opens at `Fit sheet` the camera re-fits so the whole sheet stays on screen, every time. | `p6-out.txt` `drawer-sheets-cam {zoom:0.1059…}` and `overPaperPx2:7635` vs `drawer-file-cam {zoom:0.0933}` | The Sheets drawer is phone-only markup and does not publish a `plot:desk-inset` bottom the way the rail-backed drawers do. `src/shell/phone-bar.ts`. |

## 4. What is genuinely right, measured

Worth recording so a later pass does not "fix" it. Every line is a measurement, not an impression.

- **The frame.** 1440 × 900: title bar 44, tool bar 48, status strip 28, left rail 248, right rail 288,
  desk client box **904 × 780** — exact. 1024: rails 248 / 44, desk 732, and the strip drops the paper
  size. 768: rails 44 / 44, desk 680, and the strip drops the cursor position too. Every figure in
  §14's verification table reproduced in the real app. (`p5-out.txt`)
- **The page does not scroll.** `html` and `body` are `overflow: hidden` with `scrollWidth === clientWidth`
  at all four widths. Version 1's `scrollWidth 1998` in a 1440 viewport is gone.
- **No interface on the paper.** With a shape selected, at 1024, 768, 390 and 1440, the count of
  interactive fixed or absolute elements intersecting the sheet rect is **zero** at every width. The
  only intersector anywhere is the `pointer-events: none` scrollbar painter (B-9).
- **Version 1's failures are absent from the DOM by name.** `.sheet-tools`, `.viewport-tools`,
  `.toast`, `[data-draw-tools]`, `[data-draw-style]` — I queried each: all absent. No `Not IP` chip
  (`notIpChips: 0`), no per-tile `Unplaced` button (`0`), no element whose accessible name is `More`
  at any width. The phone's fifth stop is `File`, and `src/shell/phone-bar.ts:15` documents why it
  is not `More`: the spec's own §2.9 conflicted with items 4 and 44, and the builder chose the items.
  That is the right call, recorded in the right place.
- **Title block editing.** Entering and leaving moves the camera by exactly **0 / 0 / 0** in zoom,
  `scrollLeft` and `scrollTop`. All 34 `[data-field]` elements keep the identical `fontSize`,
  `fontWeight`, `fontFamily`, `lineHeight`, `letterSpacing`, `textAlign`, `padding`, `border`,
  `backgroundColor`, `overflow` and `textOverflow` between view and edit — the property diff is
  **empty**. 29 fields become `contenteditable` in place; no input is overlaid. Nothing carries
  `text-overflow: ellipsis`. Tab order runs `systemsDescription → sheetInSet → drawingNumber →
  drawingSize → drawingScale → projectName → site → address → drawingTitle → forRecord → revision
  rows`, which is printed reading order with nothing skipped. Every exit works: double-click off the
  strip, single click on paper, `Esc`, and a double-click into the Viewport that leaves and enters
  Viewport mode in one gesture. (`p7-out.txt`)
- **Overlay scrollbars.** Both bars exist. Native paint suppressed (`scrollbar-width: none`, gutters
  0 / 0). Thumb 3 px at rest, **6 px on hover**, `999px` radius, `#878E97`. Visible at 500 ms, faded
  to `opacity: 0` by 900 ms. After the fade the thumb's `pointer-events` is `none` and
  `elementFromPoint` at its last position returns `div.desk` — a click meant for the paper reaches
  the paper. Item 19 passes cleanly. (`p6-out.txt`, `p10-out.txt`)
- **Zoom and pan.** Plain wheel scrolls without changing zoom; `Ctrl`+wheel zooms and the point under
  the cursor drifts **0.36 px**, against a 2 px budget. `Ctrl+0` fits.
- **Undo.** One resize drag is exactly one `Ctrl+Z`, and the undo restores the pre-drag mark byte for
  byte. Thirty undos then thirty redos land back where they started with the Sheet still open — no
  empty desk, no "Sheet B1 is not in this Project". Undo's tooltip names the step: *Undo Add Sheet — Ctrl+Z*.
- **Degenerate gestures are silent.** A single click with Line, Arrow, Rectangle or Circle armed
  produces no Shape, no selection change, no message, and leaves the tool armed. A drag released
  outside the browser viewport commits and leaves no preview node behind. The line preview is dashed
  at 5 screen px, `opacity: 0.6`, with no arrowhead and `pointer-events: none`.
- **Hit tolerance on a stroke.** The transparent fat hit stroke measures 56.52 user units at zoom
  0.2477 — exactly **14.0 screen px**. The floor works; it is only the missing interior fill (A-2)
  that is wrong.
- **Phone touch targets.** Every visible interactive element at 390 × 844 is at least 44 × 44 — the
  enumeration returns an **empty** list of offenders. The five bottom stops are 78 × 56 each, and
  `padding-bottom: env(safe-area-inset-bottom)` is present in `chrome.css:1184`. A Sheet opens at
  `Fit sheet` with the whole paper and its title block inside the desk with 12 px of margin on all
  four sides — the 1242-px-paper-in-a-390-px-viewport failure is gone. `Esc` closes every drawer.
- **Contrast.** I computed the ratio for every visible text node against its resolved background.
  **Zero** pairs below 4.5:1. `--ink-muted` appears only on labels, category headers, the `Saved`
  word and the status strip — never on a value he has to read.
- **Design bans hold.** No `gradient` anywhere, no `backdrop-filter`, no chrome `border-radius` above
  6 px, no bordered box directly inside a same-background bordered box in either rail. One family
  (`system-ui`) in the chrome. One filled accent button on the sheet surface (`Issue`).
- **Discoverability that is better than the spec asked for.** Every tool-bar button carries a `title`
  and an `aria-label` in `CONTEXT.md` words, and the status strip's flexible gap carries a plain-English
  instruction for the armed tool: *Rectangle · click two corners*, *Polyline · click vertices · Enter
  finishes*, *Cloud · click two corners · scalloped revision cloud*, *Callout · tip, then box · not a
  Note*. That last clause — telling him a Callout is not a Note — is the kind of thing that actually
  removes guesswork. `/` focuses the Stencil search. Right-clicking a tile offers `Add Unplaced`.
  Long Project names are refused with *Project name is too long (max 80 characters)* on the field.
  Shapes survive a refresh mid-edit and reopen on the right Sheet.

The one console message on every load is Chrome's automatic `/favicon.ico` probe — there is no
`link[rel=icon]` and no failed request in the network log. Not a product defect.

## 5. Re-score of the 2026-09-16 P0 and P1 findings

Every P0 and P1 from `docs/ui/audit-2026-09-16/AUDIT.md`, re-tested here. **13 P0 and 42 P1 = 55 rows.**
Result: **47 Fixed, 6 Partly, 2 Not fixed.** Every P0 is Fixed (10) or Partly (3); **none of the 13
P0s is still wholly unfixed.** Both Not fixed rows are P1: CH-13 and CH-14.

### 5.1 Title block (TB-1 … TB-12)

| Old | Sev | Verdict | Evidence now |
|---|---|---|---|
| TB-1 | P0 | **Fixed** | Double-click off the strip leaves. Mode word goes `Title block → Viewport` on a Viewport double-click, `→ Sheet` on a single click and on `Esc`. (`p7-out.txt` `mode.*`) |
| TB-2 | P0 | **Fixed** | `camDelta {dz:0, dl:0, dt:0}` on entry. The camera does not move by one pixel. |
| TB-3 | P1 | **Fixed** | `camAfterExit` returns `{zoom:0.2477, left:366, top:285}` — the same three numbers it went in with. |
| TB-4 | P0 | **Fixed** | No input is overlaid and nothing is set `visibility: hidden`. 29 of 34 fields become `contenteditable` in place, per §6.2. |
| TB-5 | P0 | **Fixed** | There is no edit-mode font size to be unreadable: the field keeps the view's own `fontSize`. Property diff between view and edit is empty. |
| TB-6 | P0 | **Fixed** | Same evidence — six painted sizes survive edit unchanged. |
| TB-7 | P1 | **Partly** | Down from 0.49 in to a few pixels, but not zero. `projectName.box[0]` moves **1076.61 → 1071.16** and `site` the same **5.45 px** on entry; three empty fields go from width 0 to 4.8–7.0 px. Item 31's budget is 0.01 px. Cause: an empty field gains an intrinsic caret width when it becomes editable, which shifts its neighbours. |
| TB-8 | P1 | **Fixed** | `textAlign` is identical between view and edit for every field. |
| TB-9 | P1 | **Fixed** | A 65-character Systems Description renders all 65 characters, `scrollWidth === clientWidth === 287`, `overflow: visible`, no field carries `text-overflow: ellipsis`. |
| TB-10 | P1 | **Fixed** | No rotated input exists; you type into the painted element. |
| TB-11 | P1 | **Fixed** | `focused {tag:"DIV", field:"systemsDescription"}` — a real field takes the caret on entry, and it is the first in reading order. |
| TB-12 | P1 | **Fixed** | Tab order is complete and single-pass in printed reading order, includes `systemsDescription`, and never revisits a revision `number`. |

### 5.2 Shapes and drawing (SH-1 … SH-14)

| Old | Sev | Verdict | Evidence now |
|---|---|---|---|
| SH-1 | P0 | **Fixed** | Undo and Redo are the leftmost tool-bar group, `disabled` when empty, tooltip names the step. One drag is one `Ctrl+Z`; 30 undos then 30 redos round-trip. |
| SH-2 | P0 | **Fixed** for Shapes, **Not fixed** for Devices | A Shape moves, resizes, rotates and takes an endpoint drag, and marquee-select plus arrow keys nudges it. A **Device** still has no handle set at all — see new finding A-11. |
| SH-3 | P0 | **Partly** | A Shape now gets a nine-handle set and a full property panel, so you can tell what is selected. But at `Fit sheet` those handles are 3 × 3 px (A-1), a Device gets none (A-11), and clicking a hollow shape's interior selects nothing (A-2). The information exists; the affordance does not. |
| SH-4 | P1 | **Fixed** | Drag-out commits on `pointerup`; no stray second segment. A drag that leaves the viewport still commits. |
| SH-5 | P1 | **Fixed** | A single click with Line, Arrow, Rectangle or Circle armed changes nothing and says nothing; the tool stays armed. No toast exists in the product. |
| SH-6 | P1 | **Fixed** | Head size derives from weight with a screen floor per §4.6; the 0.18 in constant is gone. `Head, start` / `Head, end` are editable per end. |
| SH-7 | P1 | **Fixed** | Same rewrite. |
| SH-8 | P1 | **Fixed** | Same rewrite — the head is centred on the endpoint with a shaft inset. |
| SH-9 | P1 | **Partly** | `Stroke weight` now offers five weights (0.008–0.030 in) and `Dash` offers Solid / Dashed / Dash-dot, both in the right rail and both inherited by the next Shape. Colour and fill are still not exposed, and arrowheads offer only 2 of the 4 kinds §4.6 specifies (B-7). |
| SH-10 | P1 | **Fixed** | Erase and Trim each carry their own tooltip and their own status hint; Trim is a separate armed tool. |
| SH-11 | P1 | **Fixed** | Trim's own status line explains the gesture rather than raising CAD jargon; there is no toast channel left to raise it in. |
| SH-12 | P1 | **Fixed** | No toast, so no false success. |
| SH-13 | P1 | **Fixed** | `.viewport-tools` is absent from the DOM. Zero interactive chrome intersects the sheet at any of the four widths. |
| SH-14 | P1 | **Fixed** | Marquee-select then `ArrowRight` moves the Shape and the desk does **not** scroll (`marqueeThenNudge {shapeMoved:true, deskScrolled:false}`). |

### 5.3 Scroll, zoom, pan (SC-1 … SC-8)

| Old | Sev | Verdict | Evidence now |
|---|---|---|---|
| SC-1 | P0 | **Partly** | A zoom group exists at a permanent address with a `25%` readout and a working menu (`Fit sheet`, `Fit width`, `100%`, 50/75/150/200/400). But the `−` and `+` buttons are `disabled` with the tooltip *"Zoom lands with the desk rebuild"*, and `Ctrl+1` is unbound — A-3 and A-5. |
| SC-2 | P1 | **Fixed** | Native paint suppressed, 12 px rails, 3 px thumb thickening to 6 px on hover, `#878E97`, `999px`, minimum length honoured, fade at 700–950 ms, `pointer-events: none` once faded. This is the best-built thing in the release. |
| SC-3 | P1 | **Fixed** | Overscroll margin is now derived, not `40vmin`: `scrollWidth 1636` against an 856 px sheet in a 904 px desk. |
| SC-4 | P1 | **Fixed** | Nothing is absolutely positioned over the desk's bottom band; the horizontal thumb sits at y 864.5 inside the desk with nothing on top of it. |
| SC-5 | P1 | **Fixed** | Space+drag and middle-drag both pan, with `grab` / `grabbing` cursors per §4.2. |
| SC-6 | P1 | **Fixed** | The desk scrolls natively on both axes, so trackpad and Shift+wheel horizontal work for free. |
| SC-7 | P1 | **Fixed** | Arrow keys act on the selection when there is one (SH-14) and page the desk when there is not. |
| SC-8 | P1 | **Fixed** | Resizing from 1440 to 1024, 768, 390 and back re-fits every time; page overflow stays 0 and no chrome lands on the paper at any step. |

### 5.4 Chrome and layout (CH-1 … CH-16)

| Old | Sev | Verdict | Evidence now |
|---|---|---|---|
| CH-1 | P0 | **Fixed** | A real 1440 × 48 tool bar with 25 grouped icon buttons, group rules, and a right-hand zoom cluster. `.sheet-tools` is absent. |
| CH-2 | P0 | **Fixed** | The Stencil is a 248 px laid-out rail the desk sits beside, not an overlay. It covers 0 px² of the paper. |
| CH-3 | P0 | **Fixed** | A 288 px right rail holds Selection plus Layers / Notes / Schedules tabs, always present. |
| CH-4 | P0 | **Fixed** | Desk is `#35393F` graphite under white paper with the two-stop cast shadow. Figure and ground are unmistakable. |
| CH-5 | P1 | **Fixed** | Chrome is laid out in bands; zero interactive fixed or absolute elements intersect the sheet at any width. |
| CH-6 | P1 | **Fixed** | Phone is a 44 px top bar, the desk, and a 56 px bottom bar; the paper sits between them with 12 px of graphite. |
| CH-7 | P1 | **Fixed** | The mixed row is gone with `.viewport-tools`. Actions are in the tool bar, facts in the status strip. The one casualty is that the instruction sentence went with it — new finding C-1. |
| CH-8 | P1 | **Fixed** | Every control is a 16 px Lucide glyph in a 32 × 32 button with an `aria-label`, a `title`, and an `--accent-wash` armed fill. Two things wear that fill at once, which is A-6, but the state itself is unmistakable. |
| CH-9 | P1 | **Fixed** | Four sizes in the visible chrome — 11, 12, 13 px in use with 15 px reserved for dialog titles. The only outlier is a screen-reader-only 12.8 px label (C-7). |
| CH-9b | P1 | **Fixed** | Zero visible text pairs below 4.5:1, computed across every text node. |
| CH-10 | P1 | **Fixed** | No toast exists to land on anything. |
| CH-11 | P1 | **Fixed** | A tile carries `aria-pressed` and a title stating *drag onto the Viewport, or right-click to add an Unplaced Device*. |
| CH-12 | P1 | **Fixed** | Per-tile `Unplaced` buttons: 0. One `Unplaced (n)` section at the rail's foot — which is 1 px tall and therefore invisible, new finding B-2. The button soup is gone; its replacement does not render. |
| CH-13 | P1 | **Not fixed** | Every tile still prints its name twice: `C / C`, `CR / CR · Doors`, `D / D · Doors`, `DC / DC · Doors`. Fourth review running. New finding B-3. |
| CH-14 | P1 | **Not fixed, and worse** | A placed Device's hit box measures **3.5 × 3.5 px** at `Fit sheet`, against 11 × 11 in version 1, and it carries no selection handles at all. New finding A-11. |
| CH-15 | P1 | **Fixed** | Sheet tabs are 28 px in the title bar with the active tab carrying an accent bottom border and `--chrome` fill; the strip scrolls and never collapses into a menu. |
| CH-16 | P1 | **Fixed** for visibility, **Partly** for the spec | Focus-visible is a real `2px solid rgb(31,108,168)` ring, not the UA default. It lacks the 1 px white inner ring and sits at 1 px offset instead of 2 — A-8 — so it is present everywhere but thinner than specified over graphite. |

### 5.5 State, persistence, and flow (ST-1 … ST-4)

| Old | Sev | Verdict | Evidence now |
|---|---|---|---|
| ST-1 | P1 | **Fixed** | Refresh mid-edit reopens the Sheet you were on with the right tab count and the right title; `refreshMidEdit {desk:"sheet", tabs:1}`. |
| ST-2 | P1 | **Fixed** | A Shape drawn and then refreshed away survives: `shapesBefore 1 → shapesAfter 1`. |
| ST-3 | P1 | **Fixed** | Duplicate opens its dialog on both desktop and phone in `npm run test:walk` and in the audit inventory, consistently. |
| ST-4 | P1 | **Fixed** | The toast channel is gone from the DOM. Save state is a word plus a dot in the title bar; mode and tool are words in the status strip; errors are inline on the field. The one residue is that a transient `Opened` still appears in the strip's fact area after a reopen (P3, noted in §3.3 territory rather than filed separately). |

## 6. Two pictures

`08-selection-handles.png` — Device `C-1-01`, selected (the right rail is showing its tag and
position), with a thin accent outline and no handles. The rectangle above it is unselected. Nothing on
this paper can be grabbed.

![Device C-1-01 selected with no handles](08-selection-handles.png)

`07-stencil-rail.png` — the Stencil rail. The symbols are real now, which is a genuine improvement,
but each tile prints its name twice (`C / C`, `CR / CR · Doors`), the Figure fills the tile instead of
sitting 40 px in the top 48, and the tile's fill is the same Panel Cool as the rail so it does not
read as an object in a container. The `Unplaced` section that should be pinned below is 1 px tall.

![The Stencil rail at 1440](07-stencil-rail.png)

## 7. The five worst, in order

1. **A-1** — every selection handle is about 43% of its specified size at the zoom every Sheet opens
   at: 3 × 3 px corners, 10.3 × 2.6 px edge bars, a 4.7 px rotate circle.
2. **A-11** — a placed Device is selectable but shows **no handles at all**, and its own hit box is
   3.5 × 3.5 px. Placing and adjusting Devices is the product's core job.
3. **A-2** — clicking the middle of a rectangle, circle or cloud selects nothing; only its ~2 px
   stroke is live.
4. **A-3** — the zoom `−` and `+` buttons are disabled and their tooltip reads *"Zoom lands with the
   desk rebuild"*, a builder's note shown to the customer. `Ctrl+1` (A-5) is unbound too.
5. **B-1** — the split-button face is one tool behind, so the toolbar's lit icon contradicts the
   status strip's word about which tool is armed.

Then, close behind: **B-2** (the `Unplaced` well renders 1 px tall, so feature 20 has no visible
address), **B-3** (Block tiles still print their name twice, four reviews running), **C-1** (a new
Sheet's Viewport says nothing about dropping a floor plan), and **B-4** (`t` arms Trim instead of
Text box).

## 8. What I would do first

Six changes, all local, none a redesign:

1. Size handles in screen pixels and stop multiplying by zoom a second time (A-1). One function in
   `src/sheet/draw-ui.ts`.
2. Point the handle layer at Devices as well as Shapes (A-11), and give a Device's Figure a screen-px
   floor so it is not a 3.5 px dot.
3. Emit a transparent `fill` hit clone for closed Shape kinds (A-2).
4. Wire `−`, `+` and `Ctrl+1`, and delete the placeholder tooltip (A-3, A-5).
5. Render the split face from the same value the status strip reads (B-1).
6. Give `.rail-foot` `flex-shrink: 0` and a min height, print a Block's Series only when it differs
   from its name, and write the Viewport's empty-state sentence (B-2, B-3, C-1).

After that, re-run the handle and hit-target measurements rather than the walk — `npm run test:walk`
and `npm run test:audit` were both fully green with every one of these defects present, so neither
suite can tell you when they are gone. Add an assertion that a corner handle's client rect is at
least 7 × 7 px at `Fit sheet`, and that a click at a closed Shape's centroid selects it.
