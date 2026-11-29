# Plot #563: [Tester] Plot: dragging a device symbol gives no hint it only moved the symbol

Original issue: https://github.com/IsaiahCalvo/Plot/issues/563
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… named Pass21 Edge, then Import a walk with 3 devices onto B02 (here: the Pass14 South Amboy Chain walk).
3. Double-click the plan to work inside it, click Storage Intercom Numbat, and drag its symbol to a new place on the sheet.
4. Check the Position X/Y fields, whether a leader is visible, and where the selection handles sit. Undo and redo the drag and check the handles again.
5. Reload the page and look at the same device. Then Menu > Export for Survey and inspect that device’s `position` in the `.kvjob`.

## What went wrong

The symbol moves, but Position stays at 25.12 (the original spot). During the drag there is no leader and no other hint that only the symbol moved. After a reload, a leader line appears from a dot at the original spot to the offset symbol (`s2-after-reload.png`). Export for Survey still writes the original position (`0.72135`, `0.3908`) for that Intercom.

After the drag and after redo, the selection handles stay at the old spot and do not follow the symbol (`s1-moved.png`, `s1-redo.png`).

This matches the intended document model (`symbolAt`: the symbol can sit off the real spot so it does not cover a room name; “A dot marks the spot and a leader ties the symbol to it, as an AutoCAD block’s attribute sits apart from its insertion point.” `placement` stays the real spot, which is why Export keeps the original position). The issue is only that the drag itself gives no hint.

Plot live `0fb9e773`. About 5:42–5:43 PM ET (America/New_York), Nov 25 2026.

## What it should do

If dragging the symbol is meant only to place it off its spot (the real position stays put, with a leader back to a dot), the drag should make that clear right away: a leader and a spot mark should appear, and it should be obvious that Position / the exported spot did not move.

## Files

- `s2-after-reload.png`
- `s1-moved.png`
- `s1-redo.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
