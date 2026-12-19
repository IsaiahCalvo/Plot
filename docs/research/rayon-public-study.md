# Rayon public study: look, feel, and verb list

Studied 2026-09-28 from public pages only. No sign-in. Sources:

- Docs at `docs.rayon.design` (the `.md` version of every page in `llms.txt`), plus 147 screenshots and GIFs from those pages.
- The sign-in page `www.rayon.design/app/auth/signin`, read with Playwright (computed CSS).
- The editor's own public CSS and JS bundles, which the sign-in page loads from `/app/assets/` (`style-*.css`, `ToastProvider-*.js`, `ModelEditorPage-*.js`). The editor's styles are Emotion CSS-in-JS, and the component names ship in the bundle (`label:` fields), so the sizes below come from real code, not guesses.
- The marketing site `www.rayon.design`.

Two things to know first:

1. **The docs screenshots are older than the live app.** Most show an indigo accent (about `#4c61e9`) and an Inter-like face. The live code and the newest screenshots (July and August 2026 updates) use **Geist** and a **pure blue `#0066FF`**. Trust the code numbers below over the old pictures.
2. **Most doc pictures are 1.5x.** A full-window shot is 2160 px wide for a 1440 px window. Pixel sizes measured from them are divided by 1.5. They match the code (left panel 264 px both ways).

Saved screenshots are in `docs/research/rayon-shots/` (15 images, named by what they show).

## 1. Chrome layout

![Empty model canvas](rayon-shots/editor-empty-model-canvas.png)

![Paper canvas with a sheet](rayon-shots/editor-paper-canvas-sheet.png)

The editor is one full-window frame with no top bar. Left to right:

| Region | Size (CSS px) | What is in it |
|---|---|---|
| **Icon rail** (`StyledNavbar`) | about 37 wide; 28 px icon buttons (`--navbar-item-visual-size: 28px`) | Menu (hamburger) on top. Then panel icons in pairs with short divider lines: Layers, Pages / Blocks, Styles / Tables, Properties / Comments, AI. Bottom: collapse panel, dark mode, help, library, support chat. Active icon: pale blue square (`accent-1-50`) with a blue glyph. |
| **Left panel** (`LeftSider`) | **264 wide** (`--left-panel-width`, default 264), 1 px right border in `--ds-color-divider`. Padding 6 px. Width animates 50 ms linear. | One panel at a time, picked from the rail. The Layers panel has a **Canvases** section on top (list of model and paper canvases, each 40 px row with its kind on the right) and **Layers** below (header with `...`, search, `+`). |
| **Canvas** | Rest of the width | Model canvas: white with a light grid (minor lines every 20 px, a darker line every 5th). Paper canvas: gray `#F4F4F6` with white pages. Page title above each page, like `(1) Page`. |
| **Right panel** (properties) | **264 wide** (`--right-panel-width`, default 264). Always open. | Top row: user avatar, sync/history clock (green dot when saved), Present (play) button, blue **Share** button. Then collapsible sections. With nothing selected it shows **Model** (Name, Owner, Visibility) and **Canvas** (Name, Active layer, Wireframe On/Off, Grid Show/Hide, Axis, View borders, Unit, Stroke scale, Background). With a selection it shows Layer, Status, **Modify** (rotate, flip, align icons, Anchor, X,Y, W,H with lock, Rotation with slider), then the style section, then **Properties** (Length, Area), then **Custom properties**. During a command it shows **Command** (Active layer, Active style). |
| **Bottom right of the right panel** | 1 px top border | Snapping magnet toggle with a `^` menu, a divider, then a **scale bar** that reads like `1.15 m` and opens the zoom and units menu. |
| **Dock** (main toolbar) | Floating, centered at the bottom of the canvas, about **560 wide x 66 tall**, 20 px above the bottom (`StyledBottomRow bottom: 20px`, grid `1fr auto 1fr`, 16 px side padding). White, radius about 12, `--ds-shadow-default`. | **Two rows** of 28 px icon buttons in six groups split by 2 px gray bars. Each group ends with a `^` that opens the full list. See section 5 for groups. First column: Select (top) and Command line `>_` (bottom). The active tool gets the pale-blue square. |
| **Command bar** | Replaces the dock while a command runs. Min width **578** px (`CommandLineStyled`, `StackCommandBars`). Stack gap 10 px. | Top row: **argument pills** on the left (`Distance m`, `Angle °`), **mode toggles** on the right (a segmented pill). Bottom row: the step icon, the prompt with the key word bold ("Set another **Point** or type **Distance**"), and a blue **Done** button on the right. |
| **Selection bar** | Floats over the dock area | "Selecting Path" pill, and for blocks and views: **Edit** and **Override** buttons. |
| **Minimap** | Floating card at top right of the canvas, just left of the right panel (`top: 8px; right: panel + 8px`) | Gray rectangle for content, blue rectangle for the current view. Added July 2026. |
| **Canvas switcher overlay** | 170 wide, top-left 8 px, radius 7+5 | Quick switch between canvases. |

![Dock groups](rayon-shots/dock-tool-groups.png)

![Command bar anatomy](rayon-shots/command-bar-anatomy.png)

![Live wall command](rayon-shots/command-bar-live-wall.jpg)

![Right panel, nothing selected](rayon-shots/right-panel-model-and-canvas.png)

