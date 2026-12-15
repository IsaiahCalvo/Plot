# Interaction states audit

Audited 2026-11-16 on the Sample School, in Chromium at 1440 x 900. Each look
was read from the computed style, not judged by eye: every visible control in
28 scenes (the desk, each left-rail panel, the menus, the dock's group menus,
the command bar, the Issue and Open dialogs, a table page, a riser page) had
its hover, pressed and keyboard-focus states forced over the DevTools protocol,
and the fill, ink, border, shadow, outline, opacity and cursor were compared
with rest. The drags were done with a real mouse.

## The rule

The suite's rule is `docs/suite/SUITE-RULES.md`, "One look for every control".
This is Plot's reading of it. The tokens are in `src/styles/tokens.css` and the
rules that apply them are in `src/styles/states.css`, which loads last.

| State | Look in Plot | Token |
| --- | --- | --- |
| Rest | The control's own fill. | |
| Hover | Grey `#f5f5f5`, eased in 150ms. A grey-filled button steps to `#ececec`. | `--fill`, `--hairline-mid`, `--motion-state`, `--ease-out` |
| Pressed | Grey `#e0e0e0`, darker than every hover, at once. | `--pressed` |
| Coloured button | Blue: `#0066ff`, `#0a50ba`, `#0d3b80`. Red: `#d92d20`, `#b42318`, `#912018`. | `--accent`, `--accent-hover`, `--accent-press`; `--error`, `--error-hover`, `--error-press` |
| Selected | Blue wash `#f0f5fc`. Hover does not repaint it. A press still shows. | `--accent-wash` |
| Keyboard focus | A 2px ring on `:focus-visible` only. A text field clicked shows its own focus look instead: a caption grey line on raised-2, never the accent (KAL-925, follows Survey); reached with Tab it takes the ring too. | `--focus-ring` |
| Disabled | Dimmed ink: words and icon in text-off (`#a3a3a3` light, `#5c5c5a` dark); the control keeps its own fill, and a coral or red button drops to the grey fill. No hover, no press. Cursor `not-allowed`. | `--ink-off` |
| Can be dragged | Cursor `grab` on the item, or on its grip. A page tab has no grip, so the tab shows `grab`. | |
| Picked up | Cursor `grabbing` over the whole window. A row or tab lifts: one solid wash, a soft shadow, 6px corners. | `--drag-lift-bg`, `--drag-lift-shadow`, `--drag-lift-radius` |
| Neighbours and the drop | Rows and tabs slide apart to open the gap, and the item settles, in 200ms. No drop line. Every reorder list moves on one glide, `src/shell/drag-glide.ts`. | `--motion-drag` |
| Takes the drop | The wash and a 2px accent outline. | `--drop-outline` |

A swatch never gets a fill over its colour: it gets a ring. Nothing here paints
on the paper: a Device or a handle shows its state on the drawing.

## What was off

98 kinds of control were measured in the chrome. 81 of them can be pressed.

| What | Before | After |
| --- | --- | --- |
| No pressed look (pressed read the same as hover) | 79 of 80 | 0 |
| No hover look | 9 | 0 |
| Hover was instant, not 150ms | 79 | 0 |
| A selected control repainted by hover | 1 | 0 |
| A disabled control that still reacted to hover | 2 | 0 |
| A disabled control without the `not-allowed` cursor | 6 | 0 |
| No keyboard focus look | 7 | 1: the first pass counted 2 and named only the command line, which has its look now (KAL-682) |
| Hover on a second, paler grey (`#f9f9f9`) or lighter than rest | 6 rules | 0 (the page tab, KAL-682) |
| A drag with a see-through or white lifted item | 2 of 2 list drags | 0 |
| A drag whose cursor was `grabbing` only over the item | 3 of 4 | 0 |

## The controls

"Today" is what the control did before this pass.

