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
| Keyboard focus | A 2px ring on `:focus-visible` only. A text field shows an accent edge instead. | `--focus-ring` |
| Disabled | Dimmed to 40%. No hover, no press. Cursor `not-allowed`. | |
| Can be dragged | Cursor `grab`. | |
| Picked up | Cursor `grabbing` over the whole window. A row or tab lifts: one solid wash, a soft shadow, 6px corners. | `--drag-lift-bg`, `--drag-lift-shadow`, `--drag-lift-radius` |
| Neighbours and the drop | Rows slide apart and the row settles in 200ms. | `--motion-drag` |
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
| No keyboard focus look | 7 | 2 (see "Left") |
| Hover on a second, paler grey (`#f9f9f9`) or lighter than rest | 6 rules | 1 (the page tab, see "Left") |
| A drag with a see-through or white lifted item | 2 of 2 list drags | 0 |
| A drag whose cursor was `grabbing` only over the item | 3 of 4 | 0 |

## The controls

"Today" is what the control did before this pass.

| Control | State | Today | What was wrong | Now |
| --- | --- | --- | --- | --- |
| Dock tool `.dock-btn`, caret `.dock-caret` | hover | `#f5f5f5`, instant | instant | 150ms |
| | pressed | same as hover | no pressed look | `--pressed` |
| | selected | wash, blue glyph; hover leaves it | no pressed look | press shows |
| Rail button `.rail-btn` | hover | 28px plate `#f5f5f5` | instant | 150ms |
| | pressed | same as hover | no pressed look | plate `--pressed` |
| Page tab `.sheet-tab` | hover | `#f9f9f9` | paler than the one hover grey | unchanged, see "Left" |
| | pressed | same as hover | no pressed look | `--pressed` |
| | selected | `#f5f5f5`, cursor `pointer` | a chosen tab still showed the hand | cursor `default` |
| Tab strip `+`, all pages, views | pressed | same as hover | no pressed look | `--pressed` |
| Command bar Done `.command-done`, Issue `.p-btn.is-primary` | hover | `#0a50ba` | fine | 150ms |
| | pressed | same as hover | no pressed look | `--accent-press` |
| Mode strip `.mode-tool`, `.mode-done` | pressed | same as hover | no pressed look | the strip's own pressed steps |
| Button `.p-btn`, `.pp-btn`, dialog buttons | hover | `#ececec` | fine | 150ms |
| | pressed | same as hover | no pressed look | `--pressed` |
| | disabled | 40%, cursor `default`, ghost kind still lit on hover | reacted, wrong cursor | no hover, `not-allowed` |
| Icon button `.icon-btn`, `.pane-close`, `.dialog-x`, `.about-close` | pressed | same as hover | no pressed look; About's close had no hover fill | `--pressed`; hover fill |
| Status strip `.strip-btn` (Snap) | selected | hover turned the wash grey | hover repainted the selected fill | wash stays |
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
| Text field, select | focus | accent edge; a select showed nothing | no focus look on a select | accent edge |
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
| A Page row, or a page tab | can be dragged | cursor `pointer` on the row, `grab` on the grip that shows on hover; a tab has no grip | a tab never shows `grab` | unchanged: a row and a tab are links first, so they keep the hand |
| | picked up | a white copy at 92% follows the pointer; the row stays behind at 40%; `grabbing` everywhere | a see-through copy, and a faint one left behind | the copy is the solid wash with a shadow and 6px corners; where it came from is a gap |
| | moving | a blue drop line with round ends | a drop line; neighbours do not slide | unchanged, see "Left" |
| A Device on the plan | can be dragged | cursor `pointer`, then the four-way `move` arrow once picked | not `grab` | `grab` once picked |
| | picked up | the Device follows the pointer at 85%; cursor `grabbing` on the Device, `auto` beside it | cursor wrong off the Device | `grabbing` over everything; no lift, as the rule says for things on the plan |
| A row in the Typical editor | picked up | the row turns the wash; an accent line above the row it will land on | cursor wrong off the row; a drop line | `grabbing` over everything; the line stays, see "Left" |

## Left

- **Pages and page tabs still show a drop line.** The rule wants the neighbours to slide apart, as
  the Layer rows do. `src/sheet/sheet-drag.ts` moves a copy between Sections and across the tab
  strip, so it needs its own gap logic. The Typical editor's rows are the same case.
- **The page tab hovers on `#f9f9f9` and its selected fill is `#f5f5f5`**, not the blue wash. That
  is Rayon's measured tab. Moving the tab to the wash would let its hover be the one hover grey.
  The segmented control's chosen item is likewise white on a shadow, as Rayon's is.
- **A disabled control is dimmed to 40% opacity**, where the rule says dimmed ink. It reads the
  same on white; Survey had to change because its seven opacities differed.
- **The command line's text field shows no focus look.** It always holds the caret while it is open.
- **Busy** (a spinner, cursor `progress`) is not covered here. Plot has no busy buttons yet.
- **The printed Legend's rows** slide on their own 200ms clock in `src/shell/paint-slots.ts`.

## How to check it again

- `npx vitest run test/interaction-states.test.ts` fails when a clickable class has no `:hover` or
  no pressed look, when a state rule names a raw colour, or when the tokens or the one pressed rule
  go missing. Classes on the paper are listed, with reasons, in `test/interaction-states-exempt.ts`.
- `node scripts/interaction-states-walk.mjs <page url>` uses a real mouse on a sample of each kind
  of control and on a Layer row drag. Build the test site (`npm run site:build`), serve
  `dist-site`, and pass its `index.html?reset`.
