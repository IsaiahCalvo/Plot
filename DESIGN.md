---
name: Plot
description: A drafting station with fixed stations — light chrome framing a graphite desk holding white paper.
colors:
  paper: "#FFFFFF"
  desk-graphite: "#35393F"
  chrome-white: "#FFFFFF"
  panel-cool: "#F7F8FA"
  hairline: "#DCDFE4"
  hairline-strong: "#C3C8D0"
  ink: "#1B1E22"
  ink-muted: "#5C636E"
  ink-inverse: "#FFFFFF"
  accent-plan-blue: "#1F6CA8"
  accent-plan-blue-hover: "#185A8D"
  accent-wash: "#E8F1F8"
  ok: "#1F7A4D"
  warn: "#9A5B00"
  error: "#B4231C"
  record-red: "#C41212"
  paper-ink: "#111111"
  underlay-grey: "#7B8290"
  scroll-thumb: "#878E97"
typography:
  title:
    fontFamily: "system-ui, 'Segoe UI Variable Text', 'Segoe UI', Roboto, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20px"
    letterSpacing: "normal"
  section:
    fontFamily: "system-ui, 'Segoe UI Variable Text', 'Segoe UI', Roboto, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "18px"
    letterSpacing: "normal"
  body:
    fontFamily: "system-ui, 'Segoe UI Variable Text', 'Segoe UI', Roboto, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "normal"
  label:
    fontFamily: "system-ui, 'Segoe UI Variable Text', 'Segoe UI', Roboto, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: "14px"
    letterSpacing: "0.04em"
  paper-drawing:
    fontFamily: "Arial, Helvetica, sans-serif"
    fontSize: "17.2pt"
    fontWeight: 400
    lineHeight: "1.08"
    letterSpacing: "normal"
rounded:
  handle: "1px"
  control: "4px"
  panel: "6px"
  panel-top: "6px 6px 0 0"
  thumb: "999px"
  paper-frame: ".18in"
  paper-titleblock: ".25in"
  paper-viewport: ".42in"
spacing:
  hair: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent-plan-blue}"
    textColor: "{colors.ink-inverse}"
    typography: "{typography.section}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "28px"
  button-primary-hover:
    backgroundColor: "{colors.accent-plan-blue-hover}"
    textColor: "{colors.ink-inverse}"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  button-text-hover:
    backgroundColor: "{colors.panel-cool}"
    textColor: "{colors.ink}"
  tool-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "32px"
  tool-button-active:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.accent-plan-blue}"
    rounded: "{rounded.control}"
    size: "32px"
  input-field:
    backgroundColor: "{colors.chrome-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  input-field-readonly:
    backgroundColor: "{colors.panel-cool}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  sheet-tab:
    backgroundColor: "{colors.panel-cool}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  sheet-tab-active:
    backgroundColor: "{colors.chrome-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px"
    height: "28px"
  block-tile:
    backgroundColor: "{colors.chrome-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px"
    width: "108px"
    height: "84px"
  badge-ip:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.accent-plan-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "2px 5px"
  popover:
    backgroundColor: "{colors.chrome-white}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.panel}"
    padding: "4px"
---

# Design System: Plot

## Overview

**Creative North Star: "The Drafting Station"**

Plot looks like a workbench, not a canvas app. Four fixed stations frame one sheet of paper: tools
across the top, Blocks on the left, whatever is selected on the right, and where-you-are along the
bottom. Every station has a permanent address. Nothing floats over the drawing, nothing relocates
when the window changes size, and nothing hides behind an overflow menu. The interface earns its
elegance by being completely predictable — the sole user is a contractor who opens this a few days a
month and should never have to rediscover where anything lives.

The system is three flat planes, and it stays recognisable with every word removed: light chrome
(white toolbars, cool-grey rails, hairline rules, near-black ink) framing a graphite desk that holds
white paper with a real cast shadow. Depth comes from that one true relationship — chrome above,
desk behind, paper on top of the desk — never from shadows sprinkled on panels. One accent, Plan
Blue, does three jobs and no others: the armed tool, the focus ring, and the single primary action.
Its rarity is what makes it readable at a glance.

