# UI audit, round 29

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 28's Left items 2, 4 and 5, then a fresh pass on the area least recently audited: Rayon's Elements on the plan (Wall, Opening, Zone), last looked at in rounds 6 and 7. The set is read against the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`); the desk against Rayon (`docs/ui/rayon-parity-audit.md`, the reference shots). Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 29").

## How I checked

- **The printed set**: the Sample School written to a throwaway jobs root inside the worktree (`scripts/audit-ui-19-job.ts`), issued with `plot job issue` before and after, 25 pages on 11x17, read with PyMuPDF for every capital code each page prints and at 110 and 300 dpi.
- **A dev server** on the same root, driven by `scripts/audit-ui-29-look.mjs` at 1366 x 768 (draw a room of walls, place a door, pick it, delete it from the bar, add a Zone, open the Elements menu) and 390 x 844 (the phone's Tools drawer). No page errors and no sideways scroll at either size. Server and jobs folder deleted after.
- **Pictures** are in `round-29/`: `p*` print, `c*` desk.

## Round 28's Left list

| # | Round 28 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Abbreviations miss codes the set prints. | **Fixed.** The list now reads every word the drawn pages print (schedules, riser, wall and panel layouts, details), so it follows the set instead of a hand-kept list of sources. It adds LPS, UPS, NVR, PP, GND, NO, NC, PoE, VLAN and IP, plus FACP (H01's switch note), IN and OUT (terminals), TBD (the BOM) and AP (T01's note). A wire or port like D0 or C6 and a model number like AP9562 do not count. PoE now prints as the set writes it, not POE. 15 rows became 30; the column still has room under it. **Made by Claude.** | `document/set-printed-words.ts` (new), `abbreviations.ts`, `front-data.ts` | `p1-a02-abbreviations` |
| 4 | I01's intercom door fills its Lock Power Terminations cell edge to edge. | **Fixed.** A row of stacked terminations now pads 2.5 pt above and below its lines, as SE-011 I02's 36 pt rows hold four lines. The three-line rows had the same problem and get the same air. One-line rows keep 0.9 pt, so Schneider's 11.25 pt row is unchanged. **Made by Claude.** | `document/set-schedules/layout.ts` | `p2-i01-intercom-before`, `p2-i01-intercom-after` |
| 5 | The desk's File menu says "Open another PLT…", the phone "Open another job". | **Fixed.** The desk says "Open another job…" (with the ellipsis, as New Project… opens a window); Search finds it by "plt" too. | `sheet/chrome-ui.ts`, `shell/command-registry.ts` | |
| 3 | B01's demo plan prints its own scale bar. | **Left**, as asked (it is in the demo PDF). | | |
| 1, 6 | L01's fail-secure sentence; title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone. | **Left**, as asked. | | |

The F10 and F11 switches in the Snap menu and elevator Typicals are unchanged. I stayed out of bug hunt 27's work (the BOM's weatherproof boxes per pole, H02's door terminations).

### Pages that change on purpose

- **A02**: the Abbreviations column grows from 15 to 30 rows (above).
- **I01**: every door row is taller by 3.2 pt (2.5 pt more above and below, less the old 0.9), so the schedule is about 22 pt taller. It still fits one page.

Nothing else moves. Still 25 pages.

## Fresh pass: Wall, Opening and Zone on the plan

### Found and fixed

- **A picked door said "Selecting Wall" on the selection bar, and the bar's Delete took the whole Wall.** The right panel said Door, the Del key and the right-click menu delete the door alone, but the bar's trash button deleted the Wall with every opening in it. The bar now says "Selecting Door" (or Window) and offers only Delete, which takes the opening and leaves the Wall picked. Duplicate is gone from it, since it copied the Wall. **Made by Claude.** (`sheet/selection-bar.ts`, `selection-bar-html.ts`.) Pictures: `c5-door-picked-1366`, `c5b-after-bar-delete-1366` (the Wall stays, Openings 0).
- **The Opening prompt did not step.** After the first click on a wall, the bar still said "Click a wall to place the opening, then the side it swings to". It now says "Click the side the door opens to" until the second click or Esc, the way the Wall tool steps from "Set the first point" to "Set another point". **Made by Claude.** (`sheet/wall-gestures.ts`, `wall-focus.ts`, `draw-ui.ts`.)

### Looked at and working

- **Wall** (`c1-wall-armed-1366`, `c2-wall-picked-1366`): W arms it; the right panel shows Next wall with Thickness and Fill; the bar shows Thickness, Once and Loop, and "Set the first point" with the noun in bold, as Rayon's. A picked wall reads Layer, Length, Thickness, Fill, Outline, Dash and its Openings count, all 12 px words in 28 px fields.
- **Opening** (`c3-opening-armed-1366`, `c4-opening-placed-1366`): Door, Double, Sliding and Window as the bar's toggles, Width in feet and inches. A placed door stays picked, as Rayon's does, with Kind, Number ("Such as 104A"), Host, Width, From start and Side and Hinge.
- **Zone** (`c6-zone-armed-1366`, `c7-zone-placed-1366`): a click inside the room makes "Room 1" with its area (1,863 sq ft) and selects the name, ready to type.
- **The Elements menu** (`c8-elements-menu-1366`): Wall W, Opening OP, Zone Z, Zone divider DV, Pathway PW, each with its typed key.
- **Phone** (`c1-phone-elements-390`, `c2-phone-wall-armed-390`): the Tools drawer's Elements tiles, and an armed Wall shows its bar inside the width.

### Found, not fixed (see Left)

- **A picked door's Layer reads grey**, like a control you can't use, while a Wall's and a Zone's Layer read black.
- **The right-click menu says "Delete the opening"** while the panel's button says "Delete door".

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4153 passed, 3 skipped, none failed. New: `test/ui-audit-29.test.ts` (the codes the set prints, what counts as a code, the stacked row's padding, the bar on a picked door, the Opening prompt's step, Open another job).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match (the proof rebuilds A02 and I01 with the same code, so both sides print the new rows). `npm run site:build`: 37 files, 13.83 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **A picked door's Layer row reads grey** (`ppKit.layerValue` with no pick list). Either let an opening move to another Layer, or show the Layer as plain words, as Host is.
3. **The right-click menu's "Delete the opening"** should name the kind, as the panel's "Delete door" does.
4. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
5. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, the Snap menu's F10 and F11**: left, as asked.
