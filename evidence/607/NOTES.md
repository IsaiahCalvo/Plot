# Plot #607: [Tester] Plot: setting a Typical silently adds a schedule Sheet the toast does not mention

Original issue: https://github.com/IsaiahCalvo/Plot/issues/607
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Open a job that already has a Camera and a Door on a scaled plan, and that already has Door Details (L01) and Camera Details (O01), but no Camera Schedule tab (this pass used Pass149 From Walkthru, B02, after Walkthru imports).
3. Use Next “Pick a Typical for the door,” pick the Door, and set an existing Door Typical (this pass used A1 Door, Card Reader Door, Electrified Mortise Lock).
4. Read the toast and the tab strip, then reload with F5.

## What went wrong

On live Plot `0fb9e773` (`0fb9e77339d67ac03e211ff7c1b84d728fbbaf32`, branch claude/gallant-brahmagupta-12ilw6), the toast said only “A1 added to this job and set.” Detail correctly showed “A1 on L01,” Cable filled to L, and Show on went from 3 to 5 places (Cable on G01 rows 2 to 5, Access on G01 row 1). A new **N01** tab also appeared (tabs: A01–A03, B01–B03, C01, D01, G01, L01, N01, O01). No toast mentioned N01. F5 kept it. Next moved on to “Pick a Typical for the door on B03.”

N01 is not Door Details (that is L01) and not Camera Details (that is already O01). Live `SET_SCHEDULE_INFO` in `src/document/set-schedules/index.ts` puts the Camera Schedule and Storage and Bandwidth in Section N (Schneider’s camera schedules). Camera Typical codes also use the family letter N (N1, N2), which is easy to mix up with the section letter; the new tab is a schedule Sheet, not a second Camera Details page.

This is the same auto-layout machinery as #598 (detail, wall-field, and schedule Sheets created when the set has something to put on them), but a distinct surface. #598 is the walk-import review saying “Adds 0 plan Sheets” while those pages appear. This is a Typical pick whose toast does not mention a new Camera Schedule tab, including when the Typical being set is a Door. Creating N01 is intended; the bug is that the toast does not say it was added.

## What it should do

Setting A1 on the Door is intended to put A1 on the Door Details sheet and to add cable and access rows. Auto-creating a Camera Schedule when the job has camera rows is also how the set lays itself out (`withSetScheduleSheets` in `src/document/set-schedules/sheets.ts`: a schedule appears in its Section once its first row exists). If that pick adds a new Sheet, the toast or the Typical flow should say so, the same way the user is told “A1 added to this job and set.”

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.

## Recapture review

This Pass 156 shot shows the toast “A1 added to this job and set” and the N01 tab appearing in the sheet strip, with no toast text about that new sheet.
