# A real job against SE-011: Rock Center floors 4 to 6 (2026-10-22)

Readiness item 3: one real job, start to Issued set, compared page by page with a Schneider set.

## How it was built

- **Floor plans:** the architect's own plans for Rock Center Hotel floors 4, 5 and 6, taken from Schneider's Guest Room Data Outlet set (`references/schneider/Rockefeller Center Hotel/RCH - Guest Room Data Outlet Shop Drawings ...pdf`, pages 4 to 6). That file keeps its AutoCAD layers, so the Schneider layers (SE Tags, SE Equipment, title block) were turned off in the file and the page cropped to the plan. The plan lines up point for point with SE-011's floor plans (room tags within 1 pt).
- **Devices:** every tag on SE-011 SEC-B06 to B08 (PDF pages 10 to 12), read with PyMuPDF, placed in Plot with `plot device add --from` at the same spot: 12 cameras, 3 elevator readers, 3 intercoms, 14 wireless gateways, 55 wireless-lock doors, 14 wired doors. Products are EDC's (Verkada cameras and doors, Schlage wireless locks on M4 gateways), not Schneider's AMAG, as a real EDC job would be.
- **Closets and panels:** MDF 4-03, IDF 5 and IDF 6 in the electrical rooms, an ACP in each, Land all.
- **Issue:** `plot job issue --paper 11x17`, 26 pages. Pages compared with SE-011 side by side at 60 to 170 dpi, and type sizes measured with PyMuPDF. Then the job opened in the desk (Chromium, 1440 x 900) and each fixed page checked there.

## What it found and fixed

1. **A typed tag printed a different door number.** The plan bubble said D-5-24, but I01, the panel pages and the cable tags said D-5-25: an elevator reader (CR-5-EL) placed first took sequence 1, and door names and cable tags counted from the sequence, not the tag. Now a tag that ends in a number on its own floor carries that number (`ownNumber`, `numberInTag` in `device.ts`), and a tag with no number (CR-5-EL) takes the next free one after the numbered tags. A job whose tags Plot made is unchanged.
2. **Hidden layers in the architect's PDF printed on the set.** The desk (pdf.js) hid them, the issued PDF showed them: pdf-lib copies the page with its layer marks but the set's own layer list did not name those layers, so readers showed them. Now the copied groups the source file starts hidden join the set's layer list, off, and out of the reader's layer panel (`print-underlay-pdf.ts`).
3. **Plot's own panel pick drew an Issue warning.** A floor with 8 wireless gateways and 5 wired doors got a Verkada AC62, which takes no PIM400-485, so Issue said "No wireless locks on the AC62" and "Too many gateways". Now the PIMs get AC42s, four to each, and leftover wired doors take the usual pick (`panel-layout/build.ts`). Floors 5 and 6 get two AC42s each; no warnings.
4. **Camera and intercom schedules printed at 6.74 pt** in a thin strip across an empty page; SE-011 N01 and K01 print 9 pt. A camera or intercom list now grows to 9 pt (else 8.24 pt) when every column's words fit across (`fittedTypePt` in `set-schedules/layout.ts`). The Rock Center N01 and K01 now print at 9 pt with stacked headers.

5. **Camera details took two pages for three Typicals.** SE-011 never splits a detail across pages and fits 2 to 3 door details (L01 to L06), 2 to 3 camera details (O01 to O05) and 4 misc details (M01) on a page. Plot set cameras and misc two across. Now cameras take up to three and misc up to four (`typicals.ts`), and a third or fourth joins a page only while its words stay at Schneider's 5.04 pt (the rule doors already had). Rock Center's N1, P1 and R5 now share O01 at 5.11 pt.

Tests: `test/schneider-compare.test.ts`, and two cases in `test/print-underlay-pdf.test.ts`.

## Page by page: what still differs (not fixed here)

| Page | Plot | SE-011 |
|---|---|---|
| A01 Cover | Address on one line; no submittal number, date or revision lines unless typed | Street and city on two lines, submittal number, date, "Revision 2 (Up to Bulletin 8)" |
| A02 Legend | Matches in layout; cable table rows sparser | Denser cable rows |
| B Floor plans | Bubbles, notes, title block match. A plan PDF whose lines are already grey fades twice and reads faint | Plan grey #BABABA |
| C01 Riser | One band per floor, generous spacing | Denser, with notes and clouds |
| I01 Point schedule | 6.74 pt like Schneider; doors without a number in their tag (D-5-SA1) print a made number (D-5-31) | D-5-SA1 |
| K01 | Titled "AV and Paging Schedule" though the job has only intercoms | "Intercom Schedule" |
| N01 | Installation Detail prints N1(O01) | N1 |
| G02/G03 Wall layouts | Plywood prints 3.25 x 6.51 in (4.88 pt per inch) | 3.43 x 6.86 in (5.14 pt per inch); within 5%, and a larger wall would shrink the key and tables under it, so it stays |

The rest (G01, H01, H02, L, O) compare as the guide's page files already record.
