# Job 36: Rutgers Preparatory School, LENS-IP lockdown strobes (ClickUp 86ajd9dff)

- ClickUp task: 86ajd9dff "Rutgers Prep (LENS and Paging)", Intake Form list, status design complete. Read only.
- System: LENS-IP lockdown and emergency notification: one LENS-IP base head end, one LENS-IP expansion, 11 Tomar RECT37 blue strobes (6 indoor, 5 outdoor). First LENS job on a CAD plan.
- Job folder: jobs/Rutgers Prep LENS-IP/ (Rutgers Preparatory School.plt, Rutgers Prep LENS-IP.pdf).
- Built on S/w33 at 0216e892. 9 pages, Arch D. 4 warnings (below). `job check` passes every check.
- Job number blank (ClickUp gives none). No "Plot" on any page (read back from the PDF text).
- Only design sheet MAP-3 (Upper, Middle and Lower School) is rebuilt. See Open.

## Sources (36-rutgers-prep-lens/originals/)

- design-doc-phase1.pdf: EDC Visio design, REV A, updated 08-03-2026, 4 pages: MAP (campus, poles EXP-W-1 to 7), MAP-2 (ECDC, Music, Learning Commons, Elm Farm, Gym, Arts, Field House), MAP-3 (Upper/Middle/Lower School) and SUMMARY. The plans in it are pictures of the architect's sheets.
- occupancy-plans.pdf: the architect's vector set, 3 pages (O-101 to O-103), 42 x 30 in., 1/16 in. O-103 holds Upper School Level 01 and 02, Middle School and Lower School.
- o-103-upper-middle-lower.pdf: page 3 of that set, the page every Sheet is cut from.

## Choices (EDC's picks are marked on the sheets)

- Three plan Sheets from O-103: B01 Upper and Middle School Level 01 at 1" = 20'-0" (the largest standard scale that holds both buildings whole; the Lower School outline is cut at the top and labelled "SEE B02"), B02 Lower School Level 01 at 3/32", B03 Upper School Level 02 at 1/8" (the wing with the one device). Middle School Level 02 has no devices and is not drawn. Display tone Color at 50 %, weight 0.6. The architect's view titles are cropped off or covered with `shape wipeout --color paper`.
- No architect's key plan: O-103's KEYPLAN box is empty. Plot's own key plan prints on B01 and B02.
- Device spots: MAP-3's plan pictures were matched to the vector page by template matching (the Visio pictures are stored flipped; match scores 0.84 to 0.92, overlay checked by eye). Each symbol centre was then carried to O-103 page points and placed. Old tags kept (Indoor 1 to 6, Outdoor 1 to 5, L-IP-B, L-IP-EXP).
- Which strobe lands on which panel is EDC's pick (the design sheet does not say): the base LENS-1-01 takes the six Upper School strobes (ST-I-1-02, -03, -04, ST-I-2-01, ST-E-1-02, -03), the stated base maximum; EXP-1-01 at the Lower School IDF takes the Lower School three and the two Middle School strobes (ST-I-1-01 Baldwin Hall, ST-E-1-01). Notes on B01, B02 and B03 say so.
- Home runs: each strobe its own navy route to its panel, sharing a trunk, on B01 (5 routes to LENS-1-01) and B02 (3 routes to EXP-1-01). The occupancy plans draw no doors, so the routes follow rooms and corridors; note 4 says the routes are EDC's pick. Lengths are measured on the true-scale plan (813 ft for 8 runs).
- Three runs are NOT drawn and print "TBD, Length to be verified in field" (`device set ... --cableLength TBD`): ST-I-1-01 and ST-E-1-01 (Middle School to the Lower School IDF: the architect turns the Lower School on its own view, so there is no true-scale path between the buildings) and ST-I-2-01 (Level 02 down to the base on Level 01: the plans show no riser). A text callout on B01 and B03 and note 5 say so. This departs from "home runs on every Sheet" on purpose: a drawn route would be a made-up length.
- No closets: the design sheet says "4 Cat6 runs, 4 PoE connections provided" and gives the base 3 Ethernet (2 PoE) and the expansion 2, with 120 V each, but shows no network closet. Note 7 on B01 says network by owner. The home runs end on the LENS panels themselves.
- No cones (strobes have none).
- Typicals: library X1 (interior strobe on the head-end relay) and X2 (exterior strobe on the expansion), plus X3 (exterior on the head end) and X4 (interior on the expansion) made for this job from the two library specs (work/x3.json, x4.json; `spec check` passes) because the library has only those two pairings. Mount heights 8'-0" and 10'-0" are the EDC library's, not the design sheet's.
- BOM against the design sheet: 1 LENS IP head end, 1 LENSEXP-2, 11 LENSRECT37B, 11 runs of 18/2. The design's 4 Cat6 runs are the owner's and are not in the BOM.