The confirmed anti-reference is Plot version 1: dark translucent HUD pills floating over a printable
drawing, a stencil panel that covered the plan it was meant to drop onto, twelve draw tools stacked
as identical text buttons inside a black card, grey `Not IP` chips on every category, five equally
weighted outline buttons where one of them was the point, and a `More` menu holding six unrelated
verbs. That look is evidence, not a starting point.

**Key Characteristics:**

- Fixed stations, not floating chrome. Zero interface on top of the paper.
- Three planes: white chrome, graphite desk, white paper. Flat, hairline-separated.
- One accent (Plan Blue `#1F6CA8`) for the armed tool, focus, and one primary action.
- Square-ish form language: 4px on controls, 6px on popovers, no pills except a scrollbar thumb.
- Two typefaces with a hard boundary: the platform UI stack for chrome, Arial for the paper.
- Lucide at 16px on a 2px stroke — the same weight as a drafting line.

## Colors

A working palette: two whites, one graphite, one cool grey, one blue, and the smallest possible
semantic set. Nothing decorative, nothing warm, no tint used to signal importance.

### Primary
- **Plan Blue** (`#1F6CA8`): the one accent, and the blue the app already used to mean "the plan is
  live." It appears on exactly three things — the armed tool's fill and icon, the focus ring, and the
  single filled primary button per surface. It is also the selection-handle ring and the caret in a
  title-block field. It appears nowhere else, ever.
- **Plan Blue Deep** (`#185A8D`): hover and pressed states of the primary button only.
- **Plan Wash** (`#E8F1F8`): the fill behind the armed tool, the selected row, and the IP badge. The
  only tinted surface in the product.

### Neutral
- **Paper** (`#FFFFFF`): the sheet. This is drawing content; it prints.
- **Chrome White** (`#FFFFFF`): title bar, tool bar, schedule dock, popovers, Block tiles, inputs.
  The same value as paper by intent — chrome and paper are told apart by the graphite between them
  and by the paper's cast shadow, not by tinting one of them.
- **Panel Cool** (`#F7F8FA`): the two rails, the status strip, inactive sheet tabs, read-only fields.
  The one tonal step that separates a container from what sits inside it.
- **Desk Graphite** (`#35393F`): the surround the paper sits on. Dark enough that white paper reads
  as lit, light enough that a focus ring survives on it.
- **Hairline** (`#DCDFE4`): every internal rule — between rows, between toolbar groups, under a
  header.
- **Hairline Strong** (`#C3C8D0`): frame edges only, where a station meets the desk.
- **Ink** (`#1B1E22`): every value he has to read. 15.9:1 on white.
- **Ink Muted** (`#5C636E`): labels only. Never a value.
- **Scroll Grey** (`#878E97`): the overlay scrollbar thumb.

### Tertiary
- **Success Green** (`#1F7A4D`): the saved dot, and nothing else.
- **Caution Amber** (`#9A5B00`): the unsaved state, and a title-block field that will clip when
  issued.
- **Fault Red** (`#B4231C`): a field-level error and an invalid drop's handle ring.
### Paper content — documented, but not interface tokens
These three print. They are listed so they are not treated as drift, and they are never reachable
from the chrome.
- **Record Red** (`#C41212`): the "For Record" stamp on the title block. Never reuse it for
  interface state.
- **Paper Ink** (`#111111`): the drawing's own line and text colour — sheet border, title block
  rules, Viewport frame, Notes frame. Deliberately not `--ink`; it is a printed line, and it belongs
  to the accepted drawing contract.
- **Underlay Grey** (`#7B8290`): the floor-plan Underlay, drawn at 55% opacity so authored Devices
  and Shapes always sit visually in front of it.

