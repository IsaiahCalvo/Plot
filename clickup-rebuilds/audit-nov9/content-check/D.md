# Nov 10 content check: checker D

Jobs: Maria Varisco, Avon, Calvary Old Bridge, Hazlet Schools, South Amboy, Specialty Steel.
Status: done, all six jobs. Fixes are logged in each job's gap log under "Nov 10 content check (checker D)". Backups: scratchpad/fixbak/content/<Job>/. No backdrop, crop, scale or display setting was touched, and no Drawing Scale or cable length was set.

## Maria Varisco (03-varisco) — 3 mismatches FIXED, 5 OPEN
Checked against the four calc-*.xlsm (Bill of Materials), three camera survey PDFs, ac-layout-music-room.pdf, access-control.doc. Camera counts by model and site, old tags, locations, strikes, AC12/AD34, 5-year licenses, 60 W injectors, by-others closets, scope notes: MATCH.
1. Camera part numbers. Set: bare models (CD53, CH63-E ...). Original: calc Bill of Materials storage SKUs (CD53-256-HW x5, CM42-256-HW x3, CD63-512E-HW x2, CH63-2TBE-HW x5, CY53-512E-HW, CB63-512E-HW, CD53-512E-HW). FIXED (device models).
2. CY53-E arm. Set: R2 buys ACC-MNT-ARM-1. Original: calc-cameras-233-243 Bill of Materials ACC-MNT-XLARM-1 x5 (4 CH63-E + the CY53-E), no ARM-1. FIXED (R2 row and drawn part; XLARM now 6).
3. ACC-MNT-SJBOX-1. Set: none. Original: calc-cameras-381 x1, calc-cameras-233-243 x1. FIXED (typed BOM row x2).
4. OPEN (logged): CJBOX 6 vs calcs 9 (calcs give each CM42 one).
5. OPEN (logged, For Isaiah): 90 W injectors 5 vs calcs 6.
6. OPEN (logged, library): Q1 buys a Ditek DTK-MRJPOES and A1/A2 two door contacts that no calc buys.
7. OPEN: ACP-1-01 CAT6 prints a 220 ft estimate; access-control.doc says about 200 ft. Not typed (no made-up lengths; the plan note already says 200).
8. OPEN (logged): survey says CD53-E in the gym and CB62-E at 381; calcs buy CD53 and CB63-E. Set follows the calcs.
Re-issued: 19 pages, 3 known warnings; job check as before (B04 north arrow only).

## Avon (05-avon) — 6 mismatches FIXED, 2 OPEN
Checked against ac-calc.xlsm, design.pdf, sow.docx. 26 locks by floor and part string, 6 GWE + 2 PIM, 3 AC12, AL600ULACMCB, 26 five-year licenses, room names, MDF 201A, scope notes: MATCH.
1. Old tags. Set: none. Original: sow.docx Device Schedule and design.pdf number every lock WL-1-01 to WL-3-06 and gateway GW-1-01 to GW-3-02. FIXED (oldTag on all 34).
2. Plan note 5. Set: gateways "within 30 ft". Original: design.pdf INSTALLATION NOTES "within 25 ft line-of-sight". FIXED (B01 to B03).
3. Plan note 6. Set: gateway power "on its own cable". Original: design.pdf "carried on the same 18/4 run". FIXED.
4. UPS. Set: APC SMT1500RM2U. Original: ac-calc Bill of Materials LENSUPS1500a x1. FIXED (gear set).
5. Exit device part. Set: "9827-EO-F-US26D-3'-LBR-499F + RX-LC". Original: ac-calc "9827-EO-F-US26D-3'-LBR-499F-LBS-PBT=US32D-SNB-WD-HMF" and "Switch Kit-RX-LC-CON". FIXED (C3 parts row).
6. Typical notes pointed at the wrong lock Typicals (M1 "Type C1", M2 "Types C3 and C4"). FIXED (C3; C1 and C2).
7. OPEN: supply batteries print Altronix BT126 12 V 7 Ah x2; calc buys "Standard Battery 12v6AH" x2. Plot derives the row.
8. OPEN (logged): L6 maker and part blank (calc: generic ShPL 18/4); patch cords 3 vs 1 between two calc tabs.
Re-issued: 14 pages, 0 warnings, job check passes.

