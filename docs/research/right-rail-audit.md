# Right rail audit (2026-10-07)

What was looked at: the built test site at `http://localhost:8815/plot.html?reset` (Sample School, 23 Sheets), which matches `origin/claude/gallant-brahmagupta-12ilw6` at `352b86e`. The local checkout is 977 commits behind that, so the code was read from an export of origin in `src-origin/`. Playwright drove the app in Chromium. Every number below is measured, not estimated. Scripts: `lib.mjs`, `run.mjs` (all states, `node run.mjs 1440x900 shots`), `run2.mjs`, `run3.mjs`, `tall.mjs`. Raw numbers: `results-*.json`, `out-*.txt`.

Code: `src/shell/context-rail.ts` builds the rail. `src/shell/selection-panel.ts` (`renderSelectionSectionHtml`) decides what goes in the body. The pieces come from `page-card.ts`, `front-panel.ts`, `underlay-panel.ts`, `title-block-panel.ts`, `revisions-panel.ts`, `tool-sets-panel.ts`, `sheet/typical-fields.ts`, `panel-fields.ts`, `view-cone-panel.ts`, `pathway-panel.ts`, `wall-panel.ts` and `where-shown.ts` (Show on).

## 1. The shell around the body

| Part | Height | What it holds |
|---|---|---|
| Header `.props-head` | 48 px | Project name button (opens the Menu), "Saved" dot, a chevron that folds the whole body, and the blue **Issue** button |
| Body `[data-props-body]` | viewport height minus 89 px: **811** at 1440x900, **991** at 1920x1080, **631** at 1280x720 | The sections below. `overflow-y: auto` |
| Bottom strip | 40 px | Undo, Redo, Snap, scale readout ("3/64" = 1'-0""), zoom % menu |

- The rail is 264 px wide (263 px measured). The design spec (`docs/ui/design-spec-v2.md` §2.5) asked for 288 px, with a Selection area capped at half the height and Layers, Notes and Schedules tabs under it. What shipped is one long scrolling column with no tabs.
- **Nothing tells you there is more below.** `src/shell/scroll-area.ts` follows Rayon: there is no scrollbar at rest (measured 0 px), and the 4 px bar shows only after you start scrolling, then hides again 700 ms later. There is no fade, shadow, "more" label or count. The only hint is that the last section gets cut off at the bottom edge. In the empty plan at 1440x900 that cut falls in the middle of the Scale row, so it can look like the end of the panel.
- Every section has a fold chevron, and **every section starts open**. Folds are kept in a module-level `Set` (`selection-panel.ts:83`). They are lost on reload and are not saved per user.

## 2. Content height and how far you scroll

Each cell shows content height / visible height, then how many pixels are hidden below.

| State | 1440x900 | 1920x1080 | 1280x720 |
|---|---|---|---|
| Floor plan B01, Sheet mode, nothing picked | 1618 / 811 (**+807**) | 1618 / 991 (+627) | 1618 / 631 (**+987**) |
| Floor plan B01, Viewport mode, nothing picked | 1588 / 811 (+777) | 1588 / 991 (+597) | 1588 / 631 (+957) |
| Viewport clicked once in Sheet mode | same as the empty plan (the rail does not change) | | |
| One Device: card reader CR-1-01 | 1202 / 811 (+391) | +211 | +571 |
| One Device: camera C-1-02 | 1608 / 811 (**+797**) | +617 | +977 |
| One Device: WAP-1-01 | 1216 / 811 (+405) | +225 | +585 |
| One Device: switch SW-1-01 | 1080 / 811 (+269) | +89 | +449 |
| One Device: access panel ACP-1-01 | 1495 / 811 (+684) | +504 | +864 |
| Device picked from a schedule row (C-1-07 on N01) | 1499 / 811 (+688) | | |
| Several Devices (3) | fits (0) | 0 | 0 |
| Line tool armed | fits | fits | fits |
| Wall tool armed | fits | fits | fits |
| One Wall | fits | fits | fits |
| Line, Text or Callout shape | fits | fits | fits |
| **Title block mode, B01** | 2213 / 811 (**+1402**) | +1222 | +1582 |
| Title block mode on a schedule Sheet (N01) | 1724 / 811 (+913) | +733 | +1093 |
| Cover A01 | 1547 / 811 (+736) | +556 | +916 |
| **Legend A02** | 2975 / 811 (**+2164**, 3.7 screens) | +1984 | **+2344** |
| Drawing List A03 | 1529 / 811 (+718) | +538 | +898 |
| Riser C01 | 1368 / 811 (+557) | +377 | +737 |
| Schedule Sheets (D01, N01) | 1129 / 811 (+318) | +138 | +498 |
| Schedule Sheet: Cable G04 | 1258 / 811 (+447) | +267 | +627 |
| Schedule Sheets: BOM G06, ACP I01 | 1145 / 811 (+334) | +154 | +514 |
| Detail Sheets (G01, G02, T01) | about 1145 / 811 (about +335) | about +155 | about +515 |
| Detail: Door Details L01 | 1323 / 811 (+512) | +332 | +692 |
| Detail: Camera O01 | 1275 / 811 (+464) | +284 | +644 |

Content height does not change with the viewport. Only the visible height does, so a short screen only makes things worse. **24 of the 31 states measured need scrolling, even at 1920x1080.** The states that fit are the ones built for a drawing pick (shapes, walls, several Devices, armed tools).

## 3. Section by section, at 1440x900, in order

Labels: **Pick** = about the thing you picked. **Page** = about this Sheet. **Job** = about the whole Project. **Tool** = tool or app setting. **Every edit** / **Sometimes** / **Rare** is my judgment of how often each is used, from what it does.

### 3.1 Floor plan, nothing picked (B01): 1618 px

| # | Section | Height | Controls | Kind | How often |
|---|---|---|---|---|---|
| 1 | Your Sheet (page card) | 232 (202 in Viewport mode) | 3 lines of explanation, **In the set** checkbox, "Devices 46 on this Sheet", the hint "Double-click the plan to work in it" | Page | Rare (the checkbox); the text is read once |
| 2 | Project | 420 | Name, Sheets (count), Symbols (in), Tags (pt), Symbol set select, Symbol ink select, a 3-line note, Paper select, a 4-line note | Job | Rare: set once per job |
| 3 | Sheet | 211 | Name, Floor, Paper (read only), Scale (read only plus Calibrate button), For Record Off/On | Page | Sometimes |
| 4 | Underlay | 324 | File, Display Faded/Color, Opacity slider, a 4-line scale warning, Move plan, Lock plan, Replace…, Remove | Page | Sometimes: set up once per plan |
| 5 | Trace | 223 | Trace outline, Map and outline…, Square to, a note, PDF Photo/No photo | Tool | Rare: once per plan |
| 6 | Duplicate sheet button | 52 | 1 button | Page | Rare |
| 7 | Tool sets | 155 | Set select, 6 icon buttons (new, copy, rename, up, down, delete), a note | Tool | Rare |

Only sections 1 and 2 and the top of 3 are on screen. Underlay, Trace, Duplicate sheet and Tool sets are all below the fold. **Nothing in this state is about what you are doing right now.** It is all job and page setup.

### 3.2 Viewport mode, nothing picked
Same seven sections. Only the card is 30 px shorter (1588 px in all). Entering Viewport mode does not change the rail at all.

### 3.3 One Device

Shared by every Device (CR-1-01 is the example):

| # | Section | Height | Controls | Kind | How often |
|---|---|---|---|---|---|
| 1 | Selection | 177 | Tag (read only), Block (select for cameras and doors), Layer select plus a ">" jump to Layers, Description (growing text box) | Pick | Every edit (Block, Description) |
| 2 | Show on | 143 to 313 | One link per page that shows this Device: Plan, Riser, Wall, Cable, Camera or Access, Detail, Table. Each has a jump, and some have a table icon | Pick, but navigation | Sometimes |
| 3 | Modify | 143 | X, Y, W, H (inches on paper), Rotation, sometimes "Use Project size" | Pick | Rare for typed numbers: you drag on the plan |
| 4 | Properties | 177 | Category (read only), Series (read only), Location, Status select | Pick | Every edit (Location, Status) |
| 5 | Typical and cable | 109 to 197 | Typical select, Detail (read only), Cable, sometimes "Use default" | Pick | Every edit |
| 6 | Kind-specific sections | below | see the next table | Pick | |
| 7 | Delete | 52 | 1 button | Pick | Rare here: the Del key does it |

Kind-specific sections:

| Device | Extra sections (height) | Total |
|---|---|---|
| Card reader | Panel 143 (Panel, Lands on, Port) | 1202 |
| Camera | View 249 (Camera, Heading, Zoom, Purpose, Reach, Show view cones), Cable run 109 (Pathway, Length), Network 279 (IP, Switch, Port, Patch panel, VLAN, MAC, all read only, plus "Edit in Patching Schedule") | 1608 |
| WAP | Network 279 | 1216 |
| Switch | Network 279 | 1080 |
| Access panel | Panel 381 (Model, Builds, Doors, Layout, LPS, DPS, Board A/B/C, Add board), Network 279 | 1495 |

On a camera, the fold falls inside "Typical and cable". So **View (heading, zoom, purpose)**, the camera's most camera-specific setting, starts about 1000 px down, below Show on, Modify and Properties. Network is 279 px of read-only dashes ("—") on most Devices in the sample.

A Device picked from a schedule row on a schedule Sheet shows the same panel, **including the plan's X, Y, W, H and Rotation**, which do nothing on that page.

### 3.4 Several Devices (3): fits in 617 of 811 px
Selection 143 (counts, Layer, **Renumber…**), Modify 109 (Align ×6, Distribute ×2), Delete 52, then Show on 313 (where they show, "3 of them"). Show on comes after Delete.

### 3.5 A Wall: 482 px
Selection 75 (Layer), Modify 109 (Length, Thickness), Style 143 (Fill, Outline, Dash), Openings 103 (a note), Delete 52.

### 3.6 Shapes (B02)
- Line: Selection 75 (Layer), Modify 109 (X, Y, W, H), Style 109 (Outline color, Dash), Properties 75 (Length), Delete. 420 px in all.
- Text or Callout: Selection 147 (Layer, Text), Modify 143 (X, Y, Width, Height), Style 143 (Outline, Dash, Background), Delete. 485 px in all.

These fit. This is the size the rail was designed for.

### 3.7 Tools armed
- Line, or any draw tool: Next shape 143 (Color swatches, Stroke, Dash), then Tool sets 193 (with "Save Line to this set").
- Wall: Next wall 109 (Thickness, Fill).

### 3.8 A viewport, a pathway, a table
- **Viewport:** a single click on the plan in Sheet mode picks nothing and the rail does not change. There are no viewport properties. Double-click enters Viewport mode (§3.2).
- **Schedule table on a schedule Sheet:** a single click on a row picks that row's Device and shows the full Device panel (§3.3). Double-click opens the bottom schedule dock. The rail keeps showing the Device.
- **Pathway:** the code has a panel for it (`pathwayPanelBody`), but I could not hit a pathway with a click at fit zoom, so it was not measured.

### 3.9 Title block mode (double-click the title block): 2213 px
Two sections go on **top** of the whole nothing-picked stack:

| # | Section | Height | Controls |
|---|---|---|---|
| 1 | Title block | 424 | Systems, Project, Site, Address, Site for (select), Title, Our address, Phone, Website, plus fit notes |
| 2 | Revisions | 171 | List of revision rows, Add revision |
| 3 to 9 | Your Sheet, Project, Sheet, Underlay, Trace, Duplicate, Tool sets | 1618 | as in §3.1 |

The title block fields fill most of the first screen. Everything under them is unrelated to the title block.

### 3.10 Sheet types, nothing picked
Every page that Plot generates gets a **"Made by Plot"** card first, then **Project (420)**, **Sheet (211)** and **Tool sets (155)**. That trailing 786 px is the same on every Sheet.

| Sheet | First sections (height) |
|---|---|
| Cover A01 | Made by Plot 442 (Project, Site, Submittal, Date links, Lock, Detach, In the set, "Title block on every Sheet"), Cover 318 (Job no., Submittal, Reflects, Status) |
| Legend A02 | Made by Plot 392, Legend symbols 400 (12 show/hide rows), Legend rows 498 (12 label fields with up and down arrows), Cable Types 379 (list plus Add plus "Open the Cable Types table"), Abbreviations 443 (11 rows plus Code/Meaning add), Drawing List 75 (Own Sheet / On Legend) |
| Drawing List A03 | Made by Plot 312, Drawing List 109, Attached documents 170, Pending RFIs 151 |
| Riser C01 | Made by Plot 581 (closet list, backbones, main closet select, 4 checkboxes, 6 notes) |
| Schedules (D01, G04, G06, I01, N01) | Made by Plot 342 to 471 (Rows, Table link, Lock, Detach, In the set; Cable adds Lengths) |
| Details (G01, G02, L01, O01, T01) | Made by Plot 356 to 536 (the Typicals or closets drawn there, Lock, Detach, In the set) |

## 4. What the content is about

Measured on the empty floor plan (1618 px):

| Kind | px | Share |
|---|---|---|
| Job-wide settings (Project) | 420 | 26% |
| This page (card, Sheet, Underlay, Duplicate) | 819 | 51% |
| Tools (Trace, Tool sets) | 378 | 23% |
| About a pick | 0 | 0% |

On a camera (1608 px), 1304 px (81%) is about the pick. But 313 px of that is Show on (where it appears) and 279 px is read-only Network, and the editable camera settings (View) are below the fold.

**Every edit:** Selection (Block, Description, Layer), Properties (Location, Status), Typical and cable, camera View, shape Style, Next shape, Next wall, Text.

**Sometimes:** Show on, Sheet Name/Floor/For Record, Underlay opacity, Panel, title block fields.

**Rare (set once per job or per page):** Project (Name, Symbols, Tags, Symbol set, Symbol ink, Paper and its notes), In the set, Trace, Duplicate sheet, Tool sets, Modify X/Y/W/H typed in, Network (read only, edited in the Patching Schedule), Lock/Detach on generated pages, Legend rows, Abbreviations, Cable Types, Attached documents, RFIs.

## 5. Things that also live somewhere else

| In the right rail | Also in |
|---|---|
| Header project name and Project ▸ Name | Menu ▸ "Rename this Project". The same rail shows the name twice. |
| Project ▸ Sheets (count) | Sheets panel (left) |
| Project ▸ Paper (select) and Sheet ▸ Paper (read only) | Each other: the same fact twice in one rail. Also printed in the title block |
| Sheet ▸ Scale | The scale readout in the rail's own bottom strip, a few px below; title block |
| Sheet ▸ Name | Title block ▸ Title (same field), Sheet tab right-click ▸ Rename, and the title block on paper |
| Sheet ▸ Floor | Sheet tab right-click ▸ "Floor in the building" |
| Card ▸ In the set | Sheet tab right-click ▸ In the set |
| Duplicate sheet | Sheet tab right-click ▸ Duplicate… |
| Underlay ▸ Move plan / Lock plan | Right-click on the plan ▸ Move plan / Lock plan |
| Layer select and "Show in Layers" | Layers panel (left); right-click ▸ Move to Layer, Hide its Layer, Lock its Layer |
| Delete button | Del key, right-click ▸ Delete, trash button on the floating "Selecting C-1-02" chip |
| Several ▸ Renumber… | Right-click ▸ Renumber… |
| Several ▸ Align / Distribute | Right-click ▸ Arrange / Transform submenus (the buttons are the edit bar's, `alignButtonsHtml`) |
| Show on ▸ Table jumps | The floating selection chip's table and riser icons; Schedules panel |
| Network ▸ "Edit in Patching Schedule" | Show on ▸ Table ▸ Patching Schedule, in the same rail on the same Device |
| Riser card closets and backbones | Closets and riser panel (left), which edits the same closets |
| Legend ▸ Cable Types, Typicals link | Schedules panel ▸ Cable Types table; Typicals panel |
| Drawing List ▸ Own Sheet / On Legend | Shown on both the Legend and the Drawing List pages |
| Title block mode fields and Revisions | The same fields typed on the paper's title block (kept on purpose for keyboard entry) |
| Undo, Redo in the strip | Ctrl Z, Ctrl Y, History panel |
| Tool sets | The dock holds the same tools |

## 6. Findings in brief

1. The rail scrolls in 24 of 31 states. With nothing picked on a plan it is two screens tall (1618 px in an 811 px window), and the Legend is 3.7 screens.
2. There is no sign that the rail scrolls: no bar at rest, no fade, no count. Folds start open and are forgotten on reload.
3. Nothing picked = all setup. The 786 px of Project, Sheet and Tool sets repeats on every Sheet. Project alone (420 px, two paragraphs of help) is set once per job.
4. Title block mode stacks 595 px of title block fields on top of the whole page stack, instead of replacing it.
5. On a camera, the edits you make most (View heading, zoom, purpose) start about 1000 px down. Show on (navigation), typed X/Y/W/H and read-only Network sit above or around them.
6. A Device picked from a schedule row still shows the plan's X, Y, W, H and Rotation.
7. Paper and Scale show twice in the same rail. The project name shows twice. The Patching Schedule jump shows twice on one Device.
8. The states that fit (shapes, walls, several Devices, armed tools) are 400 to 620 px. That is about what one screen holds and shows the size to aim for.

## Pictures

The main pictures are copied to `docs/ui/right-rail/before/`. The full set and the scripts stayed in the audit scratch folder.

- `worst-cases-tall.png`: the whole rail, unscrolled, for the empty plan, a camera, Title block mode and the Legend, side by side. A red dashed line marks the 1440x900 fold. `worst-cases-tall-small.png` is half size. The single ones are `tall-*.png`.
- `pair-01-plan-empty.png`, `pair-04-camera.png`, `pair-10-title-block.png`, `pair-20-A2.png`: the rail at the top and scrolled to the bottom, at 1440x900. In the "bottom" half the bar shows only because the script scrolled it.
- `full-camera.png`, `full-legend.png`, `full-N1-tdbl.png`: the whole window, with the rail next to the plan or the schedule dock.
- `full-ctx-device.png`, `ctx-all.png`, `left-panels.png`: the right-click menus and left panels used for §5.
- `shot-*.png`: the rail in every state in §2 (with `-bottom` where it scrolls).
