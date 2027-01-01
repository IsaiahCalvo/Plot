# UI and print audit, round 12

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 11's Left list first, then a fresh look at the printed set and the desk. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 12").

## How

- **Printed set.** The Sample School seed (from `npm run site:build`) copied to a throwaway jobs root in the worktree (deleted after) and issued with `plot job issue`: 23 pages on 11x17, read with PyMuPDF and compared with the Schneider guide (`docs/design/schneider-guide/`).
- **Desk.** The built site in Chromium at 1440 x 900 and 390 wide: `scripts/audit-ui-12-look.mjs` (the paper note chip, D01 filled, No scale, the page card's words). All checks pass; no console errors; no sideways scroll at 390.
- **Pictures** (`round-12/`): `d*` desk, `p*` print.

## Round 11's Left list

| # | Round 11 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | I01 prints "Fail Secure" beside "Unlock on FA: Yes" for the A1 doors. | **Fixed, one rule.** A Typical whose lock lets go on a fire alarm is Fail Safe; a lock its own words call fail secure stays Fail Secure. The rule (`lock-fail.ts`) now drives I01's Lock Type, H02's ACM8 landing, G04's Terminations and the ACM8 switches. A1 reads **Fail Safe / Yes** and lands on **NC and COM**; Main Entry (A2, a fail-secure strike) reads Fail Secure / No on NO, and its ACM8 output now stays ON on a fire alarm (it dropped before). The checker warns "Lock type clash" when a Typical calls its lock fail secure and promises to unlock. **Made by Claude.** | `typical-gen/lock-fail.ts` (new), `set-schedules/access.ts`, `panel-layout/terminals.ts`, `panel-layout/schedules.ts`, `circuit/check-promises.ts` | `p02-i01-lock-type.png`, `p03-h02-lock-nc.png` |
| 2 | The paper's Notes frame shows the raw token while you type. | **Fixed.** The paper's field takes the same chip ("Riser · C01"), caret and Backspace rules as the pane; out of the field it shows the printed words ("See C01"). | `sheet/notes.ts`, `sheet/note-chips.ts`, `styles/draw.css` | `d01-paper-note-chip.png` |
| 3 | D01 breaks at 20 rows with a third of the page empty. | **Fixed.** A page holds 27 lines (rows and closet headings) before it breaks, which fills the Arch D page at full-size rows; up to 4 leftovers still squeeze on (31). D01 now ends at ACP-1-01; D02 carries the rest. **Made by Claude.** | `patching.ts` | `p01-d01-filled.png`, `d02-d01-filled.png` |
| 4 | `front attachment add` replies without the row number. | **Fixed.** The reply has `row` and "Added "Maker cut sheets" as Attached row 1. Change it with plot front attachment edit <job> 1, …". | `agent/commands-attachment.ts` | |
| 5 | Playbook gaps. | **Fixed.** Step 5 says `at` is Sheet inches as `"x,y"`, `[x, y]` or the `{ x, y }` that `plan text --job` gives (and `device add --from` now takes that object as it is). Step 8 says why a new job needs `--keep excel` (no last copy to compare with, so any cell Plot already filled reads as changed on both sides). Step 12 is a rule an agent can apply: same length leave it; one foot long move the From Device 0.003 in toward its route, one foot short away; still off after three tries or off by more than a foot, fix the Device or route instead. SKILL.md follows. | `docs/agents/plot-for-agents.md`, `.claude/skills/plot/SKILL.md`, `agent/device-batch.ts` | |
| 6 | D01's right panel cuts words; the scale readout shows 3/64" on a page with no scale. | **Fixed.** The strip says **No scale** (it kept the last plan's scale, since a "None" never reached the live node). The card says "41 Devices" and "Patching Schedule"; a long name ("Access Control Point Schedule" on I01) wraps instead of ending in "…". | `shell/status-strip.ts`, `document/page-sources.ts`, `styles/page-card.css` | `d02-d01-filled.png` |
| 7 | Detach for Patching, cover, Legend, Drawing List. | **Landed at the round's end** (the detach helper, merged at 467e897); merged here, its own tests ran in the full suite, not audited by hand. | | |
| 8 | G05 note. | **Note only.** | | |

