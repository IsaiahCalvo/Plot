# Risers: report

## What I built

- **Closets.** A Closets panel on the left rail. Each closet has a name, room, floor, building and contents. One is the main closet (MDF).
- **Home closet.** A Device runs to its override, else its floor's rule, else the nearest closet on or below. The panel sends selected Devices elsewhere; "Use floor rule" undoes it.
- **Backbones.** Each new IDF gets a backbone to the MDF: N1 fiber, or N2 between buildings. You can type codes like `N1, (2)A4`.
- **The riser.** With two or more closets, Plot draws Section C itself: floor bands, closet boxes, groups like "To Cameras (Typ. of 4): C-2-01 thru C-2-04", cable counts, and backbones. IP devices go left, access control right. Tall buildings split bottom up. A campus gets a backbone sheet, then one riser per building. A filter hides a system.
- **Tracing.** Every line knows its Devices or backbone. A click says "C-3-02: (2) A1 to IDF 2 (2-14), on B04"; a double-click selects them on the plan. The riser rebuilds on every edit and keeps your Shapes.
- The PDF prints what the desk shows.

## How I proved it

- `tsc` is clean; 1865 tests pass. Five browser test files fail on the base branch too: this VM lacks their browser.
- New tests: `test/riser.test.ts`, `test/riser-campus.test.ts`.
- `scripts/riser-walk.mjs`: 13 of 13 checks pass, including bad names, a bad cable code, reload and the phone.
- Screenshots in this folder: `01` to `06`, and `07-campus-C1/C2/C3.png`.

## What is left

- The Patching Schedule does not group by closet yet.
- Riser labels cannot be dragged yet.
- Two closets on one floor can make a line cross a box.
- I did not compare it to the Schneider PDFs page by page.

## Questions for Isaiah

1. Should an IDF's default backbone be one 6-strand multimode fiber (N1)? I recommend yes, with single mode (N2) between buildings.
2. Should ACPs and switches show inside the closet box instead of as field groups? I recommend yes, as Schneider does.
3. Should a Device with no cable code show "Cable not set" on the riser? I recommend yes, so missing cables are easy to spot.
