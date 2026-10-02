# Fix round 4: door typicals

Fixes the four defects in `doors-reaudit-4.md`. All four were placement offsets of 1.10 to 1.12 pt.

## Shared cause?
I looked for one first and did not find it in the code.
- Rounding: no. Every coordinate is kept in float paper inches until the SVG writes 4 decimals (0.007 pt).
- Stroke width: no. All four lines are 0.25 pt; half a stroke is 0.125 pt, not 1.1.
- What they do share is the size. 1.125 pt is 1.5 in at the 1:96 door scale, or a sixth of the 6.75 pt pitch. Each one is a measured constant that was set wrong by that much, in four different places. So each got its own fix, at the constant that was wrong.

## The fixes
Positions are in page points, measured the audit's way (Plot placed by the region's anchor, the PDF from `get_drawings` and `rawdict`).

1. **A1 hinge breakout (A1-OSDP, A1W and A1 42x96 too).**
   - Cause: `SE.stripLead` was 2.25 pt. Its comment said SE-011 puts L4 at 249.75 and the pins at 252 and 258.75. SE-011 really has the L4 line at 249.19, the breakout peak at 248.85, and the pins at 252.22 and 258.97. So the line is 3.03 pt left of the first pin, and each conductor slants one full pitch onto its pin.
   - Fix: `stripLead` is now 3.03 pt. A new cable field, `breakoutDx`, puts A1's L4 peak at -0.34 pt from its line.
   - Galaxy B3's L4 kept its place: `columnShift` went from -1.08 to -0.30, and B3 is identical at 400 dpi.
   - Result: line 249.18 (SE 249.19), peak 248.84 (248.85), legs 245.47 and 252.22 (245.48 and 252.22).
   - The L4 label box, "LU-D-xx-yy", "To Lock Power / Supply" and the box-top tag move with the line. Each now lands on SE-011: 250.71 (250.70), 251.20 (251.21), and the tag ends at 239.88 (239.85).
2. **G1 head junction boxes.**
   - Cause: the box is always drawn at the view's middle. SE-011's G1 draws it 1.1 pt left of the middle on both faces (A1 and B4 are on the middle).
   - Fix: a new door field, `jbDx`, set to -1.1 on G1 only.
   - Result: entry box 130.5 to 139.5 and exit box 211.5 to 220.5, as SE-011. Bubble 5 is centred at 216.0 (216.03), the conduits leave at 139.5 and 220.5, the home run starts at 255.37 (255.37), and "To Access Control Panel" is at 257.64 (257.64).
3. **G1 REX-D label box.**
   - Cause: one box height for every cable on a typical (40.5 pt). SE-011 makes G1's REX box 41.63 pt.
   - Fix: a new cable field, `labelH`, set to 41.63 on G1's L2. The words stay 4 pt above the box bottom, so they drop with it.
   - Result: the box runs 315.0 to 356.63 (314.99 to 356.62), and "REX-D-xx-yy" starts at 352.63 (352.68). The box's 0.44 pt x offset, which is under tolerance, is unchanged.
4. **D2 exit-view jamb.**
   - Cause: D2's door was 85.5 in wide, with a 2.5 in frame and 23.5 in of wall. Galaxy's frame measures as an 84 in opening, a 3 in frame (2.25 pt) and 24 in of wall.
   - Fix: D2's context now uses 84, 3 and 24.
   - Result, exit view: outer 801.00 and inner 803.25 (801.00 and 803.25). The right jamb is 866.25 and 868.5, and the head is 87.75, all on Galaxy's lines. The slats start at 803.25.
   - The entry view lands exactly on Galaxy's lines too: 688.5, 690.75, 753.75 and 756.0. Before, these were 0.37 to 0.75 pt off.
   - Side effect: the elevation parts move 0.19 pt right on entry and 0.56 pt right on exit. Every one moved toward Galaxy's position:

| Part | Before | After | Galaxy |
|---|---|---|---|
| Exit junction box | 829.69 | 830.25 | 830.25 |
| Exit conduit 5 | 791.21 | 791.77 | 792.00 |
| Exit conduit 3 | 866.59 | 867.15 | 867.37 |
| Exit conduit 2 | 872.21 | 872.77 | 873.00 |
| Entry junction box | 717.56 | 717.75 | 717.75 |
| Entry conduit 4 | 679.24 | 679.42 | 679.50 |

   - The callout words and captions are within 0.2 pt of Galaxy.

## Checks
- **Prim diff, old code against new, every door typical.**
  - a5, b4, b3, d5, g5 and t1 are byte-identical.
  - A1 and its three variants change only in L4's line, its breakout, its label box and words, and its tag.
  - G1 changes only in the two boxes, bubble 5, the conduit starts, the home run, and the REX label box and words.
  - D2 changes only in the elevations: the frame, slats, floor, conduits, bubbles, callouts, captions and the 42" dimension. Its wiring and key list are unchanged.
- **400 dpi pixel diff of the whole detail, old against new.**
  - b3, b4, a5, d5, g5 and t1 are identical.
  - A1, A1W, A1 42x96 and A1-OSDP each differ in one area, the L4 column, from the home-run words to the hinge.
  - G1 differs in four areas: the two head boxes, the home-run run, and the REX label box.
  - D2 differs only above the floor line, in the elevations.
- **Review set.** `scripts/typical-gen/review.mjs` was rerun with `SCHNEIDER_DIR`. Only the A1, A1-OSDP, G1 and D2 region renders changed. Some SVG-only changes are in other A1 regions, because each SVG carries the whole drawing.
  - Three `cam-550` renders also came out different. That comes from camera art, not this round, so they were left as committed.
  - The manifest was left as committed: without `BOGEN_DIR`, the run drops the AV entries.
- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=2 --exclude "**/*walk*"`: 114 files, 1468 tests pass.