## Calvary Old Bridge (18-calvary-old-bridge) — 5 mismatches FIXED, 1 CODE, 4 OPEN
Checked against design.pdf (Visio page) and video-calc.xlsm. Doors 3 new + 4 existing, door-ajar x2, lockdown buttons x2, strobes x3, WV-S8543 x4 with the three bracket parts x4, NVR-SFL-1-20TB-V8, LP1502 + MR52, old tags, address, date and revision: MATCH.
1. B02 note 4. Set: "Typical A5". The door Typical is A1. FIXED.
2. Strike on the three new doors. Set: "Electric Strike (by others)". Original: design.pdf "STRIKE TBD", "(3) NEW Access Control Doors", site visit before ordering. FIXED (A1 row: EDC's, type after the site visit; BOM TBD x3).
3. Storage table, inside 5MP domes. Set: 100 % motion, 3,900.96 GB. Original: design.pdf calculator row 4 x 5M, 40 %, 12.04 Mbps, 1560.38 GB. FIXED (motion 40; row now equal).
4. New server name. Set: none. Original: "VI Server 4" in the IDF Closet. FIXED (NVR-2 description).
5. Fisheye INT-FE-8. Set: Surface Wall, Typical "Recessed Ceiling, Exterior". Original: "New Internal 12MP 360". FIXED (surface Ceiling, Typical title).
6. CODE: Camera Schedule still prints that fisheye "Outdoor", Installation "Wall"; P1's view title says Exterior.
7. OPEN: originals disagree on cameras (Visio 11 cameras, 41.38 TB, multisensors 4 x 4K; calc 5 inside domes + 4 WV-S8543 3 x 4MP, 20 TB). Fisheye and outside dome models are in neither.
8. OPEN (logged): LENS IP head end, button box, EXP in neither original; A1 reader/contact/REX TBD.
9. OPEN (logged): Ditek surge x2 and WV-QEM500-W x1 not in the calc; 11 CAT6 runs vs the Visio's 10.
10. OPEN: Visio names both closets "IDF Closet"; set calls the existing one MDF.
Re-issued: 19 pages, 2 known warnings, job check passes.

## Hazlet Schools (24-hazlet) — 4 mismatches FIXED, 3 OPEN
Checked against the four System Surveyor layouts (legends, tags and red notes). Counts per school and model (3 + 2, 17 + 3, 1, 0), each speaker's room, head end rooms, date, circled/checked room notes: MATCH.
1. Old tags. Set: none on the 20 Middle Road speakers. Original: middle-road-layout.pdf SPK-001 to SPK-020. FIXED (also NODE tags on the four head ends).
2. B01 note 5. Set: "network MDF is in Room 4 (Speech Room)". Original: beers-street-layout.pdf puts the MDF node in the Supply Closet. FIXED.
3. B02 note 7. Set: "Phones (by others)". Original: middle-road-layout.pdf lists 30 analog and 3 Bogen phones as needed, never by others. FIXED (reads "not drawn on this set").
4. Closet names. Set: "MDF (Main Office)" for each head end. Original: "Old PA System (Headend)" at all four; Beers shows the MDF elsewhere. FIXED (renamed "PA Head End").
5. OPEN: Middle Road Cafeteria. The note says one more baffle is added beside the replaced one; the legend counts 17 and draws one there. Set has 17.
6. OPEN: phones have no model or per-room list in any original; not drawn, not on the BOM.
7. OPEN (logged): cover address ASSUMED; plans NTS, no cable lengths (no scale in the originals).
Re-issued: 14 pages, the same 10 warnings; job check as before (plans and cables only).

## South Amboy (20-south-amboy) — 6 mismatches FIXED, 1 CODE, 4 OPEN
Checked against ms-hs-ac-calc.xlsx, es-sensors-calc.xlsx, es-sensors-layout.pdf and crops of the MS/HS Survey picture. Lock, door, point, gateway, hub, board, kit, server, license, card, battery-pack and adapter counts; ES door counts per point; closets; old tags: MATCH.
1. Gateway part. Set: Schlage GWE. Original: ms-hs-ac-calc Hardware+ BOM "i-Pro MC-GWE" x32. FIXED.
2. AD-400 part. Set: cut at "...JCO6". Original: calc "AD-400-993S-70-MT-RHO-626-JCO6-RHR-4B-1 3/4"" x10 and the 993R string x1. FIXED (full string; the 993R string is named in the row).
3. Door contact cable. Set: 22 AWG 2C Remee 725220. Original: es-sensors-calc "EDC18/2PLUnSh"; the set's own note says 18/2. FIXED (L3).
4. Locations. Set: 11 Devices in "Room 014", "Room 314", "Room 006", which are Survey grid labels (I14, E14, F1x). Original: the Survey picture shows Fac. Prep. 323, Vocal, Room 324, Home Econ. 325, Staff 900, Boys Locker Room. FIXED.
5. Old tags. Set: GWE-1-32 and GWE-1-24 had none. Original: WRCV-010 and WRCV-009. FIXED.
6. Survey notes. Set: missing. Original: "Confirm Lock" at ELOK-032 (Music 327) and "Confirm Lock Type" at ELOK-029 (Room 324, CF-NDEB). FIXED (B02 note 6, B03 note 4).
7. CODE: catalog part numbers MC-MR52, MC-MR16IN, T2MK7F8MC (calc: MC-MR52-S3B, MC-MR16IN-S3, MC-T2MK7F8MC); panel batteries 12 Ah x2 and 6 Ah x3 TBD (ES calc: one 12v9ah; MS/HS calc: none).
8. OPEN: which door takes the 993R rim trim (Survey labels are cut); BOM still counts 993S x11.
9. OPEN (logged): GA-4460A 104 vs calcs 70; MC-LP1501 x4 on the MS/HS calc not on the BOM.
10. OPEN: remaining Locations are nearest-label reads, not all re-read; 20 Devices have none.
11. OPEN (logged): IDF 1 room and the ES stair route are ASSUMED.
Re-issued: 28 pages, 1 known warning, job check passes.

## Specialty Steel (09-specialty-steel) — 1 mismatch FIXED, 3 OPEN
Checked against pa-design.pdf and quote-paging.xlsm (ESCNJ, Service Order). 13 BDT30A (old tags SKR-1 to 13), baffle LENSSPKR8 (SKR-14), 4 VAR strobes, Algo 8301, TPU600-G2, headend closet, address, date, Rev A, load 391 W, scope notes: MATCH.
1. Microphone. Set: none. Original: quote ESCNJ "LENSPAGMIC, LENS Goose Neck Microphone" x1. FIXED (typed BOM row; not drawn, the design shows no spot).
2. OPEN: quote "LENSPAGZONX, 3 Zone Module" x1 belongs to the 250 W amp the quote replaces; design has one loop. Not added.
3. OPEN: quote lines "Spkr Brackets / MiSC Hardware" and "LENSCC5 Connecting Cable" x14 have no part to buy by; not on the BOM.
4. OPEN (logged): strobe model TBD; baffle row maker reads Bogen for LENSSPKR8 (CODE); five 16/2 loops vs the design's one loop.
Re-issued: 10 pages, 0 warnings, job check passes.
