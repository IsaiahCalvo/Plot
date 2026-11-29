# Plot #560: [Tester] Plot: Wing is lost on Walkthru import

Original issue: https://github.com/IsaiahCalvo/Plot/issues/560
State when backfilled: open

## Steps taken

1. Sign in to Walkthru Nightly and make a new walk (here: Pass14 South Amboy Chain, made-up).
2. Set the page Building, Wing, and Floor to Zephyr Hall, North, and Level 1. Place a few Category nodes and use Share > Send to Plot (.kvjob).
3. Sign in to Plot Nightly (plot-taupe-eight.vercel.app). In a new job (here: Systems Fake Video and Access QA), use Menu > Import a walk and import that file.
4. Open the new sheet and check Your Page, and look for Wing on the sheet and on the imported devices.

## What went wrong

After import, sheet B02 shows Building Zephyr Hall and Floor 1. Wing North does not appear anywhere — Your Page has Name, Floor, and Building, but no Wing field (chain-plot-b02-after-import.png). Floor becoming 1 instead of the words Level 1 is already tracked in #530. This issue is only the missing Wing.

Plot Nightly `5871e4de` (deployed 3:49 AM ET Nov 25). A Nov 24 comment on #530 said wing West survived a CLI import; this web import did not show Wing.

## What it should do

Building, Wing, and Floor from the walk stay on the Plot sheet (or Plot shows Wing somewhere). The .kvjob carries building "Zephyr Hall", wing "North", and floor "Level 1" on the page and on every item.

## Files

- `chain-plot-b02-after-import.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
