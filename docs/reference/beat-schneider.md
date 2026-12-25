# What a Plot set needs to beat Schneider's SE-011

Nov 10. Written by the lead thread ("Polish Plot to completion") after look pass 5 (14 equal, 14 worse, 0 better).

The look passes judge looks only, so the best a job can score is "equal". To score "better" a set must do things SE-011 does not. This file lists those things, says where each comes from, and says who builds it.

## How I checked

- SE-011 itself: `references/schneider/Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf`, read with pdfinfo, pypdf and page renders.
- Plot: the scratch job "Elm Street W" Rev 6 (16 pages), issued on the branch of PR #206.
- Good practice, three public sources:
  - VA master spec 28 05 00, "Common Work Results for Electronic Safety and Security", section 1.6.F (what security shop drawings must hold): https://www.wbdg.org/FFC/VA/VAASC/VA%2028%2005%2000.pdf
  - Los Alamos CAD Standards Manual CSM200 R5.2, sections 204 to 213 (bar scales, north arrows, key plans, keyed notes, cross references, text height): https://engstandards.lanl.gov/CSM/pdfs/CSM200-R5.2.pdf
  - UCLA Capital Programs, Drawings Submittal Guidelines 2022 (PDF sets: bookmarks, searchable text, sheet index): https://www.capitalprograms.ucla.edu/file/pdf/02-Drawings-Submittal_Guidelines-2022-01.pdf

## Where SE-011 is weak (found in the file, not guessed)

1. **No bookmarks, no links, no title.** The outline is empty. All 493 annotations are squares (revision marks). A reviewer who reads "A1 (SEC-L01)" in a Point Schedule pages by hand to the detail.
2. **Stray template text inside the PDF.** "Title goes here", "Top of plywood", "Line up stencil with this line" sit in the page text of SEC-G01 and SEC-L01. Search finds them.
3. **Title block data does not agree across sheets.** Job number reads NC22N5380, NC22N52380 and NC22N2380 on different sheets. Revision dates on SEC-B03 (4/22/2024, 1/24/2025, 1/24/2025) differ from the Drawing List (4/5/2024, 8/2/2024, 5/6/2025). "Systems Description" is left as the placeholder words on plan sheets.
4. **Plans carry no north arrow, no bar scale, no key plan.** SEC-B03 has a text scale only. A print at another size cannot be measured.
5. **Notes are a plain list.** No note is keyed to the spot it is about.
6. **No camera view cones.** A reviewer cannot see what a camera covers.
7. **No cable lengths, no counts by floor.** The riser says "(52) A1" per closet; no sheet says how many of each device, where.

## What Plot already does that SE-011 does not

Checked on Elm Street W Rev 6:

