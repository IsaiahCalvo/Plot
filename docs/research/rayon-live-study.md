# Rayon live study: measured chrome, type, motion, and flows

Studied 2026-09-28 in the live editor (Rayon version **4.283.0**), signed in, on a blank test model. Playwright Chromium at **1440 x 900, device scale 1**, then once at **390 x 844**. Every number below is from `getComputedStyle` / `getBoundingClientRect` in the running app, or from the page's own `:root` tokens and `@keyframes`, unless it says "pixel sample" (read from a screenshot). Emotion class labels (`css-xxxx-Label`) are named so a builder can grep them.

Shots are in `docs/research/rayon-live-shots/` (30 images). This file supersedes `rayon-public-study.md` where they disagree; section 9 lists the corrections.

Setup notes: onboarding (Construction manager, Just me, Contractor, 2D drafting, Search, "Yes, very often", AutoCAD, With a mouse) auto-creates a sample model copy and sets the **ACAD shortcut set** and **Command line** mode. So tooltips below show AutoCAD keys (`PLINE`, `QDIM`). Headless Chromium must send a normal Chrome user agent or Rayon shows "browser not supported". The realtime socket often read `DISCONNECTED` through the proxy; drawing still worked.

![Blank editor](rayon-live-shots/01-editor-blank-1440.png)

## 1. Frame layout at 1440 x 900

| Region | Box (x, y, w x h) | Style |
|---|---|---|
| Icon rail `StyledRoot` | 0,0 44 x 900 | `border-right: 1px solid #f0f0f0`, padding `5px 0`. No fill (page white). |
| Rail button `StyledTrigger` | 43 x 34 hit box, stacked with no gap | Glyph 20 x 20, color `#737373` idle, `#363636` hover. Hover and active draw a `::before` square **28 x 28, radius 7, inset 3px 7.5px**; hover fill `#f5f5f5`, active fill `#f0f5fc` with blue `#0066ff` glyph. |
| Rail separators | 20 x 2 at x 12, radius 2, `#f0f0f0` | Split rail into pairs. |
| Left panel `LeftSider` | 44,0 **264** x 900 (default; **closed on first open**) | White, `border-right: 1px solid #f0f0f0`, `transition: width 50ms linear`. Drag handle `ResizableHandle` 6 px wide at its right edge, `cursor: e-resize`, no visible line on hover. Width clamps **264 min, 528 max**. |
| Canvas | Fills between panels (308..1176 with panel open, 44..1176 closed) | `canvas.RenderingCanvas`. Canvas **resizes**; panels do not overlay it. |
| Right panel `ModelEditorRight` | 1176,0 **264** x 900 | White, `border-left: 1px solid #f0f0f0`. Always open. Header `ModelEditorRightHeader` 48 tall, padding `0 8px`, gap 6. |
| Dock stack `ModelEditorMainToolBar` | full width, absolute, bottom, `z-index: 300`, gap 8 | Holds `StackCommandBars` (column, **gap 10**). Dock bar bottom sits **16 px** above the window bottom (816 + 68 = 884). |
| Dock bar `EditorBarContainer` | 416,816 **608 x 68** | White, **radius 12**, `--ds-shadow-default`, padding 5. Centered on the canvas area. |
| Bottom-right strip | y 866, 28 tall | Snap toggle 28 x 28 (active: `#f0f5fc` fill, blue glyph) + 20 x 20 caret (radius 4); scale button 189 x 28, radius 7, text 500. |

Rail order (tooltip text, shortcut): Menu; **Layers** `Alt 1`, **Pages**; divider; **Blocks** `Alt 3`, **Styles**; divider; **Tables**, **Custom properties**; divider; **Comments**, **AI**. Bottom: Notifications, Switch theme `⇧D`, AI documentation, Keyboard shortcuts `Alt Q`, Support. Clicking the active rail icon closes the panel; clicking another swaps content with **no animation** (open is instant; only width changes use the 50 ms transition).

![Layers panel](rayon-live-shots/03-layers-panel-open.png)

## 2. Type (all measured)

