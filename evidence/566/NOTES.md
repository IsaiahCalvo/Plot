# Plot #566: [Tester] Plot: the Moved-page toast is cut off

Original issue: https://github.com/IsaiahCalvo/Plot/issues/566
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… named Pass27 Page QA (or reopen that job).
3. Add a Floor plans page, rename it Quokka Mezzanine, and (optionally) Duplicate it.
4. In the Pages list, drag a page to a new place in the Floor plans list.
5. Read the toast that appears.

## What went wrong

The toast is cut off with an ellipsis. It reads: “Moved Quokka Mezzanine. Pages keep their numbers, so …” with a Renumber button. The same cutoff appeared after moving the duplicate (“Moved Quokka Mezzanine Copy. Pages keep their numbers, so …”). The rest of the sentence is not available without pressing Renumber.

## What it should do

The toast’s full sentence is visible, including what “Pages keep their numbers” means and what Renumber will do.

## Files

- `drag-reorder-1.webp`
- `drag-reorder-2.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
