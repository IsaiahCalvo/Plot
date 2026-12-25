## Cape May PD
- B01-B03 match the PDF in place and content. Only: tag rings print darker/heavier than the desk draws them at the same pixel size (cosmetic). [FIXED #144 5ad26302: rings keep one device pixel]
## Hillsdale GGW
- Desk saved the job on open: Notes moved on B01 (26.7,0.8 -> 1.3,18.0) and B02 (x 26.7 -> 1.3), tagKept written on every Device, selection cleared.
- B02 after that save: desk draws Notes top left (stored spot), Issue still prints them bottom left. Same file, two places.
## Englewood Parks
- Desk saved on open: Notes moved on B01, B02, B04 (and tagKept on Devices).
- B01: desk puts the Notes block in the middle of the rink building over C-1-20..C-1-24; Issue prints it top right.
- B02 enlarged plan "Snack Shop": desk draws its Devices at plan size (tiny symbols, tiny tag text, no bubbles) and a small view title; Issue prints full bubbles and title with scale. Closet label "Snack S" drawn at plan size and cut off both places (= S25-20).
- B03: desk Notes top right, Issue bottom left.
- B04-B06 match.
## Avon
- B01-B03 match (checked 201A/MDF area at 72% vs 150 dpi PDF). Desk did not save on open.
## Kent Place
- BUG (desk): B01-B04 draw the plan AND the Devices turned about 12 degrees (clockwise from Issue); Issue, pdf.js and poppler all show the source plan (floor-N.pdf, page 1, no /Rotate) straight. Devices sit on the right rooms on both, so the desk turns the whole Viewport, not just the picture. No turn is stored in the PLT (Turn plan is 90 degree only). Sheets use template edc-arch-d-v1 (Arch D 36x24) while the job layout is 11x17; suspect the desk's Arch D Sheet on an 11x17 layout path. Screens: floor-walk/kent-B03-desk-vs-pdf.png, kent-B03-desk.png.
- Desk: the 20 MB plans take over 4 s to show; B01/B02 showed devices on blank paper at first.
- Desk saved on open: Notes x on B03/B04 26.71 -> 26.19.
## St Leos
- Desk saved on open: Notes moved on all six plan Sheets (B01 to 11.2,7.0; B02 12.9,19.8; B03 1.3,21.4; B04 20.9,19.3; B05 1.4,20.3; B06 14.9,11.3). Issue prints all six top right. On the aerial/colored plans the desk puts them over buildings (B01 over a white roof, B06 over the Church).
## Saddle River
- B02: desk Notes bottom left, Issue top right. Rest matches (desk ▲N note markers vs PDF "SEE NOTE N" text is deliberate, print-markers.ts).
## Calvary Old Bridge
- B01: desk Notes sit on the building over rooms 3 and 6 (aerial underlay), Issue top right. B02 matches (Notes bottom left both).
## Maria Varisco
- Desk saved Notes moves on B01, B02, B04. B02 and B04: desk bottom right, Issue top right. B01: desk top middle over the aerial's top edge, Issue top right. Otherwise match.
## Manchester HS
- B01 matches.
## Mountainside Schools
- B02: Notes stored top left (1.34,0.80, placed false); desk draws them top left, Issue prints top right. B01 matches. Desk saved tagKept only.
## Somerset County ES
- B01: desk moved Notes to top left on open and saved; Issue prints them bottom middle under the plan.
## Specialty Steel
- B01: desk moved Notes to top left and saved; Issue prints top right. Otherwise match.
## Cape May Community Center, Public Works, Welcome Center
- No plan in the set (ClickUp had no plans; schedule-only, deliberate). Nothing to walk.
## CPC High Point
- Desk moved Notes on B02, B03 (x only) and B05 and saved. B05: desk bottom left, Issue top right. B02/B03/B04 match.
- Fit zoom: faded vector plans (B04, B05) lose most thin interior lines on the desk, while the PDF at the same pixel size keeps them; zooming in brings them back. Cosmetic. [FIXED #144 5ad26302: screen redraw at screen pixels below 75%]
## Davion
- B01: Notes stored at x 8.19 (placed false); desk draws them there (top, left of middle), Issue prints them at the far left. B02 and Devices match.
## Hazlet Schools
- Desk moved Notes on all four plans and saved (B01 bottom right, B02/B04 top left, B03 bottom left). Issue prints all four top right. On B01 Issue's Notes cover the plan's own title ("Beers Street School, Grades 5 & 6 Floor Plan"): picture underlay, so the CLI leaves them at the default corner without checking.
## Noor-Ul-Iman Add-on
- B01: desk moved Notes to bottom left (over the aerial) and saved; Issue prints them top right (also over the aerial). Rest matches.
## Saint James
- B01 matches.
## South Amboy
- B02: desk Notes top right (stored), Issue bottom left. B04: desk moved them bottom left and saved; Issue bottom right. B01/B03 match.
- BUG (Issue): B04 and B05 print the Notes block bottom right running under the north arrow (B05: "unless" and the last line overlap the arrow). Desk keeps them clear (B05 top right). Crop: /tmp walk out samboy/crop-B05.png.
## Watchung Hills
- BUG (Issue): Notes printed bottom right ON the key plan and north arrow on B01, B02, B03, B04, B05 and B09 (B09 crop: the key plan box sits on top of notes 3 and 4). Desk keeps all of them top right (stored, unchanged). B06-B08 Issue picks other blank corners, still not the desk's.
- Rest (bubbles, closets, key plans) matches.
## YMCA Camp Mason
- B01: desk Notes top right (stored), Issue bottom left. The MDF fisheye cone prints with radial wedge lines in the PDF, plain disc on the desk (minor). Rest matches.