Inch-scale radii on the paper (the Viewport's `.42in`, the Notes frame's `.18in`, the title block's
`.25in`) are drawing geometry, not interface shapes, and are exempt from the 6px chrome ceiling.

### Named Rules

**The Three-Job Rule.** Plan Blue does exactly three jobs — armed tool, focus ring, one primary
action per surface. If a fourth use is proposed, the answer is a hairline or a word instead.

**The One Filled Button Rule.** Count the elements on any surface whose background is Plan Blue. The
answer is one. The chrome's is `Issue`; the schedule dock's is `Export .xlsx`; a dialog's is its
confirm. Five equal outline buttons is the failure this rule exists to prevent.

**The Chip Silence Rule.** A badge appears only when its fact is interesting. `IP` is a badge because
only some categories are IP. `Not IP` is not a badge, because the absence already says it.

## Typography

**UI Font:** the platform stack — `system-ui, "Segoe UI Variable Text", "Segoe UI", Roboto,
-apple-system, sans-serif`
**Paper Font:** Arial (with Helvetica, sans-serif)

**Character:** The chrome is deliberately anonymous — it is a workbench surface and should read as
the operating system, not as a brand. All the personality in this product belongs to the drawing.
Four sizes, two weights, one uppercase use. Nothing bigger than 15px exists anywhere in the
interface, because density is the point: a drafter needs the sheet, not headlines.

### Hierarchy
- **Title** (600, 15px / 20px): dialog titles only. There is no display size in this product.
- **Section** (600, 13px / 18px): section headers, sheet tabs, buttons, the project name.
- **Body** (400, 12px / 16px): the workhorse — rail contents, table cells, tool labels, field values,
  every sentence in an empty state.
- **Label** (600, 11px / 14px, `letter-spacing: 0.04em`, uppercase): category headers, section
  labels, the status strip, micro-labels above a field. The only uppercase in the system.
- **Paper Drawing** (400, Arial, inherited point sizes at the 36/17 scale): the title block's fields
  and labels, the Notes frame. Set in points, not pixels, because it prints.

### Named Rules

**The Two-Family Boundary.** Arial appears only on the paper. The platform stack appears only in the
chrome. Neither crosses. This is what keeps "the printed document" and "the tool that made it"
legible as different kinds of thing on one screen.

**The Tabular Numbers Rule.** Every numeric value the user compares or scans — Device tags,
coordinates in feet and inches, zoom percent, dimensions, switch ports, sheet-in-set — carries
`font-variant-numeric: tabular-nums`. A monospace family is never introduced for alignment; this
property is the whole answer.

**The Muted-Is-Never-A-Value Rule.** Ink Muted is for labels. If the user has to read it to do his
job, it is Ink. Site checking happens in direct sun on a phone, and a mid-grey value disappears.

## Layout

**The fixed-station frame.** Five regions, all `position: fixed`, none overlapping, in this order:
a 44px title bar, a 48px tool bar, then a row of left rail (248px) / desk / right rail (288px), then
a 28px status strip. At 1440 × 900 that leaves a desk of exactly 904 × 780, which holds a full
Arch D sheet at fit zoom with graphite margin on all four sides.

**The desk is the only canvas scroller.** `html` and `body` are `overflow: hidden` and never scroll.
The desk scrolls natively with its painted scrollbars suppressed and a 12px overlay rail drawn on
top; the thumb is 3px at rest, 6px on hover, never shorter than 36px, inset 6px from each end,
visible 700ms after the last activity then faded over 200ms. Rails, dialogs and the schedule dock
keep native scrollbars, because in a list a native bar is the right answer.

**Density.** Rail rows are 40px, fields and buttons 28px, icon buttons 32 × 32 with a 16px glyph, icon
toggles inside rows 24 × 24. The spacing rhythm is a 4px base: 2 / 4 / 8 / 12 / 16 / 24 / 32. Panel
padding is 12px horizontally; the gap between sibling controls is 4px, between groups 12px.