![Snapping and scale bar](rayon-shots/bottom-right-snap-and-scale-bar.png)

There are **no page tabs and no canvas tabs.** Canvases are a list at the top of the Layers panel. Pages live on the paper canvas and in the Pages panel, and they number themselves by position on the canvas (left to right, then top to bottom).

Menus: the hamburger opens Back to models, Create new model, Duplicate model, Show history, Import, Export, Edit, View, Preferences, and the version (4.28.0 in the newest shot). Preferences splits into Canvas settings (Wireframe `⇧W`, Grid `⇧G`, Length, Area), Model settings (Snapping, Strokes, Currency), and User settings (Navigation mode, Zoom direction, Appearance, Language, Shortcut set, Command mode). The scale bar menu has Length unit, Area unit, Zoom in `+`, Zoom out `-`, Zoom to fit `⇧F`, Zoom to selection `F`, Zoom to 50/100/200%.

![Main menu and preferences](rayon-shots/main-menu-preferences.png)

![Zoom and units menu](rayon-shots/zoom-and-units-menu.png)

## 2. Type

From the editor's global reset (`label: reset` in `ToastProvider-*.js`) and the sign-in page's computed CSS:

| Token | Value |
|---|---|
| Family | **`"Geist", sans-serif`** (Vercel's Geist, SIL Open Font License, so Plot may ship it). Weights bundled: 400, 500, 600, 800. **Geist Mono** for code. Marketing site uses the same face as `GeistSans`. |
| Base | **12 px / 16 px line height**, letter-spacing **0.1 px**, color `neutral-900` `#131313` |
| Numbers | `font-variant-numeric: lining-nums tabular-nums` (columns of numbers line up) |
| Stylistic sets | `font-feature-settings: "ss01" 1, "ss03" 1, "ss04" 1, "ss06" 1, "ss08" 1` (others off) |
| Other | `user-select: none` on the whole app; inputs, buttons, and divs inherit font, size, and line height |
| Weights | Regular 400 (values), Medium 500 (labels, buttons), Semibold 600 (section headers such as **Model**, **Canvas**, **Layers**) |
| Section title | 12 px semibold, `neutral-900` (`StyledSectionTitle`) |
| Field label | 12 px regular, gray (`neutral-500` `#737373`) |
| Tiny caps | 9 px, 600, uppercase, 0.2 px tracking (`typography_uppercase`) |
| Mobile buttons | 14 px, 36 px tall, radius 9 |
| Size census in editor code | 12 px (most), then 13, 11, 14, 10 px. Line heights 16 and 20 px. |
| Sign-in page | Title 18 px 600; labels 12 px 500; inputs 12 px in 40 px tall gray fields |
| Marketing | H1 80 px 800, tracking -3.2 px; nav 14 px 500 |

Links use a dotted underline: `text-decoration: dotted underline 1.5px neutral-350; text-underline-offset: 3px`.

## 3. Color, radius, shadow, border, spacing

Light theme tokens (`--ds-*` in `style-*.css`). Dark theme redefines the same names under `[data-theme=dark]`.

| Token | Light | Dark |
|---|---|---|
| `neutral-00` (panel and page background) | `#FFFFFF` | `#101010` |
| `neutral-50` (hover on elevated) | `#F9F9F9` | `#191919` |
| `neutral-100` (input fields, tab active, argument pills) | `#F5F5F5` | `#232323` |
| `neutral-150` (divider) | `#F0F0F0` | `#242424` |
| `neutral-200` (borders, ghost hover) | `#ECECEC` | `#2C2C2C` |
| `neutral-250` | `#E3E3E3` | `#363636` |
| `neutral-300` (scrollbar thumb) | `#D4D4D4` | `#424242` |
| `neutral-350` | `#B8B8B8` | `#595959` |
| `neutral-400` | `#999999` | `#6C6C6C` |
| `neutral-500` (labels, idle icons) | `#737373` | `#999999` |
| `neutral-600` (tree rows, set values) | `#4B4B4B` | `#A7A7A7` |
| `neutral-700` | `#363636` | `#B9B9B9` |
| `neutral-900` (text) | `#131313` | `#F4F4F4` |
| `accent-1-50` (active tool, selected row) | `#F0F5FC` | `#17273F` |
| `accent-1-100` | `#E1EBFA` | `#1B2E4C` |
| `accent-1-300` (focus ring) | `#9FC1F4` | `#203D68` |
| `accent-1-500` (resize handle hover) | `#3483F9` | `#2965BE` |
| **`accent-1-600` (primary, Share, Done, selection)** | **`#0066FF`** | `#3888FF` |
| `accent-1-700` (primary hover) | `#0A50BA` | `#659BEC` |
| `accent-2-600` (overridden values, purple) | `#8F33EA` | `#AE5DFF` |
| success / warning / danger 600 | `#1C8740` / `#D69105` / `#DC2626` | `#20A967` / `#E6973B` / `#E94444` |
| brand orange (marketing only) | `#FF4800` | same |
| `mode-chrome` | `#4B4B53` | same |
| `glass` (buttons over images) | `#0000004D` + 5 px blur | same |

Measured from the older doc screenshots (same roles, older palette): panel borders `#EBEBED`, paper canvas `#F4F4F6`, grid lines `#EAEAEB`, old indigo accent `#4C61E9`, old active-icon fill `#EFF3FE`.

**Radius.** `--ds-border-radius-default: 7px` on almost every control (46 uses). Floating toolbars and the edit bar: `7 + 8 = 15px`. Floating panels and popovers (`StyledPanel`): 12 px. Dialogs: 15 px. Data grids and dropdown items: 9 px. Small chips: 4 px. Page cards: 2 px. Round avatars: 50%.

**Shadow.** One shadow for everything that floats: `--ds-shadow-default: 0 0 0 .5px #00000008, 0 1px 3px #0000000D, 0 2px 10px #0000001A`. Panels docked to the frame use a 1 px `divider` line instead.

**Borders.** 1 px, `neutral-200` or `divider` (`neutral-150`). Active tab: inset 1 px `neutral-200` ring on `neutral-100`. Focus: `box-shadow: 0 0 0 2px accent-1-300`, no outline. Disabled: `opacity: 0.4`.

**Controls.** Standard height **28 px** (18 uses of `height:28px`, tree rows 28, tabs min 28, argument pills 28). Bigger rows 36 to 40 px (dropdown items 36, canvas rows 40). Icons 16 or 20 px. Primary button: white on `accent-1-600`, hover `accent-1-700`. Ghost: no fill, hover `neutral-100`. Secondary: `neutral-100` fill. Segmented On/Off toggles: gray track, white selected thumb with a soft shadow. Properties rows are a grid: label left, value column **65%** wide (`--panel-value-column-base-width`), 6 px column gap, section content indented 20 to 22 px.

**Spacing.** A 2 px step: gaps of 4, 6, 8 px dominate (81, 71, 67 uses), then 2, 10, 12, 16. Padding mostly 8 px, then 4, 6, 10, 16. Popover padding 4 to 10 px, popover widths 220 to 260 px, dropdown min width 160 or 236 px.

**Layers.** `--ds-z-index-default: 10`; floating tools and popovers 300.

## 4. Motion

| Token or rule | Value |
|---|---|
| `--ds-animation-duration-default` | **75 ms** |
| `--ds-animation-duration-slow` | **300 ms** |
| `--ds-animation-timing-fn-default` | `ease-in-out` |
| Reduced motion | both durations set to **0 s** under `prefers-reduced-motion: reduce` |
| Popovers, selects, dropdowns | fade (`kf_show` / `kf_hide`, opacity 0 to 1) at 75 ms ease-in-out |
| Dialogs | fade plus a **5 px** slide up (`kf_dialogCenterSlideUp`); overlay fades to 10% black |
| Left panel width | `transition: width 50ms linear` |
| Scrollbar | 8 px wide, background fades in on hover at 160 ms ease-out |
| Toolbar show/hide | opacity, ease-out |
| Tooltips | 200 ms open delay, 300 ms skip delay (editor uses 0 skip delay) |
| Marketing site buttons | color and background 0.2 s linear |

The feel is **almost instant**. Nothing slides far. Only fades and tiny 5 px moves.

## 5. Verb list

### How a command runs

- Tools live in the dock or run from keys. **Two command modes** (a user setting): *Shortcut mode* fires on one or two letters with no Enter, and `Ctrl+K` opens the command line. *Command line mode* needs Space or Enter to confirm, and **typing anywhere** opens the command line.
- Two **shortcut sets**: Rayon keys and AutoCAD-like keys, in English or French.
- Every command shows **arguments** (typed values such as Distance, Angle, Radius; typing a number fills the active pill, `↑`/`↓` nudge it, `⇧` for a big nudge) and **modes** (toggles). Fixed keys inside any command: **`A`** flips the main mode, **`B`** the second mode, **`L`** once versus loop.
- Edit tools work both ways: select then command, or command then select then **Done** (`Space` or `↵`). `Esc` cancels and throws the command away.
- When a creation command starts, the right panel shows **Active layer** and **Active style** for what you are about to draw.

### Dock groups (as shown in the docs)

| Group | Face icons (2 x 2) | Full list behind `^` (from the live app, see parity audit) |
|---|---|---|
| (first column) | Select; Command line | |
| **Elements** | Wall, Opening; Zone, Zone divider | Wall, Opening, Zone, Zone divider |
| **Shapes** | Polyline, Line; Arc, Circle | Polyline, Line, Arc, Curve, Circle, Rectangle, Polygon, Guideline |
| **Annotations** | Dimension, Leader; Text, Arrow | Dimension, Angular dimension, Leader, Arrow, Text, Tag, Revision cloud, Page number |
| **Editing** | Copy, Move, Block; Offset, Trim, Explode | Copy, Move, Rotate, Offset, Trim, Group, Ungroup, Block, Unblock, Scale, Join, Mirror, Fillet, Chamfer, Explode, Extend, Align, Boolean, Array, Polar array, Bucket, Break, Divide |
| **Layout** | Page; View | Page, View, Table |
| **Utilities** | Comment; Measure | Comment, Annotate (sketch), Distance, Area |
| AI (newest builds) | AI tools | Image edit, remove background, axonometry, expand, AI tracing, product generation, floor plan from image |

### Shape tools

| Tool | Key | Modes | Arguments |
|---|---|---|---|
| Polyline | `PL` | Line / Arc (`A`) | Distance, Angle |
| Line | `L` | Line / Arc | Distance, Angle |
| Arc | `AC` | Radius / Angle | Distance, Angle, Radius |
| Curve | `CV` | | Distance |
| Circle | `CI` | | Radius |
| Rectangle | `RE` | Axis-aligned / Three points (`M`); added June 2026 | Width, Height |
| Polygon | `PG` | Circumscribed / Inscribed | |
| Guideline | `G` | Horizontal / Vertical / Free (`O`) | |

### Editing tools

Copy `CC` (Distance, Angle), Move `MM` (Distance, Angle), Offset `OO` (Distance), Trim `TR`, Scale `SC` (doc body says `S`; Selection / Model; Scale, Distance), Join `J`, Rotate `RR` (Angle), Mirror `MI` (Copy / Move), Fillet `CF` (Single / All; Radius), Chamfer `CH` (Regular / Irregular; left and right distance; 0 makes a sharp corner), Explode `X`, Extend `TX`, Align `AL` (Unscaled / Scaled; two source and two target points), Boolean `BO` (doc body says `B`; Union / Intersect / Exclude / Subtract), Array `AR` (Distribute / Increment; Count, Distance, Angle), Polar array `AP` (Fill / Angle; Rotate / Don't rotate; Count, Angle), Bucket `BB` (click inside a closed area to make a filled shape; uses all shapes or only the selected ones as bounds), Break `BR` (Point / Entities), Divide `DD` (Count / Distance; Backward / Forward). Block `Ctrl+B`, Unblock `Ctrl+⇧+B`, Group `Ctrl+G`, Ungroup `Ctrl+⇧+G`. July 2026: Fillet, Chamfer, Trim, and Extend accept picking a segment directly with no pre-selection; the cursor shows plus or minus when adding to or removing from a selection.

### Elements (BIM-like)

- **Wall `W`.** Modes Line / Arc, alignment Left / Center / Right (`S`), once / loop. Click start, click end, keep going, Done. Thickness lives in the **wall style**; alignment in wall properties. Helper dimensions on a selected wall are clickable to retype a length. Right-click, Convert, **To free wall** makes the outline a free path (curved or odd shapes); style tokens do not carry over.
- **Opening `OP`.** Pick a door or window from the Opening library, drag it onto a wall, then pick the swing side. Properties: **zone limit** (where the room area stops in the hole: inner, outer, center) and **offset** from the wall spine. Openings follow their wall and also work in free walls (June 2026).
- **Zone `Z`.** One click inside walls makes a room: a filled shape plus a **tag** that shows name and area (for example "Kitchen 11.76 m²"). Clicking outside walls traces an outline instead. Hatch or texture fills get a **Tiling** property (offset and rotation, with a blue on-canvas dot). Double-click to edit points.
- **Zone divider `DV`.** Line / Arc. Draw from wall to wall to split a room.
- **Hosted blocks.** Any block becomes a door-like opening by swapping its insertion **point** for an insertion **line**; it then cuts and snaps into walls.

### Annotations

- **Dimension `DI`.** Single / Chained; orientation Aligned / Horizontal / Vertical / Rotated (`O`). Each dimension has a **scale** so paper-space dimensions over a 1:20 view read in model units.
- **Associative dimensions.** On by default (Preferences, Snapping, Auto-link annotations). A **padlock** by the cursor shows a linked endpoint. Status in the panel: Linked, Partially linked, Unlinked, Mixed. Links on endpoint, midpoint, nearest, perpendicular, and wall intersections. Linked dimensions cannot be dragged until unlinked (minus button).
- **Angular dimension `AD`.** Angle / Arc; Offset.
- **Leader `DR`.** Head is text or a **block** (pick from three default head blocks or a library). Double-click to edit head text.
- **Head options** in the annotation style: Gap, Position (Centered, Below, Above), Rotation (Aligned, Horizontal, Vertical). Manual head moves are saved as a **head transform** (Shear, Rotation, Offset, Scale) with a reset.
- **Arrow `AW`** (Line / Arc), **Revision cloud `RC`** (Rectangle / Polygon), **Text `TT`**, **Tag `TG`** (tied to an entity; `/` inserts a live property of the parent), **Page number `PN`** (live number at the page's bottom-right).
- **Text.** Floating format bar (bold, italic, underline, lists, hyperlink). Links can jump to a saved spot and zoom inside the same model. `/` inserts a property value inline. Text can be overridden per block instance or per view.

### Measurement (takeoff)

**Distance `DS`** (Line / Polyline; running total shows in the command bar; points stay editable after) and **Area `AA`** (click an outline; the area prints at its center; points stay editable). Both also work inside a view and read real model size (June 2026).

### Layers

- Panel header: `...` (Collapse all, Delete unused layers, Show layer state), search, `+` (new layer, view, or page).
- Row (28 px): chevron, a thin **color bar** in the layer color, name, then on hover **eye**, **lock**, and an **active** circle. The active layer shows a filled black check. Hidden layers go 50% gray with a crossed eye.
- Layers nest by drag; list order is draw order (top of list draws on top).
- Layer properties: Name, Color (panel color and wireframe color), Opacity (July 2026), Parent. **Inheritable values**: Color, Opacity, Stroke weight, Dash pattern, Dash scale. An element opts in value by value by clicking a small layers icon inside its Fill or Stroke field ("Inherits from layer").
- **Layer states**: saved snapshots of show, hide, lock, color, and inherited values per canvas. Dropdown under the Layers header with Save as new, Save, Restore, Rename, Delete; reads "Modified" after a change. Per-view when a view is overridden.

![Layer states](rayon-shots/layers-panel-layer-states.png)

![Layer row actions](rayon-shots/layers-row-actions.png)

### Styles

- Four style types: **Shape** (fill, stroke), **Text** (color, size, font, bold and italic, units and formatting), **Annotation** (text, stroke, extension lines, ends such as arrow or dot, head block or text), **Wall** (thickness, fill, stroke).
- Fill types: **Solid, Gradient** (Linear, Angular, Radial, with on-canvas handles), **Texture, Hatch** (built-in patterns or upload a seamless image or a `.pat` file), **Image**.
- Stroke weights are **paper sizes** (0.5 mm, 1/64"). **Stroke scale** (for example 1:40) makes lines readable on a model canvas; paper canvases are fixed at 1:1.
- A style is either the element's own, or a **saved style**. Saved style card shows a swatch, name, and "1 px · solid", with **Edit** (pencil), **Detach** (link), and **Swap** (four-dot grid) actions. Editing a saved style restyles every element that uses it. `+` saves the current style.
- Styles panel: **In model styles** (create, rename, delete unused) and **Libraries**. Publishing styles as a team library from the Share dialog.

![Selection properties](rayon-shots/selection-properties-panel.jpg)

![Edit stroke popover](rayon-shots/edit-stroke-popover-layer-inherit.jpg)

### Blocks

- `Ctrl+B` makes a block from the selection; it lands in **My blocks**. Instances stay tied to the definition.
- **Edit** (`Ctrl+E`, or double-click) changes the definition everywhere. **Override** (`Ctrl+O`) changes style, text, or visibility for one instance; reset with `Ctrl+Alt+O`. **Make unique** (`Ctrl+U`) forks a copy.
- Block panel tabs: **My blocks** and **Libraries** (search over more than 60,000 Rayon blocks plus team libraries), with a filter in the header and a publish button.
- **Block families** group views of the same object (plan, front, side). **Box corners** setting shows, hides, or auto-hides the bounding box handles.
- **Parametric blocks** (gear icon): grips on the canvas plus numeric fields in the panel. Parameters: Segment, Point, Rotation, Flip, Alignment, States. Actions: Stretch, Array, Move, Rotation, Flip, Visibility. Built in "edit in isolation" (`Ctrl+Alt+E`). Stretch Action `PS`, Array Action `PA`.

### Canvases, views, pages

- **Canvas**: a separate 2D space with its own units, active layer, stroke scale, and display settings. **Model** canvas (meters or feet, stroke scale about 1:40, white) and **Paper** canvas (cm or inches, 1:1, gray background with white pages). Created from `+` in the Canvases list; `Alt+C` and `Alt+⇧+C` move between canvases.
- **View `V`**: a live window onto a canvas. Edit (`Ctrl+E`): crop window (or `Ctrl`-drag to crop), **Origin X,Y**, **Scale**, and which canvas it points at, with lock icons on origin and scale. Override (`Ctrl+O`): per-view visibility and style overrides with reset per item, per style, or all. Views can be exploded (June 2026). The view title shows above the frame ("View – Model canvas"). View borders can be hidden per canvas.
- **Page `PP`**: an export frame. Modes: Insertion (fixed format and scale) or Drawing (drag it). Properties: orientation, format, paper size, scale, background. Pages lock, hide, go active, and **host** elements. Auto-numbered from position; the number sits on the page border. Export button in the Pages panel opens a dialog with name, PDF or PNG, page range, file size, a magnifier preview, Export or Print.

### Tables and custom properties

- **Tables panel**: empty state offers templates **Room schedule** (zones, areas, finishes), **FF&E schedule** (blocks, count, unit price, total), **Doors & openings schedule**, or **Custom**. A table lists one entity type: Block definition, Zone, Wall, Block instance (advanced: Page, Layer, Style, Shape). Source: all canvases, the active one, or one canvas, plus a **region filter** drawn on the canvas. Columns: add with `+`, drag to reorder; computed columns (Total = Count x Unit price). Sort and filter from the column menu or a filter bar. Group by any property. Full-screen mode. Export **.csv** or **.xlsx**.
- **Insert** puts a linked table on the paper. A sync button lights up when it is stale; detach by setting source to None. `TA` draws a blank editable table. Pasting cells from Excel makes a table (May 2026).
- **Custom properties** on models, zones, walls, blocks, shapes, layers, styles, and pages. Formats: Text, Length, Area, Volume, Number, Price, URL, Boolean, Image. Types: single value, list (single or multi), formula. Inherit from block definition to instance and from style to element, with a reset icon.

![Tables panel](rayon-shots/tables-panel-templates.png)

### Navigation, snapping, display

- Navigation mode **Mouse** (wheel zooms, hold wheel to pan) or **Trackpad** (pinch zooms, two-finger swipe pans). Separate **Zoom direction** setting.
- Snaps: Endpoint, Midpoint, Center, Nearest, Perpendicular, Quadrant, Intersection, Direction, Bounding box, Grid, plus a **snapping cursor effect** (magnet pull). `⇧P` toggles snapping, hold `Ctrl` to ignore, hold `⇧` for orthogonal.
- **Wireframe** (`⇧W`): every line 1 px in its layer color, solid, texture, and image fills off, hatches on. Grid `⇧G`. Dark mode `⇧D`. Minimap. Axis and view-border toggles per canvas.
- Auto-save with a sync status dot; **version history** panel lists sessions; `Ctrl+S` saves a named snapshot.
- Present mode (play button) turns pages into a shareable slide deck.

![Minimap](rayon-shots/minimap-and-paper-canvas-settings.png)

### Shortcuts (copied from docs.rayon.design/documentation/design/shortcuts)

`CTRL` means `⌘` on Mac. In the mode column, `A`, `B`, `S`, `O`, `L` are the in-command toggle keys.

| Command | Rayon keys | AutoCAD-like keys | Mode toggles |
|---|---|---|---|
| Exit and validate command content | `SPACE or ↵` | `SPACE or ↵` |  |
| Exit and delete command content | `ESC` | `ESC` |  |
| Trigger command line | `CTRL + K` | `CTRL + K` |  |
| Wall | `W` | `W` | A : line/arc / S : left/center/right align / L : once/loop |
| Opening | `OP` | `OP` | L : once/loop |
| Zone | `Z` | `Z` | L : once/loop |
| Zone Divider | `DV` | `DV` | A : line/arc / L : once/loop |
| Polyline | `PL` | `PLINE` | A : line/arc / L : once/loop |
| Line | `L` | `L` | L : once/loop |
| Arc | `AC` | `A` | A: radius/angle / L : once/loop |
| Curve | `CV` | `SPL` | L : once/loop |
| Circle | `CI` | `C` | L : once/loop |
| Rectangle | `RE` | `REC` | L : once/loop |
| Polygon | `PG` | `PG` | A : circumscribed/inscribed / L : once/loop |
| Guideline | `G` | `XL` | A : horizontal/vertical/free / L : once/loop |
| Bucket | `BB` | `H` |  |
| Dimensions | `DI` | `QDIM` | A : single/chained / O : aligned/horizontal/vertical/rotated / L : once/loop |
| Angular dimension | `AD` | `DAN` | A : angle/arc / L : once/loop |
| Leader | `DR` | `MLE` | L : once/loop |
| Arrow | `AW` | `AW` | A : line/arc |
| Revision Cloud | `RC` | `RC` | L : once/loop |
| Text | `TT` | `DT` |  |
| Tag | `TG` | `TG` |  |
| Copy | `CC` | `CO` | L : once/loop |
| Move | `MM` | `M` |  |
| Offset | `OO` | `O` | L : once/loop |
| Trim | `TR` | `TR` |  |
| Scale | `SC` | `SC` | S : selection/model / L : once/loop |
| Join | `J` | `J` |  |
| Rotate | `RR` | `RO` | L : once/loop |
| Mirror | `MI` | `MI` | A : move/copy / L : once/loop |
| Break | `BR` | `BR` | A : point/entities |
| Divide | `DD` | `DIV` | A : count/distance / B : backward/forward |
| Fillet | `CF` | `F` | A : single/all |
| Chamfer | `CH` | `CHA` | A : regular/irregular |
| Explode | `X` | `X` |  |
| Extend | `TX` | `EX` |  |
| Array | `AR` | `AR` |  |
| Polar Array | `AP` | `AP` | A : angle/fill / B : rotation/no rotation |
| Align | `AL` | `AL` | A : unscaled/scaled |
| Boolean | `BO` | `BO` | A : union/intersect/exclude/subtract |
| Block | `CTRL + B` | `B` |  |
| Unblock | `CTRL + ⇧ + B` | `CTRL + ⇧ + B` |  |
| Group | `CTRL + G` | `G` |  |
| Ungroup | `CTRL + ⇧ + G` | `CTRL + ⇧ + G` |  |
| Page | `PP` | `PP` | A : drawing/insertion mode |
| View | `V` | `V` |  |
| Comment | `CM` | `CM` |  |
| Annotate | `AN` | `AN` |  |
| Distance | `DS` | `DI` | A : line/polyline mode / L : once/loop |
| Area | `AA` | `AA` |  |
| Stretch Action | `PS` | `PS` |  |
| Array Action | `PA` | `PA` |  |
| Table | `TA` | `TA` |  |

**Selection**

| Shortcut | Command |
|---|---|
| `ESC` | Unselect selection |
| `⌫` | Delete selection |
| `CTRL + A` | Select all |
| `CTRL + ⇧ + A` | Reverse selection |
| `CTRL + H` | Hide/unhide selection |
| `CTRL + ⇧ + H` | Unhide all |
| `CTRL + L` | Lock/unlock selection |
| `CTRL + ⇧ + L` | Unlock all |
| `Drag + BBox corner` | Homothetic scale |
| `Drag + BBox edge` | Unidirectional scale |
| `ALT + Drag` | Duplicate |
| `ALT + Rotate` | Duplicate and rotate |
| `ALT + BBox corner` | Duplicate and Homothetic scale |
| `ALT + BBox edge` | Duplicate and Unidirectional scale |
| `⇧ + Click` | Add/remove from selection |
| `TAB` | Flick through overlapping entities |

**Quick access**

| Shortcut | Command |
|---|---|
| `⇧ + G` | Toggle Grid mode on/off |
| `⇧ + W` | Toggle Wireframe mode on/off (equivalent of mode) |
| `⇧ + D` | Toggle Dark mode on/off |
| `ALT + 0` | Toggle last panel open/close |
| `ALT + 1` | Open layers panel |
| `ALT + 2` | Open pages panel |
| `ALT + 3` | Open blocks panel |
| `ALT + 4` | Open styles panel |
| `ALT + 5` | Open tables panel |
| `ALT + 6` | Open metadata panel |
| `ALT + 7` | Open references panel |
| `ALT + 8` | Open comments panel |
| `ALT + 9` | Open chat panel |

**Edition**

| Shortcut | Command | Mode (toggle) |
|---|---|---|
| `⌫ (backspace)` | Delete selection |  |
| `CTRL + E` | Enter edition mode on selection | A : select/add point |
| `CTRL +ALT + E` | Enter edit in Isolation |  |
| `CTRL + ⇧ + E` | Exit edition mode |  |
| `CTRL + O` | Override block/view |  |
| `CTRL + U` | Make block unique |  |
| `CTRL + Z` | Undo |  |
| `CTRL + ⇧ + Z` | Redo |  |
| `CTRL + C` | Copy |  |
| `CTRL + X` | Cut |  |
| `CTRL + V` | Paste |  |
| `CTRL + ⇧ + V` | Paste in place |  |
| `⇧ + F` | Flip horizontally |  |
| `CTRL + ⇧ + F` | Flip vertically |  |
| `⇧ + R` | Rotate counterclockwise |  |
| `CTRL + ⇧ + R` | Rotate clockwise |  |
| `ALT + V` | Align center vertically |  |
| `ALT + H` | Align center horizontally |  |
| `ALT + A` | Align left |  |
| `ALT + D` | Align right |  |
| `ALT + W` | Align top |  |
| `ALT + S` | Align bottom |  |
| `CTRL + ALT + H` | Distribute horizontally |  |
| `CTRL + ALT + V` | Distribute vertically |  |
| `CTRL + ↑` | Bring forward |  |
| `CTRL + ⇧ + ↑` | Bring to front |  |
| `CTRL + ↓` | Send backward |  |
| `CTRL + ⇧ + ↓` | Send to back |  |
| `↑` | Increase input value a bit |  |
| `⇧ + ↑` | Increase input value a lot |  |
| `↓` | Decrease input value a bit |  |
| `⇧ + ↓` | Decrease input value a lot |  |
| `ALT + ⇧ + M` | Create new model canvas |  |
| `ALT + ⇧ + P` | Create new paper canvas |  |
| `ALT + ⇧ + L` | Create new layer |  |
| `ALT + ⇧ + V` | Convert to view |  |
| `ALT + ⇧ + W` | Convert to wall |  |
| `ALT + ⇧ + Z` | Convert to zone |  |
| `CTRL +ALT + S` | Select similar style |  |
| `CTRL +ALT + L` | Select similar layer |  |
| `CTRL +ALT + T` | Select similar type |  |
| `CTRL +ALT + B` | Select similar block |  |

**Zoom & navigation**

| Shortcut | Command |
|---|---|
| `⇧ + Z` | Zoom to selection |
| `+ or =` | Zoom in |
| `-` | Zoom out |
| `CTRL + 9` | Zoom to next cluster |
| `CTRL + 0` | Zoom to origin |
| `ALT + C` | Go to next canvas |
| `ALT + ⇧ + C` | Go to previous canvas |

**Snapping**

| Modifier | Behavior |
|---|---|
| `⇧ + P` | Toggle snapping |
| `CTRL` | Ignore snapping |
| `⇧` | Force orthogonal snapping |
Extra keys seen in the zoom menu but not in the table: Zoom to fit `⇧F`, Zoom to selection `F` (the table says `⇧Z`, and gives `⇧F` to Flip horizontally, so newer builds have remapped some keys). Page number is `PN`. `Ctrl+S` saves a named version snapshot.

## 6. What `docs/ui/rayon-parity-audit.md` missed or got wrong

### Wrong

| Audit says | What the public evidence shows |
|---|---|
| "A **dark pill** sits under the paper." | The dock is **white** (`neutral-00`), radius about 12 to 15 px, with the soft 3-layer `--ds-shadow-default`. Two rows of 28 px icons, about 560 x 66 px, 20 px above the bottom edge. Only `glass` buttons over images are dark. |
| "Properties open on the right **only when something is selected or a command is running**." | The right panel is **always open**, 264 px. With nothing selected it shows Model and Canvas settings. (The audit's own live-app notes later say "Right side stays open", so the top section contradicts itself.) |
| "**14px titles**." | Section titles are **12 px semibold**. The whole UI is 12/16 with 0.1 px tracking. 14 px only appears on mobile buttons and marketing. |
| "**8–12px dock radius**." | Controls are **7 px**. The floating edit and view toolbars are 15 px (`7 + 8`). Floating panels 12 px. Dialogs 15 px. |
| "**4px grid**." | The code uses a **2 px step**: 2, 4, 6, 8, 10, 12, 16. Six is as common as four and eight. |
| "They use a clean geometric sans. We stay on system-ui until a licensed face is picked." | The face is **Geist**, which is SIL Open Font License. Plot can ship the `.woff2` files in the repo. Also copy the tabular-number setting. |
| "Their marketing orange is not ours." | True, but the **editor accent is blue `#0066FF`**, not orange. Plot's `#1f6ca8` is a darker, grayer blue. Decide on purpose; do not assume Rayon is orange. |
| "Rayon blocks and **4000-item** furniture libraries." | The docs say **more than 60,000** blocks. |
| "**Ctrl+K** command palette: Copy." | Ctrl+K is only for *Shortcut mode*. Rayon's other mode, *Command line mode*, opens the command line on any keystroke and needs Space or Enter. Copy both, plus the **Rayon / AutoCAD key sets** switch. |
| "Wheel zoom, middle pan." | That is only **Mouse** mode. **Trackpad** mode pinches to zoom and two-finger swipes to pan, and zoom direction is a setting. |
| "Page tabs. They have pages in a panel." | Rayon has **no tabs at all**. Its switcher is the **Canvases list** at the top of the Layers panel, plus a small floating canvas switcher. Page tabs are a Plot invention. Fine, but label it as ours. |

### Missed chrome

- **Scale-bar zoom widget** and **snapping toggle** at the bottom of the right panel; the zoom and units menu behind it.
- **Top of the right panel**: avatar, sync and history clock, Present button, Share. Plot has no cloud, so a local "saved" dot and history button could sit there.
- The **selection bar** ("Selecting Path") and **Edit / Override** buttons that float above the dock.
- **Minimap** at the top right of the canvas.
- Icon rail **grouped in pairs with small dividers**; **collapse panel** and **dark mode** buttons at the bottom of the rail; `Alt+1` to `Alt+9` open each panel, `Alt+0` toggles the last one.
- Properties grid rules: label left, **65% value column**, 28 px rows, segmented On/Off toggles, lock icon between W and H, rotation slider.
- **Motion**: 75 ms fades, 300 ms slow, 5 px dialog slide, reduced-motion zero. The audit has no motion rules.
- **Dark theme** token set (`[data-theme=dark]`) and `⇧D`.

### Missed verbs and features

- Draw: **Polygon** (inscribed / circumscribed) and **3-point rectangle** are in the live list but not in the audit's add list.
- Annotate: **Angular dimension, Arrow, Revision cloud, Tag with `/` variables, Page number, dimension scale, head options and head transform**, and the associative-dimension **padlock and Linked / Partially linked / Unlinked** states.
- Edit: **Group / Ungroup, Block / Unblock, Stretch action, Array action**; select similar (style, layer, type, block); `Tab` to cycle overlapping items; `Alt`-drag to duplicate; bounding box corner (uniform) versus edge (one way) scaling; flip `⇧F`/`Ctrl+⇧+F`; align and distribute keys; bring forward and send back; paste in place; convert to wall, zone, or view.
- Layers: **layer states**, **inheritable values**, **layer opacity**, layer color used by wireframe.
- Styles: the four style types, fill types (gradient, texture, hatch with `.pat` upload, image), **tiling** handle, **saved styles with Edit / Detach / Swap**, stroke scale versus paper stroke weight.
- Blocks: **Override versus Edit versus Make unique**, block families, hosted blocks (insertion line cuts walls), box-corner handles setting.
- Views: crop by `Ctrl`-drag, lock origin and scale, per-view **layer states** and style overrides, explode view, **measure inside a view**.
- Pages: **auto-numbering by position**, Insertion versus Drawing mode, hosted elements, export dialog with preview and Print.
- Tables: **schedule templates**, region filter, grouping, computed columns, linked canvas table with a **sync** button, CSV and XLSX export, **paste from Excel**. These map straight onto Plot's Patching Schedule and device schedules.
- Custom properties: formats (Length, Area, Price, URL, Boolean, Image), list and formula types, inheritance with reset.
- Snapping: the ten snap kinds, snapping cursor effect, `⇧P`, `Ctrl` to ignore, `⇧` for ortho.
- Display: **wireframe** rules (1 px, layer color, fills off, hatches on), grid and axis toggles, view borders.
- Navigation: zoom to fit `⇧F`, zoom to selection `F`, zoom to 50/100/200%, zoom to next cluster `Ctrl+9`, zoom to origin `Ctrl+0`.
- Versions: named snapshots `Ctrl+S` and a history list. Plot could do the same with local `.plt` backups.

### Audit items that hold up

The bottom dock, the command bar with arguments and a Done key, "select then command or command then select", Viewport equals Rayon View, Lucide for icons, skipping AI, comments, multiplayer, and billing, and the live-app command list and prompt wording (which match the docs' "Set another **Point** or type **Distance**").

## What I could not get

- The **live editor** itself (needs sign-in). Every editor size above comes from the public CSS and JS bundles and from doc screenshots, not from clicking.
- The **dock's own container styles** (exact width, radius, button pitch). They are built from shared components whose names did not show up in the bundle. The 560 x 66 px size is measured from a screenshot.
- The **right-click context menu** and **tooltip look**: no clear screenshots.
- The Vimeo and YouTube demo videos were not downloaded; only still images and the animated WebP frames on the doc pages.
- Icon set: Rayon uses its own icon font or SVG names (`zoom_to_fit`, `more_horizontal`, `parametric`), not Lucide. Glyph shapes can only be matched by eye from the shots.
