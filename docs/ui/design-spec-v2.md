# Plot — Drawing Desk, version 2 design spec

The contract builders implement from. Where this document and the code disagree, this document
wins until it is amended. Where this document and `prototype/sheet-sketch.html` disagree about the
**paper** — the sheet's geometry, the title block's layout, its Arial type sizes, the Notes frame —
the prototype wins, always. This spec governs the chrome around the paper and the interactions on
it. It never changes how the paper looks.

**Anti-reference:** version 1, captured in `docs/ui/design-v2/current/`. Dark translucent HUD pills
floating over a printable drawing, a `More` menu holding six unrelated verbs, a stencil that covers
the plan it is meant to be dropped onto, native browser scrollbars on the whole page so the toolbar
scrolls away with the sheet, and a title block whose type changes size the moment you click into it.
Every one of those is named and forbidden below.

**Binding inputs.** `PRODUCT.md` (product truth), `CONTEXT.md` (vocabulary — its words are the
interface's words), `docs/research/survey-draw-and-scroll.md` (interaction findings, binding),
`docs/spec/plot-v1.md` (the feature inventory nothing may drop),
`.impeccable/surfaces/prototype-desk-v2-html.md` (the direction contract),
`docs/ui/rayon-parity-audit.md` (Isaiah, 2026-09-25: Rayon chrome and CAD verbs; Lucide icons;
Plot product stays).

**Amendment 2026-09-25.** Rayon is the chrome contract. A thin bottom tool dock and a live command
bar may sit over the desk, never over the title block. v1 HUD pills, More menus, and toasts on the
paper stay forbidden. Icons stay Lucide. Colors stay Plot blue and white paper. Page tabs are
Visio/AutoCAD, not Rayon’s page panel alone.

---

## 1. Principles

1. **The paper is never covered — except the Rayon tool dock.** Chrome lives in fixed frames around
   the sheet. Status pills and panels still do not float on the drawing. The one allowed overlay is
   a thin bottom tool dock plus its command bar, copied from Rayon, kept clear of the title block.
   If a rail needs room, the frame takes it and the sheet re-fits.
2. **Every control has one permanent address.** A control's position is a fact Isaiah learns once.
   No overflow menu, no `More`, nothing that relocates when the window resizes, nothing that appears
   only in a mode you have to already be in.
3. **You can name every region before you click anything.** Paper in the middle, Blocks on the left,
   the thing you selected on the right, tools in the bottom dock, sheet tabs and status along the
   bottom. Regions stay labelled in words from `CONTEXT.md`.
4. **State is shown where the state lives.** The armed tool is lit in the toolbar and echoed by the
   cursor. The selection's properties are in the right rail. Whether the file is saved is in the
   title bar. Never make him infer a mode from a colour he has to remember.
5. **Visio is the prior.** Left rail of shapes, right pane of properties for what is selected, tools
   along the top, scale and coordinates along the bottom, wheel scrolls and Ctrl+wheel zooms. When a
   novel interaction competes with the one he already has in his hands, the familiar one wins.

---

## 2. Layout

### 2.1 The frame

Five regions, in this stacking order, all `position: fixed`, none overlapping:

```
┌──────────────────────────────────────────────────────────────────┐
│ title bar                                                   44px │
├──────────────────────────────────────────────────────────────────┤
│ tool bar                                                    48px │
├────────────┬────────────────────────────────────┬────────────────┤
│            │                                    │                │
│ left rail  │  desk (graphite) + sheet (paper)   │  right rail    │
│  248px     │  overlay scrollbars on right/bottom│   288px        │
│            │                                    │                │
├────────────┴────────────────────────────────────┴────────────────┤
│ status strip                                                28px │
└──────────────────────────────────────────────────────────────────┘
```

At 1440×900 that is a desk of exactly **904 × 780**. Arch D (36 × 24 in, 3:2) fits inside it at
`Fit sheet` zoom with graphite margin on all four sides and the title block strip fully visible.
The desk is the **only** scroll container in the app; `html` and `body` never scroll
(`overflow: hidden`). Version 1's whole-page scroll — `scrollWidth 1998` at `clientWidth 1440`,
which dragged the toolbar off-screen with the sheet — is forbidden.

### 2.2 Title bar — 44px

Single row, `background: var(--chrome)`, `border-bottom: 1px solid var(--hairline)`, padding
`0 var(--sp-3)`, `gap: var(--sp-3)`, one horizontal line of 20px-tall items vertically centred.

| Slot | Content | Size |
|---|---|---|
| Plot mark | 20 × 20 wordless mark, then `Plot` at `--text-md` 600 | 20px + label |
| `File` | Text button, 28px tall, opens the File popover | auto |
| Project name | `--text-md` 600, `--ink`, click to rename in place | max 240px, ellipsis |
| Sheet tabs | Horizontal strip, one tab per Sheet, grouped by Section letter | flex 1 1 auto, scrolls |
| Save state | Icon + word: `Saved` / `Saving…` / `Unsaved` | auto, 96px reserved |
| `Issue` | The one filled accent button on screen | 28px tall, `0 var(--sp-3)` |

**Sheet tabs.** 28px tall, `--text-sm`, `--r-control` on the top two corners only, 1px hairline,
`--sp-2` horizontal padding, `min-width: 44px`, `max-width: 120px` with ellipsis. Active tab:
`--chrome` fill, `--ink` text, `2px solid var(--accent)` bottom border, and it is the only tab whose
bottom hairline is absent so it reads as connected to the desk. Inactive: `--panel` fill,
`--ink-muted` text. Sections are separated by a 1px `--hairline` vertical rule plus the section
letter at `--text-xs` uppercase `--ink-muted`. A `+` button (28 × 28) closes the strip. Right-click a
tab for Duplicate…, Rename, Floor…, Delete. When the strip overflows it scrolls horizontally with
its own overlay scrollbar (§7) and the active tab is always scrolled into view — it never collapses
into a menu.

**Save state.** `Saved` in `--ink-muted` with a filled 8px `--ok` dot. `Saving…` in `--ink-muted`
with a 12px spinner that respects `prefers-reduced-motion` by rendering a static ring.
`Unsaved` in `--warn` with a hollow 8px ring. Never a toast: version 1's green
`Sheet B1` toast landed on top of the toolbar and the schedule heading.

**`Issue`** sits hard right. It is the single primary action on this surface. No other filled
button exists anywhere in the chrome.

### 2.3 Tool bar — 48px

Single row, `background: var(--chrome)`, `border-bottom: 1px solid var(--hairline)`,
padding `0 var(--sp-3)`. Buttons are **32 × 32** with a 16px Lucide icon, `--r-control`, no fill at
rest. Groups are separated by a 1px × 20px `--hairline` rule with `--sp-3` on each side. Every
button carries a `title` and an `aria-label` in `CONTEXT.md` vocabulary.

| Group | Buttons (left to right) |
|---|---|
| History | Undo, Redo |
| Select | Select (`mouse-pointer-2`), Lasso (`lasso`) |
| Draw | Line ▾ (Line, Arrow, Polyline, Arc), Shape ▾ (Rectangle, Circle, Polygon, Cloud), Ink ▾ (Pen, Freehand), Text ▾ (Text box, Callout) |
| Place | Underlay, Block (focuses the left rail search), Notes, Marker |
| Modify | Erase, Trim, Group, Ungroup |
| — flexible gap — | |
| Right cluster | Snap toggle, `−` `[ 37% ▾ ]` `+` zoom stepper |

**Split buttons.** A split button is 44 × 32: a 32 × 32 icon face showing the last-used tool of that
family, plus a 12px chevron strip. Clicking the face arms that tool. Clicking the chevron, or
press-and-hold for 400ms, opens a flyout listing the family with icon, name, and shortcut letter.
The face's icon changes to whatever you last used. This is how twelve draw tools live in four
addresses without a `More` menu and without a 12-item vertical stack of text buttons.

**Active tool.** The armed tool's button gets `--accent-wash` fill, `--accent` icon stroke, and a
`2px solid var(--accent)` inset bottom edge. Only one button in the whole tool bar can be in that
state at a time. The status strip names it in words as well (§2.7) — colour is never the only signal.

**Zoom stepper.** `−` and `+` are 24 × 24. The readout is a 64px button showing the percentage at
`--text-sm` with `font-variant-numeric: tabular-nums`; clicking it opens a menu: `Fit sheet`
(default, `Ctrl+0`), `Fit width`, `100%` (`Ctrl+1`), then `50% · 75% · 150% · 200% · 400%`.

**Snap toggle.** A 32 × 32 toggle (`magnet`). On = `--accent-wash` + `--accent`. Its tooltip states
the fact: *Snap on · hold Shift to constrain to 15°*.

### 2.4 Left rail — Stencil, 248px

`background: var(--panel)`, `border-right: 1px solid var(--hairline-strong)`. It is the Stencil and
nothing else. It is present from the moment a Sheet exists; it is never a popover and it never
overlaps the desk at 1280px and up.

```
 44px   header: "Stencil"  ·  collapse chevron (right-aligned, 24×24)
 32px   search field, full width less 2×--sp-3
   —    scroll region (native scrollbar):
          category header  ·  --text-xs uppercase --ink-muted, IP badge if IP
          2-column grid of Block tiles, --sp-2 gap
 auto   footer: "Unplaced (n)" — a collapsible section pinned to the bottom
```

**Block tile.** 108 × 84, `--chrome` fill, 1px `--hairline`, `--r-control`. A 40px Figure
preview centred in the top 48px, then the Block's short name at `--text-sm` 600 `--ink`, then its
Series at `--text-xs` `--ink-muted`. Hover: `--hairline-strong` border. Dragging starts a Device
drop. `cursor: grab`. There is **no per-tile `Unplaced` button** — version 1 put one under every
tile, which produced 9 identical outline buttons in a 208px column. Creating an Unplaced Device is
`right-click a tile → Add Unplaced`, and every Unplaced Device is listed in the footer section.

**IP badge.** Categories that are IP carry the word `IP` at `--text-xs` 600 in `--accent` on
`--accent-wash`, `--r-control`, `2px 5px`. Categories that are not IP carry **nothing** — version 1
printed a grey `Not IP` chip on every non-IP category, which is chip soup for a fact that is only
interesting when true.

**Collapsed.** 44px icon strip: the Stencil glyph at the top rotated 0°, the category initials
stacked vertically at `--text-xs`, and the collapse chevron pointing the other way. Blocks are still
draggable from the strip — hovering a category initial slides out a 248px flyout of that category's
tiles, the way Visio's minimized Shapes window still lets you drag.

**Reserved slot.** A Visio stencil import, if it ships, lands as an additional category group under
a `Imported` header in this same scroll region. No new region is created for it.

### 2.5 Right rail — contextual, 288px

`background: var(--panel)`, `border-left: 1px solid var(--hairline-strong)`. Four sections. The top
one is always **Selection** and is not a tab. The lower three — **Layers**, **Notes**,
**Schedules** — are tabs; exactly one is open at a time.

```
 44px   header: current mode word ("Sheet" / "Viewport" / "Title block") · collapse chevron
   —    Selection — grows to content, max 50% of rail height, then scrolls
  1px   --hairline
 40px   tab row: Layers | Notes | Schedules
   —    open tab body (fills remaining height, native scrollbar)
```

**Selection section.** When nothing is selected it reads the empty state (§10). When one Device is
selected: Tag (editable), Block, Category, Series, Layer, position in feet and inches, size. When
one Shape is selected: kind, Stroke weight, Dash, Arrowheads (start/end, per end), Layer, and the
geometry that shape has — endpoints for a line, box for a rectangle, radius for a circle. When the
Notes frame is selected: position and size. When the Underlay is selected: file name, placement,
Drawing Scale, and a `Calibrate` button. When more than one thing is selected: the count by kind
(`3 Devices · 1 Shape`) and only the properties they share. Fields are 28px tall, label above at
`--text-xs` `--ink-muted`, value in a 1px `--hairline` input with `--r-control`. Numeric fields use
`tabular-nums`. **No cards.** Sections are separated by hairlines and a `--text-xs` uppercase label,
never by a nested bordered box inside the already-bordered rail.

**Layers tab.** One row per Layer, 40px tall: name at `--text-sm`, then a 24 × 24 visibility toggle
(`eye` / `eye-off`) and a 24 × 24 lock toggle (`lock-open` / `lock`). A hidden Layer's name goes
`--ink-muted` **and** italic; a locked Layer's name gets a leading lock glyph. Two signals each, not
just an icon swap.

**Notes tab.** The numbered list, editable in place. Each row: number (fixed 20px, `tabular-nums`),
text (wrapping, `--text-sm`), and a `--text-xs` `--ink-muted` count of the Markers pointing at it.
Reordering a note renumbers it and every Marker that points at it follows — the list owns the
number. An `Add note` text button sits at the foot. A `Notes frame` line at the top says whether the
frame exists on this Sheet and offers `Place frame` if it does not.

**Schedules tab.** Three rows — `Camera Schedule`, `Door Schedule`, `Patching Schedule` — each with
its row count. Clicking one opens the schedule dock (§2.6). It does **not** navigate away from the
Sheet. Version 1's full-page schedule takeover, which put the toolbar and a green toast on top of
the schedule's own heading, is forbidden.

**Collapsed.** 44px tab strip with the four section glyphs stacked, the active one carrying
`--accent-wash`. Clicking one expands the rail to 288px and opens that section.

### 2.6 Desk and schedule dock

**Desk.** `background: var(--desk)`, `overflow: auto`, `overscroll-behavior: contain`. It contains a
sheet-stack whose size is the sheet's pixel size plus overscroll margin (§7.3). The sheet is white
paper with a real cast shadow: `0 2px 4px rgba(0,0,0,.28), 0 18px 48px rgba(0,0,0,.42)`. No border,
no radius on the paper — paper does not have rounded corners.

**Schedule dock.** A bottom dock inside the desk region, not a page. Height `min(420px, 55%)` of the
desk, `background: var(--chrome)`, `border-top: 1px solid var(--hairline-strong)`, resizable by
dragging its top edge, dismissed by `Esc` or its close button. Header row 40px: the schedule's name
at `--text-md` 600, one sentence of `--text-sm` `--ink-muted` explaining the rule
(*One row is one Device. Excel cannot place or move a Device on the plan.*), then the actions right-
aligned: `Import .xlsx`, `Copy`, `Paste` as text buttons and `Export .xlsx` as this dock's one filled
button. Version 1 shipped five identically weighted outline buttons; one of them is the thing he
came for. The table beneath uses a sticky 28px header row, 28px body rows, `--text-sm`,
`tabular-nums` for tags and ports, 1px `--hairline` row rules, and a native scrollbar. The sheet
above stays visible and the camera re-fits if it was at `Fit sheet`.

### 2.7 Status strip — 28px

`background: var(--panel)`, `border-top: 1px solid var(--hairline-strong)`, `--text-xs`,
`--ink-muted`, padding `0 var(--sp-3)`, `gap: var(--sp-4)`. Left to right:

`Sheet` **·** `Select` **·** `x 12'-4" y 8'-1"` **·** `Scale 1/8" = 1'-0"` **·** `Snap on` — then
flex gap — `Arch D 36 × 24 in` **·** `B01 · 3 of 12`.

The first item is the **mode word**: `Sheet`, `Viewport`, or `Title block`. It replaces version 1's
floating dark HUD pill entirely. The second is the **armed tool** in words. Cursor position is in
feet and inches, `tabular-nums`, and shows `—` when the pointer is off the sheet or the Drawing
Scale is `None`. `Scale` is a button: clicking it starts Calibrate. `Snap` is a button that toggles.
When a title-block field overflows its printed box, the strip's flexible gap carries the warning in
`--warn` (§6.5) — it is the one place the strip says something other than a fact.

### 2.8 Breakpoints

The rails collapse before the desk does, and the desk never goes below 320px wide.

| Width | Left rail | Right rail | Tool bar | Status strip | Desk width |
|---|---|---|---|---|---|
| **≥ 1280** | 248 open | 288 open | icons + group rules | full | W − 536 |
| **1024–1279** | 248 open | 44 strip, expands as a 288 overlay drawer | icons, `Place` group's Marker moves into the Notes tab's `Add marker` | drops `Arch D 36 × 24 in` | W − 292 |
| **768–1023** | 44 strip, category flyouts | 44 strip, 288 overlay drawer | icons, `Modify` group behind a single `Modify ▾` split button | drops cursor position and paper size | W − 88 |
| **< 768** | phone layout | phone layout | phone layout | phone layout | full width |

An overlay drawer covers **graphite, never paper**: when a drawer opens and the camera is at
`Fit sheet`, the camera re-fits to the reduced visible desk so the whole sheet stays on screen. If
the camera is at an explicit zoom, the drawer opens and the sheet does not move — he chose that zoom.

At 1024 and 768 the collapsed rails are `position: fixed` strips that are part of the frame; the
drawer that slides out of them is the only surface in the app allowed to sit above the desk, it is
288px wide, it carries `--shadow-popover`, and `Esc` closes it.

### 2.9 Phone — 390 × 844

He is not drafting here. He is checking a tag, a note, a position, or which sheet is current, in
sunlight, one-handed. So: the paper gets the screen, and everything he touches is at the bottom.

```
 44px  top bar   project name (truncated) · sheet chooser button · save dot
  —    desk      fills everything between, sheet at Fit sheet on load, 16px margin
 56px  bottom bar  5 stops, 44×44 minimum each, safe-area padded
```

- **Top bar** is `--chrome`, `--text-sm`. The sheet chooser is a 32px-tall button reading
  `B01 ▾`; tapping it opens a bottom sheet listing every Sheet by Section. There is no tab strip on
  the phone and no `+`.
- **Bottom bar** is `--chrome` with `border-top: 1px solid var(--hairline-strong)` plus
  `padding-bottom: env(safe-area-inset-bottom)`. Five stops, each a 20px Lucide icon over a
  `--text-xs` label, each at least 44 × 44: **Sheets · Stencil · Tools · Layers · More**. The active
  stop carries `--accent` icon and label plus a `2px` `--accent` top edge.
- **Drawers.** Every stop opens a bottom sheet with a 4px × 32px grab bar, `--r-panel` on the top
  corners, `--shadow-popover`, and a height of `min(60vh, content)`. **The top 40% of the viewport
  is never covered.** If the current selection would fall behind an opening drawer, the desk pans
  the minimum distance to bring it into the visible band — it never zooms.
- **What is on the phone.** Sheets, the Stencil (single-column tiles, 64px tall rows, drag to place),
  the armed tool (Select, Pen, Text, Erase and the four split-button families as a scrolling row of
  56 × 56 targets), Layers, Notes, Schedules (read-only tables, horizontally scrollable), the
  Selection properties, Undo/Redo (two 44 × 44 buttons in the Tools drawer header), zoom
  (pinch, plus `Fit sheet` and `100%` in the More drawer), and Issue (More drawer, still the one
  filled button).
- **What is not.** Calibrate, Trim, Group/Ungroup, Duplicate Sheet, Excel import, and title-block
  editing are present but marked `Desk only` and disabled with an explanation, because none of them
  can be done accurately with a thumb on a 390px screen. That is a decision, not an omission: the
  disabled control tells him where to do it instead.
- Overlay scrollbars sit above the bottom bar's top edge, not behind it.
- Everything he reads on the phone is `--ink` on `--chrome` or `--panel`. `--ink-muted` is not used
  for any value, only for labels — sunlight eats the difference.

---

## 3. Feature map

Every capability shipped in version 1, its version 1 address, and its version 2 address. Old
addresses are read from `docs/ui/design-v2/current/` and `docs/ui/audit-2026-09-16/`; the capability
list is `docs/spec/plot-v1.md` and `PRODUCT.md` § Capabilities.

| # | Feature | Version 1 location | Version 2 location |
|---|---|---|---|
| 1 | Create Project | Landing screen button | Landing screen; then title bar `File ▸ New Project…` |
| 2 | Open Project | Landing / `File` popover | Title bar `File ▸ Open…` (`Ctrl+O`) |
| 3 | Save | `File` popover | Automatic; state shown in title bar; `Ctrl+S` forces |
| 4 | Rename Project | `File` popover | Click the project name in the title bar; `File ▸ Rename` |
| 5 | Recent / job folder with two PLTs | `Open` dialog list | Same dialog, restyled; both PLTs listed with folder path |
| 6 | Issue PDF (whole set / page range) | `File` popover → dialog | Title bar `Issue` button → dialog |
| 7 | Add Sheet | `+` in the bottom tab strip | `+` at the end of the title bar sheet tabs |
| 8 | Switch Sheet | Bottom tab strip | Title bar sheet tabs; phone: sheet chooser |
| 9 | Duplicate Sheet (floor + bring devices) | `More` popover: a `Floor` input and a `Duplicate` button | Right-click a sheet tab ▸ `Duplicate…`, which asks both questions in one dialog |
| 10 | Sheet building floor | `More` popover input | Right-click a sheet tab ▸ `Floor…`; shown in Selection section when the Sheet is current |
| 11 | Sections (A cover, B plans, …) | Implicit in sheet names | Sheet tabs grouped under section letters with a divider |
| 12 | Place Underlay | Bottom `viewport-tools` bar | Tool bar `Place ▸ Underlay`; or drop a file onto the desk |
| 13 | Calibrate Drawing Scale | Bottom `viewport-tools` bar | Tool bar `Place ▸ Underlay ▾ ▸ Calibrate`; status strip `Scale` button; right rail Underlay properties |
| 14 | Drawing Scale readout | Grey chip in the bottom bar | Status strip, and the title block field itself |
| 15 | Nudge Underlay | Arrow keys only | Arrow keys, plus right rail Underlay position fields |
| 16 | Browse Stencil categories and Blocks | Dark overlay panel covering the plan | Left rail, always docked |
| 17 | Search the Stencil | *did not exist* | Left rail search field (`/` focuses it) |
| 18 | Drag a Block to place a Device | Stencil overlay | Left rail tile, drag onto the Viewport |
| 19 | Create an Unplaced Device | An `Unplaced` button under every tile | Right-click a tile ▸ `Add Unplaced` |
| 20 | Unplaced well | Bottom of the stencil overlay | `Unplaced (n)` section pinned to the left rail's foot |
| 21 | Select / move / resize / delete a Device | Canvas | Canvas, with the handle set of §5.5 |
| 22 | Device tag | Canvas label | Canvas label; editable in right rail Selection ▸ Tag |
| 23 | Resize this Device / this Block on this Sheet / everything by ratio | Right-click menu | Right-click menu, unchanged wording |
| 24 | Draw Line, Arrow, Polyline, Arc | `Draw` popover: 12 stacked text buttons | Tool bar `Line ▾` split button |
| 25 | Draw Rectangle, Circle, Polygon, Cloud | same popover | Tool bar `Shape ▾` split button |
| 26 | Draw Pen, Freehand | same popover | Tool bar `Ink ▾` split button |
| 27 | Text box, Callout | same popover | Tool bar `Text ▾` split button |
| 28 | Stroke weight and dash | `Draw` popover | Right rail Selection ▸ Stroke when something is selected; the same two fields appear under the Selection header while a draw tool is armed, so the next Shape inherits them |
| 29 | Arrowheads per end | *not exposed* | Right rail Selection ▸ Arrowheads: start and end, each `None / Solid / Open / Circle` |
| 30 | Erase (partial, Pen only) | `More` popover | Tool bar `Modify ▸ Erase` |
| 31 | Trim | `More` popover | Tool bar `Modify ▸ Trim` |
| 32 | Group / Ungroup | `More` popover | Tool bar `Modify ▸ Group` / `Ungroup`; `Ctrl+G` / `Ctrl+Shift+G` |
| 33 | Window / Crossing selection | Canvas drag direction | Unchanged; marquee colours per §5.4 |
| 34 | Lasso selection | Canvas | Tool bar `Lasso` button next to `Select` |
| 35 | Layers: show / hide / lock | Dark `Layers` popover | Right rail `Layers` tab |
| 36 | Notes frame: place, move, resize | `Notes` toolbar button | Tool bar `Place ▸ Notes`; frame dragged and resized on the paper; right rail Notes tab reports it |
| 37 | Notes: numbered list, text | `Notes` panel | Right rail `Notes` tab |
| 38 | Markers, and retargeting one | Canvas, implicit | Tool bar `Place ▸ Marker`; per-note marker count in the Notes tab; retarget by editing that Marker's number on the paper |
| 39 | Puff on a Marker | Right-click | Right-click, unchanged |
| 40 | Camera Schedule | `More ▸ Schedules` → full-page takeover | Right rail `Schedules` tab → bottom schedule dock |
| 41 | Door Schedule | same | same |
| 42 | Patching Schedule (Project-wide, unified) | same | same, plus the generated Patching Sheets appear in the sheet tabs under their section |
| 43 | Export `.xlsx` | Button on the schedule page | Schedule dock header, the dock's one filled button |
| 44 | Import `.xlsx` | Button on the schedule page | Schedule dock header, text button |
| 45 | Copy / Paste schedule rows | Buttons on the schedule page | Schedule dock header, text buttons; `Ctrl+C` / `Ctrl+V` in the table |
| 46 | Clash resolution on import | Dialog | Dialog, unchanged behaviour, restyled |
| 47 | Title block editing | Double-click the strip | Double-click the strip (§6); right rail switches to a `Title block` field list for keyboard entry |
| 48 | Revision table rows | Inside title-block edit | Same, plus right rail `Title block ▸ Revisions` |
| 49 | For Record stamp | Inside title-block edit | Same, plus a right rail toggle; still prints `--record` red |
| 50 | Viewport mode / Sheet mode | Floating dark HUD pill | Status strip mode word + a `2px --accent` inset outline on the active frame |
| 51 | Zoom, Fit, 100% | *no visible control* | Tool bar zoom stepper and menu; `Ctrl+0`, `Ctrl+1`, `Ctrl+±` |
| 52 | Pan | Space+drag, middle mouse | Same, plus two-finger trackpad and touch |
| 53 | Scroll | Native browser scrollbars on the whole page | Overlay scrollbars on the desk only (§7) |
| 54 | Undo / Redo | *did not exist* | Tool bar History group; `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` |
| 55 | Snap (endpoint, midpoint, center, intersection, perpendicular, nearest) | Automatic, no control | Status strip `Snap` button and tool bar toggle; the snap mark on the paper is kept |
| 56 | 15° Shift constraint | Hold Shift | Unchanged; stated in the Snap tooltip |
| 57 | Delete with resequence-vs-gap prompt | Dialog on every delete | Dialog only when the selection contains a Device; Shapes delete silently |
| 58 | Landing / empty desk | Landing screen | Landing screen, restyled (§10) |

**Could not be given a home in version 2** (all four are out of scope for the chrome, listed so
nothing is silently lost): editing a Block's **Figure** — Isaiah draws the real symbols later and
there is no Figure editor in version 1 to relocate; **Cable** and **Typical** — reserved fields on a
Device, not authored in version 1, so they appear in Selection as read-only reserved rows; the
**Key** (device legend) — becomes its own Sheet later, not a chrome surface; and **Visio stencil
import**, still undecided under KAL-496, for which §2.4 reserves an `Imported` category group rather
than inventing a region.

---

## 4. Tool model

Findings in `docs/research/survey-draw-and-scroll.md` §1–2 are binding. Plot's snapping and its
locked 15° Shift constraint are kept as they are; nothing from Survey's 45° is imported.

### 4.1 Arming and releasing

- **Select is the resting tool.** The app is in Select whenever nothing else was chosen.
- **Draw tools are sticky.** After a commit the tool stays armed, so ten rectangles cost one
  toolbar click. The two exceptions are `Text box` and `Callout`, which return to Select on commit
  because they open a text caret and the next click on the paper means *dismiss the editor*.
- **`Esc` always returns to Select** and, before that, cancels whatever is in flight: an in-flight
  drag-out, a polyline draft, a marquee, a lasso, an open flyout, an open drawer, title-block edit.
  One `Esc` per layer, outermost last.
- Single-letter shortcuts arm tools with no modifier held: `v` Select, `l` Line, `a` Arrow,
  `r` Rectangle, `c` Circle, `p` Pen, `t` Text box, `e` Erase, `k` Callout, `g` Cloud. A letter is
  ignored while focus is in an input, a textarea, or a title-block field.

### 4.2 Active state, in three places at once

1. The tool bar button: `--accent-wash` fill, `--accent` icon, `2px --accent` inset bottom edge.
2. The status strip: the tool's name in words.
3. The cursor over the desk.

| Tool | Cursor |
|---|---|
| Select | `default` |
| Lasso | `crosshair` |
| Line, Arrow, Polyline, Arc, Rectangle, Circle, Polygon, Cloud | `crosshair` |
| Pen, Freehand | `crosshair` |
| Text box, Callout | `text` |
| Erase | `crosshair` |
| Trim | `crosshair` |
| Panning (space held, or middle button down) | `grabbing`; `grab` while space is held before the drag |
| Over a Shape or Device in Select | `move` |
| Over a handle | rotated per §5.6 |

### 4.3 Click versus drag

Thresholds are **screen pixels**, converted to inches through `screenFloor(zoom, px)`. Geometry is
stored in inches; anything a hand has to hit or see is decided in screen pixels.

| Decision | Threshold |
|---|---|
| Marquee or lasso activates | pointer has travelled **5 screen px** |
| "Clicked a shape" versus "dragged a shape" at pointerup | **3 screen px** |
| A subsequent click may be read as a double-click | not within **400 ms** of the end of a drag |
| Polygon or polyline closes on the first point | pointer within **14 screen px** of it |
| Line or arrow endpoint release snaps back to straight | within **10 screen px** of the baseline |

The 400 ms post-drag cooldown matters: without it, click-to-select followed by click-drag-to-move
falls inside the browser's double-click window and drops him into text edit.

### 4.4 Drag-out drawing — Line, Arrow, Rectangle, Circle

1. `pointerdown` on the desk converts the client point to sheet inches and opens a session
   `{ tool, gestureId, pointerId, start, current }`. No pointer capture.
2. `pointermove`, `pointerup` and `pointercancel` are bound to **`window`**, not to the SVG, and
   every handler filters on the gesture's own `pointerId`. The drag survives leaving the paper,
   leaving the rails, and leaving the browser viewport. If a move arrives with `e.buttons === 0` —
   the button was released over browser chrome — the gesture commits at that point rather than
   leaving a zombie preview.
3. `pointerup` commits. The commit function nulls its session ref **synchronously, first**, before
   anything else, or a queued pointer event re-enters past the guard and double-commits.
4. `pointercancel` never commits. Neither does a second finger going down (a pinch is navigation,
   not a finished mark).
5. **Commit gates.** Line and arrow require `hypot(dx, dy) > screenFloor(zoom, 3)`. Rectangle and
   circle require `> screenFloor(zoom, 2)` on either axis. Pen keeps `MIN_INK_IN`.
6. **Below the gate, nothing happens.** No zero-size Shape, no selection change, no toast, no error.
   The tool stays armed. Silence, not a complaint — version 1 raised a red message for this.

**Click-to-place** — Polyline, Polygon, Arc. Left click appends a point; `pointermove` moves the
rubber band with no button held; Shift constrains the in-flight segment to 15°; the first vertex
grows a visible close affordance inside 14 screen px and the next click closes. Explicit `Finish`
and `Close` controls render at the last and first vertex so the gesture completes without a
keyboard. `Esc` discards the whole draft. Fewer than 2 points (polyline) or 3 (polygon) commits
nothing.

**Stream** — Pen, Freehand. Points accumulate; re-render is driven by one tick per coalesced
`pointermove` batch, not per sample, so a 120 Hz pen does not re-render per sample. A zoom change
mid-stroke commits the ink before the re-layout. Unmount commits rather than losing it.

### 4.5 Preview

- **Rectangle and circle:** the preview calls the *same* geometry function the commit calls and is
  rendered by the same renderer. The preview frame and the committed frame are pixel-identical, so
  "the shape jumps on release" cannot exist structurally. This is a rule, not an optimisation.
- **Line and arrow:** deliberately provisional — `stroke-dasharray: 5,5`, `opacity: 0.6`, **no
  arrowhead**. The head appears only at commit.
- **Pen and freehand:** raw centreline polyline, round cap and join.
- Every preview node carries `pointer-events: none`.

### 4.6 Arrowheads

Head size is `max(3 × strokeWeight, screenFloor(zoom, 8))`, capped so it can never exceed the line's
own length. The head is centred on the endpoint — tip `2/3 headSize` beyond it, base `1/3 headSize`
behind — not tipped at it. The shaft is inset under the head by `headSize/3` for a solid triangle,
`headSize/3 + weight/2` for an open triangle, and `headSize/2 + weight/2` for a circle, so a hollow
head reads as a clean ring on the end of a line rather than a ring with a line stabbed through it.
`Line` commits `None` on both ends; `Arrow` commits `Solid` on the end only. Both ends are editable
afterwards from the right rail — one geometry, two tools.

---

## 5. Selection, handles, hit tolerance

### 5.1 Hit testing — the screen-constant fat stroke

Every Shape renders **twice**: an invisible fat hit target underneath, then the visible stroke on
top. The hit target's width is `max(screenFloor(zoom, 14), weightIn × pxPerIn + 12)` with
`stroke: transparent; fill: none; pointer-events: stroke`. The visible stroke stays in inches, so it
thins honestly as he zooms out, while the hit floor keeps a hairline grabbable. Closed Shapes
additionally expose a fill hit target so a click in the interior selects.

Clicking a member of a Group selects the whole Group. Hidden and locked Layers are not hit-testable.

### 5.2 Handle visuals

One palette, one module, every surface reads it.

| Token | Value |
|---|---|
| Handle fill | `#FFFFFF` |
| Handle ring | `var(--accent)` `#1F6CA8` |
| Invalid ring (a drop that will be rejected) | `var(--error)` `#B4231C` |
| Ring width | `1.5px`, drawn with `vector-effect: non-scaling-stroke` |
| Primary handle | **7 × 7 screen px square**, `rx 1` |
| Endpoint handle (line, arrow) | **11 × 11 screen px square**, `rx 1` |
| Secondary handle (bend, vertex) | **8 × 8 screen px square rotated 45°** |
| Edge grabber | **24 × 6 screen px bar**, `rx 2` |
| Rotation handle | **circle, r 5.5 screen px**, with the rotate glyph |

Squares, not pills: a drafting tool's handles read as square, and the one circle in the set means
*rotate*, so shape carries the meaning as well as position. Sizes scale by `sqrt(1 / zoom)` clamped
at `sqrt(3)`, not by `1 / zoom` — the square root is what keeps handles near-constant on screen
without ballooning when he zooms far out.

### 5.3 Handle sets per kind

| Selection | Handles |
|---|---|
| Rectangle, Circle, Cloud, Text box, closed Polyline, Polygon (box mode) | 4 corner squares + 4 edge bars + rotation arm |
| Line, Arrow | 2 endpoint squares + 1 bend diamond at the midpoint |
| Open Polyline, Pen, Freehand | bounding-box handles as above; per-vertex editing optional |
| Polygon, Polyline in vertex mode | one diamond per vertex |
| Callout | knee, arrow tip, and text box handles, same visual language |
| Device | 4 corner squares only — a Device has a Figure, not a free box |
| Notes frame | 4 corner squares + 4 edge bars, no rotation (the frame is axis-aligned page space) |
| Group | one box around the union, corners + edges, no rotation |

**Adaptive culling.** When the selection box is too small to hold all eight grabbers without
overlap, the set degrades `all → corners → single` (bottom-right only). Fit tests: corners fit when
`boxW ≥ 2r + gap` and `boxH ≥ 2r + gap`; the full set additionally needs
`boxW ≥ 2r + barW + 2 gap` and `boxH ≥ 2r + barH + 2 gap`, with `gap = 4` screen px. A Cloud always
keeps all handles — losing an axis on a revision cloud is a bug — and renders its edge grabbers as
corner-sized squares pushed out along the frame normal instead of bars. The rotation arm sits
`max(36, r + halfTopHandle + gap)` screen px above the top-centre grabber.

### 5.4 Marquee

- **Left to right = Window**: only Shapes and Devices fully enclosed. Fill `rgba(31,108,168,.15)`,
  stroke `rgba(31,108,168,.8)` solid.
- **Right to left = Crossing**: anything the box touches. Fill `rgba(31,122,77,.15)`, stroke
  `rgba(31,122,77,.8)` dashed `5,5`.
- Both use `vector-effect: non-scaling-stroke` so the band is 1px at any zoom.
- **A drag adds** to the selection and **Shift-drag takes away** from it, as AutoCAD does (PICKADD 2; Autodesk, To Select Objects). Alt does nothing. Esc clears. (Isaiah, 2026-10-20: the floor plan copies AutoCAD. Before, a drag replaced, Shift unioned and Alt subtracted.)
  The decision is read from the modifiers captured at drag start.
- Lasso is the same machinery with a freeform path and the same inside-versus-touching rule.
- `Esc` cancels an in-flight marquee. Clicking blank paper with nothing held clears the selection.

### 5.5 Drag modes

`move`, `resize`, `rotate`, `vertex`, `endpoint`, `midpoint`, `group-move`, `group-resize`,
`group-rotate`. A `pointerdown` on a body starts a move immediately — no press-and-hold delay. Live
frames update a visual transform only; **the document is written once at pointerup**, so one drag is
one undo step (§8).

- **Resize.** Corners scale both axes, edge bars one. Shift locks the aspect ratio by averaging the
  two magnitudes while preserving each axis's sign, so a diagonal drag through the anchor flips only
  the axis that crossed. Scale is floored at 0.05 so nothing can collapse to nothing.
- **Rotate.** Shift soft-snaps to the nearest multiple of **15° within ±3°** and passes the raw angle
  through outside that window. A hard snap fights him at every angle; a soft one is invisible until
  he wants it.
- **Endpoint drag.** Preview-only during the move. On release, if the new baseline passes within
  10 screen px of a stored bend midpoint, the bend is silently cleared and the line re-enters the
  straight branch.
- **Bend.** Every Line and Arrow carries a diamond at its midpoint; dragging it curves the shape
  through that point. Releasing within 10 screen px of the straight baseline clears the bend, with no
  indicator during the drag.
- **Keyboard nudge.** Arrow = 1/16 in, `Shift`+arrow = 1/4 in, `Ctrl`+arrow = 1/64 in. Respects
  Layer lock. This does not exist in version 1 and a shop-drawing tool needs it.

### 5.6 Handle cursors

The resize cursor rotates with the shape: index the handle into
`[nwse, ns, nesw, ew, nwse, ns, nesw, ew]` at `{tl:0, mt:1, tr:2, mr:3, br:4, mb:5, bl:6, ml:7}`,
then add `round(angle / 45) mod 8`. The rotation arm is `crosshair`. Endpoint, bend and vertex
handles are `move`.

### 5.7 Delete

`Delete` and `Backspace` delete the selection. If the selection contains at least one **Device**,
the resequence-versus-gap dialog opens, because Devices carry numbering. If the selection is
**Shapes only**, they are deleted immediately with no dialog. A mixed delete is one undo step, not
one per kind. Both keys are ignored while focus is in an input, a textarea, or a title-block field.

---

## 6. Title block editing — zero visual shift

The title block is drawing content. It prints. Editing it must not change one pixel of it.

### 6.1 What version 1 does, measured

From `docs/ui/audit-2026-09-16/measure-titleblock.json`, comparing view mode to edit mode on the same
sheet:

| Property | View | Edit |
|---|---|---|
| Systems Description size | 49.4 pt | **25.5 pt** |
| Project name size | 49.4 pt | **25.5 pt** |
| Drawing Title size | 54.7 pt | **25.5 pt** |
| Sheet-in-Set size | 43.6 pt | **25.5 pt** |
| Alignment | `center` on meta cells, `start` on project fields | **`start` on everything** |
| Background | transparent | **`rgb(255,251,232)`** cream |
| Border | none, or the field's own 1px | **1px `rgb(138,168,196)`** on every field |
| Padding | `0`, or `12.48px 17.28px` on Drawing Title | **`1.92px 3.84px`** on every field |
| Line height | explicit per field (`28.08px`, `19.264px`, `30.24px`) | **`normal`** |
| Overflow | `visible` | **`clip` + `text-overflow: ellipsis`** |
| Project name x | 33.839 in | 33.444 in — a **0.395 in** jump |
| Camera zoom | 0.3698 | **0.3948** — the desk zooms on entry |
| Long value | 65 characters render in full | input `scrollWidth 537` in `clientWidth 290`, truncated |

Every view element is set `visibility: hidden` and a uniform grid of `<input>` elements is drawn over
the top. That is why it shifts: an input cannot inherit ten different font sizes, two alignments, and
a rotated flex layout, so it flattens them all to one. Then the camera zooms, so even the parts that
did not change appear to move.

### 6.2 The mechanism: the same element, made editable

**Do not overlay inputs.** On entering Title block mode, for every `[data-field]` inside the strip:

```
el.setAttribute("contenteditable", "plaintext-only");
el.setAttribute("spellcheck", "false");
```

Nothing else. No element is created, destroyed, hidden, re-parented, re-measured or re-styled. Font
family, size, weight, line height, letter spacing, alignment, padding, border and box are the view's
values **because it is the view's element**. `prototype/sheet-sketch.html` already works this way
with `[data-field]` and `contenteditable`; that file is the accepted visual contract and this is its
mechanism, adopted verbatim.

The edit affordance is drawn with `outline`, never `border`, never `background`:

```css
.titleblock.is-editing [data-field] {
  outline: 1px solid var(--accent);
  outline-offset: -1px;         /* inside the box: consumes zero layout */
}
.titleblock.is-editing [data-field]:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
```

`outline` does not participate in layout, so the field's box, its text position and its baseline are
byte-identical in both states. Caret colour is `var(--accent)`.

**Forbidden inside the strip, in either state:** `background-color` on a field, `border` added or
removed, `overflow: hidden` or `clip`, `text-overflow: ellipsis`, `font-size` changed, `text-align`
changed, `padding` changed, `line-height` changed, `transform` on a field, `width`/`height` set in
JavaScript, and any change to `zoom`, `scrollLeft` or `scrollTop` on the desk.

**The camera is frozen on entry and on exit.** Entering and leaving Title block mode must not change
zoom or scroll by one pixel. If a field is off screen, the desk scrolls **only** when he `Tab`s to
it, and then by the minimum amount, and that scroll is not part of entry or exit.

### 6.3 Entering and leaving

| Action | Result |
|---|---|
| Double-click anywhere on the title block strip | Enter Title block mode; the field nearest the pointer takes the caret with its text selected |
| Double-click **outside** the strip, on paper | Leave. This is the bug fixed: version 1 reports `stillEditing: true` both before and after |
| Single click outside the strip, on paper or desk | Leave |
| Double-click inside the Viewport | Leave, and enter Viewport mode in one gesture |
| `Esc` | Leave, keeping what was typed |
| `Enter` in a single-line field | Commit the field and leave |
| `Enter` in the Systems Description or a revision Description | Insert a line break; those two wrap by design |
| `Tab` / `Shift+Tab` | Next / previous field in **printed reading order**, wrapping at the ends |
| Clicking a right-rail Title block field | Focus that field on the paper; the rail and the paper are the same edit |

**Tab order** is the strip's printed reading order and it skips nothing: Systems Description → Sheet
in Set → Drawing Number → Drawing Size → Drawing Scale → Project → Site → Address → Drawing Title →
For Record → revision rows, each row `# → Date → Description → By` → then wrap to Systems
Description. Version 1's order started at Project (silently skipping Systems Description), and ended
by jumping back to a revision `number` field. Read-only fields (Drawing Size, and Sheet in Set and
Drawing Number and Drawing Scale, which are computed) are focusable, announce
`aria-readonly="true"`, and show the caret as `default` rather than `text` — he can Tab through them
to see them without being able to break a computed value.

### 6.4 Never reformat

Typing does not transform text. No auto-capitalisation, no smart quotes, no trimming, no case
change, no truncation, no ellipsis, no auto-shrink to fit. Paste is plain text with newlines
collapsed to spaces in single-line fields. `plaintext-only` guarantees no pasted HTML enters the
printed sheet.

### 6.5 Overflow

The strip is 2.32 in wide by contract and each field is a fixed box. So:

1. Text **wraps** inside its box where the field is a wrapping field.
2. The box **does not grow** and the type **does not shrink**. Growing the box changes the printed
   sheet; shrinking the type breaks the inherited 36/17 scale.
3. If wrapped text exceeds the box height, it stays **visible** on screen (`overflow: visible`) and
   the status strip warns in `--warn`: *Drawing Title is 2 lines over its box and will clip when
   issued.* He sees exactly what will not print, in the place that reports facts, and he decides.
4. No ellipsis anywhere in the strip, in either state.

### 6.6 Acceptance test

Automated, run at 1440 × 900 and at 390 × 844 on a Sheet with every field populated, including one
65-character Systems Description.

**A. Computed-style and geometry equality.** For every `[data-field]` and every static label in the
strip, assert that these are **identical** between view and edit: `fontFamily`, `fontSize`,
`fontWeight`, `lineHeight`, `letterSpacing`, `textAlign`, `padding`, `border`, `backgroundColor`,
`overflow`, `textOverflow`, and `getBoundingClientRect()`'s `x`, `y`, `width`, `height` to within
**0.01 px**. Assert `desk.scrollLeft`, `desk.scrollTop` and `camera.zoom` are unchanged.

**B. Pixel diff of the strip.** Screenshot the strip's bounding box in view mode, enter edit mode
without moving the pointer, screenshot the same rectangle, and diff.

- Differing pixels must be **fewer than 0.5%** of the strip's area.
- Every differing pixel must lie within **2 px** of a field's box edge, or be the caret. Any
  differing pixel in the interior of a text run is a **failure** — it means a glyph moved.
- The strip's own bounding box must differ by **0 px** in origin and size.

**C. Round trip.** `Esc` out, screenshot again, diff against the original view capture:
**0 differing pixels** when nothing was typed.

---

## 7. Scrollbars, pan, and zoom

Isaiah asked for real horizontal and vertical scrollbars. He gets them — as an overlay skin over
native scrolling, per `survey-draw-and-scroll.md` §8, which is the cleanest lift in that report
because Plot's desk already scrolls natively.

### 7.1 Suppress the native paint, keep the native scroll

```css
.desk { scrollbar-width: none; -ms-overflow-style: none; }
.desk::-webkit-scrollbar,
.desk::-webkit-scrollbar-track,
.desk::-webkit-scrollbar-thumb,
.desk::-webkit-scrollbar-corner { display: none; width: 0; height: 0; background: transparent; }
```

**Scoped to `.desk` only.** The rails, the schedule dock, dialogs and popovers keep native
scrollbars, because a native bar is the right answer in a list. `html` and `body` are
`overflow: hidden` and never scroll.

The element still scrolls natively — `scrollLeft`, `scrollTop`, wheel, trackpad, touch, keyboard
paging and momentum all keep working untouched. Only the painted chrome is replaced. The bars are
derived state, not authority: nothing in the pan or zoom path knows they exist.

### 7.2 The spec

| Constant | Value |
|---|---|
| Rail thickness (hit zone) | **12px** |
| Thumb thickness at rest | **3px** |
| Thumb thickness on hover or drag | **6px** |
| Minimum thumb length | **36px** |
| Inset from each end of the rail | **6px** |
| Visible after last activity | **700ms** |
| Fade duration | **200ms** |
| Thumb colour | `var(--scroll-thumb)` `#878E97` |
| Thumb radius | `999px` — the only rounded-pill geometry in the app, because it is a thumb, not a control |
| `z-index` | **40** — above the sheet, below the rails (60), the drawers (70) and popovers (80) |

Thumb geometry is a pure function: `ratio = viewport / content`, `size = clamp(track × ratio, 36,
usableTrack)`, `travel = max(0, usableTrack − size)`, `start = 6 + travel × (scrollOffset /
maxScroll)`. It returns `travel` alongside `start` so the drag handler inverts the mapping without
recomputing: dragging the thumb `d` px sets `scrollOffset = (d / travel) × maxScroll`. Unit-test it.

**Hover thickens the thumb, not the rail.** The rail is a constant 12px and it is
`pointer-events: none`; the thumb is `pointer-events: auto` **only while painted**, so an invisible
thumb never eats a click meant for the paper. That combination — a 3px hairline you can barely see,
inside a 12px hit zone, that fattens to 6px when the cursor gets near — is the whole feel.

**Shared corner.** When both bars are present each track is shortened by the other's 12px so the
thumbs never collide.

**Appear and fade.** `showThenFade()` sets visible and arms the 700ms timer; expiry transitions
opacity to 0 over 200ms. Call it on scroll, on wheel, on zoom, on pan, and on pointer entry into the
desk. Under `prefers-reduced-motion: reduce` the fade is instant. A `ResizeObserver` on the desk and
on the sheet-stack re-derives the thumbs, so zoom changes and window resizes need no invalidation
call.

**Dragging a thumb never starts a pan.** The rail container joins the pan bail-out selector list
alongside the Underlay and the Devices. Thumbs carry `touch-action: none` and use pointer capture.

The horizontal sheet-tab strip (§2.2) and the schedule dock's table use the same overlay bar at the
same constants, so there is one scrollbar in the product.

### 7.3 Overscroll margin

The desk's content box is the sheet's pixel size plus a graphite margin on all four sides of
`max(48px, 0.5 × min(deskWidth, deskHeight))`. That margin is part of `contentSize`, so the bars
cover it naturally and every corner of the sheet can be brought to the centre of the desk. At
`Fit sheet` the margin is what separates the paper from the rails.

### 7.4 Pan

- **Space + drag** — `grab` while space is held, `grabbing` during the drag.
- **Middle mouse drag** — same, no modifier.
- **Two-finger trackpad and touch** — native scroll; nothing to implement.
- **Right-drag does not pan.** Right-click is the context menu, as in Visio.

Panning never changes zoom. A pan that starts on the Underlay, a Device, a Shape, a handle, the Notes
frame or a scrollbar thumb is not a pan.

### 7.5 Zoom

| Gesture | Result |
|---|---|
| Wheel | Scrolls, as in Visio and Revu |
| `Ctrl` + wheel | Zooms about the pointer |
| Pinch | Zooms about the pinch centre |
| `Ctrl` `+` / `Ctrl` `−` | Zoom one step (1.12×) about the desk centre |
| `Ctrl 0` | `Fit sheet` |
| `Ctrl 1` | `100%` |
| Zoom stepper `−` / `+` | One step about the desk centre |
| Zoom readout menu | `Fit sheet`, `Fit width`, `100%`, `50%`, `75%`, `150%`, `200%`, `400%` |

Range `0.04` to `8`. Zoom is about the pointer whenever a pointer position exists, so the point under
the cursor stays under the cursor. `Fit sheet` is the state a Sheet opens in, on desktop and phone
both — version 1 opened the phone at a zoom where the 1242px-wide paper sat in a 390px viewport and
he saw a white sliver.

---

## 8. Undo and redo

Version 1 has none. This is the spine everything else in §4 and §5 hangs on.

- `Ctrl+Z` undo. `Ctrl+Shift+Z` redo, and `Ctrl+Y` as an alias because that is Visio's.
- **One gesture is one step.** A 400-frame resize drag is one `Ctrl+Z`. Live frames write with a
  `skip` checkpoint policy; the pointerup commit writes with `normal`. Creation is one entry. A
  mixed-kind delete is routed through a single batch checkpoint so one `Ctrl+Z` restores all of it.
- History is a capped stack of document snapshots (50 entries; the documents are small).
- Both keys are ignored while focus is in an input, a textarea, or a title-block field — inside a
  field, `Ctrl+Z` is the browser's text undo until he leaves the field.
- **Visible in the toolbar.** Undo and Redo are the leftmost group. Each is `disabled` when its stack
  is empty, and its tooltip names the step: *Undo Move Device C-1-04*. He should never have to guess
  what a `Ctrl+Z` will take back.

---

## 9. Visual system

Three flat planes, unmistakably separated, recognisable with all content removed: light chrome
framing a graphite desk holding white paper with a real cast shadow. One accent. No gradients, no
translucency, no glass, no beige, no decorative colour anywhere.

```css
:root {
  /* Surfaces */
  --paper:            #FFFFFF;  /* the sheet. printed. */
  --desk:             #35393F;  /* graphite surround */
  --chrome:           #FFFFFF;  /* title bar, tool bar, dock, popovers */
  --panel:            #F7F8FA;  /* rails, status strip, inactive tabs */
  --hairline:         #DCDFE4;  /* every internal rule */
  --hairline-strong:  #C3C8D0;  /* frame edges: rail↔desk, status↔desk */

  /* Ink */
  --ink:              #1B1E22;  /* every value he reads */
  --ink-muted:        #5C636E;  /* labels only, never a value */
  --ink-inverse:      #FFFFFF;

  /* Accent — one, and only one */
  --accent:           #1F6CA8;
  --accent-hover:     #185A8D;
  --accent-wash:      #E8F1F8;

  /* Semantic — one set */
  --ok:               #1F7A4D;
  --warn:             #9A5B00;
  --error:            #B4231C;

  /* Drawing-content colour. Not a UI token; it prints. */
  --record:           #C41212;

  --scroll-thumb:     #878E97;

  /* Type — one family, four sizes */
  --font-ui: system-ui, "Segoe UI Variable Text", "Segoe UI", Roboto, -apple-system, sans-serif;
  --text-xs: 11px;  --lh-xs: 14px;   /* micro labels, status strip, category headers */
  --text-sm: 12px;  --lh-sm: 16px;   /* the workhorse: rail body, tables, tool labels */
  --text-md: 13px;  --lh-md: 18px;   /* section headers, sheet tabs, buttons, project name */
  --text-lg: 15px;  --lh-lg: 20px;   /* dialog titles only */

  /* Spacing — 4px base */
  --sp-05: 2px; --sp-1: 4px; --sp-2: 8px; --sp-3: 12px;
  --sp-4: 16px; --sp-6: 24px; --sp-8: 32px;

  /* Radii */
  --r-control: 4px;   /* buttons, inputs, tiles, tabs, badges */
  --r-panel:   6px;   /* popovers, dialogs, drawers, the schedule dock */
  --r-thumb:   999px; /* scrollbar thumbs only */

  /* Borders */
  --bd-hairline: 1px solid var(--hairline);
  --bd-frame:    1px solid var(--hairline-strong);
  --bd-active:   2px solid var(--accent);

  /* Elevation — popovers only */
  --shadow-popover: 0 1px 2px rgba(27,30,34,.10), 0 8px 24px rgba(27,30,34,.16);
  --shadow-paper:   0 2px 4px rgba(0,0,0,.28), 0 18px 48px rgba(0,0,0,.42);

  /* Motion — functional only */
  --dur-fast: 120ms;
  --dur-fade: 200ms;
  --ease: cubic-bezier(0.4, 0, 0.2, 1);
}
@media (prefers-reduced-motion: reduce) {
  :root { --dur-fast: 0ms; --dur-fade: 0ms; }
}
```

**Type.** One family: the platform UI stack. Four sizes, no fifth. Weights are 400 and 600 only.
Uppercase appears once, on `--text-xs` category and section headers, with `letter-spacing: .04em`.
Numeric values — tags, coordinates, zoom percent, dimensions, port numbers, sheet-in-set — carry
`font-variant-numeric: tabular-nums` so a column of them aligns; a monospace family is not
introduced for this.

**Arial belongs to the paper.** The sheet, the title block, and the Notes frame are Arial at the
inherited 36/17 point sizes, because that is drawing content and it prints. Arial never appears in
the chrome and the chrome's family never appears on the paper. That boundary is how the two planes
stay legible as different kinds of thing.

**Icons: Lucide, 16px, 2px stroke.** Chosen over Phosphor for three reasons. Its 2px stroke at 16px
reads at the same weight as a drafting line, so an icon sits in a toolbar full of line work without
looking softer than the drawing. Its terminals are square-cut, matching the 4px square-ish form
language; Phosphor's rounded caps and six weights would fight it and invite weight drift across a
long build. And it already has the exact vocabulary this product needs —
`mouse-pointer-2`, `lasso`, `pen-tool`, `minus`, `move-up-right`, `square`, `circle`, `spline`,
`eraser`, `scissors`, `group`, `ungroup`, `layers`, `table-2`, `ruler`, `magnet`, `eye`, `eye-off`,
`lock`, `lock-open`, `undo-2`, `redo-2`, `file-text`, `image`, `map-pin`, `printer` — as MIT-licensed
SVG with no runtime, which matters in a vanilla-TypeScript build with no framework. Icons are
inlined as SVG sprites; no icon font, no `<img>`.

**Elevation.** The chrome is flat. Rails, toolbars, tabs, tiles, inputs and the status strip are
separated by hairlines and by tonal difference between `--chrome` and `--panel`, never by a shadow.
Shadows exist in exactly two places: popovers, flyouts, drawers and dialogs get
`--shadow-popover`, and the paper gets `--shadow-paper` because paper on a desk casts a shadow.
There is no third elevation and no hover-lift.

**Bans, restated as code review rules.** No `linear-gradient` or `radial-gradient` anywhere. No
`backdrop-filter`. No `opacity` on a surface to fake a tint. No border-radius above 6px except the
scrollbar thumb. No status chip that carries a fact only interesting when true (no `Not IP`). No
bordered box inside a bordered box — a rail is already a container, so its sections are separated by
hairlines, not by cards. No second filled button on a surface that already has one. No colour used
as the only carrier of state.

---

## 10. States

| State | Treatment |
|---|---|
| **Rest** — icon button | No fill, `--ink` icon, 1px transparent border so hover does not shift layout |
| **Hover** | `--panel` fill on `--chrome`, `--chrome` fill on `--panel`; border becomes `--hairline`; `--dur-fast` |
| **Active / armed** (tool, tab, toggle) | `--accent-wash` fill, `--accent` icon or text, `--bd-active` on the leading edge, **plus** the word in the status strip |
| **Pressed** | `--accent-wash` darkened by the hover step; no transform, no scale |
| **Focus-visible** | `2px solid var(--accent)` ring at `outline-offset: 2px`, **plus a 1px `--ink-inverse` inner ring** so it survives on `--desk` graphite as well as on white. Never removed, never replaced by a colour change alone |
| **Disabled** | `opacity: 1` retained, `--ink-muted` text, `--panel` fill, `cursor: not-allowed`, and a tooltip that says **why** and where to do it instead (*Calibrate is desk only*) |
| **Selected** (row, tile, sheet tab) | `--accent-wash` fill and `--bd-active` on the left edge for rows, bottom edge for tabs |
| **Read-only field** | `--panel` fill, `--ink` text, `cursor: default`, `aria-readonly` — visibly not-for-typing without going grey, because he still has to read it |
| **Error** | `--error` 1px border on the field, `--error` message below at `--text-xs`, and focus moved to the field. Never a floating toast |
| **Saving** | Title bar: `Saving…` with a 12px spinner; static ring under reduced motion |
| **Empty — no Project** | Landing: the Plot mark, one line of what this is, `New Project` as the one filled button, `Open…` as a text button, and the recent list. No illustration |
| **Empty — Project, no Sheet** | Desk shows graphite and one centred sentence: *This Project has no Sheets yet.* with `Add Sheet` as the one filled button. Rails present but empty-stated |
| **Empty — Sheet, no Underlay** | The paper renders in full with its title block. One centred line inside the Viewport: *Drop a floor-plan PDF or image here, or use Place ▸ Underlay.* No bottom bar of buttons over the paper |
| **Empty — nothing selected** | Right rail Selection: *Nothing selected. Click something on the Sheet, or drag a Block from the Stencil.* |
| **Empty — schedule with no rows** | Table header renders, then one row spanning it: *No camera Devices yet. Drag a Block onto the Sheet, or paste rows from Excel.* |
| **Empty — no Unplaced Devices** | The left rail footer section collapses to its header with `(0)` and no body |

Touch targets are **44 × 44 minimum on the phone**. On the desktop the minimum is 32 × 32 with
`--sp-1` of separation, except the 24 × 24 icon toggles inside rail rows, which sit in a 40px row and
are separated by 4px. A 40px row is what gives a 24px control 8px of clear space above the row's
hairline; a 32px row puts the glyph 4px off the rule and reads cramped.

Contrast, verified: `--ink` on `--chrome` 15.9:1; `--ink` on `--panel` 15.1:1; `--ink-muted` on
`--panel` 5.6:1 (labels only); `--accent` on `--chrome` 5.2:1; `--ink-inverse` on `--accent` 5.2:1;
`--ink-inverse` on `--desk` 10.5:1; `--warn` on `--panel` 5.1:1; `--error` on `--chrome` 6.4:1.

---

## 11. Keyboard map

Every action reachable by mouse has a keyboard path. Letters with no modifier are ignored while focus
is in an input, a textarea, or a title-block field.

**Tools** — `v` Select · `l` Line · `a` Arrow · `r` Rectangle · `c` Circle · `g` Cloud · `p` Pen ·
`t` Text box · `k` Callout · `e` Erase · `x` Trim · `n` Notes frame · `m` Marker

**File** — `Ctrl+N` New Project · `Ctrl+O` Open · `Ctrl+S` Save now · `Ctrl+P` Issue

**Edit** — `Ctrl+Z` Undo · `Ctrl+Shift+Z` / `Ctrl+Y` Redo · `Ctrl+C` Copy · `Ctrl+V` Paste ·
`Ctrl+A` Select all on this Sheet · `Ctrl+G` Group · `Ctrl+Shift+G` Ungroup ·
`Delete` / `Backspace` Delete

**Move** — `←↑→↓` nudge 1/16 in · `Shift`+arrow 1/4 in · `Ctrl`+arrow 1/64 in

**View** — `Ctrl+0` Fit sheet · `Ctrl+1` 100% · `Ctrl+±` zoom step · `Space`+drag pan ·
`Ctrl`+wheel zoom · `Home` scroll to the sheet's top-left · `PageUp` / `PageDown` page the desk

**Navigate** — `Ctrl+PageDown` / `Ctrl+PageUp` next / previous Sheet · `/` focus the Stencil search ·
`F2` rename the current Sheet · `Tab` / `Shift+Tab` move focus, including through the chrome in the
frame's reading order: title bar → tool bar → left rail → desk → right rail → status strip

**Panels** — `F7` toggle the left rail · `F8` toggle the right rail · `F9` Layers ·
`Alt 8` Notes · `Alt 4` Schedules (since 2026-10-13 `F10` is polar tracking and `F11` snap tracking)

**Modes and cancel** — double-click the Viewport to enter it, double-click the strip to enter Title
block, `Esc` to leave. `Esc` unwinds one layer at a time: in-flight gesture → draft → flyout →
drawer → dialog → mode → back to Select.

**In the title block** — `Tab` / `Shift+Tab` next / previous field in printed reading order ·
`Enter` commit and leave (single-line fields) · `Esc` leave keeping the text

**In a schedule** — arrow keys move the cell cursor · `Enter` edit the cell · `Tab` next cell ·
`Ctrl+C` / `Ctrl+V` copy and paste a range · `Esc` closes the dock

A `Shortcuts` item in the `File` popover opens a printable reference of this table, because a
contractor who uses this three days a month should be able to tape it to the wall.

---

## 12. Acceptance checklist

Numbered, each item scorable by an adversarial auditor from screenshots and measurements at
**1440 × 900** and **390 × 844**. An item is a pass only if it is true at both widths unless it names
one. "Measure" means read the value out of the DOM or the computed style, not judge it by eye.

**Frame and layout**

1. `html` and `body` have `overflow: hidden` and `scrollWidth === clientWidth`. The desk is the only
   element in the app with `overflow: auto` other than the rails, the dock, and popovers.
2. At 1440 × 900 the measured heights are title bar 44, tool bar 48, status strip 28; widths are left
   rail 248, right rail 288; the desk's client box is 904 × 780. Tolerance ±1px.
3. No element with `position: fixed` or `absolute` overlaps the paper's bounding box in any state at
   ≥ 1280px. Enumerate every fixed element and assert zero intersection with the sheet rect.
4. There is no element anywhere in the chrome whose accessible name is `More`, and no button that
   opens a menu of more than one unrelated verb.
5. Every region has a visible text label or heading in `CONTEXT.md` vocabulary: `Stencil`, `Layers`,
   `Notes`, `Schedules`, `Sheet` / `Viewport` / `Title block`, `Unplaced`.
6. Exactly one filled accent button exists per surface. Count elements whose computed
   `background-color` equals `--accent`: the chrome has exactly one (`Issue`); the schedule dock,
   when open, has exactly one (`Export .xlsx`); every dialog has exactly one.
7. No element has a computed `background-image` containing `gradient`, and none has
   `backdrop-filter` other than `none`.
8. No element in the chrome has `border-radius` greater than 6px except scrollbar thumbs.
9. No bordered element is the direct child of another bordered element with the same background —
   assert no cards-in-cards inside either rail.

**Breakpoints**

10. At 1024 the left rail measures 248 and the right rail measures 44; the desk is 732 wide; the
    status strip no longer contains the paper-size text; nothing overlaps.
11. At 768 both rails measure 44, the desk is 680 wide, and expanding either rail produces a 288px
    drawer with `--shadow-popover` that is dismissed by `Esc`.
12. At 390 there is no left or right rail, the bottom bar measures 56px plus safe-area inset, and the
    top 40% of the viewport contains no chrome and no drawer in any state.
13. At 390 every interactive element's hit rect is at least 44 × 44. Enumerate and assert.
14. At 390 a Sheet opens at `Fit sheet`: the whole paper including the title block strip is inside
    the desk rect with margin on all four sides. Version 1 opened at 1242px paper in a 390px
    viewport; that is the failure this item catches.
15. Sheet tabs never collapse into a menu at any width; at 390 they are replaced by a labelled sheet
    chooser button, not hidden.

**Scrollbars, pan, zoom**

16. `.desk` paints no native scrollbar, and the overlay rails measure 12px thick with a thumb of 3px
    at rest and 6px under `:hover`.
17. The thumb is never shorter than 36px at any zoom between 4% and 800%, and its start is inset 6px
    from the rail's end at `scrollOffset === 0`.
18. Both bars fade to `opacity: 0` no earlier than 700ms and no later than 950ms after the last
    scroll, over a 200ms transition; under `prefers-reduced-motion` they disappear instantly.
19. `pointer-events` on a faded thumb is `none`: a click at the thumb's last position reaches the
    paper and selects what is under it.
20. Dragging a thumb does not pan the desk, and space+drag does not move the thumb independently of
    the scroll offset.
21. The desk's `scrollWidth` exceeds the sheet's width by at least 96px (48px each side) at every
    zoom, so every corner of the paper can reach the desk's centre.
22. Wheel scrolls and does not change zoom; `Ctrl`+wheel changes zoom and the point under the
    cursor stays under the cursor to within 2px.

**Tool model**

23. Exactly one tool-bar button carries the active treatment at any time, and the status strip's tool
    word matches it. Arm each of the twelve draw tools and assert both.
24. Every one of the twelve draw tools is reachable in at most two clicks from the resting state, and
    each is also reachable by a single-letter shortcut or through a split-button flyout that lists it
    with its icon and name.
25. A single click with Line armed produces no Shape, no selection change, no message, and leaves
    Line armed. Repeat for Arrow, Rectangle, Circle.
26. The line and arrow preview is dashed `5,5` at `opacity: 0.6` with no arrowhead; the rectangle
    preview's committed rect differs from the preview rect by 0px on release.
27. A drag that leaves the browser viewport and releases outside it still commits, and no preview
    node remains in the DOM afterwards.
28. Selecting a hairline Shape at 10% zoom succeeds on the first click: the hit target's computed
    stroke width is at least 14 screen px.
29. Handle sets match §5.3 per kind, handles are squares except the rotation circle, and a selection
    box under 20 × 20 screen px shows a degraded set rather than overlapping grabbers.
30. Undo and Redo buttons exist in the tool bar, are `disabled` when their stack is empty, and one
    resize drag of any length is exactly one `Ctrl+Z`.

**Title block**

31. Entering Title block mode changes no `[data-field]`'s `getBoundingClientRect()` by more than
    0.01px, and changes none of `fontSize`, `fontWeight`, `fontFamily`, `lineHeight`, `letterSpacing`,
    `textAlign`, `padding`, `backgroundColor`, `overflow`, `textOverflow`.
32. Entering and leaving Title block mode changes `camera.zoom`, `desk.scrollLeft` and
    `desk.scrollTop` by exactly 0.
33. The strip's pixel diff between view and edit has fewer than 0.5% differing pixels, all within 2px
    of a field's box edge or attributable to the caret, and the strip's own bounding box differs by
    0px. `Esc` then diffs at 0 differing pixels against the original.
34. No element inside the strip has `text-overflow: ellipsis` or `overflow: hidden` in either state,
    and no field has a `background-color` other than the view's.
35. Double-clicking outside the strip leaves Title block mode. So do a single click outside, `Esc`,
    and `Enter` in a single-line field. Assert the mode word in the status strip changes each time.
36. `Tab` from the first field visits every field in printed reading order, includes Systems
    Description, and wraps to the start rather than jumping to a revision cell.
37. A 65-character Systems Description renders every character in both states, and the status strip
    carries a `--warn` overflow line if it exceeds its printed box.

**Feature coverage and states**

38. Every row of §3's feature map resolves: the version 2 address exists, is reachable, and is
    labelled as stated. 58 of 58.
39. Every empty state in §10 renders its exact sentence with one filled action, and no empty state
    covers the paper with a bar of buttons.
40. Every focusable element shows a 2px `--accent` focus ring with a 1px white inner ring, including
    elements focused while over the graphite desk.
41. Every disabled control's tooltip explains why it is disabled and where the action can be done.
42. Layer visibility and lock each carry two signals (icon plus italic or icon plus glyph), and the
    active tool, the active sheet tab, and the save state each carry a non-colour signal.
43. Measured contrast meets §9's table; no value text uses `--ink-muted`.
44. No `Not IP` chip, no `Unplaced` button repeated under every Block tile, and no toast anywhere in
    the product.

---

## 13. What is deliberately out of scope

The paper's own rendering. The sheet's geometry, the title block's layout and Arial point sizes, the
Notes frame's typography, the Viewport's border radius, and the `--record` red are settled by
`prototype/sheet-sketch.html` and accepted. Nothing in this spec changes them. A change to the paper
is a separate decision with Isaiah, not a redesign side effect.

---

## 14. Verification record

The mock at `prototype/desk-v2.html` is the reference implementation of §2 and §9. It was measured,
not eyeballed, at four widths with `.scratch/shoot-desk-v2.mjs`.

| Width | Title / tool / status | Left / right rail | Desk client | Sheet at Fit | Page scrolls | Chrome over paper |
|---|---|---|---|---|---|---|
| 1440 × 900 | 44 / 48 / 28 | 248 / 288 | 904 × 780 | 808 × 539 | no | none |
| 1024 × 768 | 44 / 48 / 28 | 248 / 44 | 732 × 648 | 636 × 424 | no | none |
| 768 × 900 | 44 / 48 / 28 | 44 / 44 | 680 × 780 | 584 × 389 | no | none |
| 390 × 844 | 44 / — / — | none | 390 × 744 | 294 × 196 | no | none, with the Stencil drawer open |

Every figure matches §2. Both overlay bars render with a 3px thumb; exactly one element per surface
has an `--accent` background; the console is clean at all four widths.

**Impeccable detector:** `impeccable detect prototype/desk-v2.html DESIGN.md` → **0 anti-patterns.**

The first run found 26. Twenty-five were fixed in the file, and the fix worth carrying into the build
is that rows against a hairline need 8px of clear space, not 4: rail rows went 32px → 40px, phone
Stencil rows 56px → 64px, rail headers 40px → 44px, the right rail's tab row 32px → 40px. §2, §10 and
`DESIGN.md` were amended to match what was built rather than left describing the smaller numbers.

Two flags are recorded as ignores in `.impeccable/config.json`, each with its reason, and both are
about drawing content rather than chrome:

- `overused-font: arial` — Arial is the printed sheet's mandated typeface. It never enters the chrome.
- `cramped-padding`, scoped to `prototype/**` — in the title block a border is a *rule line* in a
  drafting table and the padding lives in the leaf cells at inch scale (0.03–0.10 in), which computes
  to 1–2px at fit zoom. Adding 12px would change the issued sheet. The mock's own chrome was taken to
  zero flags by real fixes *before* this ignore was added, and the rule stays fully active on `src/`.

Two advisories remain, both inside `DESIGN.md`'s own shadow documentation: the `rgba(0,0,0,.28)` and
`rgba(0,0,0,.42)` stops of the paper's cast shadow. Shadow alpha is not a palette entry, so they are
left as written.

