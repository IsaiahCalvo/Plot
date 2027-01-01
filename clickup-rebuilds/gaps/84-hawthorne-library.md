# Job 84: Louis Bay 2nd Public Library & Community Center, Hawthorne: 32 Verkada cameras (ClickUp 86acdgabr)

- Job: jobs/Hawthorne Library/ ("Louis Bay Library Video Surveillance.pdf"). Built Nov 14 on bf4c8522. 13 Pages, job check passes.
- Originals: 84-hawthorne-library/originals/ (design.pdf: EDC Visio REV A 11-18-2025, cover + plan page with vector markers over an aerial and a faded floor plan picture, Upper Level inset; calc.xlsm: Verkada calculator, 3-year licenses; sow.docx: 10 exterior + 22 interior Cat6 runs, all to the IDF).
- Work: clean.py (redacts the markers, tags and legend off the plan page, keeps the pictures; page 1 Main Level crop, page 2 the Upper Level inset at 2x), spots.py (camera dot by color, tag paired by nearest, heads from each cone's middle), spots.json, devs.json.
- Built: 16 CM42 (N1), 5 CD43-E (N2 L-bracket), 3 CF83-E (P1), 3 CY53-E (R2), 4 CY63-E (R1 wall arm), 1 CH53-E (R3 corner, Plot adds the 90 W injector). One IDF at the design's "IDF Location", existing wall, EDC switch typed JL809A#ABA, UPS typed LENSUPS1500a, riser marked on B02 at the stair. 3-year licenses. North arrow turned to match the design (270). Scale guessed off the parked cars (~1" = 12' on the design page), Sheets NTS.

1. OPEN No EDC Visio import: the design's markers are vector shapes with tags beside them and a color legend (CM42 yellow, CD43-E red, CF83 purple, multisensors orange). Plot could read such a page (tag text + nearest colored dot + cone triangles = model, spot, heading) the way spots.py does, and strip the markers to make the clean plan. Every EDC Visio job needs this by hand today.
2. OPEN No interior CY53-E Typical: the three MS-INT cameras are wall-mounted inside; the library has only R8 "Exterior Corner". Used it as is.
3. OPEN The closet's room prints after the name ("IDF (IDF (per design))" until renamed). A room that repeats the name could be left off.
4. NOTE (design finding) INT-19 and INT-FE-18 sit in a box labelled "Upper Level" on the main plan, while INT-20/21 are on the separate Upper Level inset. Placed 19 and FE-18 on the main Page with location "Upper level, front wing": field verify.
5. NOTE (design finding) Legend lists a CP63 PTZ, none placed and none in the calc. Not built.
6. NOTE (design finding) Calc mounts (5 LBRAC, 3 CORNER, 5 SJBOX, 3 YPEND, 3 ARM, 1 YJBOX, 1 ANGLE) do not say which camera takes which; 4 CY63-E but 3 ARM. Typicals left at library mounts.
7. NOTE No scale on the design; guessed and set NTS. Cable lengths are rough.

## Fixed in Plot (Nov 14, PR #395)
- Gap 1: `plot device import <job> --edc-visio design.pdf --sheet B01 --map "CM42=Verkada CM42,CD43=Verkada CD43-E,CF83=Verkada CF83-E,MS-INT=Verkada CY53-E:R18,MS2-EXT=Verkada CY53-E,MS4-EXT=Verkada CH53-E"`. It joins the tag pieces (INT, -, 2), pairs each tag with its nearest coloured dot, takes the model from the legend by colour (the tag's letters when one colour serves several models, as the orange multisensors here), and aims a camera with one cone. Place the same design page as the floor plan first; with no --page it finds the page that holds the markers. Checked on a fresh job over design.pdf page 2: all 32 placed on their dots, aims as spots.json. Still by hand: stripping the markers off the plan (clean.py).
- Gap 2: library R18, the CY53-E on its YJBOX-1 on an inside wall.
- Gap 3: a closet whose room starts with its name prints the room once ("IDF (per design)").

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 13 Pages, check passes, no warnings.
- 1 FIXED: `device import --edc-visio` exists.
- 2 FIXED: library R18, CY53-E interior wall.
- 3 not re-tested.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- Typed JL809A#ABA switch set to catalog JL809A; the CH53-E 90 W injector is gone (Class 6 ports). 13 Pages, check passes.
