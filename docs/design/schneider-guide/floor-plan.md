# Floor plans (SEC-B01 to B25)

The architect's plan in grey with Schneider's devices and tag bubbles in black on top, a Note list top right, and the plan title block. 25 sheets in SE-011 (p5 to p29), all at 1/16" = 1'-0".

![Schneider SEC-B05 above Plot B01 at 11 x 17](img/floor-plan.png)

![Tag bubbles at 250 dpi, same paper size](img/floor-plan-bubbles.png)

Measured on SE-011 p9 (SEC-B05) and checked on p5, p7, p12, p17, p26: PyMuPDF strokes and spans, `circles.py` for bubbles, a 400 dpi render for the split lines.

## Sheet [M p9]

- AutoCAD template: frame 0.72 pt from (54.1, 18.1) to (1119.7, 774.1); title block in separate 0.72 pt boxes (see [title-block.md](title-block.md)). Plans are stored portrait with a 270° turn.
- Drawing Scale in the title block: `1/16" = 1'-0"`. No scale bar, no north arrow and no key plan on any Schneider plan (checked with `pdftotext` on every reference set, fidelity round 2).
- The plan fills the drawing area edge to edge; the building is placed where the architect's sheet put it, not centered.

## Line work [M p9]

| Role | Weight | Color | Notes |
|---|---|---|---|
| Architect's plan (walls, doors, text) | 0.24 pt and hairline | grey #BABABA (0.73) | 57,000 strokes on p9; never black |
| Tag bubble ring | 0.54 pt | black | |
| Bubble split lines | 0.54 pt | black | horizontal through the center, vertical from center down |
| Device symbols | hairline and 0.54 pt | black | |
| Revision triangle on the plan | 0.24 pt | grey (part of the underlay) | Schneider's own deltas on Visio sheets are 18 pt, 0.72 pt, black |

## Tag bubble [M p5 to p29]

| Value | Measure |
|---|---|
| Diameter | **27.1 pt (0.376 in)** on every plan sheet checked (p5, p7, p9, p12, p17, p26), one size for every bubble |
| Ring | 0.54 pt, no fill (the grey plan shows through) |
| Split | horizontal line at the exact center (y 443.5 on a bubble from 429.9 to 457.0), vertical line from there down at the exact center x |
| Words | Arial Narrow 6.29 pt, regular, all three fields the same size |
| Top field | point name, centered in the upper half, 58 % of the diameter wide for `D-3-11` (15.8 of 27.1 pt) |
| Lower fields | cable type left (`A1`, `L`, `--` when none), typical right (`C2`, `N1`) |
| Word height | 0.23 of the diameter (6.29 / 27.1) |
| Leader | none: the bubble sits beside its device, about one bubble away, clear of walls where it can be |

Device symbols are 7 to 11 pt across (card reader square 6.8 pt, Wi-Fi gateway 10.8 pt, from a 200 dpi render) [M, pixel estimate]. Subtype letters print beside the symbol in Arial Narrow 4.19 pt (`N`, `W`) and camera angles in Arial 3.2 pt (`180`).

## Notes on the plan [M p9, p12]

- `Note:` at x 789, y 44.6, Arial Narrow 6.29 pt, 26.6 pt below the frame top, in the upper right of the drawing area.
- Items numbered `1.` at x 792.8 (3.8 pt indent), text at x 806.9 (a 14 pt hanging indent), 15 pt line pitch.
- Wording (SEC-B05): `1. Hold Open devices, Non-ACS door operator and ADA push buttons are furnished and installed by others.`
- More in [general-notes.md](general-notes.md).

## Wording to keep [M]

- Drawing titles: `Floor Plan - Floor 3`, `Floor Plan - Typical Floors 8-10`, `Floor Plan - Cellar`, `Floor Plan - Mechanical Roof`. A marketing floor number goes in brackets: `Floor Plan - Floor 29 (Marketing 30)`.
- Tags `XX-YY-ZZ`: `D-3-11`, `C-3-01`, `WG-3-02`, `CR-6-EL`. A missing field prints `--`.

## Plot today vs Schneider

Sample School B01, 11 x 17 (Arch D in brackets). Plot plans are 1/8" = 1'-0" on Arch D, about 1/17.5" on 11 x 17.

1. **Bubbles are two thirds of Schneider's size on the same paper:** 18.1 pt (0.25 in) against 27.1 pt (0.376 in); words 3.7 pt (8.2) against 6.3 pt. On Arch D they are 39.5 pt with 8.2 pt words, larger than Schneider's, so the gap is the 11 x 17 print. Ring weight matches (0.53 pt against 0.54).
2. **Bubbles are filled white,** hiding the plan under them; Schneider's are open rings.
3. **Device symbols are colored** (blue card reader cross, green door contact, blue camera); Schneider's are black line work.
4. **Words are Helvetica, not a narrow face.** Schneider's Arial Narrow fits `LENS-1-01`-length tags in the same ring; Plot shrinks long tags instead (`DC-1-05 / See CR-1-05` prints at 2.8 pt).
5. **Notes match (2026-10-07):** 6.29 pt Liberation Sans (Arial metrics), regular `Note:`, number 3.8 pt in, words 14.1 pt past it, 15 pt to the first note, black, no box, on the desk and in the PDF (`src/document/notes-layout.ts`). Schneider sets Arial Narrow; the PDF has no narrow face embedded. Untouched notes sit in the corner with the most blank paper, top right on a tie.
6. **Plot adds a north arrow and key plan** (27.7 pt circle). Schneider prints neither; Isaiah's ruling keeps them (fidelity round 2). The arrow stands in the title block on the right (Isaiah, 2026-12-27, KAL-1019), as the Yonkers, Tarrytown and Bedford school sets print theirs; the key plan and bar scale stay in the plan's lower right.
7. **Underlay grey matches:** both renders put the plan at grey 186 of 255 (#BABABA) at 300 dpi, so black devices stand out the same way. Plot strokes its walls at 0.6 and 1.0 pt and they render grey; Schneider strokes them grey at 0.24 pt, so Plot's walls read heavier.
