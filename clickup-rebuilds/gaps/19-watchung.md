# Watchung Hills Regional HS (ClickUp 86a9rxp3u): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Watchung Hills (issued PDF beside the .plt, 40 pages, 11x17).
Originals: ../19-watchung/originals/ (Survey-app paging layout PDF, the school's colored PA map jpg, a phone photo of the marked-up map). No SOW, Visio or Excel on the task.
Work: ../19-watchung/work/ (devices.json = every speaker and horn read off the survey with zone and survey tag; floor1.pdf / floor2.pdf = the PA map split by floor, faded, saved as PDFs at 1/16" per foot; closets.json; plan-Bxx.json = each Sheet's plan box). Renders: ../19-watchung/render/.

The job: a paging survey for a head-end swap. 487 field devices: 434 working speakers, 37 dead speakers, 13 working horns, 3 dead horns; 11 color zones plus 2 outdoor zones; amps in the MDF and IDF 2, 4, 6, 9, 10, 12, 13, 14, 15, 16.
What Plot built: Nyquist head end (V3, was V17) in the MDF feeding zones 3 and 12; ten NQ-A4060-G2 amps (V4, was V18) in their IDFs; working speakers and horns Existing on their zones, dead ones New on the existing wire; Zone and Amplifier Schedules (every channel under 60% load); six first-floor area Sheets and three second-floor Sheets with key plans; riser; 11 wall layouts with the 10U amp cabinets; AV and Paging Schedule; BOM (37 replacement speakers, 3 horns, head end, 10 amps, cabinets, no cable to buy); the survey's field notes as numbered plan notes with markers.

Status key: OPEN, WORKAROUND, NOTE. "= Sxx" points at gaps/shared.md.

1. OPEN (shared, like S7 / S27) Existing paging speakers' tag bubbles print "-- | --" in the cable and Typical halves: 447 empty bubbles crowd the plans. A paging bubble should carry the zone (and tap), or an existing device should get a small one-line tag.
2. OPEN (shared) The AV and Paging Schedule has no Zone column, so no page says which zone a speaker is on. WORKAROUND: zone typed into each speaker's Description ("Ceiling Speaker, Zone 3 Light Red").
3. OPEN (shared) On a floor split over several Sheets, the key plan prints on top of the plan Notes list (B02, bottom right: the key plan covers the notes' words). Issue's notes placement and the key plan don't avoid each other.
4. OPEN (shared, with S13 riser) The paging riser is the security riser: titled "Security Systems Riser"; it draws "(4) U1 To Speakers (Typ. of 4)" bundles of New speakers only, not one line per zone with its watts and amp channel (paging-design.md 5a); IDF 12's amp is drawn outside its closet box with an "A1,U1" lead. WORKAROUND: title typed "Paging Riser".
5. OPEN (shared, with S24-5) V18 (Nyquist amp) homes its A1 "To Paging Switch in Head End Cabinet (Type V17)". With the amps out in IDFs, `closet land-all` lands all 10 on PA-1-01 port 7 (one port) and Issue says "Wrong closet" for each. A distributed amp should patch to its own IDF's network switch (by owner). Left unlanded: 11 "Not landed" warnings stay on Issue.
6. OPEN (shared) Two cables share tag AMP-01-04 (AMP-1-03 on zone 4 and AMP-1-04 on zones 5 and 13). Amp cable labels collide.
7. WORKAROUND (shared, like S25-18 / S27 titles) Wall layout titles "Wall Layouts and Rack Elevations 10 of 11" run over the title box (G10, G11). Typed "Wall Layout and Rack, IDF 9" on all 11.
8. OPEN (shared, like S23-12) Legend on a paging-only job: the SPT15A horn reads "Speaker, interior" with the ceiling speaker symbol (it is an exterior horn); the Nyquist head end reads "Paging Adapter"; Abbreviations list C Camera and D Access Control Door; Cable Types list U3 Alert Contact Pair though the job has no LENS; the Typicals table calls the existing-zone Typical "Ceiling Speaker".
9. OPEN (shared) Zone Schedule "Longest Run (ft)" is blank on every zone, so the wire-loss check (Max Allowed) has nothing to compare.
10. OPEN (shared) BOM and head end: the C4000 bundle is not sized by zone count (13 zones = NQ-C4000-B3, paging-design.md 4a); the head end's 1500 VA UPS reads TBD / TBD; the IDF amp cabinets have no UPS but the Amplifier Schedule says power "Wall cabinet UPS"; NQ-A4060-G2 has no current draw ("Per model", 0.00 A on the wall layouts).
11. FIXED for replacements (PR #144, see shared S29-11: `cable add <job> --code U9 ... --existing`, then `device set <speakers> --cable U9`: off the BOM, no tag clash with the zone line, no length asked, not counted as a new incoming cable; the zone-loop count itself stays with S13) WORKAROUND (shared, = S13 "70 V loop scheduled as home run" and S25-3 "existing cable reused") No way to say "replace this speaker on the existing wire". A New V11 speaker becomes its own U1 home run (40 runs, 3,620 ft on the BOM), though V11 loops speakers on one zone line. Set `--cable none` on the 40 replacements. Same root: wall layouts count one U1 "run" per New speaker ("Runs 7"), not one per zone.
12. OPEN (shared, speed, with S19-1 / S24-2) `device add --from` with 487 rows took 6 min 55 s. Each later write on this ~500-device job takes about 5 s, `page render` about 9 s.
13. WORKAROUND (= S10-8) A note's {sheet:typical:V11} did not follow Renumber Typicals (V11 became V2): all 9 plan notes printed plain words until retyped.
14. NOTE (= S11 / S22-2) plot-for-agents.md says the set prints on Arch D unless the Project picks 11x17; `job issue --help` and the 2026-10-04 ruling say 11x17 is the layout size. Scales here are true on 11x17 (1/32" = 1'-0", about 1/16" on Arch D).
15. NOTE (data) No architect plan: only the school's colored PA map (a picture, no scale). Scale assumed from a classroom = 30 ft (3.07 px per ft). Converted to a PDF at a known scale so `sheet plan --printed/--scale` works. Lengths are approximate.
16. NOTE (data, with S28-10) The survey PDF is one picture with the pins baked in. Pins read by color, lined up with the clean map by feature matching, survey tags read by OCR (311 of 487, kept as Old tag). Survey numbers run to SPK-543, so a few stacked pins may still be missing; 36 were recovered from orphan labels.
17. OPEN (= Davion gap 19) No room names off a picture plan, so every Location is blank.
18. FIXED (PR #143: Display Color + Opacity prints the zone colors light; place the colored map unfaded; `plot sheet display`) Plot screens the whole plan gray in print, so the school's zone colors vanish. On a paging job the zones are the drawing; a per-zone color or hatch on the plan would show them.
19. NOTE Tags mix widths: SPK-1-04 beside SPK-1-163. Pad to three digits once a floor passes 99?
20. NOTE (design assumption) Zone to amp pairing read from where the map writes "amp": Dark Red = IDF 2, Green = IDF 16, Light Red + Outdoor North = MDF head end, Orange (incl. 400s) = IDF 12, Yellow + Outdoor South = IDF 14, Purple = IDF 13, Pink (incl. 250s and the pink-wired horn) = IDF 4, Gray = IDF 6, Blue = IDF 15, Dark Gray (300s and the 300-400 hall) = IDF 9, Light Blue = IDF 10. IDF 5 and IDF 17 have no amp and were left out.
21. WORKS WELL: one big floor split over six Sheets by repeated `sheet plan --crop` at one scale; each Sheet's key plan hatches its own area. Zone and amp schedules computed loads straight off the Zone fields. Existing status keeps speakers in zone loads but off the BOM.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- BUG (Issue): Notes printed bottom right ON the key plan and north arrow on B01, B02, B03, B04, B05 and B09 (B09 crop: the key plan box sits on top of notes 3 and 4). Desk keeps all of them top right (stored, unchanged). B06-B08 Issue picks other blank corners, still not the desk's.
- Rest (bubbles, closets, key plans) matches.

## Nov 9 audit fixes (fixer D)
Audit: ../audit-nov9/D.md. Backup: scratchpad fixbak/Watchung Hills/.
Changed:
- Zone colors: floor1.pdf / floor2.pdf are lightened but still hold the school's colors, so nothing had to be placed again: `plot sheet display "Watchung Hills" all --tone color --opacity 100`. B01-B09 now print the colored PA zones (looked at B02 and B05; bubbles still readable). Opacity 100 because the source is already lightened. 50 would wash it out.
- Existing IDFs, paging-only head-end swap: FE-1 fiber enclosure, NM2 cable manager and PP-1 patch panel set by others in all 10 IDFs (as their rack, switch, PDU and UPS already are): `plot gear set "Watchung Hills" "<IDF n>" FE-1|hcm0|PP-1 --by others` for IDF 2, 4, 6, 9, 10, 12, 13, 14, 15, 16. They are off the buy list and still drawn, marked (by others).
Re-issued: `plot job issue "Watchung Hills" --out "Watchung Hills Regional High School.pdf"` -> 41 pages, 11x17, 6 warnings, all "AMP-0x-yy is now ... put a new one on": informational (amp tags renumbered after Rev 0 to fix gap 6; nothing installed). For Isaiah: record Rev 1 when sending.
Left:
- Head-end UPS prints TBD/TBD. No Watchung source names a model (SMT1500C is EDC's Davion/Fort Lee pick). For Isaiah.
- Riser C01: amps drawn outside their closets, no per-zone lines or watts, the AMP-1-02 box runs into the title block (gap 4). Plot code.
- Legend: SPT15A reads "Horn, interior"; it also lists C/D abbreviations and the U3 cable type the job doesn't use. Plot code.
- Zone Schedule "Longest Run" blank (gap 9); 487 speaker Locations blank (gap 17). Plot code / data.

## Nov 9 look fixes
Look report: audit-nov9/look/B.md (Watchung). Backup: scratchpad fixbak/look/Watchung Hills/. Sheets B01, B08, B09.
- B08 and B09 were a strip on a fifth of the sheet (high). Re-placed each plan larger, same crop, and moved every Device with it:
  - B08: `sheet plan "Watchung Hills" B08 --file work/floor2.pdf --printed "1/16\" = 1'-0\"" --scale "3/64\" = 1'-0\"" --crop 2491.9,3635.2,3708.5,4074.9` (was 1/32"; now 27.7 x 10.0 in, 1/16" would be 37 in wide). 25 Devices moved by `act --actions` (one moveDevices each: new spot = new plan corner + 1.5 x the old offset). `closet spot "IDF 10" --sheet B08 --at 4.31,8.13`.
  - B09: same with `--scale "1/16\" = 1'-0\"" --crop 4148.2,659.6,4910.4,1040.7` (now 23.1 x 11.5 in). 18 Devices moved, factor 2.
  - `sheet display "Watchung Hills" B08,B09 --tone color --opacity 100` again (placing a plan put it back to faded).
  - Checked in the pictures: each speaker sits in the same room and spot as before, room numbers 251 to 258 and 270 to 284 now read. Title blocks print the new scales. Lengths: nothing homes by plan distance here that changed a warning.
- B01 edges and leftovers, all with `shape wipeout B01 ... --color paper` (white paper outside the building, under Plot's symbols):
  - `shape wipeout B01 --box 0.04,0.07,1.45,22.76 --color paper`
  - `shape wipeout B01 --box 22.33,2.61,2.07,2.18 --color paper`
  - `shape wipeout B01 --box 17.76,11.76,1.96,1.9 --color paper`
  - `shape wipeout B01 --box 25.7,11.76,1.97,1.9 --color paper`
  - `shape wipeout B01 --box 1.5,14.8,1.57,1.87 --color paper`
  - `shape wipeout B01 --box 20.7,11.76,1.53,1.9 --color paper`
  - `shape wipeout B01 --box 16.0,17.6,1.9,1.4 --color paper`
  - `shape wipeout B01 --points 12.75,14.6 13.0,14.49 16.4,17.5 16.12,17.76 --color paper`
  - `shape wipeout B01 --box 17.76,13.6,1.96,0.25 --color paper`
  - `shape wipeout B01 --box 25.7,13.6,1.97,0.25 --color paper`
  - `shape wipeout B01 --box 1.3,16.55,1.2,0.35 --color paper`
  - `shape wipeout B01 --points 12.8,14.9 12.8,14.4 13.15,14.4 16.5,17.45 16.1,17.85 --color paper`
  That takes out the cut grid letters A to D down the left edge, the four yellow horn pictures (each horn is now shown once, by its Plot symbol), and the hand-written "idf 2 amp" and "idf 16 amp" with the leader that crossed the courtyard. The part of the "idf 2" leader inside the building stays (it sits on room color).
- Left, job: "ZN1 / --" half-empty bubbles. The empty half is the Typical, and the 440 or so existing speakers have none on purpose (existing to remain); filling it means giving them a Typical, which this pass must not do. B01 still runs to the border on the right and bottom: it is Area A of one floor split over six sheets at one scale, so a margin needs a new split. SPK-1-177 stays near the left border (its horn is there).
- Left, code: one bubble style for working / not working / horn, riser label column.
Issue: "Watchung Hills Regional High School.pdf", 42 pages, no warnings before or after.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (pages 5-9): the original's horn pictures are gone from the backdrop. `shape wipeout "Watchung Hills" <sheet> --box ... --color paper`: B02 three (4.50,3.10,2.12,2.262 / 7.74,3.10,2.09,2.262 / 11.55,3.45,1.83,1.912), B03 one (16.575,15.177,2.261,2.083), B04 two (21.971,3.315,2.281,2.103 / 4.931,8.948,2.162,2.162), B05 three (14.016,7.321,0.734,0.952 / 14.016,9.305,1.111,1.349 / 23.320,8.472,2.162,2.142), B06 three (23.320,7.163,2.162,2.142 / 9.474,17.854,2.083,2.122 / 16.417,17.854,2.083,2.122). Each horn is now shown once, by Plot's own symbol and tag.
- Fixed (pages 4-12): tone. Kept Color (the zone colors are the message) but at opacity 60: `sheet display "Watchung Hills" all --tone color --opacity 60`. Zones still tell apart, bubbles and symbols stand out more.
- Note for the next fixer: on an 11x17 layout the page is the Arch D sheet at 0.4583 (11/24), offset 0.749, 0.245 in; use that to turn a render pixel into Viewport inches.
- Left: "ZNx / --" half-empty bubbles, white halo box under each symbol, system diagram, 4-row Cable Schedule page: code side. B01 white rub-out patches and the grey streak near D55 are in the backdrop / earlier wipeouts; SPK-1-177 outside the plan and the key plan on room 98: not changed (low).
- Re-issued: Watchung Hills Regional High School.pdf, 42 pages, 11x17, no warnings. Looked at pages 4-9.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- Horns aimed as pa-map-v1.5.jpg draws them (16): `device aim "Watchung Hills" SPK-1-166 SPK-1-167 SPK-1-340 SPK-1-396 SPK-1-397 --deg 180`; `SPK-1-177 --deg 270`; `SPK-1-266 SPK-1-250 SPK-1-264 SPK-1-361 --deg 90`. SPK-1-01 to 06 face north on the map, which is the unaimed direction.
Issued `Watchung Hills Regional High School.pdf`: 42 pages, 0 warnings. Looked at the horns on B01, B03, B05 and B06.
- Nov 9 (hub): Plan legend hidden on B01 (its box covered SPK-1-240; the Legend page A02 carries it); SPK-1-177 tag pinned inside the frame.

- Nov 10 (hub), after tags PR #228: SPK-1-177 pin cleared (`device tag --back`); the bubble stays inside the frame by itself now.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/Watchung Hills/.

- Check 7, four ZN-06-07 rows with no length (SPK-2-05, -07, -08, -12 on B09, second floor, homed to AMP-1-06 in IDF 4 on the first floor, so Plot has no route to measure across the floors). Typed: `device set "Watchung Hills" SPK-2-05 --cableLength 175`, `SPK-2-07 --cableLength 135`, `SPK-2-08 --cableLength 115`, `SPK-2-12 --cableLength 30`. The rows now print the length with Pathway "Typed length".
- ASSUMED: IDF 4 sits under the east end of the 250s corridor (B04 draws IDF 4 at the east end of the 50s corridor; the 250s rooms stand over the 50s). Each length is the run along the B09 corridor from the speaker to that end at 1/16" = 1'-0" (140, 104, 89 and 12 ft), plus a 15 ft drop to the first floor, plus 10 percent, rounded up to 5 ft: the rule Plot's own estimates on B04 follow. These are the existing 70 V line (U9, reused), so nothing is bought off these lengths. Field verify.
- Re-issue: `Watchung Hills Regional High School.pdf`, 41 pages, 0 warnings.

## Nov 10 content check (checker C)
Backup: scratchpad fixbak/content/Watchung Hills/. Source: originals/paging-layout.pdf (the one survey picture, 14967 x 10235 px).
Found: the survey shows more working indoor speakers than the set. A fresh pin count (blue discs found by circle fit, matched one to one against the Devices) left 40 blue pins with no Device. Each is a pin whose top is hidden by the label of the pin above it, so the first color pass missed it. All 40 were looked at in the picture.
Fixed: 39 added as Existing ceiling speakers, `device add "Watchung Hills" --from add.json` then `device status ... existing` (SPK-1-398 to SPK-1-431, SPK-2-91 to SPK-2-95; Typical V2, cable U1, as the other 434). Spot = the pin's pixel through each Sheet's own survey-to-sheet fit (from the 339 Devices that carry a survey tag; fit error 0.002 in). Zone and closet = those of the nearest speakers. Survey pixel of each (x,y): 8404,2887 4315,6283 10897,9169 8029,9385 12400,9349 11812,7639 10627,6310 7441,9388 10903,8743 13027,3649 10936,5428 10780,4861 7771,4195 11629,9349 6493,6079 11515,6973 10600,7000 12019,9337 12694,9331 8401,3415 13228,3655 11194,6976 6553,4921 3355,6301 10768,8383 11701,7165 8110,3418 6409,5320 4486,3274 6400,5806 10801,5539 8548,9397 10795,5056 11713,6943 10798,4651 10747,7162 8275,3418 10756,8095 10789,6673.
Now: 473 working speakers + 37 dead + 16 horns = 526 field Devices. Zone loads still 60% or less (Light Red 72 W, Pink 71.5 W on 120 W). Re-issued: 42 pages, 0 warnings, `job check` passes. Nothing new is bought (Existing).
OPEN:
- One more blue pin at survey pixel 7576,9091 (Light Blue, room 281) has no Device at its centre, but a Device sits 98 px off it on no pin; it may be that pin. Not added.
- Zone by nearest speakers, on a color border, for five of the 39 (SPK-1-399, -404, -415, -422, -431): field verify.
- Pins hidden more than half by labels may still be missing. The survey's own numbers run to SPK-543.
- Nov 10 hub: Watchung merged wall Sheets retitled to name both closets (G02, G04, G06, G08, G10), per the lead thread.
- Nov 10 hub: five blank draft Sheets (old G03, G05, G07, G09, G11, off the set, holding numbers) deleted; G Sheets now run G01 to G08.