## Turned view while working

On origin (ea21365). Its own look, `scripts/turned-view-look.mjs`, rerun on this round's build at 1440 x 900 with a view on B01 turned 30° and 90°:

- **Works:** the paper prints the same after working inside the view and leaving (0 px differ); a Device drags with the cursor (0 px off) at 30° and 90°; resize works; a Shift line snaps to a 15° step; Move plan moves the plan with the cursor; undo and reload keep you inside the view; no console errors, no sideways scroll.
- **Does not hold up:** the marquee picked nothing, and a library block (Bed, double) landed 1048 px from the click. Its pictures show the whole page with the view's box drawn upright while the Viewport strip is on (`d03-turned-marquee.png`, `d04-turned-library-drop.png`), so the look may be measuring the wrong camera, or the view may lose its turn when the Libraries pane opens. Left 2.

## Print against Schneider: the fresh look

- **I01, H02, G04, H01** agree now: five A1 doors Fail Safe on NC, Unlock on FA Yes, ACM8 SW1-SW5 OFF; Main Entry Fail Secure on NO, its output ON.
- **D01** fills the page (27 lines); **D02** opens with the MDF heading again for its one leftover row (SW-1-01), then IDF 1.
- **L01** still prints A1's Door Operation as Schneider wrote it: "fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress." With A1 now fail safe, the second sentence is about a lock A1 does not have (Left 1).
- **O01**: N1's note reads "Reference to SEC-N series drawings for mounting type." SEC-N is Schneider's sheet name; this set has N01 (Left 3).
- **N01**: the multisensors (C-1-09 to C-1-12) print blank Device Description, Surface and Installation (the sample's data, Left 4).
- **C01** uses the top fifth of its page; **O02** one detail on a whole page; **G05** five rows. Notes, as Schneider does the same.

## Dead controls

None found. Checked and working: the paper note's "{" picker and chip, Backspace beside a chip, the D01 card's Table link, Lock, In the set. Overlap with the control-sweep helper: none taken from its list.

## Left, ranked by how much they cost

1. **L01 keeps both of A1's fire alarm sentences.** I01 now says Fail Safe, but the detail still says what a fail-secure lock would do. Isaiah should say whether A1's words drop the second sentence (it breaks the Schneider word rule) or stay.
2. **Turned view: the marquee picks nothing and a library drop lands far from the click** in its own look on this build, and the pictures show the view upright with the whole page in sight. Check whether the look or the view is wrong.
3. **A typed "Unlock on FA: Yes" on a door whose Typical is fail secure gets no warning,** and Lock Type does not follow the typed value. The checker works per Typical; a per-door check belongs in the panel checker.
4. **In Compare, the Drawing List's Revision Log shows struck through** only because a new row moved it down; nothing in it changed (from the detach helper's round).
5. **A turned label's selection outline is drawn square to the page,** not turned with the words (from the detach helper's round).
6. **O01's N1 note names "SEC-N series drawings",** a Schneider sheet name this set does not have.
7. **N01 prints blank Description, Surface and Installation for the multisensors** (sample data, but an installer would ask).
8. **Rounding the old way** is still a manual nudge (step 12). An option to round a run as the old set did would spare agents the loop.
9. **Detach on the cover, Legend, Drawing List and Patching Schedule** landed at the round's end; merged and tested, not looked at by hand.
10. **C01, O02, G05** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-12.test.ts`: A1 Fail Safe on I01 with NC on H02 and Main Entry on NO, ACM8 SW1-SW5, the Lock type clash and A1's own words passing, 27-line pages, the page card's words, `at` as `{ x, y }`, the paper note's chip. `ui-audit-11`, `patching`, `patching-closets` follow the new rules. Look: `scripts/audit-ui-12-look.mjs` at 1440 x 900 and 390 x 844. Gates: tsc, full vitest, `npm run test:walk`, `npm run site:build`.
