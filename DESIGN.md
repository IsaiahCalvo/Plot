---
name: Plot
description: Rayon's measured chrome framing Plot's paper. A quiet grey frame in light or dark, one blue accent, 13px Geist, and floating cards; the paper stays white and keeps its Arial drawing contract.
source: src/styles/tokens.css (single source of truth), docs/research/rayon-live-study.md (measured), docs/ui/build-plan-v3.md (frame)
colors:
  paper: "#FFFFFF"
  desk: "#F4F4F6"
  chrome: "#FFFFFF"
  fill: "#F5F5F5"
  hairline: "#F0F0F0"
  hairline-mid: "#ECECEC"
  hairline-strong: "#D4D4D4"
  ink: "#131313"
  ink-strong: "#363636"
  ink-body: "#4B4B4B"
  ink-muted: "#666666"
  ink-faint: "#666666"
  ink-inverse: "#FFFFFF"
  accent: "#0062E6"
  accent-hover: "#A64525"
  accent-press: "#8F3A1E"
  accent-wash: "#F8EDEA"
  ok: "#1F7A4D"
  warn: "#9A5B00"
  error: "#D92D20"
  select: "#4A90E2"
  snap-mark: "#8B5CF6"
  guide: "#E11D74"
  record-red: "#C41212"
  paper-ink: "#111111"
  underlay-gray: "#7B8290"
  scroll-thumb: "#D4D4D4"
typography:
  body:
    fontFamily: "Geist, system-ui, 'Segoe UI', Roboto, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.1px"
  section:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "16px"
    letterSpacing: "0.1px"
  button:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.1px"
  shortcut:
    fontFamily: "'Geist Mono', ui-monospace, 'SF Mono', Consolas, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.5px"
  menu-row:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.1px"
  badge:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "9px"
    fontWeight: 600
    lineHeight: "12px"
    letterSpacing: "0.2px"
  paper:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "set by the title block and Notes contract"
    fontWeight: 400
rounded:
  handle: "1px"
  small: "4px"
  thumb-seg: "6px"
  control: "6px"
  menu-row: "5px"
  tooltip: "8px"
  card: "8px"
  edit-bar: "8px"
  menu: "8px"
  panel: "8px"
  dock: "8px"
  dialog: "10px"
  side: "15px"
  chip: "20px"
  thumb: "999px"
spacing:
  sp-05: "2px"
  sp-1: "4px"
  sp-15: "6px"
  sp-2: "8px"
  sp-25: "10px"
  sp-3: "12px"
  sp-4: "16px"
  sp-5: "20px"
  sp-6: "24px"
  sp-8: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink-inverse}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "28px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.ink-inverse}"
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "28px"
  dock-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink-body}"
    rounded: "{rounded.control}"
    size: "28px"
  dock-button-active:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.accent}"
    rounded: "{rounded.control}"
    size: "28px"
  input-field:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "4px 6px"
    height: "28px"
  tooltip:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.ink-strong}"
    typography: "{typography.button}"
    rounded: "{rounded.tooltip}"
    padding: "5px 9px"
  menu:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.ink}"
    typography: "{typography.menu-row}"
    rounded: "{rounded.menu}"
    padding: "4px"
  dock:
    backgroundColor: "{colors.chrome}"
    rounded: "{rounded.dock}"
    padding: "5px"
    width: "608px"
    height: "68px"
---

# Design System: Plot (version 3)

## Overview

**North Star: "Rayon's frame, Plot's paper."**

Since version 3 the chrome is a measured copy of Rayon (`docs/research/rayon-live-study.md`, Rayon
4.283.0), because that is the tool Isaiah wants Plot to feel like. The paper is not Rayon's: the Arch
D sheet, the Eastern DataComm title block, the Notes frame and the Arial drawing type are the accepted
drawing contract (`prototype/sheet-sketch.html`) and do not change.

The frame is white and quiet. A 44px icon rail on the left opens one 264px panel at a time. A 264px
properties panel on the right is always open and starts on the Project and Sheet. The paper sits on a
light desk (`#F4F4F6`) between them. Tools live in a floating white dock at the bottom of the canvas.
Every floating surface (dock, command bar, menus, toast, popovers, dialogs, the schedule
card) shares one float shadow. One blue accent (`#0062E6` in light, `#5B9CFF` in dark) marks the armed tool,
the focused field and the one primary action on a surface.

Plot has a light mode and a dark mode (KAL-663, `docs/suite/SUITE-RULES.md` "One colour set"). The
values in this file are the light ones; the dark ones sit beside them in `tokens.css` under
`html[data-theme="dark"]`. The paper, and every preview of it, stays white in both.