**Responsive behaviour — the rails collapse before the desk does.** At 1280 and up both rails are
open. From 1024 the right rail collapses to a 44px icon strip that expands as a 288px overlay drawer.
From 768 both rails are 44px strips. Below 768 the desk takes the whole width: a 44px top bar, the
desk, and a 56px bottom bar of five thumb-reachable stops, each at least 44 × 44, with safe-area
padding. Drawers on the phone rise from the bottom to at most 60vh, so the top 40% of the viewport is
never covered.

### Named Rules

**The Paper Is Never Covered Rule.** No fixed or absolutely positioned element may intersect the
sheet's bounding box. If a surface needs room, the frame takes it and the sheet re-fits. An overlay
drawer may cover graphite; it may never cover paper.

**The Permanent Address Rule.** A control's position is a fact learned once. No overflow menu, no
`More`, nothing that relocates on resize, nothing reachable only from inside a mode. When a family of
tools will not fit, it becomes a split button whose face shows the last used one — not a menu of
unrelated verbs.

## Elevation & Depth

**The chrome is flat.** Toolbars, rails, tabs, tiles, inputs, rows and the status strip are separated
by 1px hairlines and by one tonal step between Chrome White and Panel Cool. No panel has a shadow, no
control lifts on hover, and there is no third elevation.

Two shadows exist, and they mean two different physical things.

### Shadow Vocabulary
- **Popover** (`box-shadow: 0 1px 2px rgba(27,30,34,.10), 0 8px 24px rgba(27,30,34,.16)`): the only
  chrome shadow. Flyouts, popovers, dialogs, and the collapsed rails' overlay drawers — surfaces that
  are genuinely temporary and genuinely above.
- **Paper** (`box-shadow: 0 2px 4px rgba(0,0,0,.28), 0 18px 48px rgba(0,0,0,.42)`): the sheet's cast
  shadow on the graphite desk. Not chrome. It is there because a sheet of paper on a desk casts a
  shadow, and it is the single strongest depth cue in the product.

### Named Rules

**The Two-Shadow Rule.** A shadow means "temporarily above" (popover) or "physically on top of the
desk" (paper). Any third shadow is decoration and is removed.

**The No-Glass Rule.** No `backdrop-filter`, no translucent surface over the drawing, no gradient
anywhere. Version 1's dark translucent HUD over a printable document is the specific failure this
forbids.

## Shapes

Square-ish and drafted. Selection handles are `1px` — a drafting square with the corner barely taken
off, not a rounded chip. Corners are 4px on anything you click — buttons, inputs, sheet tabs, Block
tiles, badges, toggles — and 6px on anything that floats: popovers, flyouts, dialogs, drawers, the
schedule dock. Nothing exceeds 6px. There are no pills in the interface, and the one exception is
literal: a scrollbar thumb is `999px`, because a thumb is a thumb.

The paper has **no** radius, because paper does not have rounded corners. Inside the paper, the
Viewport and the title block carry their own inherited inch-scale radii from the accepted drawing
contract; those are drawing content and are not part of this system.

Borders are the primary separator: 1px Hairline inside a station, 1px Hairline Strong where a station
meets the desk, and 2px Plan Blue for an active edge or a focus ring. Selection handles are 7 × 7
squares (11 × 11 at a line's endpoints, 8 × 8 rotated 45° for a bend or vertex, 24 × 6 bars for edge
grabbers), white-filled with a 1.5px Plan Blue ring — and exactly one circle, the rotation handle, so
its shape carries its meaning.

### Named Rules

**The Square Handle Rule.** Handles are squares. The single circular handle means rotate. Shape
carries meaning, so the handle set is readable in a black-and-white screenshot.

**The Six-Pixel Ceiling Rule.** No `border-radius` above 6px in the chrome. Anything softer reads as
a consumer app, and this is a document tool whose output is printed and handed to a general
contractor.

## Components