| Control | State | Today | What was wrong | Now |
| --- | --- | --- | --- | --- |
| Dock tool `.dock-btn`, caret `.dock-caret` | hover | `#f5f5f5`, instant | instant | no box: the glyph grows to 108%, mouse only (KAL-925, follows Survey) |
| | pressed | same as hover | no pressed look | no box: the glyph tightens to 92% (KAL-925) |
| | selected | wash, blue glyph; hover leaves it | no pressed look | the blue glyph alone, no wash (KAL-925) |
| Rail button `.rail-btn` | hover | 28px plate `#f5f5f5` | instant | no plate: the glyph grows to 108%, mouse only. Survey is the suite's standard, so Plot follows it (KAL-925) |
| | pressed | same as hover | no pressed look | no plate: the glyph tightens to 92% (KAL-925) |
| Page tab `.sheet-tab` | hover | `#f9f9f9` | paler than the one hover grey | `--fill` (KAL-682) |
| | pressed | same as hover | no pressed look | `--pressed` |
| | selected | `#f5f5f5`, cursor `pointer` | a chosen tab still showed the hand; not the selected fill | cursor `grab` (KAL-682); ink words at 600 on raised-2 (`--fill-2`), no accent wash, as in Survey; a hidden 600 twin of the number holds the width, so choosing a tab moves nothing (KAL-925) |
| Tab strip `+`, all pages, views | pressed | same as hover | no pressed look | `--pressed` |
| Command bar Done `.command-done`, Issue `.p-btn.is-primary` | hover | `#0a50ba` | fine | 150ms |
| | pressed | same as hover | no pressed look | `--accent-press` |
| Mode strip `.mode-tool`, `.mode-done` | pressed | same as hover | no pressed look | the strip's own pressed steps |
| Button `.p-btn`, `.pp-btn`, dialog buttons | hover | `#ececec` | fine | 150ms |
| | pressed | same as hover | no pressed look | `--pressed` |
| | disabled | 40%, cursor `default`, ghost kind still lit on hover | reacted, wrong cursor | no hover, `not-allowed` |
| Icon button `.icon-btn`, `.pane-close`, `.dialog-x`, `.about-close` | pressed | same as hover | no pressed look; About's close had no hover fill | `--pressed`; hover fill. `.icon-btn` now has no box at all: the glyph grows on hover and tightens on a press, as in Survey (KAL-925) |
| Status strip `.strip-btn` (Snap) | selected | hover turned the wash grey | hover repainted the selected fill | wash stays; since KAL-925 no wash: the blue glyph alone, and hover leaves it blue |
| Segmented item `.seg-item` | pressed | none | no pressed look | `--pressed` |
| | focus | ring hidden on the chosen item | its own shadow replaced the ring | ring and shadow |
| Menu item `.menu-item`, `.polar-step`, `.cl-row` | pressed | same as hover | no pressed look; command list hovered `#f9f9f9` | `--pressed`; `--fill` |
| | disabled | 40%, cursor `default` | wrong cursor | `not-allowed` |
| Pages row `.sl-row`, History row `.hl-row`, Typical row `.ty-row` | pressed | same as hover | no pressed look | `--pressed` |
| Layers row `.layer-row` | pressed | none | no pressed look | `--pressed`; not when its eye or lock is pressed |
| Eye and print toggles `.layer-toggle` | pressed | same as hover | no pressed look | `--pressed` |
| Layer colour pill `.layer-pill`, swatches `.sw` | pressed | swatch shrinks; nothing with motion off | no look with reduced motion | a ring |
| Blocks tile `.tile`, Library card `.lib-card` | pressed | none | no pressed look | `--pressed` |
| Section fold `.pp-title`, `.cat-fold` | hover | none | no hover look | `--fill` plate |
| Checkbox `.p-check` | hover, pressed | none | no hover, no pressed look | the box darkens, then presses |
| Grip `.sl-grip`, `.fp-grip`, `.te-grip` | hover | none | no hover look | darker ink |
| Notes rows `.rail-row`, `.note-row`, `.unplaced-row` | hover | `#f9f9f9` | paler than the one hover grey | `--fill` |
| Attached documents `.pp-window-btn` | hover | lighter than rest | stepped the wrong way | `--hairline-mid` |
| Buttons on the plan's cards `.viewport-card-button`, `.plan-changes-chip` | hover, pressed | none | no hover, no pressed look | `--fill`, `--pressed` |
| Save retry `.save-retry`, red delete `.is-danger` | hover | none, or a brightness filter | no token steps | `--error-hover`, `--error-press` |
| Text field, select | focus | accent edge; a select showed nothing | no focus look on a select | caption grey line on raised-2 (`--ink-muted`, `--fill-2`), as in Survey (KAL-925) |
| Home job row `.landing-row` | pressed | same as hover | no pressed look | `--pressed` |

## Drag and drop

