# Job 34: Clifton Blue Academy (cameras)

ClickUp task 86acuqg49, "Clifton Blue Academy (Cameras)", Intake Form list. Replace the camera system: 40 Verkada cameras (14 exterior, 26 interior), a 48-port PoE switch and a 48-port patch panel in the MDF. Plot job: `jobs/Clifton Blue Academy/Clifton Blue Academy.plt`, built on S/w33 (e932a70d). 17 pages, Arch D. `job issue`: 1 warning (MDF wall marked existing). `job check`: 11 of 11 pass.

## Sources (34-clifton-blue-academy/originals/)
- site-and-floor-plan.pdf: architect's AutoCAD vector set, 36 x 24 in. Sheet A-1 holds the Basement, First Floor and Second Floor plans, each 1/8" = 1'-0", north up. SP-1, SP-2, A-2, A-3 not used.
- camera-layout.pdf: EDC System Surveyor export dated 10/27/2025. Page 1 exterior cameras (ECAM-01 to -14), page 2 interior cameras (ICAM-01 to -26) and NODE-001, each on a 600 dpi picture of A-1.
- scope-of-work.pdf: models, mounts, which cameras reuse an existing spot and cable, MDF contents.
- verkada-calc.xlsm: estimate.

## Choices
- Job number blank. No EDC number in ClickUp.
- One Sheet per floor at 3/16" = 1'-0" (B01 basement as floor LL, B02 first, B03 second). The original has all three on one sheet at 1/8". 1/4" does not fit the Viewport height.
- Camera spots: each layout picture is A-1 itself, so the sheet border gave an exact scale and offset to vector page points. Icon centres were read from 1:1 crops (about 0.5 ft sure). ECAM-05's and ECAM-13's icons sit under a neighbour's label and are placed from what shows.
- Headings read from the cones, to about 15 degrees. Cones are drawn 12 ft long (EDC's pick, said in a plan note): the source cones are symbolic, about 5 ft, and Plot's lens reach (30 to 34 ft) floods a 60 ft building with 40 cameras.
- Typicals by the scope of work: CM42 on mini junction box (library N22), CD53 on circle junction box (N21), CD53-E on circle junction box (N19), CD53-E on L-bracket with square junction box (N16 changed), CD43-E on circle junction box (new, from N19), CD53-E on circle junction box in a drop ceiling for ICAM-20 (new, from N21), CB52-TE LPR bullet on square junction box (Q5 changed; a Block "Verkada CB52-TE" was added because the library has none).
- Cables: cameras in existing spots reuse the existing run (new cable type A2, marked existing, 22 cameras). The other 18 get a new CAT6 run (A1). The scope of work says 23 new runs (6 exterior, 17 interior) but lists only 18 new spots (5 exterior, 13 interior). The rebuild follows the lists; the count is left for EDC to settle.
- MDF: "IT Closet" on the First Floor, put at the layout's NODE-001 mark. Existing wall and rack. Switch typed as HPE Networking JL809A#ABA, patch panel as "EDC Supplied 48 Port Patch Panel", both from the estimate. UPS, PDU and cable manager hidden (not on the estimate). The scope of work says two patch panels, the estimate and layout say one; one is drawn.
- Home runs on B01 and B03 for new cables: square routes to a point in line with the MDF, for length only, said to be EDC's pick in a plan note. The floors are lined up by their west walls; the second floor is 1'-4" wider, so that point is within about 2 ft.
- The Bill of Materials matches the estimate for every camera and mount (14 circle, 8 square, 6 L-bracket, 18 mini junction boxes).

## Plot gaps and faults
Broken
- Cameras on an existing cable (A2) are left out of the closet counts: `gear list` says the patch panel "Lands 18 drops" and the switch "Switches 18 drops", and the wall layout's Terminations table lists 18 runs, while the Cable Schedule gives all 40 a switch port (1 to 40). Expected: reused runs count at the panel and switch they end on.
- The riser labels the patch cords "A2 Patch Cords", taking the existing-run cable type as the patch cord type. Expected: CAT6 patch cords.
- Camera Schedule prints Ceiling Type "Acoustical" on C-LL-01 and "Concrete Slab" on C-1-06 with nothing set on those Devices (`device list` shows no such field). Same fault as job 33.
- Mount Height prints 9 ft or 8 ft on every dome from the Typical; the sources give none. The two CB52-TE rows print "No lens figures" and blank view cells because the Block was made with `block add`.
- `plot typical new "<job>" --kind camera --wiring N30.json --subtitle "..."` added the note "Reference to N01 for mounting type." N01 is not a Typical in the job. Expected: no note, or a live reference.
- Typical Q5 after `typical wiring` with the surge suppressor set `"keyed": false`: `typical show` lists parts 1 camera and 2 square junction box, but the printed detail keys "1 camera, 2 Surge Suppressor" and leaves the junction box out. The Bill of Materials is right (8 square junction boxes, no suppressor). Expected: the printed key and `typical show` agree.
- `plot sheet add "<job>" --section B --name "Basement Camera Plan" --floor 0 --before B01` refused 0; LL works and prints "Lower Level" in the schedules while the riser prints "Basement".

Missing
- No Verkada CB52-TE (or any CB52) Block or Typical in the library.
- No licence opt-out: 40 x LIC-CAM-3Y-CAP print and the estimate lists none.
- No "replace in place, reuse cable" status for a camera. It took a second cable type marked existing; the plan tag shows A2 but nothing on the plan says which cameras replace an old one.
- No way to place several plans from one architect's sheet on one Plot Sheet (the original shows all three floors side by side).
- No cone length that follows a symbolic source; `--reach` had to be typed on 40 cameras by a script.
- Existing runs get an estimated length ("Estimate: no route drawn", 40 to 110 ft) though nothing is pulled.

Awkward
- The vector plan prints light grey under the Devices; the architect's black line work is the better-looking part of the original and is dimmed.
- The architect's north arrow stays in the plan beside Plot's own.
- Tags are numbered in the order added (C-1-01 is ECAM-01, C-1-13 is ICAM-01); the ECAM and ICAM numbers print only as Old Tag in the schedule, not on the plan.
- Same as job 33: `sheet plan --at` takes the page corner, paper size needs `act`, the plan title with the old scale must be cropped by hand.

## What the original shows that the rebuild does not
- ECAM and ICAM numbers on the plan beside each icon.
- Exterior and interior cameras on separate drawings; the rebuild has both on each floor.
- The exterior elevation sheets A-2 and A-3 named in the scope of work as survey plans are not in the layout export and are not built.

## Open
- New run count (18 by the lists, 23 by the scope text) and patch panel count (1 or 2).
- Surge suppressor on the LPR bullet detail: drawn by the library Typical, not on the estimate; a note on the detail says so.

## Look pass 22 fixes (S/w33 at 24656241; backup of the job before them in S/fixbak/look22/)
Still 17 pages. `job issue`: 1 warning (MDF wall existing, true here). `job check`: 11 of 11 pass. Pictures: audit-nov9/bg-nov10/l22-clifton-B01.jpg, -B02.jpg, -B03.jpg.
- Display: all three plans `sheet display --tone color --opacity 55 --weight 0.6`. The hairline walls now read firm and stay behind the Devices.
- Plans enlarged: B01 and B03 at 1/4 in., cropped to the building. B02 stays at 3/16 in.: with its porch and steps the floor is 86 ft deep and 1/4 in. needs 21.6 in. of a 21 in. Viewport (note 10 on B02 says so).
- Architect's north arrow: cropped off B01 and B03; on B02 it sits inside the plan's box beside the ramp, so it is covered with `shape wipeout --color paper`.
- Home runs: B02 nine new cables to the MDF on one trunk along the centre hall and down through the lobby; B03 eight on one trunk with stubs; B01 one. Each Device has its own route sharing legs. Reused A2 cables get no route. Note 5 says the routes are EDC's pick.
- Cones: CM42 8 ft, exterior 10 ft (two on the north wall 8 ft), others 12 ft, so the centre hall no longer stacks dark.
- LPR cameras C-1-04 (172 degrees) and C-1-12 (180 degrees): `device view` cannot draw a cone ("Plot has no lens figures for this camera yet"), so each has `device range --kind beam --angle 30 --reach 14` with the Coverage layer shown on B02, and `device aim` turns the symbol. The Camera Schedule row still prints "No lens figures".
- Bubbles moved off room names; MDF label moved into the office floor with a leader.
- Licences: note 9 on B02.
- Basement name: not fixed. The Sheet title, locations and riser say "Basement"; the schedules print "Lower Level" from floor LL and no command renames a floor.

New faults met in this pass
- Cones and beams are cut at the edge of the plan's crop, not at the Viewport: with the plan cropped to the building the exterior cameras' cones were sliced off. The crop had to be widened again to make room for them.
- `plot device set "<job>" <tag> --at x,y` on a Device already at that spot fails with the long "Say what to change: --description, --location, ..." message. Expected: ok, nothing to change.
- No floor name setting (LL prints "Lower Level" in schedules, "Basement" on the riser).
- `device view --heading` does nothing for a Block made with `block add --figure camera`; the range beam is a workaround and prints in green, unlike the cones.
- Closet tables still count 18 of 40 (reused runs left out); not fixable from the job.

## Look pass 24 fixes (S/w33 at 0216e892; backup of the job before them in S/fixbak/look24/)
Still 17 pages. `job issue`: 1 warning (MDF wall existing, true here). `job check`: pass. Pictures: audit-nov9/bg-nov10/l24-clifton-B02.jpg and -B03.jpg.
- B02: crop widened at the top (792,10,1565,905) so the cones of C-1-08 and C-1-09 are whole. The architect's sheet border line that this brings in is covered with a thin `shape wipeout --color paper`; cones draw over it.
- B02: MDF label moved out of the Office to beside the closet mark (`closet spot MDF --sheet B02 --label 14.39,13.46`).
- B02: note 11 says the two green beams are the aim of the licence plate cameras C-1-04 and C-1-12.
- B02: C-1-11's bubble moved up and left, off the "74'-6"" dimension.
- B03: C-2-02's cone cut to 3 ft so it stays off "SECOND FLOOR 3,307 S.F." and the walkway cloud; its run now turns south beside the cloud and joins C-2-08's leg (it no longer strikes "TO REMAIN"). C-2-08's and C-2-01's bubbles moved (C-2-01 off "DECK TO REMAIN").
- B03: right crop widened to 2330 so the two clouds and the 22'-3" dimension string are whole.

New faults met in this pass
- Still open from look 22: a cone or beam is cut at the plan's crop edge, so a plan cropped to the building slices the outside cameras' cones; the only cure is a wider crop plus a wipeout over what the wider crop brings in.
- The beam of a camera with no lens figures prints green with no legend entry; a Sheet note has to explain it.

## v347 (S/w33 at ddef27be; backup of the job before in S/fixbak/v347/)
Still 17 pages. `job issue`: 1 warning (MDF wall existing). `job check`: ok, all 11 pass.
- Reused runs: 19 of the 22 A2 rows already printed "Existing cable: not measured" and no length. Three (C-01-13 52 ft, C-01-16 68 ft, C-02-06 71 ft) still printed a length, because each camera sat on a drawn home run beside new cameras. `pathway edit <ref> --devices ...` took them off (B02/1, B02/2, B02/3, B02/9, B03/1, B03/2); all 22 now print no length. The 18 new A1 rows are the same as before, row for row.
- Legend now keys the green beams ("Coverage, Coverage area"). Note 11 on B02 dropped; note 7 now ends "The two green coverage areas (see Legend) are the aim of the licence plate cameras C-1-04 and C-1-12 toward the parking lot entrances", since the Legend's word alone would read as lens coverage.
- Cones: overlapping cones of one colour on B02 fill once; the centre hall no longer stacks dark.
- Closet tables: not in agreement yet. G01's Terminations still list 18 runs on PP-1 and 18 on SW-MDF, while the Cable Schedule and Patching Schedule land all 40 cameras on SW-MDF ports 1 to 40. 18 is right for the new patch panel (the reused runs stay on the existing panel); the switch should count 40.

New faults met in this pass
- OPEN A reused cable (A2) whose Device rides a drawn home run still prints a measured length and "Home run to MDF". Expected: no length, like the other reused rows. WORKAROUND: take the Device off the pathway with `pathway edit --devices`.
- OPEN G01 Terminations count only new runs on the switch (18) though the reused runs are patched to it too (40 on the Patching Schedule).
- NOTE The Legend keys every coverage shape as "Coverage area"; a beam that only shows aim needs a Sheet note to say so.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- Typed JL809A#ABA switch set to catalog JL809A (BOM: HPE Aruba JL809A, Instant On 1960 600 W). 16 Pages, check passes.
