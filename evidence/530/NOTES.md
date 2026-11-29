# Plot #530: Walkthru→Plot coerces unparsed floor labels to floor 1

Original issue: https://github.com/IsaiahCalvo/Plot/issues/530
State when backfilled: open

## What went wrong

`parseFloor` returns null for those strings. `planWalkImport` creates the Sheet as floor 1 and adds a note that the page “says floor …, which Plot can’t read, so its Sheet is floor 1.”

Accepted vocabulary (for contrast): `2`, `P1`, `LL`, `G`, `M1`, `R` and close variants parse correctly.

## Evidence

- Plot `src/document/floor-label.ts` — `parseFloor`
- Plot `src/document/walk-import.ts` around lines 172–177

## Related closed PRs (implementation, not duplicates)

- https://github.com/IsaiahCalvo/Plot/pull/495 (KAL-616: bring a walk from Walkthru into a Plot job)
- https://github.com/IsaiahCalvo/Walkthu/pull/303 (KAL-616: send a walk to Plot as a `.kvjob`)

## Sibling Suite QA issues

Linked after filing.

## What it should do

The Sheet keeps the words the walk used, or the import stops and asks, rather than silently becoming floor 1.

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
