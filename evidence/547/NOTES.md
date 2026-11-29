# Plot #547: [Tester] Plot: Import field changes says the job already matches when all items are left out

Original issue: https://github.com/IsaiahCalvo/Plot/issues/547
State when backfilled: closed

## Steps taken

1. Open Plot web with Nightly already on.
2. Open the Menu, choose New Project…, and create a new job. Do not import the walk first. This job has none of the walk's pages.
3. Import field changes from the Survey send-back .kvjob for South Amboy QA (3 items; one retagged to C-1-01-QAEDIT).

## What went wrong

Plot said "Nothing to change: the job already matches the field." and also showed "Left out 3" with "IC-1-01 is on no page of this job, so it is left out." and the same line for C-1-01-QAEDIT and D-1-01.

Related: https://github.com/IsaiahCalvo/Plot/issues/534 has the same contradictory copy when Walkthru page ids do not resolve to already-imported Plot sheets. This report is the empty-job case, where leaving the items out is expected and the "already matches" line is not.

## What it should do

A message that the changes could not be applied, or that the walk should be imported first.

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
