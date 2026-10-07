# UI and print audit, round 11

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 10's Left list first, then the slice 20 playbook read as an agent would, the newest landings, and a fresh look at the printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 11").

## How

- **Printed set.** The Sample School seed (from `npm run site:build`) copied to a throwaway jobs root in the worktree (deleted after) and issued with `plot job issue`: 23 pages on 11x17, read with PyMuPDF and compared with the Schneider guide (`docs/design/schneider-guide/`).
- **Desk.** The built site in Chromium at 1440 x 900 and 390 wide: `scripts/audit-ui-11-look.mjs` (the note chip, Move plan, D01, the Demo Office's widened card). 13 checks pass; no console errors; no sideways scroll at 390. `tab-card-width-look.mjs` on the Demo Office: all ok; `tab-card-smooth-look.mjs`: the last close frame equals the resting card (0 changed px).
- **Pictures** (`round-11/`): `d*` desk, `p*` print.

## Round 10's Left list

| # | Round 10 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | H02 prints "Reader 1 IN1" on both door contact wires and "Reader 1 IN2" on both REX wires. | **Fixed at the source.** Mercury prints each input as two screws of one name with no polarity (TB4: IN2, IN2, IN1, IN1; PLT-05244 p7, PLT-05248 p4, as the catalog cites). Each wire now prints its own screw: "Reader 1 IN1 (1st)" (red or white) and "Reader 1 IN1 (2nd)" (black or green), with "Each input has two screws and no + or –. Land one wire on each." under the list. The Cable Schedule's Terminations follow; I01 still names the input once ("DC(L3)-Reader 1 IN1"). AMAG (DR+ DR−) and Verkada (DPI, GND (DPI)) already named both sides. **Made by Claude.** | `panel-layout/terminals.ts` (`mercury`), `panel-layout/draw-wiring.ts`, `set-schedules/access.ts` | `p01-h02-terminations.png` |
| 2 | Patching prints in tag order (port 20 before port 1); a Switch port sort puts empty ports first; headers regular and left. | **Fixed.** With no sort picked, each switch in turn, ports 1, 2 … 20 as numbers, rows with no switch or port last. A picked sort also keeps empty cells last either way. Headers print bold and centered (PDF and desk). The desk's table copy and Excel follow the same order. **Made by Claude.** | `patching-print.ts` (`sortPatchingLines`), `print.ts`, `sheet/patching-table.ts`, `sheet/sheet-table-view.ts` | `p02-d01-patching.png`, `d03-patching-d01.png` |
| 3 | The note field shows the raw `{sheet:riser}`. | **Fixed in the Notes pane.** The token shows as a blue chip "Riser · C01" while you type; the token stays in the words. A click lands the caret at the chip's end, never inside; Backspace or Delete beside it takes the whole token. The paper's Notes frame still shows the token (Left 6). **Made by Claude.** | `sheet/note-chips.ts` (new), `sheet/notes.ts`, `styles/panels.css` | `d01-note-chip.png` |
| 4 | Move plan says it twice (strip and toast). | **Fixed.** The strip says "Drag or use the arrow keys to move the plan and your unlocked work." (locked: "… move your work. The plan stays put."); the toast is gone. **Made by Claude.** | `sheet/move-plan.ts` | `d02-move-plan-strip.png` |
| 5 | A widened card leaves +, Sheet list and split after the last tab. | **Fixed.** While a strip is open (and through its close) the row of tabs fills the card, so the buttons sit at its right end (713 of 716 px on the Demo Office); after Done the card rests at its tabs' width again. **Made by Claude.** | `styles/edit-mode.css` | `d04-demo-move-plan-card.png`, `d05-demo-rest-card.png` |
| 6 | I01 Lock Type blank on A1 doors; "D-1-06" on I01 but "Corridor door" on H02. | **Fixed.** One rule: the name you gave the door (Door field or a drawn door's number), else D-floor-number off its reader, on I01, the H Sheets, the Termination Schedule and the CLI alike. The old rule also missed "Exterior door 1" (it printed on I01 while "Corridor door" did not). Doors keep their ports: Plot still hands out ports in the old order. Lock Type reads "Fail Secure" for a lock, strike or exit device the Typical does not call fail safe, as H02 already wires it (ACM8 NO and COM). The panel checker's "Panel field" words name the reader's tag. **Made by Claude.** | `door-schedule.ts` (`doorPointName`), `panel-layout/doors.ts`, `panel-layout/index.ts`, `set-schedules/access.ts` | `p03-i01-points.png` |
| 7 | `schedule set … termination` doesn't say it moved the other door. | **Fixed,** for every table: the reply carries `alsoChanged` and "It also changed D-1-06's Port from Reader 1 to Reader 2." Agent docs updated. | `agent/row-changes.ts` (new), `agent/commands-schedule-excel.ts` | |
| 8 | G05 holds five Cable Schedule rows. | **Note only,** as Schneider does the same. | | |

## The slice 20 playbook, read as an agent

`docs/agents/plot-for-agents.md` "Rebuild an existing set (AI-pointed)" and `.claude/skills/plot/SKILL.md`. Every command it names exists in `plot --help`. What was unclear, and what changed:

- **Step 6 `nudgeUnderlay`:** the name says "nudge", but it takes the plan's corner spot, not a distance. Now said, with its JSON, and `plot actions <type>` named for any action's fields.
- **Step 10 `moveDevices`:** takes Device ids, not tags, and `dxIn`/`dyIn`. Now said, with its JSON.
- **Step 9:** how to tell a hand-named point from Plot's own was a guess (the old I01 printed "Exterior door 1", a name Plot made up). Now: a door you did not name prints D-floor-number; any other Point Name was named by hand.
- **Still unclear (left):** step 5 does not say whether `at` in `devices.json` is `"x,y"` or `[x, y]`; step 8 says "in a new job pass `--keep excel`" without why; step 12's "move that Device 0.003 in toward its route" is a fix for a rounding edge that an agent cannot judge on its own; `front attachment add` replies without the row number that `edit` and `delete` need.

## The newest landings

| What | Verdict |
|---|---|
| Drawing List attachments (`front attachment add/edit/delete`) | **Works.** Refuses a blank title and a missing file in plain words. Its reply says "Change the front Sheets" and not the new row's number (Left 4). |
| Print this draft (`sheet print --draft`) | **Works.** One PDF, marked; on a Sheet in the set it says "B01 is in the set. This print is marked as a draft all the same." |
| Strict 11x17 scale words | **Good.** The Sample School still reads 3/64" = 1'-0"; the rule is the same on both papers now. |
| Hand layouts feed G01 and the riser; Detach on more pages | **Landed during the round** and merged here. Its own walk and tests ran on the branch; this round checked only that the merged set still issues 23 pages and every gate passes. The Patching Schedule, cover, Legend and Drawing List still have no Shape form (Left 7). |

## Print against Schneider: the fresh look

- **H02** now reads as Schneider's terminations do: one screw per wire, the title naming the door by its point name ("D-1-06, LP1502 Reader 1").
- **D01, D02**: port order and bold centered headers match the guide. Two gaps remain: D01 holds 20 rows and leaves about a third of the page empty while D02 carries on (Left 3), and six of eleven columns are blank on the Sample School (its data, not the layout).
- **I01**: Lock Type is filled. Each A1 door now reads **Fail Secure** with **Unlock on FA: Yes**; a fail-secure lock stays locked from outside when its power drops, so an installer may read the pair as a contradiction (Left 1).
- **G01** is a four-row table on an empty page (Schneider's is the same size; a note).
- **G04, G05**: Terminations follow H02's screws. Pathway and Length are blank for most rows because the sample has few home runs drawn (its data).

## Dead controls

None found this round. Checked and working: Insert page and "{" in a note, the chip's caret and Backspace, Move plan from search and its Done, Lock plan, the card's +, Sheet list and split while widened, D01's rows on the desk. Overlap with the control-sweep helper: none taken from its list.

## Left, ranked by how much they cost

1. **I01 prints "Fail Secure" beside "Unlock on FA: Yes"** for the A1 doors. Both follow the Typical (fail-secure wiring on the ACM8 NO; the A1 lock cable drops on a fire alarm), but an installer may read them as opposite. Isaiah should say which A1 is meant to be, or Plot should print "Free egress" words as SE-011 does.
2. **The Notes frame on the paper still shows the raw token** while you type there. The pane has the chip; the paper's field is a different textarea in the frame's layout.
3. **D01 breaks at 20 rows with a third of the page empty**, then D02 carries on. The guide fills the page before it breaks.
4. **`front attachment add` does not reply with the row number** an agent needs for `edit` and `delete`.
5. **Playbook gaps:** `at` format in `devices.json`, why `--keep excel` in a new job, step 12's 0.003 in nudge.
6. **The right panel on D01 cuts its words** ("Every network Device …", "Open the Patching …") at 1440 wide, and the scale readout shows 3/64" = 1'-0" on a page with no scale.
7. **Detach has no Shape form for the Patching Schedule, cover, Legend and Drawing List** (the landing's own Left).
8. **G05 holds five Cable Schedule rows.** A note, as Schneider does the same.

## Tests and checks

`test/ui-audit-11.test.ts`: Mercury screws on H02 and one input name on I01, Patching port order with empties last, one door name on H02, the Termination Schedule and I01, Lock Type, `alsoChanged` words, the chip label and mirror, the Move plan strip. Tests that named the old made-up door names now use D-1-02, D-1-03 and D-1-06 (`panel-overrides`, `panel-schedule-leftovers`, `agent-cli-page`, `page-card`, `bughunt-8`, `panel-layouts`, and their look scripts). Looks: `audit-ui-11-look.mjs` at 1440 x 900 and 390 x 844, `tab-card-width-look.mjs` and `tab-card-smooth-look.mjs` on the Demo Office. Gates: tsc, full vitest, `npm run test:walk`, `npm run site:build`.
