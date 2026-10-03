# Decisions audit 3: the rulings since audit 2, against what is built

Run 2026-10-03 on `claude/gallant-brahmagupta-12ilw6` at eb0b3ce, the same way as `DECISIONS-AUDIT-2.md`. Each ruling was read in the code and, where it draws, rendered and looked at. The full table is `DECISIONS-LEDGER-6.md`.

## Summary

32 rulings checked (K47 to K78): the audit 2 rulings, every 2026-10-03 line of `typicals-decisions.md`, and the rulings made in today's build reports.

| Status | Count |
|---|---|
| Built | 27 |
| Fixed in this audit (was Partly or Contradicted) | 3 |
| Partly | 2 |
| Not built | 0 |
| Contradicted (left open) | 0 |

Two built rulings (K49, K72) contradict each other where they meet, as C6 below: left open. Fix 4 is a writing-rules error message, outside the table.

## What I fixed

Each fix has a test in `test/decisions-audit-3.test.ts`.

1. **Plan bubbles counted long cable lists two ways (K67).** Bughunt 2 printed a list of four or more as its first two codes and a count ("N1,A1+2"). The Schneider fidelity work, an hour later, printed a three-code list that does not fit as "A1+2", and sized the Sheet's bubbles on the counted form. The two never met: "N1,A1+2" reads as two codes, so it was never counted again, and it set every bubble on its Sheet a size larger, the thing the fidelity fix was for. Now every long list prints one way, first code and a count ("N1+3"). `tag-bubble.ts` (`compactCableText`).
2. **The wall layout drew every AMP as a Bogen TPU60B (K58).** The AMP Block's default is V18, an NQ-A4060-G2 in a 10U wall cabinet, and the zones check counts an NQ-A4060-G2 too. The wall layout used the TPU60B whenever no Model was typed, and hung a UTI1 telephone interface beside it. G02 now draws "AMP-1-01, NQ-A4060-G2" in its 10U cabinet, keys it "Bogen, Nyquist Amplifier ... in a 10U Wall Cabinet", and adds a UTI1 only when the Model says TPU. Speakers no AMP feeds still get the legacy UTI1 and TPU60B, as bughunt 2 ruled. `gear-model/paging-feeds.ts` (`ampEquipment`). Rendered G02 before and after.
3. **Issue asked spec facts of the LENS head end (K64).** The LENS IP Block has no default Typical, so every LENS job's Issue listed LENS-1-01 seven times ("No mounting height", "No back box", ... "No panel termination"). Its cabinet prints on the wall layout, like an ACP or a switch, which the check already skips. The LENS head end and expansions are now skipped too. `spec-facts.ts`.
4. **`device add --typical N6` said "Plot did not make that change (action 2, setDeviceLinkText): Typical N6 is not in this Project".** A code in neither the job nor the library now says "There is no Typical N6 in this job or the EDC library. The job has: ... See plot library list.", as `block typical` already did. `agent/library.ts` (`libraryCopySteps`).

## Left open, with a recommendation

- **C6. The LENS check and LENS schedule disagree with the wall layout (K49, K72).** With 9 strobes and no EXP on the plan, G02 hangs EXP-1-01 beside the cabinet and lands 7 strobes on it, as the audit 2 ruling says ("as many as the power rules need, an EXP on the plan is used first"). But the LENS schedule says every strobe "Lands On LENS-1-01 (auto)", and Issue fails the set: "LENS-1-01 carries 8.3 A on its 4 A AL400ULXB2 (208%). Add a LENS expansion (EXP)". Recommendation: one source for all three. Move the expansion loop out of `lensWall` (`gear-model/lens-head.ts`) into `systems/lens-power.ts`, and have `lens-check.ts`, `set-schedules/lens.ts` and `systems/lens-riser.ts` use it. An auto expansion then turns the failure into a note ("Plot hangs EXP-1-01 beside LENS-1-01 on G02 for 7 strobes; put an EXP on the plan to place it yourself"). It touches four files and the meaning of a must-fix, so I left it for a ruling.
- **C1 wireless lock doors take ACP ports (K54).** G02's AC62 lands door 103, the C1 lock, beside the wired doors; M4's own note says the AC62 takes no wireless locks. Recommendation (CLI-E2E's too): a door whose Typical is a wireless lock lands on its gateway, and the gateway takes one reader port of an AC12 or AC42.
- **Words (K53).** "Free egress is kept" (passive) ends the fire alarm note of C1 and of the older door typicals (A5, A6 to A8, the C2 PIM door). It is Plot's own text, not Schneider's. Recommendation: "the inside lever always lets people out", in one pass with the review renders.

## Other things I saw while rendering

- **G02 draws no paging head end or master clock.** PA-1-01 (V17's 10U cabinet) and MC-1-01 sit in the MDF but are neither on the wall nor in the rack; the riser lists them. No ruling covers it.
- **Cable schedule:** strobe runs (S1) print MDF (120) as Termination Location and leave Termination blank, though G02 names LENS-1-01 or EXP-1-01.
- **Riser:** the M4 gateway's group reads "To Wireless Locks (Typ. of 1): GW-1-01"; it is the gateway, not a lock.
- **W2:** "4" Junction Box For" still ends at "For" (as lifted; audit 2 saw it).
- **The wall grew** from two to three plywood sheets in the MDF with the amplifier cabinet (21 x 20.5 in) in place of the TPU60B. That is the real size.

## Rulings that contradict each other

- **C6** above (LENS power: checker and schedule against the wall layout).
- **C7, bubble counting** (fixed, fix 1).
- **C8, the AMP's model** (fixed, fix 2): V18's ruling against bughunt 2's wall-layout TPU60B.
- **C9, phone width.** The 2026-10-02 ruling says Plot is a desktop app; AGENTS.md still asks every slice for a phone-width look. Audits 1 and 2 raised it; it stands. Recommendation: reword AGENTS.md to "desktop 1440 px; phone width must not scroll sideways".
- C1 to C3 and C5 from audit 2 are unchanged: the later ruling is built in each.

## AGENTS.md preferences and the writing rules

- App strings added since 2026-10-02 21:00 (`git diff 0c05f17..HEAD -- src`, about 300 strings) were read. They lead with the answer and speak plainly ("Click inside the plan frame", "Lock CR-1-02 is 78 ft from its nearest gateway, WAP-1-01, which reaches only 60 ft."). The one with internals in it is fix 4; the one passive phrase is K53.
- Every change here came from using the set the way an estimator would; the job was built and issued with `plot` only, on a throwaway jobs root.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 230 files passed, 3 skipped (env-gated); 2801 tests passed, 3 skipped, 0 failed. Before the fixes: 229 files, 2795 tests, 0 failed. New: `test/decisions-audit-3.test.ts` (6). `test/bughunt-2-left.test.ts` now expects "N1+3" and no UTI1 beside a Nyquist AMP.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 12.98 MB).

## How it was checked

- Read `typicals-decisions.md` lines 156 to 181, BUGHUNT-2, BUGHUNT-3, SCHNEIDER-FIDELITY, PLAN-SYMBOLS, VERKADA-AE, CLI-E2E, TYPICALS-GAPS, audit 2 and its ledger.
- The audit job: `plot job new`, `sheet add`, `sheet plan` (the test site's school plans), `closet add`, 70 `device add`, `block add` (GW, PTP), every `schedule sheets`, `front set`, `front revision`, `check`, `job issue` (35 pages). Then `closet wall --switches meraki`, `heights set "wall access point" 132`, `device range`, `riser show`, `schedule show lens`, each undone after.
- `plot typical render` of X7, C1, W2 in a second job.
