# The front of a Schneider set: cover, legend, drawing list, notes

What sits in front of the floor plans in every Schneider shop-drawing set, what each sheet holds, and where Plot can fill it for Isaiah.

Source PDFs: `references/schneider/` (see its README). Page numbers below are PDF pages, counted from 1.

## Short version

- Every Schneider security set opens with the same three sheets in Section A: a **Title Page**, a **Legend Page**, and a **Table of Contents** (the drawing list). Order and numbers drift a little between jobs.
- There is **no separate General Notes sheet** in any of the four jobs. Notes that apply to the whole set sit on the cover (Columbia) or on the typical-wiring sheets in Section J.
- Every front sheet uses the **same title block** as a floor plan. The drawing title changes ("Title Page", "Legend Page", "Table of Contents"). Scale always reads `None`.
- The cover is almost all project data Plot already knows or could know: project name, address, submittal number, system, date, project number, revision, and a "reflects changes up to" line.
- The legend is a **company master list, trimmed per job**. It shows only the symbols a job uses, give or take. The cable-type table and the tag-grammar box also change per job.
- The drawing list is a **hand-kept Excel table** pasted on the sheet. One row per Sheet, one X column per revision. It drifts: SE-011's list misses a sheet that is in the PDF. Plot can build this table from its own Sheets and revisions and never be wrong.
- Letter-size transmittals and GC compliance forms come before the cover in some PDFs. They are not Schneider drawings and are not in the drawing list.

## What is in the front of each set

Sheet paper is ANSI B (17 x 11 inches, landscape) on every Schneider sheet. The title block is `Drawing Size: ANSI B`. Letter-size pages are the outside forms.

| Job and package | PDF page | Sheet | Title on the title block |
|---|---|---|---|
| Rock Center Hotel, SE-011 security, Rev 2 (5/6/2025) | 1 | SEC-A01 | Title Page |
| | 2 | SEC-A02 | Legend Page |
| | 3 | SEC-A03 | ACS Terminations Legend |
| | 4 | SEC-A04 | Drawing List |
| | 55 | SEC-I01 | ACS Terminations Legend (same sheet again, filed under I) |
| Rock Center Hotel, SE-016 guest-room data, Rev 0 | 1 | none | Letter of transmittal (letter size) |
| | 2 | SE-T-A01 | Title Page |
| | 3 | SE-T-A02 | Drawing List and Legend Page (one sheet) |
| Rock Center Hotel, SE-014 telecom rooms and racks, Rev 1 | 1 | none | Letter of transmittal |
| | 2 | SE-T-A01 | Title Page |
| | 3 | SE-T-A02 | Drawing List (no legend sheet at all) |
| Rock Center Hotel, SE-015 AV (drawn by Elyon Systems) | 1 | none | Letter of transmittal |
| | 2 | none | Schneider "Shop Drawings Submittal" cover form, with the GC review stamp |
| | 3 | Page 1 of 16 | Elyon "Cover Sheet": table of contents, symbol legend, revision history |
| Rock Center Hotel, IDF coordination; intercom as-built; supplemental sheets | | | No front matter. These are loose sheets. |
| 550 Madison, Rev 2 for review (3/19/2021) | 1 | SEC-A01 | Title Page |
| | 2 | SEC-A02 | Legend |
| | 3 | SEC-A03 | Table of Contents |
| 550 Madison, Rev 2 submittal (4/28/2021) | 1 | none | Letter of transmittal |
| | 2 to 4 | SEC-A01 to A03 | Same three sheets as above |
| Columbia Site O, SE-004 Rev 4 (3/1/2024) | 1 | none | Letter of transmittal |
| | 2 | SEC-A01 | Title Page (with a numbered Notes list) |
| | 3 | SEC-A02 | Table of Contents |
| | 4 | SEC-A03 | Legend Page |
| Project Galaxy core and shell, SE-017 Rev 3 (4/26/2023) | 1 | SEC-A01 | Title Page |
| | 2 | SEC-A02 | Legend Page |
| | 3, 4, 5 | SEC-A03 (three times) | Table of Contents, one per bundled sub-set (plans and risers; enclosures; turnstiles) |
| Galaxy fitout package 1, SE-008 Rev 1 | 1 to 3 | SEC-A01-P1 to A03-P1 | Title Page, Legend Page, Table of Contents |
| Galaxy fitout package 2, SE-009 Rev 4 | 1 | none | GC submittal compliance certificate |
| | 2 | none | Letter of transmittal |
| | 3 to 5 | SEC-A01-P2 to A03-P2 | Title Page, Legend Page, Table of Contents |
| Galaxy fitout package 3A, SE-012 Rev 0 | 1, 2 | none | Compliance certificate, transmittal |
| | 3 to 5 | SEC-A01-P3A to A03-P3A | Title Page, Legend Page, Table of Contents |
| | 28 to 30 | SEC-A01 to A03 "All Packages" | A second front (cover, legend, list) for the shared typicals, stamped "For Reference Only" |
| Galaxy fitout package 4, SE-014 Rev 0 | 1 to 3 | SEC-A01-P4 to A03-P4 | Title Page, Legend Page, Table of Contents |

