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
