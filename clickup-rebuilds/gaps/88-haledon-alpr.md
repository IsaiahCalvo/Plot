# Job 88: Borough of Haledon: 12 Verkada LPR cameras at 6 intersections (ClickUp 17tn9e9jn2a)

- Job: jobs/Haledon ALPR/ ("Haledon ALPR Cameras.pdf"). Built Nov 14 on bf4c8522. 14 Pages. Job check fails only on the false "thru" range miss (gap 1).
- Originals: 88-haledon-alpr/originals/design.pdf (7 pages: one Google aerial per site with yellow cones, street-view inset and notes; page 7 the wire diagram).
- Work: clean.py (aerial picture alone per site, flipped upright since the PDF stores it upside down; cameras from the 8x8 yellow bodies, heading from the nearest yellow cone), clean.pdf, spots.json.
- Built: B01 to B06, one per site, NTS, photo tone, north up (assumed from Google aerials). Sites 1 to 5: 2 CB63-512TE-HW on Q1 (library Q3 LPR pole, rows set to CB63-512TE-HW and ACC-CAM-MNT-CBPOLE-1) plus a "Cellular Gateway" GC31-E at the pole, all `--reach cell --closet none --cable none`; pole power in Location (poles 1 and 5: 120 V outlet; 2 to 4: new PSE&G service by others). Site 6: 2 CB63-TE on the Rec building to closet REC (existing, network by others, verify), lengths TBD. 5-year licenses. BOM rows: 5 LIC-GC-5Y-CAP, 10 LIC-GC-1VD-5Y-CAP, 5 ACC-POE-90W-E, 1 box GENGS6PL-WH.

1. OPEN (check bug, one-word fix) The System Diagram prints "GW-1-01 thru GW-1-05", but set-check.ts pageWords only reads ranges written "A to B" (line ~85: `/^\s*(\S+)\s+to\s+(\S+)\s*$/`). The middle gateways count as on no other page and job check fails. Fix: `\s+(?:to|thru)\s+`.
2. OPEN A Block's Category cannot change: `block edit` has no --category and `device set` no --block. My gateway Block first sat in Cameras and was asked for cones; I had to delete five Devices, add a Network Block and place them again, which burned tags GW-1-01 to 05 (new ones came out 06 to 10, retagged by hand).
3. OPEN No cellular gateway (Verkada GC31-E): no part, no Typical, no link from a camera to the gateway it rides on. The System Diagram draws the 10 cameras and 5 gateways side by side under "Cellular Network". The gateway's injector and the per-camera video data licenses are typed BOM rows.
4. OPEN Q3 (LPR pole) assumes a copper home run: it prints a Ditek surge protector and a NEMA box the design does not buy, and the design's pole mount ACC-CAM-MNT-CBPOLE-1 is not a library part, so the drawing still draws ACC-MNT-POLE-1 (Issue warns).
5. OPEN No field for pole power (existing outlet or new utility service); it lives in Location. Issue asks for a voltage on the gateways with no way to say "PSE&G by others".
6. NOTE (trap, mine) PDF pictures placed with transform d<0 are stored upside down; I missed it on the first issue (street names read mirrored). clean.py flips them now.
7. NOTE (design finding) Site 6 has no gateway: building mounted, patched to the Rec building's PoE switch. Sites 2 to 4 cannot work until PSE&G power lands; the design says so only in page notes.

## Fixed in Plot (Nov 14, PR #395)
- Gap 1: set-check reads "A thru B" ranges as well as "A to B", anywhere in a line.
- Gap 2: `block edit <job> GW --category Network` moves a placed Block (and its Devices, tags kept) to another Category. (`device block` already moves Devices between Blocks.)
- Gap 3: cameras with Reach Cell hang under the job's cell gateway (a Block or Model saying GC31 or cellular gateway): the System Diagram draws them from the gateway, the riser lists them as "With Cameras (Typ. of 10):" under the gateways' one cell run. No per-camera link field: every cell camera rides the gateways.
- Gap 4: Typical Q10, "Verkada License Plate Camera – Pole, Cellular Gateway": 120VAC at the pole into the ACC-POE-90W-E injector, the GC31-E gateway, the camera on ACC-CAM-MNT-CBPOLE-1; no NEMA box, no surge protector, no copper. CB63-512TE-HW is in the catalog. Set the cameras to `--typical Q10`.
- Left: 5 (pole power field), no GC31-E drawn Typical of its own (queued).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages.
- 1 STILL: job check FAILS tags (GW-1-01..05 on no other page): the "thru" range reading.
- 4 FIXED: Q1 swapped to the library CB63-512TE-HW and ACC-CAM-MNT-CBPOLE-1.
- 5 still: "No voltage" for the gateways.
- 2, 3 not re-tested.

## Re-check fix Nov 15 (lead thread, 71c0401a)
- Regression FIXED: the cellular booster rule (job 106 gap 3) read "Cellular Gateway" as booster gear with no system, so GW-1-01 to 05 left the riser and the System Diagram and failed the tags check. A cellular gateway, router or modem is network gear again; job check passes on a copy.

## Re-check Nov 15 on lead 71c0401a

- Fixed: tags check. 14 Pages, check passes.
- Still happens: "No voltage" warnings on GW-1-01..05; REC rows print verify-in-field TBD lengths.
- Re-issue (fd506156): GW-1-01..05 "No voltage" FIXED: a Device's own Description or Location words give its voltage ("90 W PoE injector", "power: 120 V outlet"). The REC lengths print TBD on purpose: closet REC is marked verify in field (`closet edit --verify no`, or type --cableLength).