## Plot gaps and faults

Broken
1. Issue warns "LENS (must fix): LENS-1-01 carries 5.7 A on its 4 A Altronix AL400ULXB2 (143%). Move strobes to another expansion." with six strobes on the base. EDC's design sheet prints "LENS-IP-Base ... (Supports up to 6 Strobes)". Typical X1 note 6 says the head end takes two strobes at 80 %. Plot's head-end model and EDC's current design sheet do not agree; the set follows the design sheet and the warning stands. Someone at EDC has to say which is right.
2. With no `device set --panel`, Plot's own landing put 9 strobes on EXP-1-01 and printed "ACM8 output 1" for two of them (ST-I-1-03 and ST-I-2-01).
3. The Cable Schedule prints "Strobe output 1 (IP-1522LR relay, D-1384 fuse)" for three strobes and "Strobe output 2" for three: six strobes on two outputs, where Typical X1 note 6 says three strobes at most per relay and two per head end. No warning ties the two together beyond fault 1.
4. `typical new --wiring x3.json` (a spec copied from X1) took X1's cable label rule: after `device set ST-E-1-02 ST-E-1-03 --typical X3` the cables were renamed ST-I-01-02, ST-I-01-03 and four other tags shifted ("ST-I-01-01 is now ST-E-01-02 ..."), and Issue warned six times "Its cable carries the old label from revision 0". Fixed with `typical edit X3 --cable-rule "ST-E-xx-yy"` and X4 `"ST-I-xx-yy"`; the tags went back.
5. `spec from` + `typical new --wiring`: swapping the STB and SBX parts between the interior and exterior specs did not swap the mounting picture; that sits in `context.views` ("Surface Wall Mounted - Interior" / "Exterior, Over Entrance"), which had to be swapped by hand too. First print showed an exterior strobe on an interior wall picture. **Fixed Nov 14 (PR #383): spec check advice and the typical new / wiring replies ("picture") say when the views and the parts disagree.**
6. `shape text --size 9` prints at 4.13 pt on Arch D and `--size 7` at 3.21 pt (`job check` textHeight fails, minimum 4.5 pt). `--size 0.14` answers "Pick a text size from 1.38 pt to 33 pt". The size is taken at 11x17 and shrinks on Arch D; 14 to 16 was needed. **Fixed Nov 13 (PR #368): `--size 6pt` takes printed points (the 11x17 points job check measures), and a canvas size under 4.5 pt warns with the pt form.**
7. `front revision` has no delete ("takes no --delete"). The sweep script recorded a Revision 1 by mistake (a Typical Sheet X02 was added after Revision 0); the only way back was `plot undo` twice and `front revision --edit 0 --put-in X02`. **Fixed Nov 13 (PR #368): `front revision --delete N` takes back the latest.**

Missing
8. No library Typical for an exterior strobe on the head end or an interior strobe on an expansion (X1 and X2 fix the pairing). **Fixed Nov 14 (PR #383): library X13 (exterior strobe on a head-end relay) and X14 (interior strobe on the expansion).**
9. No way to draw or state a run that leaves the Sheet (another building, another floor): Issue warned "Cables ST-E-01-01, ST-I-01-01 on B01 print no length ... Draw a home run to it, or place its tag on B01" until `--cableLength TBD`.
10. No Block or schedule for the owner's network asks of a LENS panel (3 Ethernet, 2 PoE, 120 V): the Patching Schedule lists LENS-1-01 only, with one row, and not EXP-1-01. **Partly fixed by another thread: a LENS IP expansion gets its own Patching row (isLensIpExpansion). The base's 3 Ethernet / 2 PoE / 120 V asks are still notes only.**
11. Plan Sheets get the general note "See the riser for closets, backbones and head-end equipment" though this job has no riser page; it was reworded by hand on all three Sheets. **Fixed Nov 13 (PR #368): with no riser and no wall layout, Plot's own note 3 prints "See K01 for the closet and head-end equipment each cable lands on."**
12. The north arrow points up on every Sheet. The architect turns the Lower School view; there is no north on O-103. Note 7 on B02 says to confirm north. **Already there: `sheet north <job> B02 --unknown` keeps the arrow off and job check stops asking.**

Awkward
13. `shape delete <job> <sheet> <ids>` answers "There is no shape B01": it takes ids only, unlike `shape list <job> <sheet>`. **Already fixed: `shape delete <job> [<sheet>] <ids>` takes the Sheet.**
14. `job issue --out` refuses a full path ("Give --out a file name") while `page render --png` takes one. **Fixed Nov 14 (PR #383): a full path writes the PDF there.**
15. Warnings "LENS: Add a button box with Reset" and "(note) ... not supervised" print for a strobes-only scope; the design triggers from InformaCast and Verkada, which Plot cannot show. **Fixed Nov 14 (PR #383): with no lockdown button on the plan, the Reset line is a note that the strobes are set off and reset from another system. The "not supervised" note stays: it is true for LENS strobes.**

## What the original shows that the rebuild does not

- MAP-3 is one page with the whole O-103 sheet as a picture, the legend of all symbol kinds and the scope and requirement boxes. The rebuild has three plan Sheets, schedules and four Typicals, and the requirement text only as notes.
- MAP and MAP-2 (campus poles, seven other buildings) are not rebuilt.

## Open

- Base capacity: 6 strobes (design sheet) against Plot's 4 A supply check (fault 1).
- Strobe counts: MAP-3 draws 6 indoor and 5 outdoor symbols; its scope box and the SUMMARY say 7 indoor and 3 outdoor. The set draws the map (note 8 on B01). The SUMMARY itself lists "Align floor-plan markers to the scope counts" as open.
- Strobe-to-panel assignment, the two Middle School runs to the Lower School IDF and the Level 02 run: EDC's picks, lengths TBD.
- Where the base and expansion get network and power (4 Cat6, 4 PoE, 120 V).
- Not built: MAP and MAP-2 (8 more expansions, 21 more strobes, wireless poles EXP-W-1 to 7 with Viper radios and Algo 8197/1197), the seven panic buttons (not placed on any plan), Algo, Ruvna, InformaCast and Verkada AUX ties, and the "Paging" half of the task name (no paging device plan in the attachments).
- Mount heights are the library's (8'-0" interior, 10'-0" exterior).

## Look pass 26 (2026-11-12, S/w33 at 411650b0; backup in S/fixbak/look26/j36/)

- B01: LENS-1-01 sat on the Senior Lounge room tag (the design sheet's symbol covers it too). It is now on the lounge wall in the room's north-east corner, about 10 ft from the symbol, and note 6 says so. All five home runs were redrawn to end there; none crosses "SENIOR LOUNGE". The ST-I-1-02 run moved from x 13.5 to 13.91 and is clear of "SOPHMORE LOUNGE". Bubbles for LENS-1-01 and ST-I-1-03 moved. Lengths are Plot's again (441 ft for the five on B01).
- The "TO LENS-1-01" label is off (`pathway edit B01/1..5 --to none`): Plot sets it by itself at the route end, on the room name, and it cannot be moved. The Cable Schedule's To column still names LENS-1-01; its Pathway column now reads "Home run".
- B03 has a key plan: `sheet key-plan B03 --from-plan 975,285,2690,2110 --mark 1030,1290,1610,1760`, the architect's Level 01 plan with the Level 02 wing hatched. That Level 02 sits over that wing is read from the matching outlines (note 6 on B03).
- 9 pages, 4 warnings as before, `job check` passes every check.

Faults met in look 26
16. A home run's closet label ("TO LENS-1-01") has no place of its own: no `--label x,y` on `pathway edit`, only `--to none` to take it off.
17. Plot draws no key plan of its own on a Sheet that is alone on its floor (B03), though the set has three plan Sheets.
18. `node bin/plot.mjs ... | head -c 0` kills Plot with "Error: write EPIPE" (unhandled); the edit is saved first.
