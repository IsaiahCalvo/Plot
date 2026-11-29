# Plot #603: [UI] Plot: inspector Date row is cut off ("Today, until you issue t…") while the Site row above wraps

Original issue: https://github.com/IsaiahCalvo/Plot/issues/603
State when backfilled: open

## Steps taken

1. Open a Plot job at 1280 wide and select the Cover page (A01).
2. Look at the Date row under Submittal in "Made by Plot".

## What went wrong

In the right inspector, "Made by Plot" block, the Date row reads "Today, until you issue t…" and is cut off with no way to read the rest. The Site row just above it ("Title block, on every Page") wraps onto two lines instead of being cut off, so the two rows behave differently.

## What it should do

The row should show its whole text, the same way the Site row above it does (wrap to a second line). This is the same kind of fix as Plot #566 (a toast cut off) and Survey #1742 ("On the pa…" cut off). No new wording.

## Files

- `11-inspector.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
