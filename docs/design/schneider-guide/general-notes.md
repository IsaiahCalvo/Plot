# General notes

Schneider has **no separate General Notes sheet** in any reference set (`docs/reference/schneider/study/cover-and-front.md`). Notes live on the sheet they apply to: upper right of a plan, in the title block's blank panel on a riser, under a wall layout or panel layout, at the foot of a detail, and, on Columbia, in a numbered list on the cover. This file measures each placement.

![Plan note, riser notes in the title block, and Plot's plan notes](img/general-notes.png)

Measured with PyMuPDF spans on SE-011 p9, p12 (plans), p30 (riser), p37 (wall layout), p43 (panel layout), p72 (terminations), p95 (camera detail), and Columbia Site O p2 (cover).

## Placement and type [M]

| Sheet | Where | Heading | Items | Face, size | Line pitch | Numbers |
|---|---|---|---|---|---|---|
| Floor plan (p9, p12) | upper right of the drawing area, x 789, y 44.6 (26.6 pt below the frame) | `Note:` | `1.` at x 792.8, text at x 806.9 | Arial Narrow 6.29 | 15 pt from heading to item | hanging indent 14 pt |
| Riser (p30) | title block blank panel, x 1132.2, y 337.6 to 433, typed across the 68 pt strip, not turned | `Note:` | flush left with the heading | Arial 5.04 | 6 pt inside an item, 12 pt between items (a blank line) | number then text, no hanging indent |
| Wall layout (p37) | under the key notes, x 80.6, y 622 | `Notes:` | flush left | Arial 6.96 | 8.4 pt | `1.` inline |
| Rack elevation (p39) | bottom of the column, y 685 | `Note:` (Arial Bold 6.96) | flush left | Arial 6.96 | | `1.` inline |
| Panel layout (p43) | bottom left, x 82, y 642 | `Note:` (Arial Bold 9.96) | x 84, 9.6 pt apart | Arial 8.04 | 9.6 pt | `1.` inline |
| Terminations (p72) | bottom left of the cell, x 96.2, y 614 | `Note:` | flush left | Arial 5.04 | 12 pt | `1.` inline |
| Camera detail (p95) | under the mounting views | `Note:` (Arial Bold 5.04) | flush left | Arial 5.04 | | none |
| Columbia cover (p2) | lower half of the frame, x 83, y 339 to 741 | `Notes:` | flush left, wrapped lines back to x 83 | Arial Bold 13.98 | 16.8 pt inside an item, 33.6 pt between items | `1.` inline, no hanging indent |

Rules [I, from the table]: the heading is `Note:` (one note or a short list) or `Notes:`, followed by numbered items `1.`, `2.`; the notes sit in the sheet's top right (plans) or under the drawing they explain (everything else); type is the body size of that sheet; numbers are never circled or boxed. A revision delta (Calibri 8.04 in an 18 pt triangle) goes beside a changed note.

## Wording to keep [M, `pdftotext`]

- Plan: `Hold Open devices, Non-ACS door operator and ADA push buttons are furnished and installed by others.`
- Riser: `Each Access Control Panel (ACP) required 120VAC (by others).`, `Each Access Control Panel (ACP) required a Fire Alarm Relay (by others)`, `Per RFI-567 response, Floor 1st – 4th access control devices terminate to the MDF.`, `Pending SE-RFI-042 response.`
- Layouts: `See SEC-H series for enclosure details.`, `Provide Cable Sleeve to protect cables crossing the panel door hinge.`, `See SEC-I series for termination details`.
- Columbia cover: `See SEC-K02 for typical intercom wiring and installation details.`, `See SEC-L01 through SEC-L05 for typical door wiring and installation details.`
- Pointers name a sheet series (`SEC-H series`) or a range (`SEC-L01 through SEC-L05`); a single sheet is `See SEC-G02`.

## Plot today vs Schneider

Sample School B01 notes (from `plot job new`) and H02 notes, 11 x 17 (Arch D in brackets).

1. **Plan notes match (2026-10-07):** 6.29 pt, 15 pt from the heading to the first item, 3.8 pt number indent and a 14.1 pt hanging indent, on the desk and in the PDF (`src/document/notes-layout.ts`). Plot sets Liberation Sans (Arial metrics), not Arial Narrow.
2. **Hanging indent matches** (see 1).
3. **Panel notes are 3.9 pt** (8.5) under a 5.04 pt `Notes` heading with no colon; Schneider's are 8.04 pt under a 9.96 pt bold `Note:`.
4. **Riser has no notes;** Schneider uses the title block's blank panel for them.
5. **Plot's plan note wording** ("Home run each cable to the closet the Cable Schedule names for it…") follows `docs/ui/writing-rules.md`; Schneider's notes are short statements of who furnishes what and pointers to other sheets. Both styles are fine; keep the pointer form (`See SEC-L01 through SEC-L05 …`) when a note sends the reader to another sheet.
