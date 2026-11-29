# Plot #598: [Tester] Plot: walk import silently adds discipline Sheets the review does not mention

Original issue: https://github.com/IsaiahCalvo/Plot/issues/598
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Open a job that already has a walk imported (here: Pass149 From Walkthru, with B02 east-first-floor, Camera and Door already here, and G01 / O01 from the first import).
3. In Walkthru, add one new Node (here: Intercom as Node 3 on Pass149 South Amboy QA) and Send to Plot (.kvjob).
4. In Plot, Menu → Import a walk (.kvjob)…. Read the review, then Import. Reload with F5.

## What went wrong

On live Plot `0fb9e773` (`0fb9e77339d67ac03e211ff7c1b84d728fbbaf32`, branch claude/gallant-brahmagupta-12ilw6), the review said “Adds 0 plan Sheets and 1 device… P01 is already B02… Already here 2.” After Import, the Intercom was on B02 as expected, and two new tabs appeared: C01 and L01. F5 left them there. The same pattern happened on the first import in Pass 149: the review said the walk would add 1 plan Sheet (B02), and the job also gained G01 and O01, which the review did not mention.

The review wording in `src/sheet/walk-review.ts` counts only walk plan Sheets (`plan.pages.filter((page) => page.isNew)`). `planWalkImport` in `src/document/walk-import.ts` emits `createSheet` for those pages, plus `placeUnderlay`, `dropDevice`, and `setSuiteFields`. It does not list the Sheets that appear when those `dropDevice` steps run. A dropped Block brings in EDC’s default Typical (`src/document/block-defaults.ts`: Camera `block-c` → `lib-camera-n1` → Camera Details in Section O; Intercom `block-ic` → `lib-door-a9` → Door Details in Section L). `withDetailSheets` (`src/document/detail-sheets.ts`) and `withWallFieldSheets` (`src/document/wall-fields/sheets.ts`, Section G: Wall Layouts / Enclosure Schedule / G schedules) then add those discipline Sheets. The review never mentions them, so “Adds 0 plan Sheets” is incomplete.

Creating the detail and wall-field Sheets when a Device with a Typical is placed is how the set lays itself out. The bug is that a walk import does the same work silently: the review does not say C01, L01, G01, or O01 will be added, and “Adds 0 plan Sheets” is easy to read as “no new pages.”

Evidence (Pass 149 and Pass 150, no secrets): `plot-import-dialog.webp` shows “Adds 0 plan Sheets” with tabs A/B/G/O; `plot-imported.webp` and `plot-reloaded.webp` show C01 and L01 added. Pass 149’s first import of this walk added G01 and O01 the same way.

## What it should do

The review lists every Sheet the import will add. If it says “Adds 0 plan Sheets and 1 device,” the tab strip stays as it was, and only the new device appears on the existing plan Sheet.

## Files

- `plot-import-dialog.webp`
- `plot-import-dialog-2.webp`
- `plot-import-dialog-3.webp`
- `plot-import-dialog-4.webp`
- `plot-imported.webp`
- `plot-imported-2.webp`
- `plot-imported-3.webp`
- `plot-imported-4.webp`
- `plot-reloaded.webp`
- `plot-reloaded-2.webp`
- `plot-reloaded-3.webp`
- `plot-reloaded-4.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
