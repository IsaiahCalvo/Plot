# Rayon parity 3: today's panels and dialogs, made to match

Checked on 2026-10-02 against `docs/ui/rayon-parity-audit.md`, `docs/ui/design-spec-v2.md` and `docs/ui/writing-rules.md`. Rayon is not installed on this VM, so the measures come from the audit, `src/styles/tokens.css` (Rayon's measured chrome) and the older panels that already match them.

**How:** the built test site (`npm run site:build`, served from `dist-site`) in Chromium at 1440 x 900. A small script opened each panel and dialog, took a picture, and listed every visible control and line of text. It flagged:

- text that is not 12, 14 or 9 px Geist
- controls that are not 28 px tall
- icons that are not Lucide sprites
- the Tab order, and what Esc does

The *before* pictures come from the same site built at `176b1f9`.

**Checked:**

- right panel: Project, Symbol set, Next shape, Tool sets, Trace, Fill, Line up
- Map background dialog
- closet card (Rack and Switches)
- Closets panel
- Add a Sheet card (LENS, paging and clock risers)
- Schedules panel (LENS, zone, amplifier, station and clock cards)
- Issue dialog (Device rows)
- command line, Keyboard shortcuts
- Snap, Zoom, Place and Shapes menus, the right-click menu
- every left pane

Behaviour is unchanged except for two keyboard fixes (Tool sets delete confirm).

## What changed

| # | Where | Before | After | Commit |
|---|---|---|---|---|
| 1 | Map background dialog | "Map width in feet" cut to "Map width in f"; native select arrow; the browser's ▸ on ArcGIS key; Save key was the old 32 px blue-edged button | "Map width" with **ft** inside the field (the Issue dialog's unit field); the panel's select and Lucide caret; the Advanced chevron; a 28 px Save key under its field; no gap where the empty status line sat | `17525fd` |
| 2 | Units everywhere (`in`, `pt`, `ft`, `°`) | 12.8 px: the field is a `<label>` and `base.css` gives labels 0.8rem | 12 px | `17525fd` |
| 3 | Closet card, Add a Sheet card, Sheet menu | Native select arrows | The panel select: Lucide caret, hairline edge on hover | `724f2f1` |
| 4 | Closets panel | Room, Floor, Building, Inside, the device count line and "To" at 11 px; Riser shows used the browser's checkbox | 12 px; Riser shows uses the dialogs' 16 px checkbox with the accent tick | `bf6a524` |
| 5 | Right panel button rows inside a section (Save Line to this set, Show coverage, Use the maker's figures, and others) | 41 px in, 20 px past the labels | Start at the label edge, like Delete and Duplicate sheet | `91fcf87` |
| 6 | Tool sets empty line | Plain text at the label edge, a different look from every other hint | The panel's hint (`pp-note`), like Trace's and Project's | `91fcf87` |
| 7 | Tool sets delete confirm | Focus stayed on the old Delete; Esc dropped the armed tool and left the confirm open | Focus lands on **Keep it**. Esc keeps the set, goes back to Delete, and leaves the tool armed | `54558da` |
| 8 | Tool sets saved tool | Hover turned the armed blue, so a saved tool looked picked | Hover is the secondary button's darker gray; blue stays for the armed tool | `8bf5add` |
| 9 | Next shape custom color swatch | No keyboard focus ring (the color input inside is invisible) | The swatch shows the focus ring | `8bf5add` |
| 10 | Issue dialog, Device rows group | The browser's ▾ triangle | The Advanced chevron, with a focus ring | `aa79f09` |
| 11 | Place menu | "Map background" beside "Replace floor plan…" | "Map background…": it opens a dialog | `43d086f` |

## Checked, nothing to change

- **Type:** after the fixes, every panel, dialog and menu above is 12 px Geist, with 14 px titles and Geist Mono keys.
- **Controls:** 28 px tall. The exceptions are on purpose:
  - segmented items: 26 px inside a 28 px track
  - section titles
  - 20 px row icons (Sheets, Layers)
  - Tool sets' 24 px remove button
  - schedule cards
- **Icons:** all from the Lucide sprite or Lucide paths inline (close, search).
- **Tab order:**
  - Map background: close, Place, Background, width, outline, ArcGIS key, Save key, Get map, Cancel. The trap keeps focus inside, and Esc closes it.
  - Closet card: Enter or Esc closes it.
  - Add a Sheet: Esc closes it.
  - Tool set rename: Enter saves, Esc cancels.
- **Words:** the new labels and hints follow the writing rules. The checker messages on Issue belong to the other helper's list, so they are not touched here.
- **Phone width (390):** no sideways scroll with the Map background dialog open.

## Left alone

- **Coverage section:** no sample job has a gateway, so it was not opened live. Its code uses the same panel kit (`row`, `stat`, `input`, `selectBox`, `pp-note`), so fixes 2 and 5 reach it.
- **Line up's command bar** shows the Polyline glyph, because Line up runs on Polyline. Changing it means a new prompt kind.
- **Blocks panel** on the G and H Sheets: another helper is fixing it, so it is not touched here.

## Screenshots (`rayon-parity-3/`)

Each pair is `NN-name-before.png` and `NN-name-after.png`.

| Pair | What it shows |
|---|---|
| 01 `map-dialog-key` | Map background with ArcGIS key open |
| 02 `closet-card` | The closet card on G02 |
| 03 `add-sheet-menu` | The Add a Sheet card |
| 04 `closets-pane` | The Closets panel with Riser shows |
| 05 `line-0` | The right panel with Line armed and Tool sets empty |
| 06 `toolsets-two` | Tool sets with two saved tools |
| 07 `toolsets-delete` | The delete confirm |
| 08 `issue-spec-open` | Issue with the Device rows group open |
| 09 `menu-place` | The Place menu |
| 10 `site-1` | The site plan's Underlay, Trace and Tool sets sections |

## Tests

Run on the tree merged with `claude/gallant-brahmagupta-12ilw6` (`95e8f16`):

- `npx tsc --noEmit`: clean
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 219 files, 2699 tests pass (3 skipped)
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures
- `npm run site:build`: builds
