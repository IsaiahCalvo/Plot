# Content check of the rebuilt jobs against their originals (Nov 10, build a0a755f8, v310)

What each issued set says, checked against the originals on hand (scope, calculators, Visio and design PDFs, surveys). Detail per job with source file and place: content-check/A.md, B.md, C.md. Each fix is in the job's gap log under "Nov 10 content check". Brief: content-brief.md.

## Round 1: the 17 jobs that beat Schneider's set

| Job | Result |
|---|---|
| Fort Lee BOE | MATCH |
| Noor-Ul-Iman | MATCH |
| Noor-Ul-Iman Add-on | MATCH |
| River Edge | MATCH |
| Saint James | MATCH |
| YMCA Camp Mason | MATCH |
| Somerset County ES | MATCH on counts, models, licenses, panel, scope; 2 open |
| Mountainside Schools | counts match; 1 big open item (wired or wireless sensors) |
| Davion | 2 fixed: CH53-E mounts (XLARM x4, HPEND x4); double-door contacts (BOM now 42) |
| Cape May PD | 1 fixed: duress buttons now LENSLD1 x5 and LENSLD2 x5 (were TBD) |
| CPC High Point | 2 fixed: speaker part "8180-IC"; head-end row LENSBASE2 |
| Englewood Parks | 3 fixed: radio NS-5AC-US; CF83-E legend "exterior"; B02 note names NETWAYSP8WP |
| Hillsdale GGW | 2 fixed: site line "Hillsdale School District"; note 4 no longer says the door contractor furnishes PIM400s. All 90 openings match the door schedule |
| Manchester HS | 1 fixed: gateway cable now shielded 18/4 (D3), was L6 |
| Kent Place | 4 fixed: pendant caps ACC-MNT-8 x26; R1 reads CH52-E; five accessory lines added; AD34-HW x8 and LIC-AC-5Y x8 added (27 doors) |
| Saddle River | 7 speaker Locations corrected from layouts-v5.pdf |
| Watchung Hills | 39 existing speakers added from survey pins hidden under labels (473 working now) |

All re-issued jobs pass `plot job check`.

## Open items (the originals on hand do not settle them)
- **Mountainside (big):** the map's star is "Wireless Hub" and both calculators price the points as WIRELESS; the set draws wired BE32 expanders with 98 wired runs and a BP52 per school the map does not show. The originals name no model. Needs the Verkada quote (ClickUp, 13:40 UTC).
- **Kent Place:** Typical A2 draws no AD34 at the 8 intercom doors and prints TD53 semi-flush (original TD52, surface and angle); Bogen zone boxes list parts the set lacks (NQ-GAXMR1 x4, NQ-GAVMR1, MT300M x3, PS60 x2, NQ-PA120, NQ-GS20P2, NQ-S1810WBC x7, SPT5A x4) with no floor given; fisheyes 13 against the BOM's 12.
- **Somerset:** time clocks run on L1 where the design and quote say 18/4 shielded (needs a cable type and Typical A3 wiring); CR-1-03 Location "Career Center corridor" is in no original.
- **Watchung:** five added speakers sit on a zone colour border (SPK-1-399, -404, -415, -422, -431); one more pin unsure; survey tags run to SPK-543 against 526 Devices.
- **Davion:** BP52 "in the IDF" (SOW) against north wall (Visio, set); keypad Locations blank; which Room 104 door is double.
- **Cape May PD:** which cameras take CJBOX x13, SJBOX x7, CLIP x1, LBRAC x2; 48 or 24 port switches; contacts 21 or 25.
- **CPC:** X6 buys a second LENS-2 cabinet against one LENSBASE2; strobes 9 indoor / 4 outdoor in the quote against 4 / 9 on the drawing (set follows the drawing).
- **Englewood:** surge protectors and a radio PoE injector no calculator buys.
- **Hillsdale:** 4460A row wording; cover dated 11/03/26 Rev 0 against originals 10/01/26 and REV C.
- **Saddle River:** zones of SPK-1-52 and SPK-1-38.

