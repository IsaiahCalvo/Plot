# UI and print audit, round 13

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 12's Left list first, then a fresh look. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 13").

## How

- **Printed set.** The Sample School issued by `scripts/agent-rebuild-proof.mjs` (23 pages, 11x17) in a throwaway folder in the worktree (deleted after), read with PyMuPDF against the Schneider guide.
- **Desk.** The built site (`npm run site:build`) in Chromium at 1440 x 900 and 390 wide: `scripts/audit-ui-13-look.mjs` (Issue, G04's card, a detached L01's turned labels), `scripts/turned-view-look.mjs` at 30° and 90°, `scripts/detach-leftovers-look.mjs` (all 38 checks pass). No page errors; no sideways scroll at 390.
- **Pictures** (`round-13/`): `d*` desk, `p*` print.

## Round 12's Left list

| # | Round 12 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Turned view: marquee picks nothing, a library drop lands 1048 px off. | **The view does turn; the look measured an upright view.** On a fresh build the look passes at 30° and 90°: marquee picks SW-1-01, library drop 0 px off, drag 0 px off, line on a 15° step, Move plan with the cursor, print unchanged (0 px). Round 12's pictures show the plan square inside the frame, so that run had no turn (a stale build or another server on the port); it did not happen again in four full runs. The look now waits for the new view to save, checks the turn held, and stops if the live view is not turned. **Found on the way, fixed:** a Device's corner grip and an Underlay nudge read the sheet zoom only, so inside a 1/4" view of a 1/8" plan they moved 2.7 times too far (8 px grew a Device 0.375 in; now 0.14 in, with the cursor). | `sheet/desk-tools.ts`, `scripts/turned-view-look.mjs`, `scripts/lib/turned-view-*.mjs` | `d04-turned-30-marquee.png`, `d05-turned-90-library-drop.png` |
| 2 | L01 prints A1's fail-secure sentence. | **Flagged, words kept.** Issue lists "L01: A1's wording says fail secure; this Typical is Fail Safe ("Fail-secure lock allows free egress and no ingress."). It prints as written." The agent's `job issue` warnings say the same. Waiting on Isaiah. | `lock-checks.ts` (new), `issue-checks.ts` | `d01-issue-lock-words.png` |
| 3 | A typed Unlock on FA: Yes on a fail-secure Typical gets no warning. | **Fixed.** Issue warns ("Main Entry says Unlock on FA: Yes, but its Typical A2 has a fail-secure lock …"). Lock Type follows the door (Fail Safe), and so does H02's ACM8 landing (NC). **Made by Claude.** | `typical-gen/lock-fail.ts` (`doorLockFail`), `set-schedules/access.ts`, `panel-layout/terminals.ts` | |
| 4 | Compare strikes the Revision Log a new row moved down. | **Fixed.** Compare pairs marks by what they say (words, box size, a closed outline's shape) before it clouds or strikes, so moved marks drop out; the Drawing List with a new Attached row now shows only the new row. | `recipes/compare.ts` | |
| 5 | A turned label's selection outline is square. | **Fixed.** One turned label shows its turned outline (no corner grips: its size is the page's type size). A pick of several frames what they show, so turned labels sit inside it; the grips and smart guides read the same box. | `sheet/draw-ui.ts`, `shapes.ts` (`shownBox`), `select-ui.ts`, `desk-tools.ts` | `d03-turned-label-frame.png` |
| 6 | O01's N1 note names "SEC-N series drawings". | **Fixed.** It prints "Reference to N01 for mounting type." and follows the camera schedule pages (N01 through N03); with no N page, "the Camera Schedule". The note is stored as Schneider wrote it. A `{sheet:…}` reference in a Typical's note now resolves too. | `typical-note-refs.ts` (new), `detail-sheets.ts` | `p01-o01-n1-note.png` |
| 7 | N01 blank Description, Surface, Installation for multisensors. | **Fixed in Plot, not just the sample.** A camera with no dome or bullet in its words takes the catalog name ("Multisensor Camera"); a detail with no mount kit takes its Installation from its title (Pendant, so Ceiling). The bullets printed "Surge Protector" as Installation and a blank Surface; they now read Wall / Wall. | `set-schedules/camera.ts` | `p02-n01-multisensors.png` |
| 8 | Round cable lengths the old set's way. | **Done.** Per job: Up to the next foot (default), Up unless a tenth of a foot over, To the nearest foot. G04's page card ("Lengths") and `plot schedule rounding <job> up\|up-tenth\|nearest`. Playbook step 12 and `scripts/agent-rebuild/lengths.mjs` round instead of moving Devices: the proof's C-01-02 and C-01-03 now match by `up-tenth`. **Made by Claude.** | `pathways.ts`, `model.ts`, `shell/page-card.ts`, `agent/commands-schedule.ts`, `docs/agents/plot-for-agents.md`, SKILL.md | `d02-g04-round-lengths.png` |
| 9 | Detach landing not looked at by hand. | **Looked at: works.** Cover, Legend, Drawing List, Patching, L01 and O01 detach; undo, redo, reload, Compare and the turned-label pick behave (38 of 38 checks). | | |
| 10 | C01, O02, G05 page use. | **Note only**, as Schneider does the same. | | |

