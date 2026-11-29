# Plot #626: [Tester] Plot: the read-only / Take over editing banner covers New Project in the File sheet

Original issue: https://github.com/IsaiahCalvo/Plot/issues/626
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/ in Chrome. Plot on the web needs no login.
2. Open a job in one tab (this pass: Pass272 Camden Academy).
3. Open the same job in a second tab, with DevTools device mode already at 390×844, so that tab is read-only.
4. In the second tab, tap File in the bottom bar.
5. Look at New Project, then tap it if it can be reached.

## What went wrong

The “open in another tab, read-only / Take over editing” banner sits on top of the File sheet and covers New Project (plot-390-banner-covers-newproject.webp). The report also saw the banner stay above the New Project dialog’s dimmed background. That blocks the control.

This is not a duplicate of #542 (closed not planned: sheet cut off / empty space at phone width). #542 was about layout of the sheet. This is a control being covered.

Plot Nightly, live branch `claude/gallant-brahmagupta-12ilw6`, SHA `a3e9f3d`. Pass 273. Found by: Grok. Screenshots described, not uploaded (plot-390-banner-covers-newproject.webp).

## What it should do

New Project stays visible and tappable in the File sheet, and if the New Project dialog opens, the read-only banner does not sit on top of the dialog or its dimmed background.

## Files

- `plot-390-banner-covers-newproject.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