Patterns worth noting:

- **Section A is always the front.** Numbers run A01, A02, A03 (A04 on SE-011). Which of legend and list comes second is not fixed: Columbia puts the list at A02, every other job puts the legend at A02.
- **The drawing-number prefix names the system.** `SEC-` for security, `SE-T-` for telecom. Galaxy fitouts add a package suffix (`-P1`, `-P3A`) and split big floors into west and east halves (`SEC-B01W-P1`).
- **One PDF can hold more than one set.** Galaxy core and shell has three drawing lists all numbered SEC-A03. Fitout 3A carries a whole second front for a shared "All Packages" set.
- **Outside forms are never numbered** and never listed. That matches Plot's rule that `Sheet in Set` skips transmittals and outside attachments.

## The title block on a front sheet

Every front sheet carries the normal title block strip down the right edge, about 1 inch deep on 17 x 11 paper. It is the same strip as a floor plan. Read with the page turned, left to right:

![SE-011 title block strip, turned to read](img/cover/se011-title-strip.jpg)

1. Metadata grid: Systems Description, Job Number, Drawing Size, Drawing Number, Drawing Scale.
2. Project name, street, city line, then the drawing title ("Title Page").
3. An empty panel. Galaxy fitouts write the package here in large type ("Package 1 / Levels C2 and C1").
4. Revision table: `#`, `DATE`, `DESCRIPTION`, `BY`, `APP`, with a red status word beside the header ("For Record", "Submitted", "SUBMITTED", "As-Built").
5. Company block: Schneider logo and the legal line.

What front sheets do with it:

- Drawing Scale is always `None`. Plot would print `NTS` or leave it blank, per its own rule for non-plan Sheets.
- The revision rows are **the same on every sheet of the set**. They are the set's issue history, not the sheet's own.
- Rock Center's title block says Job Number `NC22N52380` on every sheet, while the cover says `NC22N5380`. The title block has an extra digit. It was typed twice by hand and nobody caught it. One source for the value would have prevented it.

## Anatomy of a cover sheet

![SE-011 cover, SEC-A01](img/cover/se011-a01-cover.jpg)

Layout on 17 x 11 inch paper, inside a rounded frame that stops at the title block:

- **Title stack**, centered left of middle, filling the top 60 percent of the frame. Arial Bold. Sizes on SE-011: 36 pt, then 24 pt lines, then two 36 pt lines.
- **Company block**, top right of the frame, about 3 inches wide by 2.5 inches tall: a large Schneider logo, then the branch ("NY/NJ" with a skyline icon), street, suite, city, main phone, service phone.
- The bottom 40 percent of the frame is empty, except on Columbia, where a numbered Notes list fills it.

The title stack, line by line, on SE-011, and where each value comes from:

| Line on the cover | SE-011 value | Where it comes from | In Plot today? |
|---|---|---|---|
| Project name (36 pt) | Rock Center Hotel | Project | Yes: title block `projectName` |
| Package line (Galaxy fitouts only) | Package 1 – Levels C2 and C1 | Typed per package | No |
| Street (24 pt) | 32 West 48th Street | Project | Yes: `site` |
| City, state, ZIP (24 pt) | New York, NY 10036 | Project | Yes: `address` |
| Submittal number | Submittal Number: SE-011 (Galaxy adds "Rev 3") | The GC's submittal log | No |
| System | Security System (Galaxy: "Security System Design"; guest rooms: "Telecom System – Guest Room Data Outlet Layout") | Systems Description, sometimes with scope added | Yes: `systemsDescription` |
| Date | 05/06/2025 | Date of the newest revision row | Yes: newest revision `date` |
| Project number (36 pt) | Project Number: NC22N5380 | Schneider's internal job number | No, and CONTEXT says avoid it |
| Revision (36 pt) | Revision 2 | Newest revision number | Yes: newest revision `number` |
| Basis line (36 pt) | (Up to Bulletin 8 – 04/24/2025) | Typed per issue | No |

