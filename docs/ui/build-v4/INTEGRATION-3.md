# Plot v4 integration, wave 2b: decisions-fixes and agent-native

Built 2026-10-02 from `claude/gallant-brahmagupta-12ilw6` at aa5bb74.
Merged with `--no-ff` in this order, no rebase, no force:

1. `plot-v4b/decisions-fixes` at e7d3ee9 (three conflicts)
2. `plot-v4b/agent-native` at c811ed0 (five conflicts, one ruling applied)

## Conflicts and how they were resolved

decisions-fixes:

- **`src/agent/commands-typical.ts`**: decisions-fixes passes the job to
  `specOf` so job mounting heights reach the checker; the target added quiet
  `sameSpot` notes to `typical check`. Kept both.
- **`src/document/model.ts`** imports: the target's pathway and home-run
  closet imports plus decisions-fixes' enlarged plan imports.
- **`src/main.ts`** print import: the target's `issuedPdfName` (file named
  after the PLT and revision) plus decisions-fixes' `sheetCountOnPaper`. The
  issue save posts both the target's file name and decisions-fixes' paper.

agent-native:

- **`src/agent/actions-catalog.ts`**: took agent-native's catalog, which
  follows the `PlotAction` union through every file under `src/document`, in
  place of the target's hand list of files. It finds the wave-2 and
  mounting-height actions by itself.
- **`src/agent/changes.ts`**, **`src/agent/commands.ts`**: unions. Mounting
  heights (decisions-fixes) plus agent-native's closet, riser, pathway,
  schedule, front, panel and block commands and change lines.
- **`src/agent/commands-typical.ts`**: agent-native's `wordsFromWiring` plus
  decisions-fixes' job-heights `specOf`; imports unioned.
- **`src/document/typical-gen-input.ts`** imports: `typicalHeading` plus
  `withJobHeights`.

## Ruling applied over a branch

- **Door typicals never draw the lock power supply** (end of
  `docs/spec/v2/typicals-decisions.md`). agent-native drew a supply box at
  the top of L4 when a door spec held a supply part. Now a door typical's L4
  always ends in its words, "To Lock Power Supply", with the landings beside
  them unless the notes list them. A supply part on a door spec stays off the
  drawing, the elevation and the key list. The box code stays for non-door
  typicals. `test/lock-power-supply.test.ts` tests the ruling; the
  plot-new-system skill's step 4 says not to add the supply on doors.
- The other rulings held through both merges: CAROL 4ERS1S banana cable,
  N13 on the NetWaySP4BTWPX, wall APs at 10 ft, label "To Lock Power Supply".

## Failures found after merging, and the fixes

- `test/agent-cli-catalog.test.ts` (tsc): seven actions from wave 2 and
  decisions-fixes were missing from its list (`addListSheet`,
  `addSystemDiagram`, `enlargedPlan`, `moveRiserLabel`, `resetRiserLabels`,
  `setMountingHeight`, `resetMountingHeight`). Added; the three wave-2 ones
  are reached through `plot act`.
- agent-native's CLI tests (`agent-cli-kit.ts`) assumed `job new` makes an
  empty job. decisions-fixes makes A01 to A03 and B01, so the kit drops the
  front Sheets and sets B01 to floor 1. That fixed the closets, riser,
  schedules and front tests.
- `agent-cli-front`: the camera now takes its default N1, so detail Sheet
  O01 is in revision 0. `agent-cli-snags`: the card reader's default
  typical can add L01 at `device add`, before `device set`.
- `title-block-job-number`: the cover prints "Project Number", the wording
  front-of-set took from Schneider's covers; the test now expects that.
- Three browser suites (`viewport-mode`, `title-block-pixels`,
  `notes-typing`) run now that agent-native finds Chromium. They start vite
  from `node_modules/vite`, which a worktree lacks; a local symlink to the
  main checkout's vite fixed it. No code change.

## Test results (after both merges and the ruling)

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 189 files passed,
  3 skipped (env-gated preview suites); 2295 tests passed, 3 skipped, 0 failed.
  One earlier run failed 11 files with "no space left on device" while other
  helpers filled the disk; the same files pass once space came back.
- `npm run test:walk`: 97 steps, 0 failures (desktop and phone).
- `npm run test:audit`: every step OK.

## Catch-up merge before the push

The target moved on while this ran (round-1 answers, `ANSWERS-ROUND-1.md`),
so it was merged back in. Conflicts: `typicals-decisions.md` (both answer
lists kept), the plot-new-system skill's step 0 (agent-native's
no-shell-variables steps with the target's rule that bundles live in the
repo's `vendor-art/`), and `src/demo/demo-api.ts` (the issue preview reuses
the desk's bytes, and a fresh render honors the paper). Test follow-ups:
the catalog lists `setSheetOwnSite`; the riser test expects the new A1
(CAT6) uplink default; the own-site test looks at the B Sheets only, since
`job new` now makes A01 to A03 too.

After the catch-up: `tsc` clean; vitest 2301 passed, 3 skipped, 0 failed
(189 files, 3 skipped).

Questions from the two reports: `QUESTIONS-WAVE-2.md`, under "Wave 2b".
