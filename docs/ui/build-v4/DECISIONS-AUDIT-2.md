# Decisions audit 2: the rulings of 2026-10-02, against what is built

Run 2026-10-02 on `claude/gallant-brahmagupta-12ilw6` at e982323, the same way as `DECISIONS-AUDIT.md`. Each ruling was read in the code and, where it draws, rendered and looked at. The full table is `DECISIONS-LEDGER-5.md`.

## Summary

46 rulings checked, plus the first audit's 10 violations.

| Status | Count |
|---|---|
| Built | 37 |
| Fixed in this audit (was Partly or Contradicted) | 4 |
| Partly | 4 |
| Not built | 0 |
| Contradicted (left open) | 0 |
| Replaced by a later ruling | 1 |

All 10 violations from the first audit are now built.

## What I fixed

Each fix has a test in `test/decisions-audit-2.test.ts`.

1. **X, V and Z detail Sheets printed "Typical to be issued" (K37, K38).** This broke the ruling "generated typicals print on the detail sheets, not a placeholder". The LENS, clock and paging library Typicals, and the door starting points A2, A3 and A5, carried their wiring but had drawing kind "none". The sheets only draw kind "generated", so every one printed the placeholder, and Issue warned about each. They are now "generated". I rendered X01, V01 and Z01 to check: the drawings print.
2. **Notes printed "1. 1." (found while rendering).** A Typical's notes that carry their own numbers were numbered again by the detail column (`detail-layout.ts`). A numbered note now keeps its own number.
3. **`plot block list` said every Block had no default Typical (K39).** The default is copied into the job on the first drop, so the list showed null for LDB, SPK, C and the rest. An agent reading it would think nothing was set. It now names the library code (LDB: X1).
4. **A backbone added by hand had no cables, and the help said "N1 fiber" (K20).** `riser backbone add` with no `--cables`, and the desk's Add backbone, made an empty backbone. Its help said "N1 fiber in a building, N2 between buildings", and `closet add` said "a fiber backbone". Both contradict the uplink ruling. An empty add now takes the rule (one CAT6 in a building, N1 between buildings), and both help lines say so.
5. **Clock checker grammar (writing rules).** "CW-1-01 take their time from one" now says "takes its time" for one clock.
6. **A load-sensitive test.** `wall-fields.test.ts` "moves to a floor rack..." builds a 300-camera school; under the one-worker run it took 5.9 s against the 5 s limit. It now has a 30 s limit. The test itself is unchanged.

## Left open, with a recommendation

- **Wall AP height per job (K2).** 10 ft is the default, but a job cannot change it: the job heights have no access point. The AP's height is its center, while the drawing dimensions its top edge, so a plain "wall access point" row would read 115.67 in. Recommendation: add the row measured to the AP's top, with a small "top of device" reference in `mounting-heights.ts`.
- **Pole cameras without the NetWay (K5).** N13 has it. N12 and Q3 (short copper runs) and S1 still use a NEMA box and outdoor CAT6. Recommendation: ask Isaiah in one line whether "poles get a NetWay" covers short copper poles too; my guess is yes for any pole that serves more than one camera.
- **PS914 drawn nowhere (K22).** The per-door choice works, but no built-in door Typical has a latch-retraction exit device. Recommendation: add a pair-door QEL typical with the PS914, from Von Duprin's booklet, when a job needs one.
- **LENS on the wall layouts (K41).** The checker follows the power rulings, but the wall layout shows a generic "LENS Controller Enclosure (size to be confirmed)" and adds a second LENS enclosure in any closet with strobes, not an EXP. Recommendation: have the gear model place the LENS IP cabinet (AL400ULXB2 set) in the main closet and an EXP where `lens-power.ts` says one is needed.

## Other things I saw while rendering

- **Riser:** S1 and U1 bundles show "Patch Cords" into the patch panel. They are strobe and speaker cable, not data. The two labels at the riser's top, "To 5th Floor (See C03...)" and "To IDF G, 1st Floor, Gym (See C04)", overlap.
- **X7:** the 12 VDC barrel cord to the fuse block stops above V4+ and does not land on it.
- **W2:** Rock Center's "4" Junction Box For" callout ends at "For" (as lifted). `plot typical render` wraps the long title into the view labels; the Sheet prints it on one line.

## Rulings that contradict each other

- **C1, lock cable words.** "Lock power supply (2026-10-02)" says the label reads "To power supply". Round 1, later the same day, says it stays "To Lock Power Supply". The later one is built. Recommendation: reword the earlier line in `typicals-decisions.md` to match.
- **C2, TD53 and the AC12.** Round 2's controller line says "each TD53 intercom door is its own controller (an AC12)". Two lines later: "a TD53 door needs no AC12". The later one is built.
- **C3, PIM cable.** Round 1 split it into G2 plus E2; round 2 made it one L1, then L6. L6 is built and G2 is gone.
- **C4, phone work.** AGENTS.md still asks for a phone-width check of every slice. Isaiah said Plot is not a phone app. Same recommendation as the first audit: keep a no-sideways-scroll check, build no phone features.
- **C5, typical notes and the writing rules.** Library notes copy Schneider's wording ("Button shall be mounted 48" AFF..."), which the fidelity rule asks for. The writing rules ask for active voice. Recommendation: printed sheet notes follow the fidelity rule; app words follow the writing rules.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 211 files passed, 3 skipped (env-gated); 2539 tests passed, 3 skipped, 0 failed. The run before the fixes had one timeout (the 300-camera wall-fields test, fix 6).
- `npm run site:build`: built.

## How it was checked

- Read the 2026-10-02 lines of `typicals-decisions.md`, `ANSWERS-ROUND-1.md`, `ANSWERS-ROUND-2.md`, `SYSTEMS-LENS-PAGING-CLOCK.md`, `VERKADA-AE.md` and the first audit.
- Throwaway jobs under the session scratchpad (`PLOT_JOBS_ROOT`), made only with `plot`: copied A9, B5, A6, A7, A5, C2, W2, X5, X7, V17, Z3 from the library and rendered each; then a 7-floor school with a Gym, issued to a 19-page PDF and looked at page by page (riser C02 and C03, wall layouts G01 to G03, detail Sheets L, O, T, V, X, Z).
- `plot check` for the LENS, paging and clock findings; `plot heights list`, `plot block list`, `plot riser show`.