The basis line says which architect or GC documents the set reflects. Seen values: "Up to Bulletin 8 – 04/24/2025", "Reflects changes up to RFI-1620 Response", "Reflects changes up to Bulletin 10", "Up to Conform Set dated 3/15/24", "Reflects changes up to Issue for Bid".

Variations:

- **550 Madison (2021)** is the older style. Only three lines: "550 Madison Ave - SEC", the address, and the job number, all in one bigger font. No logo block, no date, no revision.
- **Columbia** packs the stack tighter to free the bottom half for a numbered **Notes** list. The notes answer reviewer comments and point to other sheets ("See SEC-L01 through SEC-L05 for typical door wiring"). See the general notes section below.

![Columbia cover with notes](img/cover/columbia-a01-cover-notes.jpg)

- **Company address moves.** Columbia (2024) prints Secaucus. SE-011 (2025) and Galaxy print Lyndhurst. So the company block is template data that gets edited, not fixed art.
- **Elyon's AV cover** (a subcontractor inside a Schneider package) is a different animal: a table of contents by page ("Page 1 … Page 16"), a colored symbol legend, and a "Revision History" bullet list, all on one sheet. Its title block prints the sheet as `1/16`, which is Plot's `Sheet in Set` idea.

![Elyon AV cover sheet](img/cover/rch-av-elyon-cover.jpg)

## Anatomy of a legend sheet

SE-011's Legend Page (SEC-A02, PDF page 2) is the model. The same layout appears on 550 Madison, Columbia, and every Galaxy package.

Three columns fill the frame from left to right. Each has a bold heading with a rule under it.

**Column 1, about 3.8 inches wide: Symbols.** One row per device kind: the symbol, its name, and an italic key for the small letters drawn beside it.

![SE-011 symbols column](img/cover/se011-a02-symbols.jpg)

- The small letters are **subtype marks**. "T" next to Push Button means P (panic), R (door release), or X (request to exit). Card Reader has T1 (online or offline) and T2 (wireless, mullion, long range, keypad). Intercom has T1 (audio, video, area of refuge) and T2 (master or substation).
- Many symbols are just a box with the abbreviation in it (JB, PS, CPS, UPS, ACP, NVR, RACK, SW). A few are drawn pictures (card reader, door contact, camera, motion detector, speaker).
- When the list is long it spills into column 2 under "Symbols (continued)", followed by wiring glyphs: terminal block, circuit breaker, power supply, transformer, resistor, relay coil, dry contacts.
- Order is loosely by system: doors and readers first, then detectors, cameras, intercom, then boxes and head-end gear.

**Column 2, about 3.8 inches wide: Abbreviations, then Device Labeling.**

- Abbreviations: an alphabetical two-column list, code and meaning, about 40 to 55 rows (ADO Automatic Door Operator … WAN Wide Area Network). It ends with "For other abbreviations see Symbols".
- Device Labeling: a diagram of the **tag bubble**. A circle split in three: the point name on top (`XX-YY-ZZ`), cable type bottom left (`AA`), typical detail bottom right (`BB`). Leader lines run to three short explanations.

![SE-011 device labeling box](img/cover/se011-a02-device-labeling.jpg)

The point-name explanation is **the job's tag grammar written out**: XX is the device type (a code list: D door, DC door contact, C camera, CR card reader …), YY is the floor (optional), ZZ is the number per type. This box changes with the job:

- Galaxy core and shell uses `X-YY-ZZ` with one letter per system (A intrusion, B access door, C camera, E intercom).
- Galaxy "All Packages" has two bubbles, one for access control (`XXX-RYY-ZZ`: building number, panel, port) and one for video (`XXX-YYY-CZZ`).
- Rock Center guest-room data uses `XX.YY.ZZ` (IT room floor, outlet floor, number) and a three-part detail reference that points at the architect's detail pages.

![Galaxy core and shell device labeling](img/cover/galaxy-cs-a02-labeling.jpg)

**Column 3, about 6.5 inches wide: Cable Types.** A table: Type, Description (gauge and conductors, like `18AWG – 6C`), Applications, Installation (Plenum, Indoor), Manufacturer, Part No. Composite types bundle other types for one door (`L` = L1, L2, L3, L4 for a card-reader door). Footnote: "Equivalent cable may be substituted with prior approval". This is the `AA` in the bubble.

