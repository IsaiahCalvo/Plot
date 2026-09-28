# Print fixes: integration notes

Scope: `src/document/print*.ts`, `src/document/pdf-write.ts`, `test/print-devices.test.ts`.
Screenshots: `docs/ui/build-v3/print/`.

## No chrome changes needed

The fixes read the screen's own sources and do not change them:

- `src/sheet/figures.ts` (`figureSvg`): the printed Block figure is parsed from this SVG. A new or changed figure prints with no print change, as long as it uses `circle`, `rect` and `path` (M L H V C A Z).
- `src/sheet/device-tags.ts` (`placeTags`, `tagPxFor`): the print runs the same tag side-picking in paper inches.
- `src/styles/title-block.css` (`.tb-inner` `rotate(-90deg)`): `test/print-devices.test.ts` reads this angle. If the strip's rotation changes, that test fails until `stripText` in `pdf-write.ts` follows.

## Paper sizes chosen

Anything the screen holds at a screen-pixel size prints at its size at 100% zoom (1 in = 96 px):

- Device tag: 40% of the glyph, held between 8 and 11 px, so 6 to 8.25 pt. A 1.1 in camera tags at 8.25 pt.
- Arrowhead floor: 8 px = 1/12 in (unchanged, now tested).
- Text box and Callout words: 13 px = 9.75 pt (unchanged).

## Still differs from the screen

- The title block has no Eastern DataComm logo, no rounded corners, and left-aligned bold values where the screen centres regular-weight values.
- Tags use Helvetica regular; the screen uses the UI font at weight 500.
