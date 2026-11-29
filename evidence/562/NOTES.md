# Plot #562: [Tester] Plot: walk floors Basement and Cellar both import as P1

Original issue: https://github.com/IsaiahCalvo/Plot/issues/562
State when backfilled: open

## Steps taken

1. Sign in to Walkthru Nightly (https://walkthu-nightly.vercel.app) with the Grok tester login (`outside-tester-grok@example.com`).
2. Make a new made-up walk (here: Pass20 Floors) with 3 pages, Building Quillon Annex, and page floors First Floor, Basement, and Cellar.
3. Share > Send to Plot (.kvjob). The walk package has `floor: "First Floor"` on P01, `floor: "Basement"` on P02, and `floor: "Cellar"` on P03, all with `building: "Quillon Annex"`.
4. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
5. Menu > New Project… (here: Pass20 Floors), then Menu > Import a walk (.kvjob) and pick that file.
6. Open the new sheets B03 and B04 and check Your Page Floor.

## What went wrong

After import, B03 (walk floor Basement) and B04 (walk floor Cellar) both show Floor P1. Building Quillon Annex carries over on both sheets. The review said “P02 becomes B03, Pass20 Floors, page 2” and “P03 becomes B04, Pass20 Floors, page 3.”

This is a separate problem from #530 (walk floor words dropped from the Sheet name / First Floor becoming a bare 1). After PR #559, Basement and Cellar are no longer coerced to floor 1; they both land on the same P1.

Plot live `0fb9e773` (PR #559), Walkthru Nightly `e57044c`. About 5:35–5:36 PM ET (America/New_York), Nov 25 2026.

## What it should do

Basement and Cellar from the walk import as distinct floors (or Plot keeps the different words, or it stops and asks), not as the same Plot floor.

## Files

- `s2-plot-b03.png`
- `s2-plot-b04.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
