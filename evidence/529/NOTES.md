# Plot #529: Survey→Plot move suggestions ignore field moves between 1 PDF pt and 0.05 in

Original issue: https://github.com/IsaiahCalvo/Plot/issues/529
State when backfilled: open

## What went wrong

- Survey `src/suite/jobReturn.js` lines 29–30: `MOVE_PT = 1` (page point). `spotNow` writes a new `position` when the marker's centre moves more than 1 pt.
- Plot `src/document/field-changes.ts` lines 47–48 and `moveOf` (around 190–201): `SAME_SPOT_IN = 0.05` (inches on the printed Arch D sheet). Moves under that are not suggested.
- Fixture: 0.5 pt is not a Survey move; 2 pt is a Survey move but 2/72 in is below 0.05 in; 4 pt (~0.055 in) clears both.

## Related closed PRs (implementation, not duplicates)

- https://github.com/IsaiahCalvo/Plot/pull/477 (KAL-619: field changes from Survey come back as suggestions)
- https://github.com/IsaiahCalvo/Plot/pull/467 (Export for Survey, `.kvjob`, KAL-617)
- https://github.com/IsaiahCalvo/Survey/pull/1539 (KAL-758: send field changes back to Plot)

## Sibling Suite QA issues

Linked after filing.

## What it should do

Both moves appear as Move suggestions, or both apps use one shared threshold so a move Survey writes is one Plot will propose.

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
