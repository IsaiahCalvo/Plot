# Job 134: Laundry Capital, Woodside NY laundromat cameras (ClickUp 86ah8vgk7)

- Job: jobs/Laundry Capital Woodside/. Built Nov 15 on f961f056 (lead branch tip). The task is only "lay out camera coverage" (the client has 114 stores); files are a Polycam floor plan (dimensioned, 49'-1" x 63'), an aerial and phone photos; no calculator, quote or design. 9 Pages, job check passes.
- Designed from scratch (Verkada, EDC's default): 2 CF83-E fisheyes over the two washer blocks, 6 CD53-E on the 5 doors and the attendant counter, cones aimed; MDF in the back room; 5-year licenses. Plan = the Polycam page cropped; scale from the 49'-1" wall.
- No calculator to compare.

1. GAP A CD53-E placed inside a laundromat takes the library default "Outdoor Dome – Junction Box, Soffit" (In/Out prints Outdoor, buys ACC-MNT-CJBOX-1). An indoor placement on a plan with no outdoor area should pick the indoor ceiling Typical; there is no way to say a Sheet is all indoors.
2. NOTE The CF83-E fisheye prints a small circle though the schedule gives 87 ft reach (Observe); fine for a fisheye but reads oddly beside the dome cones.
3. NOTE The Polycam PDF imports cleanly (vector walls, room words "Other 1" etc.); the room names are Polycam's and print on the plan. A way to hide plan words by text would help.
- 1 NOTE: no automatic indoor pick yet. Indoors, give the CD53-E the CD53 ceiling detail: `typical new <job> --from-library N14`, `typical swap-part <job> <code> CAM --as "Verkada CD53-E"`, then `device set <job> <tags> --typical <code>`; In/Out then prints Indoor (the detail's words name no outdoor).
