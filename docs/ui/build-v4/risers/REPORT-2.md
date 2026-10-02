# Risers, round 2: report

## Audit rounds

I measured Schneider's SE-011 riser in points and redrew Plot's riser to match, scaled to Arch D. After each fix round, a fresh auditor compared every riser in all four sets with the Schneider PDFs at 400 dpi.

| Round | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| High | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| Medium | 10 | 4 | 5 | 2 | 3 | 2 | 1 | 0 |

Round 8 passed. Text, pens, ticks, bends and closet boxes match within about 1 pt, and no text collides.

## What I fixed

- The riser now looks like Schneider's:
  - two-line labels with slash, tick and hook
  - rounded bends into thin trunks
  - closet boxes with patch panel, switch and ACPs inside
  - italic floor names
  - bands that share the Sheet
  - continuation notes
- Two closets on one floor get their own columns, so no line crosses a box.
- You can drag riser labels. The Closets panel puts them back.
- "Cable not set" prints in bold.
- The Patching Schedule groups by closet.
- The Links checker knows campus buildings.
- Home runs use the job's own closet, not "IDF-1".
- A hovered label no longer turns into a blue blob.

## Proof

- tsc is clean, and all 2097 tests pass.
- The riser walk passes 16 of 16, including drag, reload and reset.
- Screenshots are in `round2/`.

## What is left

These are low findings only:
- The drawing sits up to 40 pt left of Schneider's.
- The fiber lane has square corners.
- The ACP box is 3 pt wider, to fit its tag.

## Questions for Isaiah

1. Should every job use SE-011's look, even where Columbia or Madison differ? I recommend yes.
2. Should Plot keep drawing the IDF-to-MDF fiber, which Schneider leaves off? I recommend yes.
3. Should tall jobs fit eight floors on a Sheet, as Columbia does? I recommend six, so labels stay readable.
