# Job 92: Ocean County Vocational, MATES building: two-door add-on to the existing access control (ClickUp 86ak65qfp)

- Job: jobs/OCVTS MATES/ ("OCVTS MATES Access Control Add-On.pdf"). Built Nov 14 on bf4c8522. 9 Pages, job check passes.
- Originals: 92-ocvts-mates/originals/print1.png, print2.png (low-res crops of the architect's prints, marked with the existing camera layout and Door #1/#2 strike/reader/contact markers). Five door photos not pulled. No calc or drawing from EDC: the task text is the design.
- Work: clean.py (crop off legends, paint saturated markup white at 3x), clean-print1.png, clean-print2.png, spec-A5.json.
- Built: B01 classroom wing (Door #2), B02 multipurpose addition (Door #1). Scales set off the print's 39'-2" bay and 63'-4" wall, then NTS (crops of a low-res print). Closet "AC Panel" (existing, verify), ACP-1-01 status existing (platform unknown). D-1-01 on A1 (library A5: new reader, new storefront strike HES 9600 series field verify, existing header contact, REX). D-1-02 on A2 (new reader, existing strike reused after test, contact, REX). Lengths TBD.

1. OPEN Doors landed on an Existing panel print "Not landed ... has no far end" for every conductor: an existing ACP (unknown platform) takes no landings. Plot needs "lands on the existing panel, field verify spare ports".
2. OPEN A reader for "the existing system, brand unknown" has no way to say so: the BOM row prints maker TBD, part TBD. Same for the door contact.
3. NOTE (design finding) The platform, spare reader ports, home-run path and whether Door #2's strike is wired are all open in the task; the package can't be priced until a site visit answers them.
4. NOTE Painting markup by colour left the black outlines of the camera symbols on the plan (thin hollow shapes in the corridor); acceptable on a partial print.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 9 Pages, check passes.
- 1 still: 5 "Not landed" warnings on the existing panel.
- 2 still: A1 and A2 print TBD | TBD on the BOM.
- 1 FIXED (b7cd0a08): doors on an existing panel count as landed there; the Cable Schedule already reads "ACP-1-01 (existing), field verify". A copy of the job has no Not landed. 2: type the words on the row, e.g. `typical edit <job> A1 --patch '{"parts":[{"key":1,"maker":"Match existing","partNumber":"Field verify"}]}'`; the BOM prints them, TBD only when blank.
