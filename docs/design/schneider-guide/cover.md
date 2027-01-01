# Cover page (SEC-A01)

The first sheet of the set: a centered stack of project facts, the company block top right, the normal title block. Drawing title in the title block: `Title Page` (SE-011 p1; the drawing list calls it `Cover Page`).

![Schneider SEC-A01 above Plot A01 at 11 x 17](img/cover.png)

Measured on SE-011 p1 with PyMuPDF spans; anatomy and the other sets' variants are in `docs/reference/schneider/study/cover-and-front.md`.

## Layout [M p1]

- Visio template: 1.2 pt frame (54, 18) to (1204.4, 774) around drawing area and title block.
- **Title stack:** every line centered on x = 517.5, not the drawing area's middle (586.8). That is the middle of a text box from x 54 to 981, so the stack sits left of center and clears the company block. [M; box width I]
- The stack runs from y 47 (top of the first line) to y 480 (bottom of the basis line): the top 57 percent of the drawing area. The bottom 290 pt is empty.
- **Company block:** Schneider logo picture at (878.4, 38) to (1108.8, 106.1), 230 x 68 pt; under it, the branch heading and address lines, left-aligned at x 923.7 (a skyline icon at x 893 to 917 beside the heading), from y 115 to 208.

## Type and line pitch [M p1]

| Line | Face, size | y top to bottom (pt) | Top to next line's top (pt) |
|---|---|---|---|
| Project name "Rock Center Hotel" | Arial Bold 36 | 47.0 to 87.1 | 86.5 (a blank line) |
| Street "32 West 48th Street" (superscript "th" 15.6 pt) | Arial Bold 24 | 133.5 to 160.2 | 39.6 |
| City "New York, NY 10036" | Arial Bold 24 | 173.1 to 199.8 | 41.3 |
| "Submittal Number: SE-011" | Arial Bold 24 | 214.4 to 241.1 | 28.8 |
| System "Security System" | Arial Bold 24 | 243.2 to 269.9 | 28.8 |
| Date "05/06/2025" | Arial Bold 24 | 272.0 to 298.8 | 37.9 |
| "Project Number: NC22N5380" | Arial Bold 36 | 309.9 to 350.0 | 86.4 (a blank line) |
| "Revision 2" | Arial Bold 36 | 396.3 to 436.4 | 43.2 |
| Basis line "(Up to Bulletin 8 – 04/24/2025)" | Arial Bold 36 | 439.5 to 479.6 | |
| Branch heading "NY/NJ" | Arial Bold 18 | 115.1 to 135.2 | |
| Address lines (5) | Arial 12 | 136.8 to 207.7 | 14.4 each (1.2 x) |

Rules [I, from the pitches]: 36 pt lines set 1.2 x apart, a blank 36 pt line between groups; the address pair sets 1.65 x apart, the submittal, system and date lines 1.2 x. Everything is bold except the company address. No rules, boxes or pictures in the stack.

## Wording to keep [M, `pdftotext` p1]

- `Submittal Number: SE-011`, `Project Number: NC22N5380`, `Revision 2`.
- Basis line in parentheses with an en dash: `(Up to Bulletin 8 – 04/24/2025)`. Other sets: "Reflects changes up to RFI-1620 Response", "Up to Conform Set dated 3/15/24".
- Date `MM/DD/YYYY` with leading zeros on the cover (the title block's revision rows drop them).
- Company block: branch `NY/NJ`, street, `Suite 201`, city, `Main: 201-348-9240`, `Service: 1-877-822-2601`.

## Plot today vs Schneider

Sample School A01, 11 x 17 (Arch D in brackets). Plot's cover is the closest page in the set.

1. **Stack matches:** centered on x 517.0 (Schneider 517.5), Helvetica Bold 35.75 and 23.8 pt (78 and 52 on Arch D) against Arial Bold 36 and 24. Line pitches within 0.5 pt (24 pt address pair 39.4 against 39.6; submittal to system 29.3 against 28.8).
2. **No branch heading.** Schneider prints an 18 pt bold branch line ("NY/NJ") over the address; Plot starts with the street at 11.9 pt.
3. **Company block sits lower and smaller:** Plot's address starts at y 101.5, left edge x 807.7, logo about 100 pt wide; Schneider's logo is 230 x 68 pt with the address at x 923.7 from y 136.8.
4. **Frame:** 0.4 pt at (27, 9) to (1103, 783) against 1.2 pt at (54, 18) to (1204.4, 774). The whole sheet is shifted 27 pt left of Schneider's binding margin.
5. **Plot prints a Site line** ("Main Campus") between name and street at 23.8 pt. Schneider has no site line; keep it only when the job has one (Plot does this).

## 2026-11-09: filled from the job (polish plan item 11)

- **Street over town.** The address prints on two lines, street then "Town, ST ZIP", as SE-011 sets "32 West 48th Street" over "New York, NY 10036" (`addressLines`). A site line that repeats the street prints once.
- **Submittal, Systems and date** stay one tight group; the group's first line keeps the body pitch under the address, whichever line it is.
- **Screen-only hints** say what the cover still lacks (address, Systems, date and revision) and a double-click on one opens its field. Paper never prints them.
- **Picture.** A dashed place under the stack shows where the site aerial goes; a double-click, or Add picture on the Cover panel, puts one there. Every EDC set Isaiah issues carries an aerial of the site (ClickUp originals: Kent Place, Hillsdale, Calvary).
- **Company phone** defaults to 888-902-4091, the number on every EDC original.