## Code faults (sent to the lead thread)
- Old tags held in a job print nowhere in any set (Noor, Noor Add-on, Manchester, Kent).
- Kent: the Legend prints Block library names (CH53-E, CF83-E), not the job's models; multisensor license prints LIC-CAM-MLT4-5Y-CAP (original LIC-CH52-5Y); no CH52-E, ACC-MNT-8 or TD52 library parts (3 Issue warnings follow).
- Manchester: the supply note says "AMAG publishes no rating sheet" on an i-PRO job.
- Englewood: Score Board pole page prints "Altronix NetWaySP4BTWPX on a PMK2 pole kit" after gear set to NetWay4E1BTWPX; "See C01" on B03 to B05 names the Rink riser.
- Davion: no Verkada reader-door Typical with two contacts for a double door.
- Cape May PD: no LENSLD2 product, so I6 draws a plain wall box for an under-desk button.
- Saddle River: Typical V1 calls the S5TW an "8 in Wall Baffle Speaker"; V6 row prints maker TBD for the Control 126WT.
- Hillsdale: AC43 prints without "-HW-NA".

## Round 2: the other 11 jobs (detail content-check/D.md, E.md)

| Job | Result |
|---|---|
| Camden Academy | MATCH |
| Cape May Public Works | MATCH line for line; Device model now CR63-512E-HW |
| Cape May Community Center | 5 fixed: camera SKUs, junction boxes (SJBOX x5, CJBOX x5), patch panel SEMUP6F1-24L-RS, closet network by EDC, UPS now LENSUPS1500a on a wall shelf |
| Cape May Welcome Center | the same 5 fixed (no CJBOX) |
| St Leos | 2 fixed: IC-1-04 reuses the existing rim surface strike (new Typical A8, Sheet L07); REX button part 623-RD-EX-SF626 |
| Maria Varisco | 3 fixed: camera storage SKUs; CY53-E arm XLARM (6); SJBOX x2 on the BOM |
| Avon | 6 fixed: old tags on 34 locks and gateways; gateway note; power on the same cable; UPS LENSUPS1500a; full Von Duprin and RX-LC parts; two Typical notes |
| Calvary Old Bridge | 5 fixed: note names Typical A1; strike is EDC's; inside domes 40% motion so storage equals the Visio; "VI Server 4"; fisheye is interior ceiling |
| Hazlet Schools | 4 fixed: old tags SPK-001 to 020; Beers MDF is the Supply Closet; phones no longer "by others"; head ends named "PA Head End" |
| South Amboy | 6 fixed: gateway part MC-GWE; full AD-400 part; door contact cable 18/2 unshielded; 11 Locations that named grid labels as rooms; two gateway old tags; the Survey's "Confirm Lock" notes |
| Specialty Steel | 1 fixed: the quote's LENSPAGMIC microphone on the BOM |

The job check is as before on each (fails only Community, Welcome, Hazlet, Varisco, for the known reasons).

### Open items, round 2
- **St Leos:** door contacts 13 (layout) or 11 (calculators); school door 1DR-014 has no AC number or price and is not in the set; conduit item at AC2; two AL600 supplies differ from the calculators; notes taken from the ClickUp scope not on hand.
- **Calvary:** the originals disagree on cameras (Visio 11 and 41.38 TB; calculator 9 and 20 TB); fisheye and outside dome models and the LENS head end are in neither.
- **Varisco:** CJBOX 6 against 9; 90 W injectors 5 against 6; Ditek surge and door contacts no calculator buys.
- **South Amboy:** which door takes the 993R rim trim; GA-4460A 104 against 70; MC-LP1501 x4 on the calculator not on the BOM; 20 Locations blank.
- **Hazlet:** Middle Road Cafeteria one extra baffle or 17; phones have no model; cover address assumed.
- **Specialty Steel:** the quote's 3 Zone Module, brackets and LENSCC5 lines.
- **Community, Welcome:** NM2 cable manager beyond the calculators; N1 draws no circle junction box. **Avon:** L6 has no maker.

### Code faults, round 2 (sent to the lead thread)
- System Diagram prints "Network Switch (By Others)" with the closet and switch set to EDC (Community, Welcome).
- A typed gear part with no maker prints "TBD" as Manufacturer.
- `closet wall --network edc` also flips the rack and PDU to EDC.
- `typical new --wiring` splits a parts row wrong (maker "Door Position Contact", part "GRI 4460A").
- "Total on the UPS" leaves out the injector; a typed UPS part keeps the SMT1500C box size.
- Panel catalog prints MC-MR52, MC-MR16IN, T2MK7F8MC where the calculator orders MC-MR52-S3B, MC-MR16IN-S3, MC-T2MK7F8MC; panel batteries are Plot's pick, not the calculator's (South Amboy, Avon).
- Calvary: Camera Schedule prints the interior fisheye "Outdoor / Wall"; P1 view title says Exterior.
- Specialty Steel: baffle row keeps maker Bogen with part LENSSPKR8.
- A new cable code on a Device empties the Cable Schedule's To and Terminations cells (South Amboy; undone).
- No lens figures for CR63-E.
