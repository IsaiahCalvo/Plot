# Plot #625: [Tester] Plot: at phone width the File sheet has no way to export or download the job file

Original issue: https://github.com/IsaiahCalvo/Plot/issues/625
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/ in Chrome. Plot on the web needs no login.
2. Set DevTools device mode to 390×844, then open a job (this pass: Pass273 Alpine Learning).
3. Tap File in the bottom bar.
4. Look for a way to export or download the job file (.kvjob) so it can be handed to Survey.

## What went wrong

The File sheet offered Issue a PDF, Save now (saves the job file to the jobs folder only; it does not download a file), Add a Page, Rename, History, Annotations, New Project, Open another job, and About. There is no export or download of the .kvjob. Pass 273 could not run the Plot-to-Survey import at 390 because of this (plot-390-file-sheet-no-export.webp).

This is not a duplicate of #542 (closed not planned: at phone width the sheet is cut off). #542 was about layout. This is a missing hand-off control: without an export, the job cannot be sent to Survey at this width.

Plot Nightly, live branch `claude/gallant-brahmagupta-12ilw6`, SHA `a3e9f3d`. Pass 273. Found by: Grok. Screenshots described, not uploaded (plot-390-file-sheet-no-export.webp).

## What it should do

A way to export or download the .kvjob from the File sheet at this width, so a phone-width session can hand the job to Survey.

## Files

- `plot-390-file-sheet-no-export.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
