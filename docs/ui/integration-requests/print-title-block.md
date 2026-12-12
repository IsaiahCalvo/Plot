# Print title block: integration notes

Scope: `src/document/print*.ts`, `src/document/pdf-write.ts`, `test/print-title-block*.test.ts`.
Crops: `docs/ui/build-v3/print/tb2-*.png`. Each shows the screen on top and the print below, at 192 px per paper inch, with the strip unturned.

## What the print now reads from the screen's sources

- `src/sheet/title-block-layout.ts`: every strip box and column width. The print lays out from the same constants.
- `src/styles/title-block.css`: paddings, gaps, type sizes, line heights, the revision grid percentages and the corner radius are copied into `TB_CSS` in `print-title-block-css.ts`. `test/print-title-block.test.ts` reads the stylesheet and fails if any value drifts. When the CSS changes, update `TB_CSS` to match.
- `src/assets/edc-logo.svg`: the print reads its paths from a text copy in `print-logo-svg.ts`, because the PDF is also written in Node, where an asset import does not resolve. A test fails if the copy and the file differ.
- `.device-label` (Geist 500, 0.01 em spacing): `print-tag-font.ts` holds Geist's advances, measured in Chrome from the app's woff2. A tag now prints in Helvetica-Bold, spaced out to Geist's length, and `placeTags` gets the same width the screen measures.
- `.notes-frame` and `.marker-mark` (draw.css) and `markerSvg` (notes.ts): the print draws them at their 100% sizes, Notes in Times.

## Requests for other owners

- `REVISION_COLUMNS[].width` in `title-block-layout.ts` (0.46, 1.14, 3.42, 0.68 in) no longer matches the CSS grid (8/20/60/12% of 5.69 in = 0.455, 1.138, 3.414, 0.683 in). The screen and the print both follow the CSS. Either drop the widths or derive the CSS from them.
- A note's text box on screen shows two lines and scrolls the rest (`rows="2"`, `overflow: auto`). Paper cannot scroll, so the print grows the row and prints every line. If the screen should also grow, `.notes-text` needs auto height.
- `test/print-devices.test.ts` line 95 now expects `/F2` for tags (bold), a one-line change that follows this decision.

## Still differs

- Glyph shapes: the PDF names standard Helvetica and Times. The viewer draws them with its own font (Arial on Windows, Nimbus on Linux). Chrome on Linux draws Arial as Liberation Sans. Chrome's rounded glyph advances make screen lines up to about 1.8% longer than true Arial widths, so centred lines can sit up to 3 CSS px apart. Baselines agree within 1 CSS px.
- Tags: Helvetica-Bold lays down 6-18% more ink than Geist 500, and regular Helvetica lays down 20-22% less. Matching the weight exactly needs Geist embedded in the PDF.
- The Marker number on screen uses `"Segoe UI", system-ui`. The print uses Helvetica-Bold.
