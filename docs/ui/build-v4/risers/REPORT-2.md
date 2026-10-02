# Risers, round 2: report

## Audit rounds

I measured Schneider's SE-011 riser (C01) in points and redrew Plot's riser in those units, scaled to Arch D. After each round of fixes, a fresh auditor checked the work. Each auditor had no stake in the code. It compared every riser in all four sets with the Schneider PDFs at 400 dpi, and also scanned for collisions.

| Round | High | Medium |
|---|---|---|
| 1 | 1 | 10 |
| 2 | 1 | 4 |
| 3 | 1 | 5 |
| 4 | 0 | 2 |
| 5 | 0 | 3 |
| 6 | 0 | 2 |
| 7 | 0 | 1 |
| 8 | 0 | 0: **pass** |

Text, pen weights, dashes, ticks, bends and closet boxes now match SE-011 to within about 1 pt. The last scan found no text collisions and no lines through text.

## What I fixed

- **The riser itself:**
  - 5 pt labels in two lines, with Schneider's slash, tick and hook.
  - Rounded bends into thin trunks.
  - Dashed closet boxes with the patch panel, patch cords, switch and ACPs inside.
  - Italic floor names.
  - Floor bands that share the Sheet.
  - Three-line "See C02 for Continuation" notes.
- **Two closets on one floor** each get their own column, so no line crosses a box.
- **Labels can be dragged.** The Closets panel puts them back.
- **"Cable not set"** prints in bold.
- **The Patching Schedule** is grouped by closet.
- **The Links checker** now knows the buildings on a campus.
- **Home runs** go to the job's own closet, not "IDF-1".
- **A hovered riser label** painted as a blue blob. Fixed.

## Proof

- tsc is clean.
- vitest passes all 2097 tests.
- The riser walk passes 16 of 16 checks, including drag, reload and reset.
- Desk, phone and PDF screenshots are in `round2/`.

## What is left

These are low findings only:

- Plot sits a little left of Schneider: the closet is 20 pt left, and the access side up to 40 pt.
- The fiber lane has square corners and runs close to the box.
- The ACP box is 3 pt wider, because it shows the device's tag.

## Questions for Isaiah

1. Should every job keep SE-011's look, even where Columbia or Madison used another? I recommend yes.
2. Should Plot keep drawing the IDF-to-MDF fiber, which Schneider's risers leave off? I recommend yes, labeled under each closet.
3. Should tall jobs fit eight or more floors on a Sheet, as Columbia does? I recommend six, so labels stay readable.
