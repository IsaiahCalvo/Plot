# Typical details (Sections L, O, T, K, M, V, X, Z)

**In short:** this is the most complete page type. A Typical is drawn from its wiring (parts, terminals, cables), checked by the circuit checker, and laid out on detail Sheets by kind, with one scale per Sheet. You can make one from scratch, copy one from the EDC library, edit its words and wiring, and an agent can do all of it from the command line. What is missing is control over the page itself: which Typicals share a Sheet, their order, and a note that follows its Typical when the pages reflow.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Which Typicals print | Every Typical a Device points at, plus pinned ones (`typicalsInSet`, `detail-sheets.ts`) | Give a Device the Typical; pin in the Typicals pane |
| Drawing | Generated from the wiring (`typical-gen/`, presets and scenes), or a picture, or a pointer to another firm's drawing (`typicals.ts`, `TypicalDrawing`) | Terminal editor (`src/sheet/terminal-editor*.ts`); `plot typical wiring|terminal`, `spec from|check` |
| Words: title, subtitle, ingress, egress, fire alarm, notes | The Typical (`typical-fields.ts`) | Typical editor (`src/sheet/typical-editor.ts`); `plot typical edit` |
| Mounting heights | The job's heights per part kind (`mounting-heights.ts`) | Typicals pane, Mounting heights; `plot heights set` |
| Cable codes | Cable Types (`cable-types.ts`) | Typicals pane, Cable Types; `plot cable *` |
| Number (A1, N4) | `typical-numbers.ts`; Renumber Typicals in Issue | Typicals pane; `plot typical code|renumber` |
| Pages and layout | `detail-sheets.ts`, `detail-layout.ts`, `detail-bands.ts` (columns, one scale a Sheet, a tall lone detail split) | Not editable |

Generated, from a source he fully edits.

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works: the first Device of a kind with a Typical adds that kind's detail Sheet in the same step; the layout picks columns and scale; a detail never prints larger than door details. | Same. |
| **From scratch** | Works: Typicals pane, New, pick a kind, Add, then wire it in the terminal editor; or a picture; or a pointer to the architect's detail. The `plot-new-system` skill brings a new product line in. | Same. |
| **Modify** | The Typical: fully. The page: no. Hand Shapes survive while the page keeps its number, but a Typical moves between pages as others are added. | **Page overrides** keyed `detail/<kind>`: an explicit order and "start a new Sheet before this one" (`detail/<kind>/<typicalId>: { order, breakBefore }`). Hand notes anchored to the Typical (`typical:<id>`), drawn in its column's coordinates, so they move with it. |
| **AI-pointed** | Strongest of all pages: `typical new|edit|wiring|terminal|render|check|save-to-library`, `spec from|check|render`, `check`. The fidelity rule (an independent reviewer looks at the render beside the maker's drawing) is in the skill. | Add `page render L01` to see the laid-out Sheet (`typical render` shows one Typical, not the Sheet), and `typical order <job> door A9,A1,A5`. |

## 3. Navigation and flow

- **Works:** a Device's right panel shows "Detail: N1 on O01". The Typicals pane lists each Typical with its Device count and Sheet. A double-click on a detail column is meant to open its Typical (`detail-sheet-view.ts`, `ds-hit`).
- **Rough:** in the walk, a double-click on L01's column did not open the Typical from Sheet mode (`w2-08-detail-dbl.png`); the hit sits inside the Viewport, so it takes a second double-click. One double-click should do it on every generated page (README, "Hit map").
- **Missing:** from a Typical, "Show the Devices that use it" (select them on the plans) and "Show in the Legend's Typicals table".
- **Edit once, shows everywhere:** works. A Typical's cable code feeds every Device's bubble, the schedules and the riser callouts; a height change redraws every Typical that uses that part.

## 4. Tables

Each detail prints a keyed parts list and sometimes a door operation text; both come from the Typical, edited in the Typical editor. The EDC library list and Cable Types list are long lists in a 264 px pane; under the target they open in the shared table component (search, sort, paste), which matters most for Cable Types (37 rows in a new job).

## 5. Gaps found while walking it

1. **No control over which Typicals share a Sheet or their order.** Schneider orders doors A1, A2… and so does Plot, but a job that wants the main entry (A9) first cannot.
2. **One double-click is not enough** to open a Typical from its detail Sheet in Sheet mode.
3. **The right panel on L01** shows Project and Sheet groups and "Duplicate sheet", which refuses. It should list the Typicals on the Sheet with links to each.
4. **5 of 10 EDC library typicals still fail their audit** (workflow map, step 5).
5. Schneider-fidelity lows: bold callouts on camera wiring; a height-bound detail prints smaller than its neighbours.

## Target for this page

- Recipe `detail` keyed `detail:<kind>:<n>`; content keys `typical:<id>`.
- Overrides: order and page breaks per kind; nothing per drawing (the Typical itself is the source).
- Hand layer anchored to `typical:<id>`.
- CLI: `typical order`, generic `page show|render|lock|detach`.
