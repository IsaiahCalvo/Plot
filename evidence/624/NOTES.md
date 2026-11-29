# Plot #624: [Tester] Plot: a Walkthru FreeText mark is missing on a placed floor plan, while ink marks show

Original issue: https://github.com/IsaiahCalvo/Plot/issues/624
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1. Plot on the web needs no login.
2. Make a new job (this pass: Pass272 Camden Academy).
3. Place a floor plan from a local made-up PDF that was exported from Walkthru /try and that contains both ink marks and a FreeText mark (this pass: Pass272 Camden Academy plan.pdf: 4 Ink annotations and 1 FreeText “Pass272 Camd”, confirmed in the file).
4. Look at the placed plan on B01, then reload and look again.

## What went wrong

The four ink marks (pen, rectangle, ellipse, arrow) showed on the placed plan. The FreeText mark “Pass272 Camd” did not, either after Place or after a reload (plot-import-4marks.webp, plot-after-reload.webp). The source PDF still has that /FreeText Contents (Pass272 Camd).

This is not the guide’s known non-issue that a Walkthru .kvjob leaves `annotations` empty on purpose (tracked in Survey #1596). This was a Walkthru-exported PDF placed as a Plot floor plan, and Plot already drew the Ink annotations from that same file.

Plot Nightly, live branch `claude/gallant-brahmagupta-12ilw6`, SHA `a3e9f3d`. Pass 272. Found by: Grok. Screenshots described, not uploaded (plot-import-4marks.webp, plot-after-reload.webp).

## What it should do

Every annotation in the Walkthru PDF appears on the placed floor plan, including the FreeText mark, the same way the ink marks do.

## Files

- `plot-import-4marks.webp`
- `plot-after-reload.webp`
- `plot-after-reload-2.webp`
- `plot-after-reload-3.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