### Is the legend only what the set uses?

Mostly yes. The legend is a company master list, trimmed by hand for each job.

| Set | Symbol rows | Notes |
|---|---|---|
| 550 Madison | about 39 plus wiring glyphs | Biggest. Adds PTZ, long-range reader, horn/strobe, turnstile controller, intrusion keypad. |
| Galaxy "All Packages" | about 35 plus wiring glyphs | Master list for typicals shared by every package. |
| SE-011 Rock Center | 25 | No wiring glyphs. Adds wireless lock gateway. |
| Columbia | 15 plus terminal and contact glyphs | Adds keyswitch, badge camera, badge printer. Card reader note sends you to the L sheets for door hardware. |
| Galaxy core and shell | 14 | Adds barcode reader, turnstile control panel, "Elevator Emergency Stop Relay (By Other)". |
| Rock Center guest-room data | 1 | One outlet symbol, one cable type. The legend shares a sheet with the drawing list. |
| Rock Center telecom racks | 0 | No legend at all. |

Changes to the legend between revisions get a revision triangle beside the row, the same as on a plan (Galaxy: a "2" triangle next to Access Control Panel and the cable table).

### The second legend on SE-011

SEC-A03, "ACS Terminations Legend", is a naming legend for the access-control head end: enclosure and board naming (`XX#-YY-ZZ`), enclosure and board type codes, a wire color chart (Black BK BLK …), wire label abbreviations (`CR-[door ID]` card reader cable), and a one-line bus and power diagram. It prints again as SEC-I01. It belongs with the panel and typicals work more than with the cover, and is noted here only because it sits in Section A.

## Anatomy of a drawing list

Schneider calls it "Drawing List" (Rock Center) or "Table of Contents" (everyone else). It is an Excel range pasted onto the sheet; the little blue handles at the table corners give that away.

![SE-011 drawing list, top of the first column](img/cover/se011-a04-drawing-list.jpg)

**Columns.**

1. Drawing Number (SEC-B01).
2. Drawing Description, the same words as the sheet's drawing title ("Floor Plan - Floor 3"). Long titles wrap to two lines ("Typical Floors 11-14 / (Marketing 11-12,14-15)").
3. One narrow column per revision. An `X` means the sheet went out in that issue. A blank means it did not.

**Rows.** One per sheet, sorted by drawing number. That sort groups the rows by Section letter, but there are **no Section headings** inside the table. There is **no page-number column** and no "3 of 12" count. Only Elyon's AV cover lists pages.

**Revision columns vary by set.**

| Set | Revision headers |
|---|---|
| SE-011, guest-room data, telecom | `0 1 2 3 4` under a "Revision Number" banner. Five columns, even when only three are used. Five matches the five revision rows in the title block. |
| Columbia | `Rev 0` … `Rev 4` |
| Galaxy core and shell | `Rev 0` … `Rev 3`, turned on end |
| Galaxy fitouts | Named: `Submittal`, `Revision 1`, `Revision 2` … turned on end |
| 550 Madison | Named and dated: "FLOORPLAN & RISER REVISION 0 6/25/2019", "CONFORMED SET REVISION 1 12/23/2019", "REVISION 2 03/19/2021" |

![550 Madison list with named, dated revision columns and a cloud on the newest](img/cover/m550-a03-toc-named-revisions.jpg)

**What the X pattern shows.**

- Sheets that were added later start blank. SE-011's SEC-H12 to H14 and SEC-I05A to I05C have no X in Rev 0. 550 Madison's I and J sheets appear only in Rev 2.
- Sheets can drop out. Columbia's SEC-C02 and most J sheets have no X in Rev 4. So X means "in this issue", not "exists".
- Galaxy core and shell has no cover in Rev 0 and Rev 1. The Title Page joined at Rev 2.
- The newest column is often wrapped in a revision cloud with a triangle (550 Madison, Columbia).

**Layout.** On SE-011 the list runs 98 rows, so it breaks into two side-by-side tables, each about 5.3 inches wide, with the heading repeated. Galaxy core and shell does the same. Short lists sit top left and leave the rest of the sheet empty.

**Extra tables on Rock Center lists.** Below the second column:

- **Revision Log**: Revision Number, Revision Date, Project Number, Project Description, Revision Description. This repeats the title block's revision rows.
- **Pending RFI Log**: GC RFI Number, SE RFI Number, RFI Description ("SE-RFI-042 Security Drawings discrepancy vs SKC-338").