| Drag | Step | Today | What was wrong | Now |
| --- | --- | --- | --- | --- |
| A Block from the Blocks panel onto the plan | can be dragged | cursor `grab` on the tile | fine | same |
| | picked up | the Block's symbol follows the pointer; cursor `grab` over the panel, `auto` over the plan | not `grabbing` for the whole drag | `grabbing` over everything; `not-allowed` over the Page card, the dock, the tabs and the title block |
| | over the plan | a dashed accent outline on the Viewport | dashed | a solid accent outline; the plan is paper and takes no fill |
| | over the Unplaced well | wash only | no outline | wash and a 2px accent outline |
| A Layer row (also Legend rows, Abbreviations) | can be dragged | cursor `default` | no `grab` | `grab` on the row; its buttons keep the hand |
| | picked up | the row at 62% opacity on `#f5f5f5`, 7px corners, a shadow; `grabbing` over the row only | see-through; grey, not the selected fill; cursor wrong off the row | solid wash, shadow, 6px corners; `grabbing` over everything |
| | moving | the other rows slide apart in 150ms | timing | 200ms on the suite's curve |
| | dropped, cancelled | the row glides to its slot, or back | fine | same, 200ms |
| A Page row, or a page tab | can be dragged | cursor `pointer` on the row, `grab` on the grip that shows on hover; a tab has no grip | a tab never shows `grab` | the row keeps the hand and its grip shows `grab`; a tab shows `grab`, the chosen one too, as the whole tab is what a drag holds. A Patching Schedule tab, which cannot move, keeps the hand |
| | picked up | a white copy at 92% follows the pointer; the row stays behind at 40%; `grabbing` everywhere | a see-through copy, and a faint one left behind | the copy is the solid wash with a shadow and 6px corners; where it came from is a gap |
| | moving | a blue drop line with round ends | a drop line; neighbours do not slide | the rows, tabs and Section heads it passes slide apart to open its gap, across Sections too; the copy follows the pointer down the list or along the tab row only |
| | dropped, cancelled | the copy vanished and the list jumped | no glide | it glides into its gap, or home on Esc, then the move lands as one step |
| A Device on the plan | can be dragged | cursor `pointer`, then the four-way `move` arrow once picked | not `grab` | `grab` once picked |
| | picked up | the Device follows the pointer at 85%; cursor `grabbing` on the Device, `auto` beside it | cursor wrong off the Device | `grabbing` over everything; no lift, as the rule says for things on the plan |
| A row in the Typical editor | picked up | the row turns the wash; an accent line above the row it will land on | cursor wrong off the row; a drop line | moves on the Legend rows' drag: it lifts solid, the rows slide apart, it glides in |
| A revision row (title block) | moving | a blue drop line; the row left behind went invisible | a drop line | lifts in place, the rows slide apart, it glides in or home |

## KAL-682 (2026-11-16)

The open list from the first pass, finished and checked in Chromium at 1440 x 900, light and dark,
with a real mouse and the keyboard. Pictures: `plot-ux/polish-6/` in the project files.

- **Pages and page tabs slide apart.** `src/sheet/sheet-drag.ts` measures every piece of the list
  at the pickup (Section heads, rows, the empty-Section hint; or letters and tabs) and opens the gap
  with `openGap` from `src/shell/drag-glide.ts`, the glide the Legend rows already used. A row can
  still land in any Section. The revision rows and the Typical editor's rows move the same way.
- **Disabled is dimmed ink**, the suite's text-off, as a new token `--ink-off`. No 40% opacity is
  left on a disabled control. A native checkbox greys itself.
- **The command line's field** shows the field's focus look while it holds the caret: the caption
  grey line on raised-2, never the accent (KAL-925, follows Survey).
- **A page tab shows `grab`**; a Page row keeps the hand, with `grab` on its grip.
- **One selected fill.** The chosen Page row, panel tab (Blocks, the command line's
  Actions and Blocks) and the Excel boxes' chosen tab and sort step take `--accent-wash`, as the
  suite rules name it. The page tab now hovers on `--fill`, the one hover grey. Since KAL-925 the
  chosen page tab follows Survey instead: ink words at 600 on `--fill-2`, with the bold width held
  so the tabs never shift.
- **The suite rules** name Plot's text-off (`--ink-off`) and its state files, in all three repos.
- A lifted row's own buttons keep the lift, not the pressed fill. Esc on a drag no longer leaves a
  keyboard ring on the row or tab it started from.

## Left

- **The segmented control's chosen item** is white on a shadow, as Rayon's is. It is a switch on a
  grey track, not a row or tab, so it keeps that look.
- **A range slider** (`.pp-slider`) still fades to 50% when disabled: it has no ink to dim.
- **Busy** (a spinner, cursor `progress`) is not covered here. Plot has no busy buttons yet.
- **The printed Legend's rows** slide on their own 200ms clock in `src/shell/paint-slots.ts`.

## How to check it again

- `npx vitest run test/interaction-states.test.ts` fails when a clickable class has no `:hover` or
  no pressed look, when a state rule names a raw colour, or when the tokens or the one pressed rule
  go missing. Classes on the paper are listed, with reasons, in `test/interaction-states-exempt.ts`.
- `node scripts/interaction-states-walk.mjs <page url>` uses a real mouse on a sample of each kind
  of control and on a Layer row drag. Build the test site (`npm run site:build`), serve
  `dist-site`, and pass its `index.html?reset`.