## Fresh look

- **The rebuild proof has slipped to 10 of 23 pages.** Not from this round: the same run at the round's starting commit gives the same 13 differences. The rebuild now names the IDF switch "SW-1" where the set says SW-1-02, so B01's "See G02/G03", C01, G02, G03, the Patching pages and the panel pages differ. The reading rules in `scripts/agent-rebuild/` fell behind a riser or switch-naming change. Left 1.
- **N01's Ceiling Type is blank** for every ceiling camera (the sample has none typed; Schneider prints ACT or Hard Lid). Sample data; Left 4.
- **I01, H02, G04** agree with each other after Left 3.
- Desk at 1440: Issue's Sheets list, G04's card and the turned label read cleanly; 390 wide has no sideways scroll.

## Overlaps with the other helpers

- Control sweep 2 and bug hunt 12 may both touch the rebuild playbook; this round changed step 12 only.
- The rebuild proof regression (Left 1) is likely bug hunt 12's or the riser's territory; listed here, not fixed.

## Left, ranked by how much they cost

1. **The agent rebuild proof matches 10 of 23 pages**, down from 23 when it was built (2026-10-06). The rebuild names the IDF switch SW-1, not SW-1-02. Fix the reading rules in `scripts/agent-rebuild/`. *Fixed 2026-10-07:* the switch name was a symptom. The reading rules read no Patching rows once the headers were centered (UI audit 11), and no door Wiring Detail once its header wrapped; both rules follow the page now and the proof is 23 of 23 (BUILD-PLAN slice 20).
2. **L01's fail-secure sentence for A1** waits on Isaiah: keep Schneider's words (flagged at Issue) or drop the sentence.
3. **Round 12's turned-view failure did not come back.** If it shows again, the look now says so and stops, naming the build.
4. **A note pointing at a deleted page prints "See the Legend" with no warning** (from bug hunt 12). A named page the set once had should be listed at Issue like any other missing reference.
5. **D01's Location prints the Sheet number when Plot finds no room for a Device** (from bug hunt 12). It should stay blank, or say the Sheet in words.
6. **N01's Ceiling Type is blank** for ceiling cameras in the sample.
7. **C01, O02, G05** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-13.test.ts`: L01's flag, the typed fire warning with Lock Type and the ACM8 NC, Compare by content, the turned outline and frame, O01's live note, N01's multisensor and bullet cells, the rounding (and saved in the PLT). `test/agent-cli-catalog.test.ts` names `setCableRounding`. `test/bughunt-1-left.test.ts` lets the samples carry L01's one flag on A1 (and nothing else) while Isaiah decides. Look: `scripts/audit-ui-13-look.mjs` at 1440 x 900 and 390 x 844. Gates: tsc, full vitest, `npm run test:walk`, `npm run site:build`.