![SE-011 revision log and pending RFI log](img/cover/se011-a04-revision-and-rfi-log.jpg)

**Combined sheet.** When the set is small, the list and legend share one sheet. Rock Center guest-room data (SE-T-A02, "Drawing List and Legend Page") puts the list on the left half and a one-symbol legend on the right. That list also names 21 architect detail sheets (A-700 to A-720) bound into the set.

![Guest-room data: list and legend on one sheet](img/cover/rch-guestroom-a02-list-and-legend.jpg)

**Package sets.** Galaxy fitout lists carry the package in the number (`SEC-B01W-P1`) and the package name in the title block's empty panel.

![Galaxy fitout package 1 table of contents](img/cover/galaxy-fitout1-a03-toc.jpg)

**The hand-kept list drifts.** Checked against the actual PDF pages:

- SE-011 lists 98 sheets. The PDF has 99. **SEC-G05 (PDF page 40, a wall layout) is missing from the list.**
- SE-011 lists SEC-I01 "ACS Terminations Legend", the same content as SEC-A03.
- Columbia's list runs past the bottom of the frame. The last row, SEC-O02, is cut in half.

A list that Plot builds from its own Sheets cannot miss a sheet or overflow the frame.

## General notes

No job has a General Notes sheet. Set-wide notes land in three places:

1. **On the cover.** Columbia's Title Page has "Notes:" and a numbered list. Most items point to other sheets ("See SEC-K02 for typical intercom wiring"). Some explain a drafting choice ("We do not show door contacts and request to exit information for card reader doors on floorplans to reduce drawing clutter"). Some log what changed ("Camera locations changed per ASK 164 R1"). One paragraph lost its number, so the list reads 1, 2, (blank), 4. Hand numbering broke.
2. **On the legend.** Footnotes under the cable table ("Note 1: Proper lock cable to be selected based on field conditions").
3. **On the typicals.** "General Notes" boxes on SEC-J sheets ("Wire Fail-Safe locks to NC/Comm terminals"). The typicals study covers these.

Floor-plan notes are per sheet, which Plot already does with its Notes frame.

No sheet has an abbreviations page of its own. Abbreviations always live on the legend.

## What stays the same and what changes

| Part | Same on every job | Changes per job |
|---|---|---|
| Section A holds the front | Yes | How many sheets (2 to 4), and whether legend or list comes second |
| Title block | Layout, field names, company block, legal line | Every value; the status word; the package panel |
| Cover layout | Centered title stack, company block top right | Package line, basis line, cover notes; 550 Madison's older plain style |
| Company block | Logo, branch, phones | Office address (Secaucus, then Lyndhurst) |
| Legend layout | Three columns: Symbols, Abbreviations and Device Labeling, Cable Types | Which symbols, which abbreviations, which cables |
| Abbreviation meanings | Almost word for word | A few extra codes per job |
| Device Labeling box | The split-circle bubble and three leaders | The tag grammar itself |
| Drawing list | Number, description, X per revision | Header style, extra logs, split into two tables when long |
| Drawing number prefix | `SEC-` for security | `SE-T-` for telecom; package suffix on Galaxy fitouts |

## What Plot could fill in, and what Isaiah types

What Plot has today (from `src/document/`): Sections with letters and titles (A Cover, B Floor plans, C Risers, D Schedules). Sheets with a Drawing Number id (B01), a `kind` that already includes `cover`, `key`, and `legend`, and a title block per Sheet with Systems Description, project name, site, address, drawing title, company chrome, a For Record switch, and five revision rows (`#`, date, description, by). A Stencil of Categories, Series (the tag grammar as ordered pieces), and Blocks with a Figure. Devices placed on Sheets.

**Plot can fill these by itself:**

- **Cover title stack**: project name, street, city line, Systems Description, date and number of the newest revision. All already in the title block.
- **Every front sheet's title block**: same fields as any Sheet. Drawing Scale blank or `NTS`.
- **Drawing list**: every Sheet in Section order, with its Drawing Number and drawing title. No missing sheets, no overflow: split into side-by-side columns, then onto a second list sheet, when it runs long.
- **Revision columns in the list**: one column per issue, X where that Sheet was in the issue. This needs Plot to remember issues (see below).
- **Key symbols**: every Block that has at least one Device placed on an issued Sheet, drawn with its own Figure and name. That gives "only what the set uses" for free, which Schneider does by hand.
- **Device Labeling box**: written from the Series pieces. A Series of `C`, floor, sequence reads "C refers to camera, floor number, then the number per type".
- **Abbreviations**: the codes that appear in the set's tags, pulled from a company master list.