Restrained and mechanical. Everything is the same height family (28px for text controls, 32px for
icon buttons and rows), flat at rest, and changed by fill rather than by movement.

### Buttons
- **Shape:** slightly squared corners (4px), 28px tall, 12px horizontal padding.
- **Primary:** Plan Blue fill, white text at Section weight. Hover goes Plan Blue Deep. One per
  surface — `Issue` in the chrome, `Export .xlsx` in the schedule dock, the confirm in a dialog.
- **Text:** transparent at rest with Ink text; hover fills Panel Cool. This is the default for
  everything that is not the one primary action, including `Open…`, `Import .xlsx`, `Copy`, `Paste`
  and `Add note`.
- **Hover / Focus:** hover is a fill change in 120ms with no transform. Focus-visible is a 2px Plan
  Blue ring at 2px offset **plus a 1px white inner ring**, so it survives on graphite as well as on
  white.
- **Disabled:** Panel Cool fill, Ink Muted text, `cursor: not-allowed`, and a tooltip that says why
  and where to do it instead. Opacity is never used to disable.

### Tool buttons
- **Shape:** 32 × 32, 4px corners, a 16px Lucide glyph at 2px stroke, no fill at rest.
- **Armed:** Plan Wash fill, Plan Blue glyph, and a 2px Plan Blue inset bottom edge. Exactly one tool
  button in the product carries this at a time, and the status strip names it in words alongside.
- **Split button:** 44 × 32 — a 32px face showing the family's last-used tool plus a 12px chevron
  strip. The chevron, or a 400ms press-and-hold, opens a flyout listing the family with icon, name
  and shortcut letter. This is how twelve draw tools occupy four addresses.

### Chips
- **IP badge:** Plan Wash fill, Plan Blue text at Label weight, 4px corners, `2px 5px` padding. It is
  the only badge in the product, and it renders only when true.

### Cards / Containers
- **There are no cards.** A rail is already a container; its sections are separated by a hairline and
  a Label-weight header, never by a nested bordered box. The only bordered rectangles inside a rail
  are Block tiles and input fields.
- **Block tile:** 108 × 84, Chrome White on the Panel Cool rail, 1px Hairline, 4px corners, `grab`
  cursor. A 40px Figure preview, then the Block's short name at Body 600, then its Series at Label
  weight in Ink Muted. Hover deepens the border to Hairline Strong; nothing lifts.
- **Popover / flyout / dialog / drawer:** Chrome White, 6px corners, 1px Hairline, the Popover shadow,
  4px internal padding for menus and 16px for dialogs.

### Inputs / Fields
- **Style:** Chrome White fill, 1px Hairline, 4px corners, 28px tall, 8px horizontal padding, Body
  type. The label sits above at Label weight in Ink Muted.
- **Focus:** border becomes Plan Blue and the 2px focus ring appears outside it. No glow.
- **Read-only:** Panel Cool fill with Ink text and a `default` cursor — visibly not-for-typing without
  going grey, because he still has to read it.
- **Error:** Fault Red 1px border, a Body-size Fault Red message directly beneath, and focus moved to
  the field. Never a floating toast; version 1's toasts landed on top of the toolbar.

### Navigation
- **Sheet tabs** live in the title bar: 28px tall, Body type, 4px corners on the top two corners only,
  44px minimum and 120px maximum width with ellipsis. Active is Chrome White with Ink text, a 2px Plan
  Blue bottom border, and no bottom hairline so it reads as connected to the desk below. Inactive is
  Panel Cool with Ink Muted text. Sections are separated by a vertical hairline and the section letter
  at Label weight. The strip scrolls horizontally with the overlay scrollbar and never collapses into
  a menu. On the phone it is replaced by a labelled `B01 ▾` chooser button that opens a bottom sheet.
- **Right rail tabs** (Layers / Notes / Schedules) are a 40px row of equal-width text tabs; the open
  one carries Plan Wash and a 2px Plan Blue bottom edge. Exactly one is open.
