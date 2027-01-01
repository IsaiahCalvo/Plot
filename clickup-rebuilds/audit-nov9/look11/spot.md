# Look pass 11, spot check of five re-issued sets (Nov 10)

PDFs read: the 10:22 to 10:25 issue of each job, copied to scratch at about 10:40. Every page was rendered and looked at (changed plan Sheets at 80 dpi plus 200 dpi crops; other Sheets as four-up montages at about 60 dpi, so fine text on schedules was checked by pdftotext, not by eye). Sheet numbers in title blocks, Drawing List, schedule Sheet columns and notes were compared by text. No job file was changed.

Severity: high = wrong on the face of the set; medium = a reader would notice or be misled; low = cosmetic.

## 1. South Amboy (29 pages) — split is sound, small items only

Checks that passed:
- Match line reads on both: B01 "MATCH LINE — SEE B02", B02 "MATCH LINE — SEE B01", same building line (through 442 / 443 / Comp. Lab 444).
- No Device or bubble is cut at the split. Each Device prints on one Sheet only (B01 30, B02 39).
- Drawing List matches all 29 title blocks (B01 North West, B02 North East, B03 West, B04 East, B05, B06).
- Sheet columns (Cable Schedule, Patching Schedule, Point Schedule): every Device row names the Sheet the Device is drawn on. No stale number found.
- Notes that name a Sheet are right: B01/B02 note 8 "IDF 1, see B03"; B03 note 5 "MDF (B02)"; B05 note 4 "see B06"; C01 "See C02 / See C03".
- Key plans on B01 to B04 are in place and hatch the right half. Bar scales measure right (3/64" and 1/32").
- Cable lengths: every cable row has a length.

