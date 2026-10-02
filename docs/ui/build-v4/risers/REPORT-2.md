# Risers, round 2: report

## Audit rounds

I measured Schneider's SE-011 riser (C01) in points and redrew Plot's riser in those units, scaled to Arch D. Then a fresh auditor checked every round. Each one had no stake in the fix and compared every riser in all four sets with the Schneider PDFs at 400 dpi.

| Round | High | Medium |
|---|---|---|
| 1 | 1 | 10 |
| 2 | 1 | 4 |
| 3 | 1 | 5 |
| 4 | 0 | 2 |
| 5 | 0 | 3 |
| 6 | 0 | 2 |
| 7 | AUDIT7 | |

Text, pen weights, dashes, ticks, bends and box sizes now match SE-011 within a few tenths of a point.

## What I fixed

- **The riser itself:**
  - 5 pt labels in two lines, with Schneider's slash, tick and hook.
  - Rounded bends into thin trunks.
  - Dashed closet boxes with the patch panel, patch cords, switch and ACPs inside.
  - Italic floor names.
  - Bands that share the Sheet.
  - Three-line continuation notes.
- **Two closets on one floor** get their own columns, so no line crosses a box.
- **Labels can be dragged.** The Closets panel puts them back.
- **"Cable not set"** prints bold in the cable's place.
- **The Patching Schedule** is grouped by closet.
- **The Links checker** now knows the buildings on a campus.
- **Home runs** use the job's own closet, not "IDF-1".
- **A hovered riser label** painted as a blue blob. Fixed.

## Proof

- tsc is clean.
- vitest: 2070 tests pass. Seven browser walk files failed only because this machine's browser build was missing. Once linked, they passed (31 tests).
- The riser walk passes 16 of 16, with drag, reload and reset.
- Screenshots are in `round2/`.

## What is left

- STYLE_LEFT
- The ACP box is 3 pt wider than Schneider's, because it shows the device's tag.

## Questions for Isaiah

1. Should every job keep SE-011's look, even where Columbia or Madison used another? I recommend yes.
2. Should Plot keep drawing the IDF-to-MDF fiber, which Schneider's risers leave off? I recommend yes, labeled under each closet.
3. Should Columbia-size jobs fit eight floors on a Sheet, as Schneider does, instead of six? I recommend six for now, so labels stay readable.
