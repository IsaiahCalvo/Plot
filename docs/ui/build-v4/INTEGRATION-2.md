# Plot v4 integration, wave 2: five branches into one

Built 2026-10-02 from `claude/gallant-brahmagupta-12ilw6` at 9cbf33c.
Merged with `--no-ff` in this order, no rebase, no force:

1. `plot-v4b/front-of-set` (clean)
2. `plot-v4b/risers` (clean)
3. `plot-v4b/closets` (one conflict)
4. `plot-v4b/schedules` (clean)
5. `plot-v4b/floor-plans` (two conflicts)

Not merged:

- `plot-v4b/decisions-fixes`: no such branch on origin.
- `plot-v4b/agent-native`: its session is still running.

## Conflicts and how they were resolved

- **`src/document/pdf-write.ts`** (closets vs the target). The target prints
  en and em dashes as WinAnsi `\226` and `\227` ("Bulletin 8 – 04/24/2025"
  keeps its dash). Closets turned both into "-" and added the minus sign
  (12V− (AUX)) as "-". Kept both: real dashes stay, the minus sign becomes "-",
  since WinAnsi has no minus.
- **`src/document/issue-checks.ts`** (floor-plans vs front-of-set). Both added
  Issue warnings: front-of-set's `listShort` (Drawing List out of room),
  floor-plans' `sameSpot` and `matchOverNotes`. Kept all three, each with its
  own text.
- **`src/document/model.ts`** imports (floor-plans vs risers). Risers added
  `withHomeRunCloset`, floor-plans added `carryPathwaysOn` and
  `followMovedDevices`. Kept all of them.

## Failures found after merging, and the fixes

- `test/set-schedules.test.ts`, two tests. Schedules expected the old supply
  tag `LPS1-ACP-1-01` and the inputs `IN DC` / `IN REX`. Closets renamed lock
  supplies by Schneider's Columbia J01 rule (`LPS1-1-01`) and lands Mercury
  door contact and REX on `IN1` / `IN2` per door, as the maker prints them
  (closets REPORT-2, "Makers' numbers and terminal names"). Closets owns
  those names, so the schedules test now expects them. A stale comment in
  `panel-layout/budget.ts` was fixed too.

## Test results (after merging and the rulings)

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 162 files passed,
  3 skipped (env-gated preview suites, skipped on the base too); 2136 tests
  passed, 3 skipped, 0 failed.
- `npm run test:walk`: 97 steps, 0 failures (desktop and phone).
- `npm run test:audit`: every step OK.
- Wave-2 walks, each on a throwaway jobs root in the scratch folder:
  front-of-set 19 of 19, risers 16 of 16, schedules 13 of 13,
  floor-plans round 2 12 of 12, wall fields 14 of 14.

## Rulings applied (Isaiah, 2026-10-02, end of `docs/spec/v2/typicals-decisions.md`)

- **Lock power supply not drawn on door typicals.** Checked every door preset
  and scene: none draws a lock power supply or an access control panel box.
  The lock cable ends in its label. No change needed.
- **Maglocks on the header.** The library maglock already sits on the frame
  head. B4 keeps SE-011's latch-jamb maglock at 42", as a Schneider copy
  (fidelity rule). No change needed.
- **Banana cable.** The L and LW composite rows now read Prysmian, CAROL
  4ERS1S, riser, with 4EPL1S plenum as the alternative, in
  `src/document/cable-types.ts` and `docs/spec/v2/cable-codes.md`.
- **Pole cameras.** N13 (fiber pole) drew a generic media converter plus its
  own supply on F1. It now draws an Altronix NetWaySP4BTWPX outdoor PoE
  switch on the PMK2 pole kit. The NetWay has its own supply, so the separate
  supply and F1 are gone. The circuit checker test that used N13's old F1
  keeps that case as a local fixture. Review picture and manifest redrawn.
- **Wall access points at 10 ft.** W2 and W4 mount the AP at 10 ft. K2A's
  height dimension now reads the AP's mount, so it prints 10'-0" and follows
  a per-job change. The W2 and W4 review pictures were not redrawn (they need
  Schneider's PDFs); the manifest text was updated.

Questions from the merged reports: `QUESTIONS-WAVE-2.md`.
