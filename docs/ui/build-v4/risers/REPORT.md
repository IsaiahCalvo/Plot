# Risers: report

## What I built

- **Closets.** A new Closets panel on the left rail (network icon). Each closet has a name, room, floor, building and what is inside ("PP (C6), SW (By Others)"). One closet is the main one (MDF).
- **Home closet, decision 4.** A Device runs to its own override first, then its floor's rule, then the nearest closet on or below its floor. The panel shows each floor's closet, sends selected Devices to another closet, and "Use floor rule" clears it.
- **Backbone cables.** Every new IDF gets a real backbone to the MDF: N1 fiber in the same building, N2 between buildings. You can type any codes, like `N1, (2)A4`. An older job missing N1, N2 or A4 gets them from the EDC list.
- **The riser.** With two or more closets, Plot draws Section C on its own. It shows floor bands (top floor at the top), closet boxes, "To Cameras (Typ. of 4): C-2-01 thru C-2-04" groups, cable counts per branch, bundle counts into each closet, and backbones between closets. IP devices go left and access control right. Tall buildings split bottom up with "See C02 for Continuation". A campus gets a backbone sheet first, then one riser per building. A filter hides a system. One-closet jobs get no riser.
- **Tracing.** Every line keeps the Devices or backbone it came from. Hover lights the whole run. A click says "C-3-02: (2) A1 to IDF 2 (2-14), on B04". A double-click opens that plan with those Devices selected. The riser rebuilds on every edit; your Shapes and title block edits stay.
- The issued PDF prints the same items as the desk.

## How I proved it

- `npx tsc` is clean. `vitest`: 1865 pass. Five browser test files fail the same way on the base branch, because this VM lacks the Playwright headless browser they ask for.
- New tests: `test/riser.test.ts`, `test/riser-campus.test.ts` (counts trace to Device cables, overrides, campus, 24 floors, save and reopen, PDF text).
- `scripts/riser-walk.mjs`: 13 of 13 checks pass. It covers blank and duplicate names, a bad cable code, an override, hover, click, double-click, reload, and the phone.
- Screenshots: `01-empty-panel.png` to `06-phone-campus.png`, `07-campus-C1.png`, `07-campus-C2.png`, `07-campus-C3.png`.

## What is left

- The Patching Schedule does not group rows by closet yet (decision 10).
- You cannot drag riser labels yet; regenerating keeps only added Shapes.
- If two closets share a floor, a feed line can cross the other closet's box.
- The Schneider PDFs were not compared side by side page by page.

## Questions for Isaiah

1. Should an IDF's default backbone be one 6-strand multimode fiber (N1)? I recommend yes, with single mode (N2) between buildings.
2. Should ACPs and switches show inside the closet box instead of as field groups? I recommend yes, as Schneider does.
3. Should a Device with no cable code show "Cable not set" on the riser? I recommend yes, so missing cables are easy to spot.