- Bookmarks ("B01 First Floor Plan") and page labels on every Sheet; PDF layers a reader can switch.
- File Title and Author (new, PR #206).
- **Links (new, PR #206): any text that names another Sheet opens it.** Drawing List rows, "See C01", "A8 (L01)", the Cable Schedule's Sheet column. Nothing is drawn; the print is the same.
- One source for title block data, so job number, dates and revisions cannot disagree.
- North arrow and key plan on plans. Bar scale (new, PR #206).
- Camera cones with DORI bands.
- Cable Schedule with a length, a Typical and a Sheet for every cable.
- Device Count and Bill of Materials with a "Where" column (count by floor); Legend with Qty.
- Revision clouds that follow what changed since the last issue (new, Device moved, changed, deleted).

So on a job with a clean plan, Plot is already ahead on items 1, 3, 4, 6 and 7. The look brief does not score any of them.

## What is still missing, by rank

| # | What | Why (source) | Owner | State |
|---|---|---|---|---|
| 1 | Typical codes link to their detail: "A6" in a schedule cell or a plan bubble opens the A6 detail Sheet | Follows from links; VA 1.6.F.1.k and F.2 ask each door and camera row for its standard detail | lead thread | done Nov 10, PR #206 |
| 2 | Every Door and Camera schedule row names its plan Sheet and its detail | VA 1.6.F.1.k (door schedule: "floor plan and standard detail references"), F.2 (camera schedule: "floor plan sheet ... standard detail") | schedules thread | to check and fill |
| 3 | No text under 4.5 pt on 11x17 (1/8 in on Arch D) | LANL 212.1D; VA 1.6.F.1.a. Look 5 found 4.4 pt tags (Hillsdale) and small wall-table text | tag fit thread, tables thread | open faults already listed |
| 4 | Keyed notes on plans: a numbered mark at the spot, the note list on the same Sheet | LANL 213.9 (numbered per sheet from 1, legend on the same sheet) | tag fit thread (owns note boxes) | to build |
| 5 | North arrow and bar scale on every plan by default; key plan on every partial plan | LANL 205.2A, 207.1A, 206.1A | lead thread | done Nov 10, PR #206: Plot now draws its own bar scale beside the north arrow on every plan with a scale set (it had none; the arrow and key plan were there). Plans with no scale (Camden, the Cape May satellites, Hazlet) get none |
| 6 | Power: each power supply's load and battery hours as a small table | VA 1.14.B, 1.6.F.6 | schedules thread | part there ("0.00 A" totals were fixed in pass 5) |
| 7 | Excel hand-off matches the printed schedule (Description and Location are blank today) | VA 1.6.F.3 asks loading sheets as Excel files | schedules thread | sent Nov 10 |
| 8 | Clean backdrops: 7 of the 14 "worse" jobs are worse for the source picture alone | LANL 204 (legible plans) | rebuild hub | waiting on plain plans |

## The "better" test for the look brief

A job is BETTER than SE-011 when it is EQUAL on looks and passes all of these. Each can be checked from the PDF alone.

1. Click three references (a Drawing List row, a "See ..." note, a detail reference in a schedule). Each opens the right Sheet.
2. Bookmarks list every Sheet by number and title.
3. Every plan Sheet shows a north arrow and a bar scale; every partial plan shows a key plan.
4. Search the PDF for a device tag from a plan. It is found once on the plan and once in each schedule that lists it, and those rows name the plan Sheet and the detail.
5. Counts agree: Legend Qty, Device Count and the number of bubbles on the plans.
6. Every camera shows what it sees (a cone).
7. Every cable has a length and both ends.
8. No text under 4.5 pt at 11x17 in the drawing field (plans, schedules, risers, details, notes, legends). The title block's company address and property notice do not count: the rule (LANL 212.1D) is for the drawing field, and SE-011's notice is as small.
9. Job name, address, job number and revision rows read the same on every Sheet; no placeholder or template words anywhere in the text.

SE-011 fails 1, 2, 3, 6, 7 and 9.

## The machine check

`plot job check <job>` (src/document/set-check.ts) runs all nine checks on the set as Issue would print it and writes nothing. For check 5 it names a symbol on the plans that the Legend leaves out, a Device the job buys that no plan of the set shows, and a new Device on a plan that the Device Count misses. Existing Devices are on the Legend only, by design, so the two totals may differ by them. Rules: head-end gear (ACP, switch, NVR) is a labelled box with no bubble by the Nov 3 tag ruling, so check 4 does not look for its tag on the plan; a cable has a far end when its To or its Closet is filled (a switch by others leaves To blank); a plan Sheet with no plan under it (a pole Sheet) is left out of the north arrow, bar scale and cone checks; a Sheet with its own site (`plot sheet own-site`) is left out of the Site and Address check.

## In the Issue dialog

Issue lists the same faults before the PDF goes out, each with Show me, and none stops the issue (the pattern of Revit's warnings list and of Preflight in Acrobat and Bluebeam: a list, a way to each fault, no block).

- Live, read off the job when the dialog opens (src/document/issue-better.ts): a title block line that reads two ways across the set, a camera that shows no view, a cable with no far end (To and Closet both blank). Plans with no scale and cables with no length were there already.
- On demand, "Check the printed set": Plot draws the pages and reads them back (src/document/set-check.ts) for drawing text under 4.5 pt on 11x17 and for Devices on a plan that no schedule lists.

## How text height is measured

Height is the glyph's height: the font size through the page's vertical scale (`pageTexts` in src/document/pdf-links.ts). A word pressed narrower keeps its height, so a 4.5 pt tag pressed to 80% reads 4.5 pt here and in pdf.js. PyMuPDF's span size follows the pressed width and reads lower (4.2 to 4.4 pt); do not use it for this rule. Any read-back test should call `pageTexts` so the two never disagree.

How far a word may be pressed: no drawing standard we found gives a number. Plot's floor is 0.8 (`SQUEEZE_MIN` in tag-bubble.ts, `PRESS_FLOOR` in set-check.ts): the usual CAD floor for a text style's width factor, and near Arial Narrow's 82%. `plot job check` lists words pressed further for the eye; it is not a fault.