`src/styles/tokens.css` is the single source of truth. Every value below is its token; when this file
and the tokens disagree, the tokens win and this file is fixed.

**Key characteristics**

- No top title bar and no tool band. The canvas runs edge to edge between the rail and the panel.
- Geist 13/16 for chrome text, as Survey and Walkthru, 500 for buttons, 600 for section titles, 9px only in badges.
  Menu and popover rows are Survey's 13/16 with a 10px side inset and a 10px gap after the icon
  (`--menu-font`, `--menu-item-pad-x`, `--menu-item-gap`; owner 2026-11-25, SUITE-RULES "Menu text
  and save status"). Geist Mono 12/500 with 0.5px tracking for shortcut hints. Arial only on the paper.
- Radii follow Rayon's measured surfaces: 7 on every 28px control, 11 on menus and toasts, 12 on the
  dock and command bars, 15 on side cards and dialogs.
- Lucide icons at 20px in the rail and dock, 16px in menus.
- Hovers ease in 150ms and a press lands at once. Menus and toasts fade and slide 3px in 75ms. The left panel and the Schedule dock slide.

## Frame (desktop, 1440 x 900)

| Region | Size and place | Notes |
|---|---|---|
| Icon rail | 44px wide, full height, left | Menu, Sheets, Layers, Stencil, Schedules, Notes. Clicking the active icon closes its panel. 28 x 28 hover square, radius 7. |
| Left panel | 264px, beside the rail | One pane at a time: Sheets, Layers, Stencil (Blocks and Libraries tabs), Schedules, Notes. Closed by default. Libraries widens the panel for its filter column. |
| Sheet tabs | Top-left of the canvas, 30px | Section letter, then Sheet ids (`B` `B1`, `D` `PS1`), then `+`. |
| Toast | Top-center of the canvas, 8px down, max 434 x 38 | Radius 11, float shadow. Two lines at most. May carry one text action ("Go to PS1"). |
| Canvas readout | Top-right of the canvas | Pointer position in paper or plan units. |
| Properties panel | 264px, right, always open | 48px header: Project name, the save chip (Survey's sync chip in its narrow face: a 28px button with the dot alone, a spinner while saving, and "Up to date", "Saving...", "Not saved" or "Read-only" as its tooltip; a click saves now or opens the details), the blue `Issue` button. Rows on a 28px grid, 34px pitch, label column 76px. |
| Dock | 608 x 68, centered on the canvas, 16px above the bottom | White, radius 12, padding 5, float shadow. Groups of 2 x 2 28px buttons with a 16px caret column that opens the group's menu above it. |
| Command bar | 578 x 38 in the dock's slot | Replaces the dock while a command runs: tool icon on accent wash, the prompt with bold nouns, blue `Done`. Argument pills card above-left, mode toggles (Once / Loop) above-right. |
| Command line | 578 wide in the dock's slot, grows upward | Ctrl K or type-anywhere. Five results at most, shortcut in Geist Mono. |
| Bottom-right strip | 28px tall | Undo, Redo, Snap toggle with its caret, the scale and zoom button. |

At 1024 the dock folds each group to its lead face plus caret. Nothing clips.

## Phone (390 x 844)

Rayon has no phone layout; this one is Plot's own.

- A top-left chip shows the Sheet id and Saved state. There is no rail and no panel.
- A 56px bottom bar holds five labeled stops: Sheets, Stencil, Tools, Layers, File. Each opens a
  bottom drawer; Layers has Properties / Layers / Notes / Schedules tabs.
- A Sheet opens on the plan, not the postcard of the whole sheet: the Viewport fills the screen
  height, up to twice the width fit, centered across on the Devices. Fit sheet is still one tap away.
- Touch targets are 44px. A tap picks the nearest Device within 22px, on release, so a finger that
  lands near a Device can still pan. The Device's drawn size does not change.

## Colors

| Token | Value | Job |
|---|---|---|
| `--chrome`, `--panel`, `--paper` | `#FFFFFF` | Rail, panels, floating cards, the sheet |
| `--desk` | `#F4F4F6` | The canvas behind the paper |
| `--fill` | `#F5F5F5` | Inputs, secondary buttons, hover, cards |
| `--hairline` / `--hairline-mid` / `--hairline-strong` | `#F0F0F0` / `#ECECEC` / `#D4D4D4` | Panel edges and separators / tooltip and tab rings / input hover, checkbox |
| `--ink` | `#131313` | Values and titles |
| `--ink-strong` / `--ink-body` | `#363636` / `#4B4B4B` | Tooltip text / tool glyphs, prompts, tree rows |
| `--ink-muted` / `--ink-faint` | `#666666` / `#666666` (faint words are text-3 too) | Field labels, idle rail glyphs / shortcut hints, kind tags |
| `--accent` | `#0062E6` | Armed tool glyph, focused field border, the one primary button |
| `--accent-hover` / `--accent-press` | `#A64525` / `#8F3A1E` | Primary button hover / press |
| `--accent-wash` | `#F8EDEA` (the accent at 10% on the panel, solid) | Armed tool fill, active rail icon, highlighted command-line row, toast action hover |
| `--fill-2` | `#EBEBEB` | Hover on a control that already rests on `--fill` (a grey button) |
| `--pressed` | `#EBEBEB` | A grey control while the mouse is down |
| `--pressed-2` | `#E0E0E0` | The same, on a control whose hover or chosen fill is already `--fill-2` (its rule names it as `--press-fill`) |
| `--edge` | `#8A8A8F` | The only line that shows a control is there |
| `--ok` / `--warn` / `--error` | `#1F7A4D` / `#9A5B00` / `#D92D20` | Saved dot / sticky warnings / errors on a field or in a toast |

**On-canvas feedback** (interface, never prints):

- `--select` `#4A90E2`: selection. Survey's look: `--pick-wash` over the pick, white round corner dots and side pills, `--pick-halo` behind a hovered Shape. The Shape keeps its own color.
- `--snap-mark` `#8B5CF6`: the snap marker. Square for an endpoint, triangle for a midpoint, circled
  X for a center, X for an intersection, a foot for a perpendicular, an hourglass for nearest. 12px,
  2px stroke on a white halo, so it reads over a Device. Nothing snaps without it.
- `--guide` `#E11D74`: smart guides while dragging.
- `--pick-window-*` (blue, solid) and `--pick-crossing-*` (green, dashed): the selection box, the same in every app. `--pick-fence-line` (amber): the Fence.

**Paper content** (prints; not interface tokens, never reachable from the chrome):

- **Paper Ink** `#111111`: sheet border, title block rules, Viewport and Notes frames, Device tags.
- **Underlay Gray** `#7B8290`: the floor plan, drawn at 55% so Devices and Walls read in front of it.
- **Record Red** `#C41212`: the "For Record" stamp. Never used for interface state.

**Light and dark**

- **Appearance** is in the File menu: Light, Dark, or Match system. `src/shell/appearance.ts` saves
  it on this device (`plot.appearance`) and puts `data-theme` on `<html>`. A small script in
  `index.html`, `site.html` and `demo.html` sets it before the first paint. Plot opens light until he
  picks.
- Every chrome colour comes from a token, and the token takes its value from `data-theme`. A
  component never asks which mode it is in.
- The paper keeps the light set in dark mode: `tokens.css` lists the paper surfaces (`.paper`, page
  thumbnails, Typical and Block previews, the whole-set pages) that re-declare the light values, so
  ink on white stays dark. Add a new paper preview to that list. Chrome that sits inside the paper
  and should follow the mode takes the class `theme-chrome`.
- On-canvas feedback (`--select`, handles, marquee, snap marks, guides) stays blue, purple and pink
  in both modes; it reads as selection by its handles, beside the blue accent.
- Dark values: desk `#131315`, chrome `#1C1C1E`, fill `#242426`, hairlines `#2C2C2F` and `#3F3F43`,
  ink `#E8E7E2` / `#D2D1CC` / `#9A9A97`, accent `#5B9CFF` with dark words on it.

**Rules**

- **One accent.** Count the filled accent buttons on any surface: one. The frame's is `Issue`, the
  schedule card's is `Export .xlsx`, a dialog's is its confirm.
- **Pair every color with a second signal.** A word, a glyph or a position, so a black-and-white
  screenshot still reads.
- **No gradients and no translucent surfaces** except Rayon's 9px badge.

## Typography

- **Chrome:** Geist (`--font-ui`), self-hosted in `src/assets/fonts/`. 13/16, letter-spacing 0.1px,
  everywhere: body, labels, values, buttons, menus, tooltips, dialog titles. Weight does the
  hierarchy: 400 body, 500 buttons and tooltips, 600 section and dialog titles. `--text-lg` 14/20 is
  the only larger size and is rare.
- **Shortcuts:** Geist Mono (`--font-mono`) 12/500, tracking 0.5px, `--ink-faint`. In menus, tooltips
  and the command line. Typed AutoCAD names show as `Ctrl K CO`.
- **Badges:** 9/600 uppercase, tracking 0.2px. Only for a fact that is interesting when true (`IP`).
- **Numbers** the user scans get `font-variant-numeric: tabular-nums`.
- **Paper:** Arial (`--font-paper`) only. Title block, Notes and schedule sizes are the drawing
  contract. The Patching Schedule prints in Arial Narrow 10pt with a black Arial bold heading.
- **Screen-held annotation:** Device tags are held at 8 to 11 screen px (40% of the glyph) while the
  paper zooms, with a solid white halo (`-webkit-text-stroke` under the fill) on screen and about a
  1pt white halo in the PDF.

## Spacing and sizing

2px steps on a 4px rhythm (`--sp-05` 2 through `--sp-8` 32). Controls are 28px (`--h-control`), bars
are 38px (`--h-bar`), icon buttons 24px (`--h-icon-button`, Survey's `.hub-icon-btn`; 44px to a finger on a close). Panel rows are 28px on a 34px pitch.
Panel content is inset 20px left, 8px right.

## Shapes and radius

Radius follows the surface, as measured in Rayon:

| Radius | Token | Where |
|---|---|---|
| 1 | `--r-handle` | Selection handles |
| 2 | | Layer color pill, rail separators |
| 4 | `--r-small` | 24px icon buttons (caret, toast close), checkbox |
| 6 | `--r-thumb-seg` | Segmented-control thumb |
| 5 | `--r-menu-row` | Menu rows (Survey's, KAL-792) |
| 6 | `--r-control` | Every 28px control: buttons, inputs, selects, tabs, tree rows |
| 8 | `--r-tooltip`, `--r-card`, `--r-edit-bar`, `--r-menu`, `--r-panel`, `--r-dock` | Every floating card, as in Survey (KAL-792): menus, context menu, popovers, toast, dock, selection bar, command bar, schedule cards, minimap |
| 10 | `--r-dialog` | Dialogs, Survey's dialog corner (KAL-792) |
| 15 | `--r-side` | Side cards (the schedule card, Libraries) |
| 20 | `--r-chip` | Filter chips |
| 999 | `--r-thumb` | Round thumbs (the scroll thumb uses `--scroll-rail`, 8) |

Pills are allowed where Rayon has them: command argument pills, live length and angle pills on the
canvas, filter chips. The paper has no radius. Inch-scale radii inside the paper (the Viewport's
`.42in`, the Notes frame's `.18in`, the title block's `.25in`) are drawing geometry, not chrome.

## Elevation

One shadow for everything that floats: `--shadow-float`, a 1px line and Survey's drop
(`0 0 0 1px #ececec, 0 12px 28px #0000001f`). A menu that draws its own 1px border takes
`--shadow-menu`, the drop alone, so the line is never there twice. The paper has its own
`--shadow-paper`. Docked panels and the rail use a 1px `--hairline` line, never a shadow. A dialog
has a 1px `--hairline` border and `--shadow-dialog` (`0 24px 60px`, no ring), and dims the page with
the plain `--overlay`. Tooltips have a 1px `--hairline-mid` border and no shadow.

## Motion

- One look for every control (`docs/suite/SUITE-RULES.md`; `src/styles/states.css`). Hover in and
  out, pressed back to hover, and selected take 150ms on ease out (`--motion-state`, `--ease-out`,
  `cubic-bezier(0.33, 1, 0.68, 1)`). A press lands at once, on `--pressed`.
- A dragged row or tab lifts as one solid `--accent-wash` with a soft shadow and 6px corners
  (`--drag-lift-*`), and the cursor is `grabbing` over the whole window. The rows or tabs it passes
  slide apart to open its gap, and it settles, in 200ms (`--motion-drag`). No drop line. Every reorder
  list (Pages, page tabs, Legend, Layers, Abbreviations, Typical and revision rows) moves on
  `src/shell/drag-glide.ts`.
- Menus, the dock group menu and the context menu fade in and rise 8px in 100ms (`plot-pop-up`,
  `--motion-menu`). Toasts and select popovers drop 8px (`plot-pop-down`).
- Tooltips wait about 700ms, then swap instantly between neighbors, with no fade.
- Menus, popovers, the canvas menu, the selection bar and Find fade out as they came in, a little
  faster, on ease in: 80ms for a menu (`--motion-menu-exit`), 120ms for a toast
  (`--motion-toast-exit`) (`src/shell/leave-fade.ts`). The copy that fades takes no clicks.
- A section that folds (a Template group, Layers' Not on this Page, Find's Replace row, a
  disclosure) eases open and shut in 300ms (`--motion-collapse`) on grid rows with a fade, and
  what moves under it glides with it (`src/styles/fold.css`).
- Windows over the desk (Legend rows, Cable Types, Abbreviations) and their grey fade in over 150ms
  (`--dur-window`) and out over 120ms (`--motion-dialog-exit`).
- The left panel slides in and out from behind the rail in 160ms (`--dur-grow`), pushing the canvas
  with it, as Finder and Notes slide their sidebars (`src/shell/pane-slide.ts`). Swapping one pane
  for another is instant. The Schedule dock rises from the bottom edge and sinks back the same way.
- The dock and the command bar cross-fade as one takes the other's place: the new bar fades in and
  rises 4px while a still copy of the old one fades and sinks 4px, both in 200ms (`--motion-panel`).
  The copy takes no clicks (`src/shell/dock-swap.ts`).
- `prefers-reduced-motion` zeroes every duration.

## Components

- **Buttons.** Primary: accent fill, white 13/500, radius 7, 28 tall, `0 12px`. Secondary: `--fill`.
  Ghost icon: 28 x 28, `--ink-muted` glyph, `--fill` on hover. Pressed: `--pressed` (`#ebebeb`); the
  primary presses to `--accent-press`. Disabled: dimmed ink (`--ink-off`) on the control's own fill, an accent
  or red button on `--fill`; no hover, cursor `not-allowed`.
- **Inputs.** `--fill`, 1px transparent border, radius 7; hover border `--hairline-strong`; focus
  border `--accent`, no ring. Keyboard focus elsewhere: `--focus-ring` (2px `#9FC1F4`), shown on
  `:focus-visible` only.
- **Dock.** Groups: Select and Command line; Elements (Wall `W`, Opening `H`, Zone `Z`); Lines; Shapes;
  Annotate; Place (floor plan, Block `/`, Notes frame `N`, Marker `B`); Modify (Move `M`, Copy, Rotate,
  Scale, Mirror by their AutoCAD names in the command line: `CO`, `RO`, `SC`, `MI`; Offset `O`); Edit.
  Each caret menu names every tool with its key.
- **Command bar and pills.** Distance and Angle pills are 28 tall on `--fill`; the active pill has a
  1px accent border. Typing a number goes straight into the active pill.
- **Schedule card.** A 15-radius floating card between the rails with a 13px table, 32px rows and a
  sticky header. One blue `Export .xlsx`. Opening a schedule only shows it. The Patching Schedule's
  `Put on Sheets` is the one step that adds PS Sheets to the issued set; its toast says what it made
  and where, and offers `Go to PS1`. It never moves him off the Sheet he is on.
- **Toast.** Rare. Results ("Saved", "Issued 3 Arch D Sheets", "Added Sheet PS1…") and errors. No echo
  of what the screen already says (no "Opened", no tool names). Two lines at most, one optional action.
- **Snap.** Wall and other segment tools lock to square within 5 degrees (15 degree steps with Shift)
  before they snap, and only take snaps on that axis. Walls never snap to Devices; other drafting tools
  take a Device only when no drawn geometry is in reach. The snap marker always shows the kind.
- **Device tags.** Laid out once in paper inches from the Devices and the drawn lines (Walls, Shapes,
  Dimensions), so a tag keeps its side at every zoom and selection and matches the PDF. Tags step off
  Walls; a tag pushed away keeps a thin leader.
- **Scroll area.** Rayon's, on every scroller: no bar at rest; on scroll an 8px track with a 4px
  `#d4d4d4` pill (2px inset, 18px minimum), the track tinting `rgba(0,0,0,.1)` on hover over 160ms,
  gone with no fade about 700ms after the scroll stops. Contract and classes:
  `docs/ui/design-system.md`, which also lists every shared component and the guard test.

## Do and don't

**Do**

- Take numbers from `rayon-live-study.md` and tokens from `tokens.css`. Do not invent sizes.
- Keep one accent filled button per surface.
- Name every tool and its key in its tooltip and its group menu.
- Keep Arial on the paper and Geist in the chrome, with no crossover.
- Write errors next to the field that caused them, in plain words.

**Don't**

- Don't change the paper: sheet geometry, the title block's Arial sizes and layout, the Notes frame,
  Record Red.
- Don't let a look become a change: opening a schedule, a panel or a menu never edits the job.
- Don't snap invisibly, and don't let a snap bend a Wall off square.
- Don't reuse Record Red for interface state.
- Don't add a second accent color or a second float shadow.