| Use | Family / size / weight / line height | Color |
|---|---|---|
| Body default (everything inherits) | `Geist, sans-serif` **12 / 400 / 16**, letter-spacing **0.1px** | `#131313` |
| Panel section title ("Model", "Canvases", "Layers") | 12 / **600** / 16 | `#131313` |
| Sub-section title ("Styles", "Properties") | 12 / 500 | `#131313` |
| Field label ("Name", "Stroke scale") | 12 / 400 | `#737373` |
| Field value, tree row | 12 / 400 | `#131313` value; tree rows `#4b4b4b` |
| Buttons (all kinds) | 12 / **500** | per kind |
| Active canvas row | 12 / 500; kind tag ("Model") 12 / 400 `#999999` | |
| Shortcut hints (menus, tooltips, palette) | **`Geist Mono`** 12 / 500, letter-spacing **0.5px** | `#999999` (in a highlighted palette row `#69a1f5`) |
| Tooltip | 12 / 500 | `#363636` |
| Command prompt | 12 / 400 `#4b4b4b`; key words in `<b>` **700** | |
| Tag / badge ("DISCONNECTED", "PRO") | **9 / 600**, uppercase, letter-spacing 0.2px | `#4b4b4b` on 10% tint, radius 9, padding `0 5px`, inset 1px ring at 30%, `backdrop-filter: blur(5px)` |
| Selection bar "Selecting" | 12 / 500 at **opacity 0.6**; object name 12 / 500 full | |
| Edit bar "Editing" | 12 / 500 white at opacity 0.6; name white | |
| Dialog title | 12 / 600; description 12 / 400 `#737373` | |

There is no 11, 13 or 14 px text anywhere in the editor chrome I measured. The only sizes are **12** (everything) and **9** (badges).

## 3. Tokens, radius, shadow, controls

`:root` tokens read live (light). They match the public study's list, plus these it lacked: `neutral-450 #808080`, `neutral-800 #252525`, `accent-1-200 #c6d9f6`, `accent-1-400 #69a1f5`, `accent-1-800 #0d3b80`, `accent-1-900 #0d336c`, `divider #f0f0f0`, `hover-on-bg-elevated #f9f9f9`, `bg-elevated-inverted #131313`, `overlay-opacity .1`, `asset-border-color #00000012`, avatar fill `spectral-02 #ff8763`. Dark (`[data-theme="dark"]`): `neutral-00 #101010`, `50 #191919`, `100 #232323`, `150 #242424`, `200 #2c2c2c`, `500 #999`, `600 #a7a7a7`, `900 #f4f4f4`, `accent-1-50 #17273f`, `accent-1-600 #3888ff`, `accent-1-700 #659bec`; `bg-elevated` becomes `neutral-50`, hover becomes `neutral-200`.

**Shadow.** Every floating surface (dock, command bars, menus, popovers, toasts, dialogs, minimap, template panel, table panel, selected segmented thumb) uses exactly `0 0 0 .5px #00000008, 0 1px 3px #0000000d, 0 2px 10px #0000001a`. Docked panels use a 1 px `#f0f0f0` line instead.

**Radius, by measured surface.**

| Radius | Where |
|---|---|
| 2 | layer color pill, rail separators |
| 4 | 20 x 20 icon buttons (tree row actions, dock group caret, snap caret, toast close), checkbox |
| 6 | segmented-control thumb (inside a 7 px track with 1 px padding) |
| 7 | every 28 px control: buttons, inputs, selects, tabs, menu item highlight, palette row, tree row, canvas row |
| 8 | tooltip |
| 9 | table template cards, minimap, badges |
| 10 | blue edit bar ("Editing View") |
| 11 | dropdown menus, context menu, select popover, toast |
| 12 | dock bar, command bars, mode-toggle bar, selection bar |
| 15 | side popover panels (templates, table), dialogs |
| 20 | table filter chips |
| 50% | avatar (24 x 24) |

**Controls (heights all 28 unless noted).**

