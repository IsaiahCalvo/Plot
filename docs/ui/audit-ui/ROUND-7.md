# UI and print audit, round 7

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 6's Left list first, then the newest landings, then a fresh look at the whole printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 7").

## How

- **Printed set.** The Sample School with three walls drawn on B01 (Solid, Hatch, None, by `audit-ui-6-walls.mjs`), saved to a throwaway jobs root in the worktree (`.jobs-audit7/`, deleted after), issued with `plot job issue --paper 11x17`. Every page was rendered with PyMuPDF and compared with the Schneider guide and `tokens.json`.
- **Desk.** The built test site in Chromium at 1440 x 900 and 390 wide. Scripts: `audit-ui-7-look.mjs` (new: the selection bar on H02 and I01, split, whole set, 390), `audit-ui-6-look.mjs`, `schedules-print-look.mjs`, `in-set-look.mjs`, `closet-choices-look.mjs`. No console errors.
- **Pictures** (`round-7/`): `d*` are desk shots, `p*` are print crops.

## Round 6's Left list

| # | Round 6 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Split view: the dock runs past a half pane; tabs cut. | **Dock fixed** (views-polish): it spans 110 to 542 px in a pane that ends at 608. The tabs now scroll sideways with fades, as the tab strip does everywhere. | | `d03-split.png` |
| 2 | Split view: the desk pane has tabs, other panes a header row; papers at different heights. | **Still open** (views-polish). The left paper's top is at 236 px, the right one's at 291 px. | | `d03-split.png` |
| 3 | The selection bar covers the page title when the pick is near the top. | **Fixed.** On a page Plot draws, the bar looks for the nearest spot, above or under the pick, that covers no page words, the page tabs or the dock. It may line up with the pick's left or right edge to find one. On H02 it now sits over the Termination Schedule's title, not on it; on I01 it sits over the header row. With no clear spot it takes the one that covers the fewest words. The plan and the grids keep their old place. **Made by Claude.** | `sheet/selection-bar.ts`, `selection-bar-pick.ts` (`clearBarSpot`) | `d01-bar-h02.png`, `d02-bar-i01.png` |
| 4 | A Solid wall prints with no darker edge. | **Fixed.** A Solid wall's faces print in #8C8C8C, a step darker than its #BABABA fill, at the wall weight. Hatch and None keep their #BABABA edges. The desk already drew a dark edge. **Made by Claude.** | `print-walls.ts`, `print-arch-ink.ts` (`ARCH_SOLID_EDGE_INK`) | `p01-solid-wall-edge.png` |
| 5 | Whole set grid: the last row runs under the dock. | **Still open** (views-polish). The grid at 4 % still puts K01 under the dock, and L to T below the fold. | | `d04-whole-set-grid.png` |
| 6 | L01: a two-line title pushes that column's drawing lower. | **Checked: the drawings already share one top** (round 5's `drawingTopOf`). What was left was A3's title breaking "REX" from "Motion Sensor" over three lines. **Fixed:** a subtitle too long for one line breaks after the comma nearest its middle when both halves fit: "Verkada Main-Entrance Intercom Door," over "Electric Strike, REX Motion Sensor". **Made by Claude.** | `detail-layout.ts` (`atComma`) | `p02-l01-titles.png` |

## The newest landings

| What | Verdict | Picture |
|---|---|---|
| Slice 12: automatic schedules and the Print panel | **Good.** One camera brings N01 and D01; Print says where a schedule prints, takes columns off, sorts, takes the page off the set and puts it back, with undo. One wrong word, fixed below. | `d08-print-columns.png` |
| Slice 12: Patching as D pages | **Good.** D01 and D02 print "Patching Schedule 1 of 2" and "2 of 2", grouped by closet, with blank columns for the installer. Its 24.7 pt rows are EDC's own (Schneider prints no patching schedule). | `p03-d01-patching.png` |
| Slice 19: drafts | **Good.** The title block says Draft, the paper wears "Draft — not in the set", the tab is italic with a dashed line, the Sheets row says Draft, Issue names the draft with Show me, and the whole set marks it "C02 · Draft". The Drawing List card's "23 Sheets, 1 draft le…" was cut (fixed below). | `d05-draft-card.png`, `d06-issue-drafts.png`, `d07-whole-set-draft.png` |
| Slice 10: closet choices in the store | **Good.** Rack and Switches wear the dot with "Use Plot's choice", list on G02's card, survive reload and undo. | |
| Slice 10: typed part number | **Good.** The form says "A box in the rack takes 1 to 12 rack units, in whole units." and "Type the part number. It can't be blank." The part draws on G02 and its key. | `d11-typed-part-refused.png` |
| Pending RFIs | **Good**, as round 6 left them. | |

## Fixed: the fresh look

| What was wrong | Now | Where | Picture |
|---|---|---|---|
| The Patching Schedule's Print panel said "The Patching Schedule prints Schneider's columns." Schneider prints no patching schedule; the columns are EDC's (spec story 100). The CLI said the same. | "The Patching Schedule prints every column, for the installer to fill in." The CLI adds "in Plot's order". | `sheet/schedule-print.ts`, `agent/commands-schedule.ts`, `document/schedule-actions.ts` | `d09-patching-print-before.png` (before) |
| The Drawing List card cut its Sheets line to "23 Sheets, 1 draft le…". | "23 Sheets, 1 draft". The link opens the Sheets panel, which marks the draft. | `document/page-sources.ts` | `d07-whole-set-draft.png` (before) |
| The closet card's Equipment table scrolls sideways, and its scroll bar sat on the last row, over UPS-1's "Use Plot's" (a walk's click was caught by it). | The table keeps an 8 px strip under its last row for the bar. | `styles/sheets-history.css` | `d10-closet-card-scroll.png` (before) |

## Dead controls

None found. The closet card's "Use Plot's" on the last row was hard to hit just after a scroll (fixed above), not dead.

## Left, ranked by how much they cost the look

1. **Whole set grid: the last row runs under the dock** and L to T sit below the fold at the opening zoom. Fit with the dock's height kept clear (views-polish helper).
2. **Split view: headers and paper heights** (views-polish helper). Give every pane the same header row and fit each paper to the same top.
3. **The closet card covers the page tabs** when the typed-part form makes it tall (its top reaches 24 px). Cap it under the tab card, as the Issue dialog does.
4. **The closet card's Equipment table is wider than the card**, so the Model menus are cut ("Panduit CPP24FMWBLY + (") and it scrolls sideways. Let the Model column shrink and wrap the Move inputs into one cell.
5. **G05 holds five Cable Schedule rows** after G04 fills. Schneider splits long schedules the same way, so this is a note, not a fault.

## Tests and checks

`test/audit-ui-7.test.ts` covers the Solid wall's edge, the bar's spot (clear of a title, plain when nothing is in the way) and the comma break. `test/agent-cli-schedules.test.ts` follows the new Patching words. At 390 wide there is no sideways scroll (`d12-phone-390.png`).
