# Plot #568: [Tester] Plot: switching Paper to Arch D silently doubles Tags from 6.2 pt to 12.4 pt

Original issue: https://github.com/IsaiahCalvo/Plot/issues/568
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… named Pass27 Page QA (or reopen that job).
3. Open Project settings. Note Paper (11x17) and Tags (6.2 pt).
4. Change Paper to Arch D (11x17 scaled up). Do not edit the Tags field.
5. Look at Tags, and for any hint, toast, or helper that says the Tags value will change.

## What went wrong

Switching Paper to Arch D silently doubled Tags from 6.2 pt to 12.4 pt. There was no toast and no note on the Tags field. The new 12.4 pt value was still there after a reload.

The Paper helper says “One size for the whole set. Pages are laid out on 11x17. Arch D prints them larger, and the title block gives each plan’s true scale on Arch D.” That text does not mention Tags, typography, or a change to the Tags value.

## What it should do

Tags stays at the value already set, or the app says it is updating Tags because the paper size changed.

## Files

- `settings-before.png`
- `settings-before-2.png`
- `settings-after.png`
- `settings-after-reload.png`
- `settings-after-reload-2.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