Findings:
| Page | What | How bad | Data or code |
|---|---|---|---|
| p4 B01 | The plan fills only the left half of the Sheet; the right half is empty apart from the Notes. At 3/64" the west piece is narrow, so it reads as lopsided beside B02, which is full. | low | job data (crop / placement) |
| p4 B01, p5 B02 | The backdrop runs about 3/4" past the match line on both Sheets, so the door bubble "28" and room names print clipped at the cut edge on B01 ("Cl", "Lib / Media", half of "28"). | low | job data (crop) |
| p4, p5 | All 69 Devices on B01 and B02 have length "Estimate: no route drawn"; B03 and B04 are mostly "Typed length". The job file has no typed length on any B01/B02 Device. I could not tell whether that was already so before the split (history only goes back to 10:14 today). Worth a check that the split did not drop typed lengths. | medium if lost, else none | job data |
| p9 B06 | Key plan floats mid-height at the right (about 1.2" above the bar scale) instead of beside the bar scale as on B01 to B04, and its "KEY PLAN" caption is larger and blue, not the small black bold used elsewhere. | low | job data (a placed picture, not the Sheet key plan) |
| p9 B06 | The enlarged backdrop is cut on the right through "Boiler Room" and "49", with blank paper beyond the cut. White erase patches near "Office" leave ragged gaps in the walls. | low | job data |
| p9 B06 | ACP-P1-01 bubble has no lower half (no Cable / Typical), while SVR-P1-01 beside it shows A1 / M3. Same on B02 for ACP-1-01 to 03, so it is consistent, just noted. | low | job data |

## 2. Hazlet Schools (14 pages) — B02 clean for position

Checks that passed:
- B02: all 20 Devices plus PA-1-02 are on the plan, none off it. Compared against the Nov 3 check PDF: every Device sits in the same room spot as before the enlargement (SPK-1-04 to 1-20, HRN-1-03 to 1-05).
- B01: the smears are gone; backdrop is even.
- Drawing List matches the 14 title blocks. Sheet columns agree with the plans. Notes say "See C01", which exists.

Findings:
| Page | What | How bad | Data or code |
|---|---|---|---|
| p5 B02 | White erase patches are much larger than the symbols and wipe out room names and wall lines: rooms 9, 11, 12, 13, 14, 15, 16, 17, 18 read as "11 W", "12 Cri lo", "14 A hi"; the walls right of room 13 and below rooms 14 to 18 have gaps; "Door 13" is half erased. Same patches were in the Nov 3 PDF (as grey), now white and more obvious at the larger size. | medium | job data (backdrop masks) |
| p5 B02 | Note 6 names "the Cafeteria" and "the corridor at Room 19", but neither name can be read on the plan (HRN-1-03, HRN-1-04 stand in unlabelled open space). | low | job data |
| p5 B02 | PA-1-02 symbol sits at the east wall of the Main Office box, on the entrance side; the office's east wall is erased there, so it reads as outside the office. Same spot as before. | low | job data |
| p4 B01, p5 B02 | "PA Head End (Main Office)" label box prints with one side missing (B01 right side only drawn; B02 right side open). | low | code (label box) or job data |
| p4 B01 | "Main office" and "Visitor Entrance" are part-erased by masks next to PA-1-01. | low | job data |
| p6 B03 | (Not changed today.) "PA Head End (Secretary)" label covers "Principal – Mrs. Van Pelt" and the start of "Main Entrance"; the plan runs to the frame on the right. | low | job data |
| p1, title blocks | Cover prints "Hazlet, NJ 07730" then "Hazlet, NJ" again. Plan Sheets' title blocks say "Hazlet, NJ"; all other Sheets say "421 Middle Road, Hazlet, NJ 07730". | low | job data |

## 3. Saddle River (19 pages) — clean on the listed checks

Checks that passed:
- B03: scale label 1/16" = 1'-0" and the bar agree (16' measures 1.0"). All 32 speakers sit in rooms or the corridor.
- B01 (3/32") and B02 (3/64") bars also agree with their labels. B02 shows nothing out of place (no earlier PDF in the folder to compare against).
- V8 / V9 detail titles ("Outdoor Cabinet Speaker, 6.5 in (Bogen A6T)", "... 5.25 in (Bogen A2T)") match the Legend, the Bill of Materials and the schedules.
- Drawing List matches the 19 title blocks; Sheet columns agree with the plans.

Findings:
| Page | What | How bad | Data or code |
|---|---|---|---|
| p9 G01, p15 V01 | Typical numbers that are not in this set: G01 key says head end "(Type V17)" (the head end here is V2); V01 note 4 and a wire label say "(Type V15)", two wire labels say "(Type V11)". The set has V2 to V10 only. | medium | code or library text (fixed numbers not mapped to the job's numbering) |
| p6 B03 | The crop cuts a room name at the left edge ("Group / ...ional" prints as "roup / ional") and some fixtures at the right edge. | low | job data (crop) |
| p6 B03 | SPK-2-24 and SPK-2-25 symbols sit on the south wall line of Corridor C04, not clearly inside it. | low | job data |
| p4 to p6 | Note 3 reads "K02 for zones and K02 for amplifier channels" (both are on K02, so correct, just clumsy). | low | job data / note text |
| p1 | Cover revision line ends with a doubled bracket: "(11/14/2025))". | low | job data |

## 4. Cape May PD (29 pages) — clean

Checks that passed:
- B01: the Notes sit clear below every camera cone (about 1/4" gap under the lowest cone). Nothing runs off the frame or under the title block; C-1-17 at the right is inside the frame.
- Dimension strings are whole on all four sides (137'-4", 125'-4" top; 42'-0" left and right; bottom chain).
- B02, B03 unchanged in look. Drawing List matches the 29 title blocks. Sheet columns agree with the plans.

Findings:
| Page | What | How bad | Data or code |
|---|---|---|---|
| p2 A02 | Intrusion Typicals run I1 to I5 then I7; no I6. | low | job data |
| p4 B01 | Note 8 ends "see I5" (a Typical, not a Sheet); fine, but a reader may look for a Sheet I5. I5 is on S03. | low | job data |

## 5. Watchung Hills (36 pages) — Drawing numbers still skip

| Page | What | How bad | Data or code |
|---|---|---|---|
| p17 to p23, p3 A03 | G numbers do not run with no skips. Title blocks read G01, G02, G04, G06, G08, G10, G12, G13. Missing: G03, G05, G07, G09, G11. The Drawing List repeats the same skipped numbers, so the two agree with each other, but the renumber after the merge did not happen. | high | code if numbers are derived (merge kept the first Sheet's number of each pair), else job data |
| p16 G01, p35 V02 | Typical numbers that are not in this set: G01 key says "(Type V17)" (head end here is V3); V02 note 4 and a wire label say "(Type V15)". The set has V1 to V4 only. Same fault as Saddle River. | medium | code or library text |
| p16 G01 | Title "Wall Layout and Rack, MDF" but the Sheet has a wall layout only, no rack elevation (the MDF has a wall cabinet). | low | job data (title) |
| p4 to p12 | Note 3 "Each speaker's zone prints in its Description on K01": the schedule runs K01 to K09. "K09 and K10" for zones and amplifier channels is right. | low | job data |

Checks that passed:
- Wall Sheet titles match contents: G02 IDF 2 and 4, G04 IDF 6 and 12, G06 IDF 13 and 14, G08 IDF 15 and 16, G10 IDF 9 and 10; each has two wall layouts and two rack elevations, none cut or overlapping.
- Drawing List matches the 36 title blocks (number and title), apart from the skips above.
- No cross reference names a Sheet that no longer exists: the only Sheet references in the text are V01, K01, K09, K10 and Legend V01 to V03, all present. No "See Gxx" anywhere. Sheet columns use B01 to B09 only and agree with the plans.
- Plans B01 to B09: key plans present, nothing off the frame.

## Across the sets

- One code-looking fault shows in two jobs (Saddle River, Watchung): paging head end and amplifier Typical text carries library numbers V11, V15, V17 that the job's own Typical list does not have.
- Sheet-number bookkeeping after renumbering held up in South Amboy; it did not in Watchung (G skips).
