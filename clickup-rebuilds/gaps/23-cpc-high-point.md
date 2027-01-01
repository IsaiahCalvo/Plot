# 23 CPC High Point (spare, ClickUp 86af1n9xc)

Job: jobs/CPC High Point/CPC High Point Campus.plt. Issued Nov 3: 24 pages on 11x17, 5 warnings (below).
Scope: Lockdown Emergency Notification (LENS IP) over 4 buildings: Admin (MDF), Annex, Health Services, Girls Residence.
Built from lens-design.pdf (marked aerial + building pictures) lined up on the architect's vector plans (cpc-behavioral.pdf) by feature matching; quote lens-quote.xlsm for counts.

## What is in it
- B01 aerial site plan (NTS), B02 Admin (rotated to match the architect's "flip 90"), B03 Annex, B04 Health Services FL1, B05 Girls Residence FL1.
- 23 devices, each with the original tag in oldTag: LENS-1-01 + EXP-1-01 + PA-1-01 + LDS-1-01 at the MDF, EXP-1-02 at IDF HS, EXP-1-03 at IDF GR, 3 IP speakers, LDB-1-01 (was IPB-1), 4 interior + 9 exterior strobes.
- Closets MDF / IDF HS / IDF GR, all existing, network by others, N1 backbones to the MDF; Annex strobes home-run to the MDF (pathway on B03).
- Notes: strobe sign, POTS line, PA tie-in, InformaCast, Annex home run, lockdown button.
- Checked in the browser (all tabs load, no page errors) and in the issued PDF.

## Gaps (Plot)
1. **No IP speaker Block or Typical.** Added a job Block "IP Speaker" (IPS, speaker figure, LENS IP). With no Typical, issue warns no back box / voltage / label and the speakers are not landed. Shared: a LENS Typical for an Algo 8180-IC (PoE, ceiling or wall) would close it.
2. **Aerial site plan has no scale.** B01 prints NTS (warning). Fine for a key plan, but Plot could let a site picture carry "NTS" on purpose without a warning.
3. **One tag series across a campus.** Tags run -1- for every building because each building is floor 1. Original tagged per building. Not wrong, but a building letter in the tag (ST-E-A-01) would read better on a campus job.
4. **Quote vs drawing:** quote has 3 LENSEXP-2, design shows 2. Third put at the MDF. Quote's base bundle includes a stopper station, so LDS-1-01 sits at the MDF. Job facts, not Plot bugs.
5. **Wall layouts (K pages) for existing closets** show a near-empty board with only LENS gear; fine, but a "gear on existing board" note might be clearer than a blank backboard.

## Warnings left on issue
- B01 NTS (on purpose).
- IPS-1-01..03 no back box / voltage / label (gap 1).
- LENS not supervised note (by design).

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- Desk moved Notes on B02, B03 (x only) and B05 and saved. B05: desk bottom left, Issue top right. B02/B03/B04 match.
- Fit zoom: faded vector plans (B04, B05) lose most thin interior lines on the desk, while the PDF at the same pixel size keeps them; zooming in brings them back. Cosmetic.

## Nov 9 audit fixes (fixer E)
Done earlier today by the hub (not redone): strobes re-paneled to EXP-1-02/EXP-1-03. Checked: the Cable Schedule now lands ST-E-1-05..08 and ST-I-1-03 on EXP-1-02 (HS), and ST-E-1-09 and ST-I-1-04 on EXP-1-03 (GR).
Changed by fixer E (backup: scratchpad fixbak/CPC High Point), backed by lens-quote.xlsm (ESCNJ sheet) and lens-design.pdf:
- `device set EXP-1-01 EXP-1-02 EXP-1-03 --model LENSEXP-2` (the BOM row now has a part).
- `bom add` (system LENS): LENSWARNSIGN1 x13, LENSINTPAG2 x1, LENSINTTEL2 x1, LENSCC1 x1, IPTA-IFS x1, SSF-1YR-USR-TIER 2 x1 (Singlewire), SS-CPF-2 x1, with the quote's descriptions.
- B01: four callouts with white backgrounds name the buildings, via `plot act` drawCallout: Health Services (IDF HS), Girls Residence (IDF GR), Admin Building (MDF), Annex. Matched to lens-design.pdf by building shape.
Issue: 24 pages. Warnings: B01 NTS (on purpose, gap 2); IPS-1-01..03 no back box/voltage/label (gap 1: no Algo Typical); LENS not supervised (by design); X2 lists LENSLD1 but draws SS2400LD-EN. That last one is a library mismatch: lens-devices.ts keys the STI SS2400LD-EN as LENSLD1. Code, not job.
Left: For Isaiah: X5 "LENS IP Head End Cabinet" plus X6 "LENS-2 Controller Cabinet". The quote has one LENSBASE2 ("LENS2->LENSIP") plus the LENSINTPAG2 bundle. Keep both cabinets? The IP speaker prints "no Typical yet" (gap 1). Tags per building (gap 3).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/CPC High Point/.
- IP speakers: the library now has an Algo 8180 Typical (V21). `device set IPS-1-01 IPS-1-02 IPS-1-03 --typical V21`, row set to the quote's part (`typical edit --patch`: Algo 8180-IC, "PoE IP Speaker and Audio Alerter, InformaCast firmware"; quote: 8180-IC x3), `typical renumber` (V21 prints as V1). Back box, voltage and label warnings are gone; new detail Sheet V01 and wall layout K03.
- X2 key 1: the row said STI LENSLD1 (EDC's number), the drawing STI SS2400LD-EN (STI's number for the same station, from Plot's library). Row now: STI SS2400LD-EN, "Stopper Lockdown Station, Blue, Key Reset, LED (EDC part LENSLD1, in the LENSBASE2 bundle)".
- B01 scale: the aerial is a straight-down photo, and the Health Services building is on B04 at a known scale. Its overall length reads 228 ft on B04 and 8.05 Viewport inches on the aerial: `sheet scale B01 --from 8.863,14.14 --to 16.91,14.14 --length "228'" --snap "1\" = 60'-0\""` (the plan grew 3%; its outer half inch of trees is off the sheet; the four callouts still point at their buildings). Note 5 now says the scale is approximate and where it came from.
Issued `CPC High Point Campus.pdf`: 26 pages. Warnings: only the LENS "(note)" (not supervised, by design). Looked at B01 and V01.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/CPC High Point/.
- Cover date and revision, from the original ("Updated: 2-16-2026, REV A"): `front revision --description "LENS Design 2026, REV A" --number A --date 02/16/26 --by EDC`. The cover prints 02/16/2026 and Revision A; every title block has the row.
- B03 Annex: the diagonal home run now runs square, inside the east wall and along the corridor to the south door: `pathway edit B03/1 --points "27.05,6.92 25.95,6.92 25.95,10.6 20.4,10.6 20.4,17.8"`. S1 1,303 to 1,313 ft, same order (2 boxes).
- B01: aerial cropped off the side borders, moved down, note box now on clear paper above it, north arrow clear (`sheet plan B01 --crop 50,0,1528,852`, `act movePlan B1 dy 2.0`). Building callouts drawn bold red like the original's tie lines (`shape style <4 ids> --line-weight 0.04 --line-color c8102e`).
- B02: the sideways source caption left of the plan is covered (`shape wipeout B02 --box 7.6,11.4,1.12,2.5 --color paper`).
- Left: the other three Annex strobes have no drawn branch (the home run lists them). Device look and wall weight are code.
Issued `CPC High Point Campus.pdf`: 26 pages, 1 warning before and after (the LENS note).


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- No change, not re-issued. B02 is at the largest standard scale that fits (the next one up is 26 in tall on a 22.9 in sheet) and the architect's page has no room names to show. The three empty "Existing conditions" boxes need photos the originals do not have. Campus riser strip, centered closets, MDF label frame, diagram size: code.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- One-spot warning on B02: `device move "CPC High Point" PA-1-01 --to 18.489,9.822` (beside LDS-1-01 in the MDF row, 0.6 in pitch like the row above). Cable Schedule totals unchanged.
Issued `CPC High Point Campus.pdf`: 21 pages, 4 expected warnings (LENS note, three existing walls). Looked at B02.

## Nov 10 look pass 5 fixes

- B02 untagged symbol in the MDF room: it is EXP-1-01 (the LENS expansion, LENSEXP-2). It has no Typical and no cable, so Plot drew no bubble. Kept the Device (the quote buys it) and pinned its tag: `device tag "CPC High Point" EXP-1-01 --at 0,-1.55`. A name-only bubble with a leader now stands above the head end, clear of LENS-1-01 and IPS-1-01.
- Same fault on B04 and B05 (not listed, same cause): `device tag EXP-1-02 --at -0.85,-0.3`, `device tag EXP-1-03 --at -0.85,-0.3`. Each bubble sits left of its symbol.
- B01 label boxes: the four building callouts were 3.2 x 0.7 in (1.6 x 0.7 for Annex) round 18 pt words. Redrawn at 3.0, 3.0, 2.7 and 1.0 in wide by 0.4 in tall, same tips, same top left corners, same red line (`act --actions`: four drawCallout, then selectItems + deleteSelection of the old four; one undo step "Fit B01 labels to their words"). `resizeShape` was tried first and undone: it scales the leader with the box.
- Note for code: a Device with no Typical and no cable prints no bubble until its tag is pinned by hand.
- Left: no room names on B02 to B05 (source has none), MDF label height and 0.38 in bubbles (code side).


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup: scratchpad fixbak/look6b/CPC High Point/. Net change to the .plt: none (one try, undone), so not re-issued.

- Check 7, LDS-01-01 with no "To": LEFT, code side. The "To" cell is gray (only Cable Tag and Location take typing). Type X2 draws both ends (station to the LENS cabinet's field terminal strip), so the S2 cable carries no "home" words, and Plot names the LENS panel only on strobe rows. Tried `device set LDS-1-01 --panel LENS-1-01` (no change, undone with `plot undo`) and a "home" on X2's S2 cable (`typical wiring` refuses it: a home end means the far end is not drawn; not forced).
- Check 9, "LENS, no Typical yet" on G03 for EXP-1-01 to 03: LEFT. The EDC library has no Typical for the expansion module itself; the job's X4 "Exterior Strobe on the LENS Expansion" is the strobe's detail and already draws the expansion as its head end. Giving X4 to the three EXP Devices would count them as strobes and buy strobe parts. The words are Plot's own (code).

## Nov 10 content check (checker A)
Backup: scratchpad/fixbak/content/CPC High Point/. Read against lens-quote.xlsm (ESCNJ sheet) and lens-design.pdf. Strobes 13 (ST-1 to 4, ST-E-1 to 9), expansions 3, Algo speakers 3, IP button, head end at MDF-Admin, closets (MDF Admin, IDF Health Services FL1, IDF GR), old tags, address, date and REV A: match.
- IP speaker part number printed "Algo | Algo 8180-IC" on the Device Count (the typed Model held the maker). Quote ESCNJ: part "8180-IC". Fix: `device set "CPC High Point" IPS-1-01 IPS-1-02 IPS-1-03 --model 8180-IC`.
- The quote's base package LENSBASE2 x1 was on the BOM under no part number (the head end row read "Eastern DataComm | LENS IP"). Fix: X5's parts row patched to part LENSBASE2, "LENS IP Head End Cabinet (Altronix-Built), LENS 2 Bundle Base Package" (`typical edit "CPC High Point" X5 --patch`). The wiring is untouched.
- Re-issued CPC High Point Campus.pdf: 19 pages, the same 4 expected warnings (LENS note, three existing walls), `job check` passes.
- OPEN (logged Nov 9, For Isaiah): X6 still buys a second cabinet "LENS-2 Controller Cabinet | LENS-2" x1; the quote has one base package.
- OPEN: the quote prices 9 indoor installs (LENSINSTALL2) and 4 outdoor (LENSINSTALL3); lens-design.pdf draws 4 indoor (ST-1 to 4) and 9 outdoor (ST-E-1 to 9). The set follows the drawing.
- Not on the BOM, by choice (labor or cable lines): LENSCC3 x13, LENSINSTALL2/3/8. Strobe maker "Tomar" is Plot's library word; the quote names no maker.

## Nov 10 look pass 11 layout (fixer Y: plan size)
- B02 Admin Building plan size: LEFT at 1/16" = 1'-0". The building is 7.06 in tall on the 11x17 print at 1/16"; the next standard scale (3/32", 1.5 times) makes it 10.6 in tall, taller than the 10.5 in drawing frame and over the Notes list. 1" = 10'-0" is larger still. No standard scale between the two exists, so no larger true scale fits. No job change by fixer Y (backup of the untouched .plt in scratchpad fixbak/look11/CPC High Point/).

## Nov 10 look pass 11 layout
Backup: scratchpad fixbak/look11/CPC High Point/ (taken after fixer Y finished; Y made no change to B02). Build v315.
- B02: PA-1-01's leader ran through the "MDF (Admin Building)" tag. The tag was left where it is (cables measure to it); the bubble moved instead: `device tag "CPC High Point" PA-1-01 --at 1.75,0.2`. No cable length changed.
- Re-issued CPC High Point Campus.pdf: 18 pages, 4 warnings (LENS note, three existing walls), as before. `job check`: ok. Looked at B02.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotA/CPC High Point/. Build 94016b4d. From audit-nov9/look11/spot-A.md.
- X03, X6 note 3 named "(Paging Type V15)" and a Nyquist head end; this job's PA is by others and has no Nyquist: `typical edit "CPC High Point" X6 --note ... --note ...` (notes 1 and 2 kept, note 3 removed).
- A02 Abbreviations: `front abbreviation C hide`, `IC hide` (no camera or intercom in the job).
- G01 "(Type V17)" is gone in this build (the wall key no longer names a Typical the set lacks).
- Re-issued CPC High Point Campus.pdf, 18 pages, 4 warnings (the LENS not-supervised note and three "wall marked existing, no layout" notices: standing). job check ok (all checks true). Cable Schedule and Bill of Materials rows identical before and after.
- Left as code:
  - G01 MDF wall still lists "PA-1-01, MA-EWR-10-17SD" and key 2 "10U Wall Cabinet with the Bogen Nyquist Paging Head End". The closet's contents do not name it (`closet list`: "PP (C6), SW (By Others)"): Plot draws any PA Block Device as a Nyquist cabinet (gear list: "Plot's pick for the closet"), though PA-1-01 here is the X6 tie-in. `gear hide` refuses ("PA-1-01 is a Device on the plan"); `gear set --description --by others` refuses without a typed part number, and the source gives none for the existing head end.
  - EXP-1-02 and EXP-1-03 in "MDF (Admin Building)" on the Enclosure Schedule and the MDF wall: the Devices are already on the right closets (`device list`: EXP-1-02 IDF HS, EXP-1-03 IDF GR), so `device set --closet` changes nothing. Plot puts every LENS box on the head end's closet (gear-model/lens-head.ts: "no other closet gets a LENS box").
  - LDS-01-01 with no To end (tried Nov 10 look pass 6, see above); BB-01/BB-02 no length; Paging Zone Schedule junk row; EXP and LENS-1-01 with no A1 row or port; Terminations counts.
- SKIPPED, needs the designer (already open): X6 key and Bill of Materials row "LENS-2 Controller Cabinet, LENS-2" beside X5's LENSBASE2 cabinet, while the Legend calls X6 the Viking DNA-510. The quote has one LENSBASE2 ("LENS-2 Base Controller") and one LENSINTPAG2 bundle (typed row) and names neither a second cabinet nor a DNA-510 line. Tried unkeying the cabinet in X6 (BOM Devices row then reads TBD/TBD) and undid it: any wording here picks which cabinet is real.

## Nov 10 look pass 12 fixes
Backup: scratchpad fixbak/look12A/CPC High Point/. From audit-nov9/look12/A.md. No job change; re-issued on build 7a3a19fb (PR #324).
- G01, EXP-1-02 and EXP-1-03 in the MDF: fixed by the build, not the job. The originals back the Cable Schedule (lens-design.pdf: LENS Exp-1 at IDF Health Services, Exp-2 at IDF GR; the Devices were already homed there). G01 now reads: Enclosure Schedule MDF (Admin Building) LENS-1-01 and EXP-1-01, IDF GR EXP-1-03, IDF HS EXP-1-02; each wall lists its own expansion and the strobes that land on it. Enclosure Schedule, wall layouts and Cable Schedule agree.
- G01 key item 2 "10U Wall Cabinet with the Bogen Nyquist Paging Head End": fixed by the build too. The words were Plot's (src/document/gear-model/school-heads.ts, the PA head's description), not job data. G01 now reads "Paging Head End, PA Tie-In (Viking DNA-510)", 12 x 16 x 6 in, no MA-EWR-10-17SD.
- X6 "LENS-2 Controller" left alone (open designer question).
- Checked: 23 Device spots identical, Cable Schedule rows identical (1,528 ft), `job check` passes; re-issued CPC High Point Campus.pdf, 18 pages, 4 warnings as before (LENS note, three existing walls). Looked at G01.

## Nov 10 riser thread items (PR #331)
No job change. CLI: w33 at c3666168.
- Backbone lengths BB-01 (IDF GR to MDF) and BB-02 (IDF HS to MDF) stay blank. Read lens-design.pdf (1 page, no lengths, no route between buildings), cpc-behavioral.pdf (6 pages: "MDF/ Fiber Hub for the District", "Tied to MDF in the Main Building", "IDF Here"; no lengths) and lens-quote.xlsm (no fiber, no footage; only "no wiring beyond 10 feet included"). None gives a length.
- Not measured either: the three closets are spotted on three building plans (B02, B05, B04); no plan to scale shows two closets. The B01 aerial shows the buildings, but its scale is EDC's estimate (228 ft read off B04) and no original draws the fiber route, so a figure from it would be invented.
- To fill them: `riser backbone edit "CPC High Point" --from "IDF GR" --length <ft>` once the District or a site walk gives the runs.
- For Isaiah: the originals read as if the fiber between buildings is the District's own (network by others, "Fiber Hub for the District"), yet the Bill of Materials buys 2 runs of N1 and 3 fiber enclosures. `riser backbone edit --existing on` would take them off; not done, no original says so outright.
- Re-issued CPC High Point Campus.pdf, 18 pages, 4 warnings as before, `job check` passes.
