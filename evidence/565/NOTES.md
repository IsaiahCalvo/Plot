# Plot #565: [Tester] Plot: after a page reorder, the next-step hint names the wrong sheet

Original issue: https://github.com/IsaiahCalvo/Plot/issues/565
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… named Pass27 Page QA (or reopen that job).
3. Add a second Floor plans page, rename it Quokka Mezzanine, and leave both B01 and B02 without a placed floor plan.
4. In the Pages list, drag Quokka Mezzanine above First Floor Plan so the order is B02, then B01.
5. Select B01 (First Floor Plan) and read the Next hint in the right-hand panel.
6. Reload and look at the hint again.

## What went wrong

After the drag, B01 was the page shown and selected (Pages list highlight, the B01 tab, Name “First Floor Plan,” Floor 1). The Next hint said “Place the floor plan on B02.” After a reload the hint was normal again (“Place the floor plan,” with B02 selected).

## What it should do

The Next hint names the page that is shown and selected, or a clearly explained next empty page, and it stays consistent after a reorder.

## Files

- `drag-reorder-2.webp`
- `pages-after-reload.png`
- `pages-after-reload-2.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