| Control | Measured |
|---|---|
| Primary button (Share, Done, toast action) | bg `#0066ff`, text white 12/500, radius 7, padding `0 12px`, gap 4; hover bg **`#0a50ba`** (instant, no transition) |
| Secondary button (Insert, Add fill, Create page) | bg `#f5f5f5`, text `#131313` 12/500, radius 7, padding `0 12px` |
| Ghost icon button (panel header `+`, `...`, search) | 28 x 28, glyph `#737373`, no fill; hover bg `#f5f5f5`, glyph `#4b4b4b` |
| Tinted button ("Edit" in selection bar) | bg `#f0f5fc`, text `#0066ff`, padding `5px 20px` |
| Text input `InputContainer` | bg `#f5f5f5`, 1 px transparent border, radius 7, padding `4px 6px`; hover border **`#d4d4d4`**; focus border **`#0066ff`** (no ring, no outline) |
| Joined input (Stroke scale `19/64" =1'`) | left part radius `7 0 0 7`, 20 px action button radius `0 7 7 0`, both `#f5f5f5` |
| Select trigger | bg `#f5f5f5`, radius 7, padding `2px 7px 2px 8px`, gap 8, chevron right |
| Segmented toggle `ToggleGroup` (Show/Hide, Off) | track `#f5f5f5` radius 7 padding 1 gap 2; item 26 tall radius 6; selected item white 12/**500** with the float shadow and `outline: 1px solid #ffffff12`; idle item text `#737373` 12/400; hover `#4b4b4b` |
| Tabs (My blocks / Libraries, Actions / Blocks) | 28 tall, padding `2px 12px`, radius 7; active bg `#f5f5f5` + `inset 0 0 0 1px #ececec`; idle text `#737373` |
| Checkbox | 16 x 16, bg `#f5f5f5`, 1 px `#d4d4d4`, radius 4 |
| Focus ring (keyboard) | `box-shadow: 0 0 0 2px #9fc1f4` (seen on dialog close) |
| Disabled | `opacity: 0.4` (Copy/Cut with nothing selected, reset button, Present) |
| Filter chip (table) | 24 tall, bg `#f5f5f5`, 1 px `#ececec`, radius 20, padding `4px 8px`; active chip text `#0066ff` |

**Right panel grid.** Rows 28 tall (`Row-disable-RowInput`), label column x 1197..1273, value column starts x **1279** and is **152.8** wide (235 row minus 76 label minus 6 gap = 65%). Double inputs (X,Y / W,H) are two **73.4** wide fields with 6 px gap. A lock toggle 20 x 20 sits in the label column before W,H. Section header (`Title`) 16 tall with a 12 px chevron at x 1188; section padding gives **34 px row pitch** (28 + 6). Sections end with a 1 px `#f0f0f0` `PanelSeparator`. Panel content inset: 20 px left of text (1197 vs 1177), 8 px right.

**Layers panel.** Header `StyledHeaderContainer` 48 tall, title at x 54 (panel padding 10). Canvas list rows 28 tall, gap 2, radius 7, padding `0 12px 0 8px`; the active canvas row gets `#f5f5f5` and 12/500 text. Layer tree rows `treeItemContainer` 28 tall, radius 7; hover bg `#f5f5f5` at 60% alpha; chevron button 26 x 28 `#999`; color pill 5 x 14 radius 2 with 1 px white border; active-layer mark is a filled black check circle at the row's right (20 x 20 button). A selected layer row shows a 1 px blue outline (shot 12).

## 4. Floating surfaces

| Surface | Box | Style |
|---|---|---|
| **Dock** `EditorBarContainer` | 608 x 68, padding 5 | Inner `ToolbarFlex` 598 x 58. Groups `ToolbarGroupGrid` are 2 rows of **28 x 28** buttons, **2 px** gap both ways (so 58 tall). Each group is followed by a **16 x 58 caret column** (`ToolbarDropdownTriggerButton`, radius 4, `^` glyph) and a separator container 16 wide (padding `0 7px`) holding a **2 x 58 bar, `#f0f0f0`, radius 99**. Tool glyph `#4b4b4b`; hover bg `#f5f5f5`; active tool bg `#f0f5fc` glyph `#0066ff`. |
| Dock face icons (ACAD set) | | Col 1: Select / Command line `Ctrl K`. Elements: Wall, Opening `OP` / Zone `Z`, Zone divider `DV`. Shapes: Polyline `PLINE`, Line `L` / Arc `A`, Circle `C`. Annotations: Dimension `QDIM`, Leader `MLE` / Text `DT`, Arrow `AW`. Editing: Copy `CO`, Block `B` / Offset `O`, Move `M`. AI: Generate image, block, plan, tracing. Layout: Page / View `V`. Utilities: Comment `CM` / Distance `DI`. |
| **Dock group menu** (caret) | 160 wide, opens **above**, left-aligned to the caret | radius 11, padding 4, gap 2. Group title row (e.g. "Shapes") 12/400 `#737373`. Items `DropdownCommandItem` 152 x 28, padding `0 8px`, gap 6: 20 px glyph `#4b4b4b`, label 12/400, right-aligned mono shortcut `#999`. |
| **Command bar** (while a command waits) | `EditorBarContainer` **578 x 38**, padding 5 | Row `InstructionContainer` 568 x 28, gap 8: 28 x 28 tool icon on `#f0f5fc` with blue glyph; prompt 12/400 `#4b4b4b` with bold key words; blue **Done** 53 x 28 at the far right. The dock is **replaced**, not stacked. |
| **Argument bar** | `CommandArgumentContainer`, 38 tall, own card, left-aligned above the command bar, 10 px gap | Each argument pill 28 tall, bg `#f5f5f5`, radius 7, padding 8, gap 4: label ("Distance") then value then unit ("ft/in", "°") right-aligned. **Active pill: 1 px `#0066ff` border, text `#4b4b4b`**; idle pill transparent border, text `#737373`. Distance pill 143 wide, Angle 116. |
| **Mode bar** | `CommandBarModesContainer`, 38 tall card, right-aligned above the command bar | Segmented toggles, each item **26 x 26**, radius 6, in a `#f5f5f5` track; groups split by a thin vertical line. Line shows Once/Loop; Polyline adds Line/Arc; Rectangle adds Axis-aligned/Three points; Dimension adds Single/Chained; Page adds Page/Point. Tooltip reads "Arc  A to toggle". |
| **Command line / Ctrl+K** (`CommandLineStyled`) | 578 wide, grows upward: 79 tall empty, 120 with one hit, 232 with five | radius 12, padding 5, gap 6. Top: tabs **Actions / Blocks**. Middle: `Suggestions` list, rows 568 x 28, radius 7, padding 4, gap 8; highlighted row bg `#f0f5fc`, title `#0066ff`, shortcut `#69a1f5`, plus an Enter glyph. Separator 1 px `#f0f0f0`. Bottom row: 28 px search icon tile (`#f0f5fc`), transparent input 496 wide, `x` clear button. **It sits in the dock slot. There is no centered modal palette.** Max 5 results shown. |
| **Selection bar** `FloatingRightBar` | 38 tall card, **right-aligned to the dock's right edge**, 10 px above it | padding `5 5 5 6`, gap 4: "Selecting" (opacity .6) + type ("Path", "Rectangle", "Mixed (3)", "Path (2)") + tinted **Edit** button 62 x 28. Views add a secondary **Override** button. |
| **Edit bar** (inside a view/block) | `EditBreadCrumbsContainer` 518 x 36, bg `#0066ff`, radius 10, padding `4 4 4 12`, gap 6 | "Editing" white .6 + "View"; white **Done** button 64 x 28 (text `#131313`). Canvas gets a **3 px `#0066ff` frame** (`Frame`, z 9999). Content outside the view dims; view border turns dashed. Dock shrinks to 518 wide and dims tools that do not apply. |
| **Tooltip** | 28 tall, e.g. 94.7 x 28 | bg white, **1 px `#ececec` border**, radius 8, padding `5px 9px`, gap 6, **no shadow**. Label 12/500 `#363636`, shortcut Geist Mono `#999`. Rail tooltips open to the right with 6 px gap; dock tooltips open above with 6 px gap. **Open delay about 700 ms, skip delay 0** (moving to a neighbor swaps instantly), **no fade**. |
| **Dropdown / context menu** `StyledContent` | Main menu 180 wide; context menu 180 x 260 | bg white, radius **11**, padding 4, gap 2, float shadow. Items `StyledItem` 172 x 28, padding `0 8px`, gap 6, hover bg `#f5f5f5` radius 7. Checkbox items pad left **25** for the check. Separator 1 px `#f0f0f0` inset 6. Group label rows 12/400 `#737373`. Submenus open to the right on hover, top-aligned to the trigger row. Context menu opens at cursor +2 px x; flips to fit. |
| **Select popover** | Width of trigger content (119 for Unit), opens **5 px below** | radius 11, padding 4, items 28 tall padding `0 8px 0 25px`, blue check on the current value. |
| **Minimap** (`⇧M`) | **180 x 120** at top-right of the canvas, 8 px inset | White, radius 9, float shadow, `z 300`. Content rects fill `#f5f5f5`, 1 px `#d4d4d4`; viewport rect 1 px `#0066ff`, no fill. |
| **Toast** | 434 x 38, top-center, 8 px from top | radius 11, padding `5 5 5 8`, gap 6: info icon, message 12/500 `#4b4b4b`, primary button, 20 x 20 close. Slides **down 3 px** and fades in, 75 ms. |
| **Side popover panel** (templates, table) | Templates 260 x 868 at x 56 y 16; table 792 x 181 at x 319 y 8 | White, radius **15**, float shadow, padding 10 (table: `0 10 10`). Sticky header 28 to 48 tall, title 12/600, close `x` 28 x 28. |
| **Dialog** (phone warning) | 358 wide, top-anchored | radius 15, float shadow, header padding 12; overlay black at **opacity 0.1**. Close button 28 x 28 `#f5f5f5`. |
| **Library card** (Blocks > Libraries) | Panel widens to **~523 px** (to x 567) with a 139 px filter column | Card preview 167.5 x 100.5 on `#f9f9f9`, name 12/500 ellipsis, size line 12 `#737373`. |
| **Table template card** | 244 x 56 | bg `#f9f9f9`, 1 px `#f5f5f5`, radius 9, padding `10 10 10 12`; hover bg `#f5f5f5` border `#ececec`. |
| **Data table** | header row 36 tall | Header cells bg `#f9f9f9`, 1 px `#ececec` right and bottom borders, 12/400; column menu caret 20 x 20; footer aggregates ("Count 0", "Sum -") 12/600. |

![Command bar](rayon-live-shots/10-command-bar-typed-distance.png)

![Command line](rayon-live-shots/22-ctrl-k-command-line-results.png)

## 5. Motion (measured)

Captured with Chrome's animation playback slowed to 10% (`Animation.setPlaybackRate 0.1`) plus the live `@keyframes` list.

| What | Animation |
|---|---|
| Dropdown, dock group menu, main menu, zoom menu, snap menu, context menu | `kf_show` (opacity 0 to 1) **+ `kf_enter_slide_up` (translateY 3px to 0)**, both **75 ms ease-in-out**. Exit: `kf_hide` + `kf_exit_slide_up` (to -3px). |
| Select popover, toast | `kf_show` + **`kf_enter_slide_down`** (translateY -3px to 0), 75 ms ease-in-out |
| Dialog | `kf_show` + `kf_dialogTopSlideUp` (5 px) or `kf_dialogCenterSlideUp` (5 px), 75 ms; overlay `kf_overlayShow` 0 to 0.1 |
| Tooltip | **No animation.** Appears after about 700 ms hover, then instant between neighbors. |
| Left panel open, close, swap | **Instant** (no animation). Only drag-resize uses `width 50ms linear`. |
| Dock to command bar swap | **Instant** (no crossfade). |
| Hover fills on every button, menu item, row, toggle | **Instant**: their CSS sets `transition: unset`. |
| Scrollbar | background `160ms ease-out`; ScrollArea thumb `background-color .1s` |
| Template thumbnails | `transform .2s` (hover zoom) |
| Toast close button | `opacity .1s` |
| Mobile variants (unused on desktop) | `kf_enter_slide_up_mobile` 10 px + scale .98; drawer `translateY(100%)` |
| Wheel zoom | **Instant**, no easing. One 100 px wheel step = **x 1.667** (5/3) scale, anchored at the cursor. |
| Tokens | `--ds-animation-duration-default: 75ms`, `-slow: .3s`, `-timing-fn-default: ease-in-out` |

![Menu before, mid, after](rayon-live-shots/08-dock-menu-before-mid-after.png)

## 6. On-canvas feedback (pixel samples, canvas-drawn)

| Thing | Look |
|---|---|
| Draft line while drawing | 1 px black; start and cursor marked with small blue `+` crosshairs |
| Live length and angle | **Blue pills** (about `#3b82f6` fill, white 10 to 11 px text) rotated along the segment: length at the segment middle, offset to one side; angle near the start point. Rectangle shows width under the bottom edge and height rotated 90° beside the left edge. |
| Hover on an object | stroke turns blue (`~#4077d8`), no handles |
| Selected object | stroke blue **~2 px `#3b82f6`**, bbox corner handles **8 x 8 white squares with 1 px blue border** (lines get handles on the two ends only). Multi-selection shows one bbox around all. |
| Snap cursor | blue crosshair (about 30 px arms) |
| Snap markers | **purple/violet** outline glyphs about 10 px: endpoint **square**, midpoint **triangle**; legend in the snap menu: center circled X, nearest hourglass, perpendicular foot, quadrant diamond, intersection X |
| Smart guides while dragging | **magenta** lines with tick marks at aligned edges and centers |
| Move preview | dotted rubber-band line base to cursor, ghost of the selection, distance and angle pills |
| Offset preview | dashed perpendicular tick with a distance pill, ghost of the offset shape |
| Dimension placing | extension lines dotted, dimension line with arrow ends, text "6'-6 3/4"" in Geist; linked endpoints show small purple squares |
| Window select (drag left to right) | fill `#0066ff` at about 4% (`#f6f9ff`), **solid** 1 px `~#99befb` border; picks only fully enclosed objects, which pre-highlight blue while dragging |
| Crossing select (drag right to left) | same fill, **dotted** border; picks anything touched |
| Page on paper canvas | white sheet on `#f4f4f6`; label chip "1 - Page" above the top-left corner (white, 1 px gray border, rounded) |
| View | caption "View – Model canvas" 9 to 10 px gray above the frame's top-right |

![Snap markers](rayon-live-shots/14-snap-endpoint-midpoint.png)

![Window vs crossing](rayon-live-shots/30-window-vs-crossing-select.png)

## 7. Interaction patterns

**How a command runs (Command line mode, ACAD keys).**

1. Start it from the dock, a group menu, or by **typing anywhere on the canvas**. Typing opens the command line in the dock slot with live matches (`m` lists Move, Mirror, Upscale image, Trim, Text; `rec` gives Rectangle). **Space or Enter runs the top match.** Ctrl+K opens the same bar empty.
2. The dock is swapped for the **command bar**: tool icon, a one-line prompt with bold nouns ("Set first **point**"), and **Done**. Mode toggles appear in their own card above-right; argument pills appear above-left **only after the first point** ("Set another **point** or type **distance**").
3. Typing digits goes straight into the active argument pill (blue border). Enter commits the typed value.
4. The right panel switches to **Command**: Active layer select plus **Active style** (Shape: Fill "Add fill", Stroke "2 mil"; Annotation: text color and size, font, font style, stroke, extension lines, ends, size, head Text/Block, and Active properties Orientation and Scale for Dimension).
5. In-command keys: **A** toggles the main mode (Polyline Line/Arc worked live), **L** once/loop. Esc **throws away** the in-progress command content. Done or Space finishes and keeps it.
6. **Once mode is the default.** Line ends after the second point; Rectangle after the second corner; Move after the destination; Offset after one Enter. The new object is left **selected**, and the dock returns with the selection bar ("Selecting Rectangle | Edit").
7. **Space with nothing typed repeats the last command**, and remembers its last value (Offset came back with "1' 0"" filled in).

Prompts seen: Line "Set first point" → "Set another point or type distance". Rectangle "Set first point" → "Set point or type width / height" (Width, Height pills). Move "Pick start point" → "Pick end point or type a distance". Offset "Set offset distance" (Distance pill from the start). Dimension "Set start point" → "Set end point or type distance" → "Place dimension" (Offset pill). View "Set first point" → "Set point or type width / height". Page "Pick insertion point".

**Select and modify.**

- Click picks; hover pre-highlights blue. Left-to-right drag is a window, right-to-left is crossing (AutoCAD rule). Pressing on a selected object and dragging **moves it directly** with magenta smart guides (no Move command needed). Esc clears the selection.
- Select-then-command works (rectangle selected, then `m` Space goes straight to "Pick start point"). The selection survives and the result stays selected.
- Right panel with a selection: **Selection** (Name with type icon and "Unnamed" placeholder, Layer select plus `>` jump, Status lock and visibility segmented pairs), **Modify** (rotate 90° left/right, flip H/V icons; Anchor 9-dot select "Middle"; X,Y; W,H with lock; Transform "0.0° / 100%" with reset), then the style section (**Shapes** or **Annotations**, with eyedropper, `+` save style, and a 4-dot "swap" icon), **Properties** (Length, Area read-only), **Custom properties**. Multi-select adds counts ("Selection (3)", "Modify (3)") and an **Align** row. A view adds **View** (Origin X,Y and Scale with locks, Canvas select).
- Right-click: on empty canvas, Copy/Cut (disabled), Paste, Paste in place, Delete, Unhide all, Unlock all, Open documentation. On a selection, adds Select similar >, Edit `Ctrl E`, Convert >, Transform >, Group `G`, Block `B`, Arrange >, Hide `Ctrl H`, Lock `Ctrl L`.

**Panels.** One left panel at a time, chosen from the rail, instant swap. Pages panel: header with `...`, export count "(1)", `+`; list of page thumbnails 243 x 145 on `#f5f5f5` with "1 – Page" captions; a paper canvas with no page shows a toast with a **Create page** action. "Create page" drops an A3 page and zooms to it. Tables: empty state with four template cards; picking one opens the **table as a floating 792 px card over the canvas** (not in the left panel), with Insert, source select ("Model canvas"), `...`, full-screen and close. Blocks: My blocks / Libraries tabs; Libraries widens the panel and adds a filter column. Styles: My styles / Libraries with collapsible Shapes, Walls, Texts, Annotations. Views: select a view, then **Edit** enters it (blue frame, blue edit bar with Done).

**Menus.** Hamburger: Back to models, Create new model, Duplicate model, Show templates, Show history, Import >, Export >, Edit >, View >, Preferences >, "Version 4.283.0". Preferences: Canvas settings (Wireframe `⇧W`, Grid `⇧G`, Axis `⇧A`, Minimap `⇧M`, Length >, Area >, Angle >), Model settings (Snapping >, Strokes >, Currency >, Show layer state), User settings (Navigation mode, Zoom direction, Appearance, Language, **Command mode: Shortcuts / Command line**, **Shortcut set: Default / ACAD (eng) / Default (fr) / ACAD (fr)**). Scale bar menu: Length, Area, Angle, Zoom in `+`, Zoom out `-`, Zoom to selection `⇧Z`, Zoom to next cluster `Ctrl 9`, Zoom to origin `Ctrl 0`, 50 / 100 / 200%. Snap menu: ten snap kinds with glyph legend, Grid, Axis, Snapping `⇧P`, Auto-link annotations, Cursor magnet effect.

## 8. Phone width (390 x 844)

Rayon has **no phone layout**. At 390 px the rail (44), left panel (264) and right panel (264) keep their widths, the canvas collapses to **0 px** (82 px with the left panel closed), and the 608 px dock is centered off-screen (x -109). A dialog "Enhance Your Drawing Experience! Maximize your browser window to unlock all of Rayon's features." appears, plus a toast "Your drawing is out of view" with Show / Display minimap. Rayon's own unsupported list names Chrome for Android and Safari iOS. **Plot has nothing to copy here and must design its own phone layout.**

![Phone](rayon-live-shots/31-phone-390-no-layout.png)

## 9. Corrections to `rayon-public-study.md`

| Public study says | Live app shows |
|---|---|
| Icon rail about 37 wide | **44 wide** (43 px buttons + 1 px border). Glyphs 20 px; the 28 px square is a `::before` highlight, inset 3 / 7.5 px. |
| Rail pairs: Layers, Pages / Blocks, Styles / Tables, **Properties** / Comments, AI | Pair 3 is Tables / **Custom properties** (tag icon). Bottom of rail: Notifications, Switch theme, AI documentation, **Keyboard shortcuts `Alt Q`**, Support. No "collapse panel" or "library" button. |
| Left panel always shows Layers; `Alt 1`.. opens panels | Left panel is **closed** on a new model; clicking the active icon closes it. Resizable 264 to 528 px by a 6 px handle. |
| Left panel padding 6 px | Panel content padding **10 px** (titles at x 54 in a panel starting at 44). |
| Dock about 560 x 66, 20 px above the bottom, radius about 12 | **608 x 68**, **16 px** above the bottom, radius 12, padding 5. Groups are **2 x 2 buttons plus a 16 px caret column**, separators 2 x 58 `#f0f0f0`. |
| Command bar min width 578 | Confirmed 578, but it is **38 tall** and the argument pills and mode toggles are **separate cards** above it (10 px gap), not a top row of the same card. |
| Argument pills are the `neutral-100` "tab" style | Pills are 28 tall, padding 8; the **active one has a 1 px `#0066ff` border**. Units show inside the pill on the right. |
| Ctrl+K opens a palette only in Shortcut mode | Ctrl+K also works in Command line mode. Both modes use the **same bar in the dock slot** (tabs Actions / Blocks, max 5 rows). No centered palette. |
| Selection bar "floats over the dock area" | It is a separate 38 px card **right-aligned to the dock**, 10 px above it; the dock stays. |
| Minimap top-right with gray and blue rectangles | Confirmed, **180 x 120**, radius 9, **off by default**, toggled by `⇧M`. |
| Floating panels radius 12, dialogs 15 | Menus, selects, toasts **11**; dock and bars **12**; tooltips **8**; side panels and dialogs **15**; cards **9**. |
| Tooltips 200 ms open delay | About **700 ms** open delay, 0 skip delay, no fade. Tooltips have a **1 px `#ececec` border and no shadow**. |
| Popovers fade 75 ms | Fade **plus a 3 px slide** (up for menus that open upward, down for selects and toasts), 75 ms ease-in-out. |
| Dialog overlay 10% black | Confirmed (`--ds-overlay-opacity .1`). |
| Section titles 12 semibold; size census 12, 13, 11, 14, 10 | In the chrome only **12** and **9** (badges) appear. Buttons 12/500 everywhere. |
| Properties value column 65% | Confirmed: 152.8 of 235. Row pitch **34** (28 + 6). |
| Zoom to fit `⇧F`, zoom to selection `F` | Scale-bar menu lists Zoom to selection **`⇧Z`**, next cluster `Ctrl 9`, origin `Ctrl 0`, no fit entry. |
| Snaps: Endpoint ... Grid (ten) | Eleven rows: adds **Axis**. Menu also has Auto-link annotations and Cursor magnet effect. |
| Right panel empty: Model and Canvas | Confirmed. Canvas section rows: Name, Display (Wireframe Off), Grid, Axis, View borders, Stroke scale, Background, Active layer, Unit (+ `...`), then Custom properties. Top row: avatar 24 px, sync badge or history clock (green dot when saved), Present (disabled .4), Share 57 x 28. |
| Selected: Layer, Status, Modify, style, Properties | Adds **Name** row, **Anchor** 9-dot select, **Transform** "0.0° / 100%" button with reset; multi-select adds **Align** row. |
| Hover and press states fade | Hover is **instant** (`transition: unset` on buttons, items, toggles). |
| No top bar | Confirmed. |
| Tables open in the panel | A table opens as a **floating 792 px card** at the top of the canvas; the Tables panel lists tables. |
| Blocks library "more than 60,000" | The live panel says "Browse **1,000+** blocks" (free plan view). |
| Canvas default grid visible | New model canvas: Grid **Hide**, Axis Hide, background `#FFFFFF`, stroke scale `19/64" = 1'`, unit Feet/inches (from the AutoCAD/US onboarding); paper canvas `#F4F4F6`, 1:1, centimeters. |
| Phone | Not covered before. Rayon has **no phone layout** (section 8). |

## 10. Build notes for Plot

- Copy the numbers in sections 2 to 6 as tokens: 12/16 Geist with 0.1 px tracking, 28 px controls, radius 7 / 11 / 12 / 15, one float shadow, `#f0f0f0` dividers, `#f5f5f5` fills, `#0066ff` accent with `#f0f5fc` tint.
- Keep hover instant and give popovers 75 ms fade plus 3 px slide. Keep panel swaps instant.
- Build the command flow as three cards stacked over the dock slot (arguments left, modes right, prompt bar below), swapped in with no animation.
- Put the command line in the dock slot, not a modal. Type-anywhere plus Space-repeats-last are the two habits AutoCAD users will expect.
- Phone width needs Plot's own design; Rayon gives up there.

## 11. Scroll area (measured 2026-09-29, Rayon 4.284.0)

Measured live on the OB Minimized model at 1440 x 900 (and 1440 x 420 for Layers, whose tree does not overflow at 900), by wheeling each region, hovering its bar and dragging its thumb, reading `getComputedStyle` / `getBoundingClientRect` 60 ms after each step and sampling the bar's `data-state` every 50 ms. Every scroller in the editor is the same component: Emotion `ScrollArea` (`css-tx4pv-Scrollbar e1y3x4dh1` holding `css-jo0uvs-Thumb e1y3x4dh0`) over Radix ScrollArea with `type="scroll"`. The Blocks list, Libraries grid, Layers tree, properties panel and select menus (the Page Format list) all measured identical. Radix Themes' `rt-ScrollAreaThumb` (`background-color .1s`, the line in section 5) only dresses the Tables card, not the panels.

| Property | Value |
|---|---|
| Model | **Overlay.** The viewport has `scrollbar-width: none`, gutter 0; the bar is `position: absolute`, flush to the viewport's right edge, full height (`top 0`, `bottom 0`). Content never reflows for it. |
| Track (`Scrollbar`) | **8 px** wide (`SCROLLBAR_SIZE = 8`), `padding: 2px`, `border-radius: 8px`, `display: flex`, `touch-action: none`. Background transparent at rest. |
| Track hover / drag | background **`rgba(0, 0, 0, 0.1)`** (pixel sample `#e5e5e5` on white), `transition: background 160ms ease-out`. The whole 8 x full-height track becomes a grey pill. |
| Thumb | `flex: 1`, so **4 px** wide (8 minus 2 x 2 padding), background **`#d4d4d4`** (`--ds-color-neutral-300`; `#424242` in dark), `border-radius: 8px`. **Does not thicken or darken** on hover or drag. `transition: all` with no duration, so size and position jump. |
| Thumb hit area | `::before` centred, `min-width: 22px; min-height: 22px`. |
| Thumb length | `ratio x (track - 4 px padding)`, floor **18 px** (Radix). E.g. Blocks list 803 tall / 10 800 content: thumb 59.4 px. |
| Inset | 2 px from the track's ends and sides (the padding); the track itself sits at 0 from the viewport edge. In a menu the track sits in the popover's right padding (menu viewport 1169..1428, track 1424..1432). |
| Show | Mounted the moment a scroll starts (`data-state="visible"`, opacity 1, no fade-in). **Not** shown on hover of the region, only on scroll. |
| Hide | Unmounted **with no fade** about **700 ms** after the last scroll event (Radix: 100 ms scroll-end debounce + `scrollHideDelay` 600). Samples: visible through 649 ms, gone by 703 ms after the wheel step. Pointer on the track keeps it; leaving restarts the 600 ms. |
| Drag | Pointer capture on the track; the thumb follows 1:1 along travel. Track background stays tinted while dragging. |
| Phone (390 x 844) | Same component, same 8 px bar at x 299 of the Blocks list; Rayon has no phone layout (section 8). |

Shots: `docs/ui/build-v3/scroll-design-system/rayon-{blocks,libraries,layers,properties,menu,phone-blocks}-{rest,hover,drag}.png`, with Plot's matching shots beside them in the same folder.
