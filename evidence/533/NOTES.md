# Plot #533: Walkthru→Plot import places 0 of 9 Category nodes: singular categoryName (Camera) does not match Plot Blocks (Cameras)

Original issue: https://github.com/IsaiahCalvo/Plot/issues/533
State when backfilled: open

## What went wrong

**0 of 9 items imported. 0 Devices written.** All 9 landed in `notInJob` (5 Camera, 3 Door, 1 Intercom). Plot's default stencil categories are **Cameras / Doors / Intercoms** (plural). `blockForItem` (`src/document/field-changes.ts`) matches `library.categoryName` with exact equality to `category.name`, so `Camera` ≠ `Cameras`.

Even after a plural name fix, Camera and Door would still need a Block pick or a `typeName`: those Categories have many Blocks, and Walkthru sends no type. Intercom has one Block (`IC`) and would auto-pick once the name matched.

Re-import: sheets correctly `already: true` (no duplicate pages), but **alreadyHere is 0 (not 9)** because no Device ever took a `suiteId`. The 9 items are listed in `notInJob` again. That alreadyHere figure is a consequence of the first miss, not a second bug.

Positions were never applied. Tags and suite ids exist only in the walk file.

## Evidence

- Walkthru writer: `apps/web/src/lib/suite/walk-package.ts` — items with a Category get `library: { categoryName }`; plain nodes are left out (documented).
- Plot matcher: `src/document/walk-import.ts` uses `blockForItem`; comment cites SUITE-RULES exact names. `blockForItem` in `src/document/field-changes.ts` (live SHA `66e7c43`).
- Live CLI log: dry-run and real import both `devices: 0`, `notInJob` as above. Job after import: 9 sheets, 0 devices, 0 placed.
- This is not a blank category field. `library.categoryName` was set on all 9 items.

Related: Walkthu writer of the file; Survey #1596 for the documented limits (plain nodes, empty media/annotations).

## What it should do

The 9 Category nodes become Devices (or the import stops and asks which Block to use). A second import reports **9 alreadyHere** and adds no copies. SUITE-RULES: matching is "library id first, else an exact name the user confirms" — never a guess. Walkthru's Category word is **Camera** (SUITE-RULES glossary: "A kind of thing (Camera)").

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
