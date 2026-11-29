# Plot #578: [Tester] Plot: walk import skips a Duplicate-page node as already here in an empty job

Original issue: https://github.com/IsaiahCalvo/Plot/issues/578
State when backfilled: open

## Steps taken

1. Sign in to Walkthru Nightly (https://walkthu-nightly.vercel.app). Open a walk that already has a Category node on page 1 (here: Pass77 Page QA, Numbat Door). In the Pages rail, open page 1's “…” menu and choose Duplicate page, so the walk has the original page and a copy that also has that node.
2. Use Share or export > Send to Plot (.kvjob) and save the file.
3. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
4. Menu > New Project…, create a brand-new empty job (here: Pass81 Quokka From Walkthru).
5. Menu > Import a walk (.kvjob)… and choose that file. Read the review, then Import. Reload and check which sheets have a Numbat Door.

## What went wrong

The review said “Adds 3 plan Sheets and 1 device” and “Already here 1: 1 device is in this job already, so it is skipped” even though the job had only the empty auto-added B01 page and no devices (import-review.png). After Import, B02 (pass53-plan, page 1, rotated portrait) had Building Pass80 Hall and Floor 1 but Blocks None yet. The single Numbat Door landed on B03 (the duplicated page), which has no Building / Wing / Floor from the walk. That result was still there after a reload (after-reload.png, after-reload-b03.png).

The walk file is the cause: Walkthru's Duplicate page copies the node with a new nativeId but the same suiteId. I unzipped Pass77 Page QA.kvjob. Both items are tagged Numbat Door and share suiteId 20b8e348-935e-4385-a408-0eb10d897777. The P02 copy (nativeId 7903aa0e-…) has no place fields and is listed first; the P01 original (nativeId e04f6743-…) has building Pass80 Hall, wing East, and floor 1 and is listed second. Plot then treats the second as already here and keeps the copy. The misleading “Already here” wording on an empty job is the same collision, not a separate bug.

This is not Walkthu #403 (the Home thumbnail staying landscape after a rotate). Duplicate page copying the node itself is intended (Pass 77). This is also not #533 (Category name mismatch) or #560 (Wing missing on Your Page).

Plot live 0fb9e773, Nightly on. Walkthru Nightly e57044c (the app shows no build number). Tested Nov 26 2026, about 1:34 AM ET (America/New_York).

## What it should do

The two nodes come in as two devices, one on each imported page, or the copy is given its own suite id so Plot does not treat them as the same device. The review on a brand-new empty job should not say a device is already in the job. The page-1 node that carries Building / Wing / Floor should not be dropped.

## Files

- `import-review.png`
- `import-review-2.png`
- `import-review-3.png`
- `import-review-4.png`
- `after-reload.png`
- `after-reload-2.png`
- `after-reload-3.png`
- `after-reload-4.png`
- `after-reload-b03.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