**Plot needs new data for:**

| Data | Why | Where it would live |
|---|---|---|
| A set-level list of issues (number, date, description, by, status word) | Today each Sheet owns its own five revision rows. Schneider's rows are the same on every sheet, and the drawing list needs to know which Sheets went out in which issue. | Project |
| Which Sheets were in each issue | The X marks. Could be recorded when Plot prints the set. | Each issue |
| Submittal number (SE-011) | Cover line | Project or issue |
| Basis line ("Up to Bulletin 8") | Cover line; changes every issue | Each issue |
| Package name and levels | Cover line and title-block panel on multi-package jobs | Project |
| Status word | Schneider uses Submitted, For Record, As-Built. Plot has only a For Record on/off switch. | Each issue |
| Block abbreviation code and display name | Key rows and the abbreviations list. The Series text (`C`) is close but not the same thing: a dome and a PTZ share `C` but are two Key rows. | Block |
| Block subtype marks ("T: P panic, R release, X exit") | Key row note | Block |
| Company abbreviation master list | Abbreviations column | Template |
| Cable types table | Legend column 3 and the `AA` in the tag bubble | Later, when Cable is real |
| Optional RFI log | Rock Center lists carry one | Project, optional |

**Isaiah types:** the basis line, the submittal number if EDC has one, cover notes, package names, any abbreviation that is not in the master list, and anything he wants to hide from the Key.

## Questions for Isaiah

1. ❓ Should every Plot set start with a cover, a Key, and a drawing list as their own Sheets in Section A?
   ➡️ Yes. A01 cover, A02 Key, A03 drawing list, created when the Project is made, each with the normal title block. That is what all four Schneider jobs do.

2. ❓ On a small job, can the Key and the drawing list share one Sheet?
   ➡️ Yes, as an option. Rock Center's guest-room set does this. Default to two Sheets.

3. ❓ Should the Key show only the Blocks that are placed somewhere in the set?
   ➡️ Yes, filled in by Plot, with a way to add or hide a row by hand. Schneider trims the list by hand every job, and a Key that lists devices we did not install looks careless.

4. ❓ Should revisions belong to the whole set instead of each Sheet?
   ➡️ Yes. On every Schneider sheet the revision rows are the same, and the drawing list needs one list of issues to make its X columns. A Sheet that was not in an issue simply has no X.

5. ❓ Should Plot record an issue when you print the set, and mark the Sheets that were in it?
   ➡️ Yes. Printing asks for the revision number, description, and basis line, then stamps the X marks. No hand-kept list to drift, like the sheet SE-011 forgot.

6. ❓ How should the drawing list label its revision columns?
   ➡️ The revision number with its date under it, and a revision cloud on the newest column. That is the 550 Madison style, and it tells a reviewer when each column went out.

7. ❓ Does the cover print a project number or job number?
   ➡️ No. Plot's title-block rule already says not to invent one. If EDC has a real number you use with the customer, we add it to the cover then, from one field, so it can never disagree with itself the way Rock Center's did.

8. ❓ Does EDC number its submittals, like Schneider's "SE-011"?
   ➡️ Make it an optional cover field. If it is blank, the line does not print.

9. ❓ Where do set-wide notes go?
   ➡️ A numbered Notes frame on the cover, the same Notes tool as the floor plans. No separate General Notes Sheet; no Schneider job has one.

10. ❓ Should the status word be more than "For Record"?
    ➡️ Yes. A short pick list: Submitted, For Record, As-Built, or none. Schneider uses all three.

11. ❓ Should the abbreviations list come from one company master list?
    ➡️ Yes. Keep the master list on the Template, print only the codes the set uses, and let you add one-off codes per job.

12. ❓ Should the Key carry a cable-types table now?
    ➡️ Not yet. Cable is reserved on the Device but not real. Add the table when Cable is built.

## Source notes

- SE-011's cover and list were checked page by page with PyMuPDF text extraction. The G05 gap and the NC22N52380 typo come from the extracted text, not from the images.
- Font sizes on the SE-011 cover come from the PDF's text spans.
- Symbol counts are counted by eye from 90 dpi renders. Treat them as close, not exact.
