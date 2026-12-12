# Decisions audit: what Isaiah agreed, against what is built

Run 2026-10-02 on `claude/gallant-brahmagupta-12ilw6` at ce87eed (the v4 integration), plus the six open branches `origin/plot-v4b/*`. No code was changed.

## Summary

155 decisions checked. Each one was read in the code or rendered, not taken from a report.

| Status | Count |
|---|---|
| Built and matches | 123 |
| Built but differs | 10 |
| Being built now (v4b branches, KAL-498) | 7 |
| Not built | 7 |
| Replaced by a later decision (and the later one is built) | 5 |
| Open, waiting on Isaiah's answer | 3 |

Tests: `tsc` clean; `vitest` 2072 passed, 2 skipped (opt-in preview writers), 0 failed. On each v4b branch `tsc` is clean and its new tests pass. v4b/closets and v4b/agent-native each had a test fail once when five suites ran at the same time, then passed alone, so treat them as load-sensitive.

## Violations: built but differs, most important first

1. **Blocks have no default Typical (T5).** Decision: a dropped dome gives N1 and A1 with no typing. Every Block in a new job is blank, even after copying N1 from the library, so every new Device starts with no Typical and no cable. Proof: `plot job new`, `typical new --from-library N1`, `device add --block C` gives typical null, cable null.
2. **An agent's new job has no front Sheets (A1).** Decision: every new Project starts with A01 to A03. The desk adds them (`main.ts:4447`). `plot job new` makes a job with 0 Sheets, and no v4b branch fixes it. This also breaks "agent-native": an agent's job differs from Isaiah's.
3. **CD63 has its own stencil again, with the vertical lines (P4).** Isaiah: CD43 to CD63-E share one stencil, and he is not a fan of the 63's vertical lines. Stencil fix round 3 (`cd73166`) split `verkada/dome-cd63` back out "with the lens bracket's vertical lines". `docs/ui/build-v3/stencils/VERIFY.md` still claims one drawing covers all six.
4. **Job number is not on the title block (A7).** Decision 7: typed once, prints on the cover and the title block. Only the cover prints it, on HEAD and on v4b/front-of-set. See conflict C2.
5. **Mounting-height moves are invisible (T15).** The generator moves parts to stay ADA-legal and lists what it moved, but nothing in the app shows it, because a job cannot change a height (T14, not built).
6. **No half-size print (R11).** Decision: Arch D full size, 11x17 half size, one size per set. Only Arch D exists; no branch adds 11x17.
7. **Galaxy D2's D1 cable draws 2 conductors (W9).** Rule (2026-10-02): each cable draws every conductor its code has. D1 is 18/4. G5 got its White/Green spare; D2 did not (`door-galaxy-d2.ts:105`).
8. **A5 has no DS160 DIP note (W8).** Rule: one DIP line on every DS160 typical. B4, G1, A6, A9 and B5 have it. A5 and library A5 use the same class of REX motion sensor and print none.
9. **File errors break the writing rules (U1).** About 100 messages read like "PLT Sheet Layer state is invalid". They show to the user as the damaged-file tip in the Open list (`chrome-ui.ts:226-235`).
10. **Verkada panels get a termination table (G15).** Panel-layouts question 5 recommended skipping it for Verkada; `defaults.md` turned it on without Isaiah's word. Low impact, but it changes a standing recommendation.

## Not built, and nobody is building it

- **Typical floors (T9).** One plan for a group of floors, YY in tags. Needs its own grilling round, which never happened.
- **Job-level mounting heights (T14).** Change one height on a job and every typical redraws. Engine is ready; no setting, UI or CLI.
- **Riser starter sheet for the system diagram (R9).** Decision 9: Plot ships a starter sheet he arranges by hand.
- **Enlarged closet plans (G14).** A second Viewport at 1/2" = 1'-0" on the architect plan. A Sheet has one Viewport today.
- **Half-size 11x17 print (R11, listed above as a violation).**
- **Visio stencil grilling, KAL-496 (P9).** The vendor import was built without it. See conflict C3.
- **Deferred by its own doc:** plan-level circuits across sheets, power budgets, signal direction, mains (X5).
- **Waiting on Isaiah:** his real-job test of v1, KAL-495 (M4).

## Being built now

- v4b/front-of-set: status word in every strip, site and Systems typed once, PDF named by revision, cloud on the newest Drawing List column (A6, A10, A13, A14).
- v4b/risers: Patching Schedule grouped by closet, draggable riser labels, home-run closet from the job (R2, R10, S7).
- v4b/closets: one gear model so Sections G and H pick the same controllers (G13).
- v4b/schedules: closets and pathway lengths in the schedules (S2).
- v4b/floor-plans: print polish for bubbles, notes, match lines (S5).
- v4b/agent-native: new-system proof runs (N2). KAL-498 Rayon redesign (D1).

## Replaced decisions (the later one wins, and is built)

| Earlier | Later | Built |
|---|---|---|
| SE-011's two-conductor REX and four-conductor L4 | Isaiah's door cabling rules, chat 2026-10-01 | W1, W3 |
| COMPARE.md's A1 differences: 36 x 84 door, lock at 38", 2" frame | A1 reproduces SE-011 exactly (rulings) | F6 |
| AV typicals S1 to S10 | AV family V (rulings) | T27 |
| "Galaxy reader is 8-pin Wiegand on four conductors" flag | HID reader wired OSDP, cable L1 (Isaiah, 2026-10-02) | F9 |
| Picture typicals for v1 (typicals question 3) | Generated typicals, interim crops allowed | T3, T12 |

## Conflicts Isaiah must settle

- **C1, phone work.** AGENTS.md says to prove every slice at phone width. On 2026-10-01 Isaiah said he won't use Plot on a phone. v4b/floor-plans still adds phone features ("Placing on a phone: the bar says Tap"). Recommendation: keep a phone-width check that nothing breaks, and stop building phone features.
- **C2, job number on the title block.** CONTEXT.md lists "job number" under _Avoid_ for the title block. Front-of-set decision 7, a week later, says it prints there. Recommendation: the later decision wins; add the field and update CONTEXT.md.
- **C3, KAL-496.** The Visio stencil grilling was never held, but stencil import shipped. Recommendation: close KAL-496 as done by the import, or hold one short round on what the import gets wrong.
- **C4, CD63 stencil.** An auditor split it out to match Verkada's drawing; Isaiah asked for one shared stencil. Recommendation: Isaiah's word wins; merge CD63 back into `dome-cd43`.

## The full ledger

- `DECISIONS-LEDGER-1.md`: typicals rounds, fidelity rule, audit rulings.
- `DECISIONS-LEDGER-2.md`: door cabling rules, cable codes, circuit tracing, typical-gen question lists.
- `DECISIONS-LEDGER-3.md`: front of the set, risers, wall fields, panel layouts, schedules, linking, floor plans.
- `DECISIONS-LEDGER-4.md`: stencils, writing rules, desk and UX, agent-native, view cones, process, Linear.

## How it was checked

- Isaiah's 53 messages pulled from the session transcript with python (user role only) and read in full.
- Every built-in wiring walked by a probe (`builtinWirings()`, 453 cables) for conductor counts, codes and home words; 141 built-in typicals rendered to SVG and searched for DIP notes, "Spare", captions, spelling and rasters.
- A throwaway job made with the `plot` CLI under the session scratchpad (`PLOT_JOBS_ROOT`), never the OneDrive root.
- Each v4b branch checked out in a scratch worktree for `tsc` and its new tests.
- Linear read through the connector: KAL-494's five children and their comments.