- **Phone bottom bar:** 56px plus safe-area inset, five stops (Sheets · Stencil · Tools · Layers ·
  More), each a 20px glyph over a Label-weight word, each at least 44 × 44. The active stop is Plan
  Blue with a 2px Plan Blue top edge.

### Overlay scrollbar (signature component)
A 12px rail that paints nothing and is `pointer-events: none`, holding a 3px thumb in Scroll Grey at
`999px` radius that thickens to 6px on hover or drag and is `pointer-events: auto` only while painted.
Minimum length 36px, inset 6px from each end, both tracks shortened by 12px when the two bars
coexist. It appears on scroll, wheel, zoom, pan and pointer entry, holds 700ms, then fades over 200ms
— instantly under `prefers-reduced-motion`. It is a skin over native scrolling, not a
reimplementation, so keyboard paging and momentum keep working for free. This is the one component in
the product a user will notice as craft.

### Selection overlay (signature component)
White-filled handles with a 1.5px Plan Blue ring drawn with `vector-effect: non-scaling-stroke`,
sized by `sqrt(1 / zoom)` clamped at `sqrt(3)` so they stay near-constant on screen without ballooning
when zoomed out. Squares throughout — 7 × 7 for a box corner, 11 × 11 for a line endpoint, 8 × 8
rotated 45° for a bend or vertex, 24 × 6 bars for edge grabbers — with a single circle for rotation.
When the selection box is too small to hold eight grabbers, the set degrades to corners, then to the
bottom-right one alone, rather than overlapping.

## Do's and Don'ts

### Do:
- **Do** keep every control at one permanent address, and turn a family that will not fit into a split
  button whose face shows the last-used tool.
- **Do** count the Plan Blue filled buttons on every surface. The answer is one.
- **Do** separate stations with 1px Hairline inside and 1px Hairline Strong at the frame edge, and let
  the single tonal step between Chrome White (`#FFFFFF`) and Panel Cool (`#F7F8FA`) carry containment.
- **Do** pair every colour signal with a second one: a word in the status strip beside the armed
  tool's fill, italics beside a hidden Layer's icon, a glyph beside a locked Layer's name.
- **Do** give focus-visible a 2px Plan Blue ring **and** a 1px white inner ring, so it survives on the
  graphite desk.
- **Do** use `font-variant-numeric: tabular-nums` on every number the user scans or compares.
- **Do** write empty states as one plain sentence plus one filled action, in `CONTEXT.md` vocabulary.
- **Do** keep Arial on the paper and the platform stack in the chrome, with no crossover.
- **Do** state a constraint in a disabled control's tooltip — why it is off and where to do it instead.

### Don't:
- **Don't** put any interface on top of the paper. No floating toolbar, no HUD pill, no bar of buttons
  across the bottom of the sheet, no panel that covers the plan it drops onto.
- **Don't** create an overflow or `More` menu. If six unrelated verbs need homes, they need six
  addresses in the right groups.
- **Don't** use a gradient, a `backdrop-filter`, or a translucent surface anywhere.
- **Don't** put a shadow on a rail, a toolbar, a tile, a row or a tab. Shadows are popovers and paper.
- **Don't** nest a bordered box inside a bordered container — a rail's sections are hairlines and
  headers, not cards.
- **Don't** ship a badge for a fact that is only interesting when true. `IP` yes, `Not IP` never.
- **Don't** exceed a 6px `border-radius` in the chrome, and don't use a pill for anything but a
  scrollbar thumb.
- **Don't** set a value in Ink Muted. Labels only.
- **Don't** use a toast. Errors belong on the field, state belongs in the title bar, facts belong in
  the status strip.
- **Don't** change the paper: the sheet's geometry, the title block's Arial point sizes and layout, the
  Notes frame's typography, and Record Red are settled by the accepted drawing contract in
  `prototype/sheet-sketch.html`.
- **Don't** reuse Record Red (`#C41212`) for any interface state. It prints.


