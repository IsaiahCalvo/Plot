# Spot read A (Nov 10, build v319)

Sets: Davion, Kent Place, Englewood Parks, CPC High Point, Hillsdale GGW. Read only. Status: COMPLETE. All 144 pages of the five sets read as pictures at 80 dpi, with 150 to 250 dpi crops on every plan.

## Davion (Davion.pdf, 31 pages) - all pages read

Drawing List (A03) matches all 31 title blocks; Legend typical codes and Sheet columns all resolve. Counts agree: Legend 105 Devices = BOM total 105; 49 cameras on Legend, riser C01, diagram C02, Camera Schedule N01. Scale labels match bar scales on B01 and B02. No type under 4.5 pt outside the title block.

- p6 C01 against p16 G07 and p26 S01 - MEDIUM - job data or code. The riser draws keypads KP-1-01, KP-1-02 and siren strobes SS-1-01, SS-1-05 landing at IDF (Electric Room 144) on BE-1-01 ("(4) D3"), and SS-1-04 landing at IDF 3. The Cable Schedule and Zone Schedule terminate all of them at IDF 2 on BP-1-01 RS-485 ports (runs of 285 to 430 ft). The two Sheets tell the installer different closets.
- p25 O02 - MEDIUM - job data (typical). Details N3 and R1 send the camera cable "To Ditek Surge Protector in IT Room"; R2 on the same Sheet says "To PoE Network Switch". No Ditek surge protector is in the Bill of Materials, rack elevations or Cable Schedule.
- p14 G05 - LOW/MEDIUM - code or job data. Cable tag for BP-1-01 prints "BP-01-04" (every other tag follows the Device number). p15-16 G06/G07: the intercom IC-1-01 cables print "IC-01-10", "REX-D-01-10", "DC-D-01-10", "LU-D-01-10", "IC-D-01-10", "REX-P-01-10" (number 10, not 01).
- p8-9 D01/D02 against p16 G07 - LOW - code. Cable DOB-01-01 (second jack of VS-1-01) lands on SW-IDF port 25, but the Patching Schedule has no row for port 25 (jumps 24 to 26). Other switch ports skip without reason: SW-IDF 31, 33-35, 37, 38, 40, 43-45; SW-IDF 2 ports 2, 3, 6, 7. C-1-32 is on port 30 ahead of C-1-31 on port 32.
- p17 G08 - LOW - code. Bill of Materials row "Junction Box (See Note 2)": there is no Note 2 on the BOM Sheets (the note is on detail O02). Same row prints maker TBD / part TBD (by design; listed once as job data).
- p18 G09 - job data. Fiber N1 has no maker and part "TBD" (by design, listed once).
- p18 G09 against p10 G01 and p19 H01 - LOW - job data. Altronix AL600ULACM and its BT126 batteries print "Where: ACP-1-01"; the Enclosure Schedule and H01 put them in LPS-1-01.
- p10 G01 - LOW - job data. Enclosure Schedule describes the BE32 expanders (BE-1-01, -02, -03) as "Alarm Panel Enclosure".
- p24 O01 - LOW - job data. N1 detail key says "Fixed Dome Camera, CD43"; the gear is CD43-E everywhere else.
- p12 G03 - LOW - code. Terminations table for BP-1-01 counts 20 runs landing (includes KP and SS on the bus) while "Incoming Cables" on the same wall counts (7) A1, (3) D3, (16) L3. p6 riser counts into each closet also differ by one D3 from the wall layouts (riser 4 D3 at IDF, wall 5; riser 2 D3 at IDF 2, wall 3).
- p4 B01 - LOW - code. DS-1-01 bubble prints the name only, with no cable or typical halves.
- p23 N01, p26 S01 - LOW - job data. Location column empty on every camera but one and on every alarm zone.
- p4 B01 - known, not counted: ACP-1-01 under the IDF words.
- Job folder also holds an older "Davion-check.pdf" (Nov 3); not read, newest taken.

## Kent Place (Kent Place Set.pdf, 44 pages) - all pages read

- p1 A01 and every title block, p3 A03 - MEDIUM - job data. Revision rows shown to the customer read "Design corrections (Nov 9 audit)" and "Revised to the originals (Nov 9 audit)"; three revisions all dated 11/09/26.
- p2 A02 - LOW - job data or code. Typical codes skip A2 (A1, A3). Cable Types has a row labelled "U1 H" on two lines.
- p4-7 B01-B04 - LOW - job data. Scale label reads 1" = 17'-5 1/2" (bar scale agrees with it, but it is not a standard scale).
- p4 B01 - LOW - code. Bubbles sit on backdrop room names: C-1-52 on MAIN LOBBY, C-1-55 on GYM LOBBY, CR-1-09/C-1-56 on ENTRY, C-1-33/34 on CONCESS / SCHL, IC symbols on VESTIBULE.
- p16 G02 and p43 V03 - HIGH - job data (typical text). Typical codes named that do not exist in this set: "Bogen Nyquist Paging Head End (Type V17)" in the MDF wall key (the head end is V5 here) and "(Type V15)" twice on V03 (note 4 and the "From LENS Relay" stub). The Legend stops at V6.
- p10-12 D01-D03, p9 C02, p16 G02 - MEDIUM - job data. MDF switch is one 48 port (JL675A) but C02 counts 56 Devices on it. The Patching Schedule fills ports 1-48 (41 is skipped) and leaves ACP-1-01 and ACP-1-02 with no switch and no port; G02 says both land on SW-MDF. p14 D05: ACP-1-03 also has no switch or port, while ACP-2-01 and ACP-3-01 do.
- p20 G06 - MEDIUM - code. Cable rows ACP-1-01, ACP-1-02, ACP-1-03 have no To end.
- p20 G06, p23 G09 (and on) - MEDIUM - code. Cable Tags are not unique: "ZN-01-01", "ZN-07-01", "ZN-07-02" each print on the amplifier home run and again on dozens of speaker rows, mixed with SPK-01-nn and VC-01-nn tags. Plan note 1 tells the installer to label both ends with the tag. PA-1-01 prints tag "PA-01-17" (its switch port, not its number).
- p20 G06 - MEDIUM - code or job data. Speaker zone home runs (ZN rows) print From AMP, Location MDF, Termination MDF, lengths 20 to 50 ft: both ends in the same closet. Row ZN-06-01 names "Zone 1 Speakers (Type V4)" for AMP-1-06, which the Amplifier Schedule calls Spare.
- p8 C01 against p15 G01 - MEDIUM - job data. Riser has zone "Exterior East North, AMP-1-05 Ch 2 (5 Speakers, 37.5 W)"; the Amplifier Schedule shows AMP-1-05 as one bridged channel (Exterior West) and has no Exterior East North row.
- p22 G08 - MEDIUM - job data. IC-1-07 lock and power cables: Termination Location "IDF FH (Storage)" but To "LPS1-1-01", which is in the MDF (IC-1-05 and IC-1-06 go to LPS1-1-03 in IDF FH).
- p5 B02 against p8 C01 - MEDIUM - job data. Theater zone speakers SPK-1-82, -84, -85, -87, -88, -94 (ceiling type V4) are drawn on the first floor plan, several outside the building line south of the wall (SPK-1-85, -88, -94). Ceiling speakers SPK-1-03, -05, -28 also sit outside the north wall.
- p5 B02 - LOW - code. Crowded: bubbles on room names (STAGE STORAGE, OPEN OFC, THEATER FACULTY, MDF, SECURITY, LAUNDRY); the "AMP-1-01 to AMP-1-07" label prints across SPK-1-55 and the SECURITY name. No MDF closet label on this Sheet.
- p6-7 B03, B04 - LOW - code. No key plan (B01 and B02 have one).
- p2 A02 - LOW - job data. Legend calls the AT10A (11) a "Speaker, interior"; schedules treat it as the volume control (V3), which is why the riser counts 95 speakers and the Legend 106.
- p10 D01 - LOW - job data. Amplifiers list Switch "PA-1-01" ports 7-13 under the header "MDF (1b30), switch by others". Location cells cut short all through the schedules ("Room", "House", "Store", "Util", "Locker").
- p11 D02 - LOW - code. SW-MDF port 41 skipped.
- p26 G12 - MEDIUM - code or job data. Bill of Materials quantities that disagree: "10U Wall Cabinet MA-EWR-10-17SD" Qty 4 but Where "8 Devices"; "Nyquist Amplifier, 2 x 120 W, NQ-A4060-G2" Qty 3 while the Devices block, C02 and the Amplifier Schedule have 2.
- p26 G12 - job data (by design, listed once). TBD maker and part: Door Contact (27), Junction Box (26), 1500 VA UPS on a Wall Shelf (1); p27 G13 fiber N1 part TBD. "Junction Box (See Note 2)" has no Note 2 on the BOM Sheet. U1 and U1H cable rows have no maker.
- p27 G13 - LOW - job data. AL600ULACM and BT126 batteries print "Where: ACP-1-01, ACP-1-03"; they are in LPS-1-01 and LPS-1-03. Same on H01/H03 where the LPS box is labelled AL600ULXB and the key says AL600ULACM (board against kit, reads as two parts).
- p28 H01 against p31 I01 - MEDIUM - job data. Same IC-1-07 fault from the other side: H01 lists IC-1-07 on LPS1-1-01-PDB1 Output 5 in the MDF, I01 gives its Termination Location as IDF FH (Storage).
- p9 C02, p19 G05, p30 H03 - LOW - code. Revision block differs between Sheets (C02 shows only revisions 2 and 3; G05 and H03 show 1 to 3; the rest 0 to 3). If that is per Sheet history it is fine; noted because the brief asks for title block differences.
- p20-25 G06-G11 - LOW - job data. Every Pathway cell reads "Estimate: no route drawn".
- p39 O01, p40 O02 - MEDIUM - job data (typical). N2 and R1 details send the cable "To Ditek Surge Protector in IT Room"; no Ditek part is in the Bill of Materials or the racks (same fault as Davion). Both also still say "Wall Mounted - Exterior (Podium)", "Outdoor Panel", "Stone Wall".
- p40-42 O02, V01, V02 - MEDIUM - job data (typical). Detail keys name parts the job does not use: P1 key "Fisheye Camera, CF83-E" (job is CF81-E); V1 key "WBS8T725BR" (schedule MB8TSLVR); V3 key "35 W Speaker Line Attenuator, AT35A" (schedule and BOM AT10A, and the BOM calls the AT10A "35 W"); V4 key "S86T725PG8WBR" (schedule CSD2X2VRU and SEC4T).
- p42-43 V02, V03 - LOW/MEDIUM - job data (typical). Wording for a retrofit on a job that is a new build: "Lay-In Tile (Existing Zone)", "18/2 Speaker Cable (U1) existing, toned and labeled", "Head-end swap on existing wire", "each amplifier channel drives one existing 70 V zone". V3 wiring names the next device "Ceiling Speaker (Type V1)" (V1 is the wall baffle). V03 note 6 names a Bogen DDU250 desk mic that is not in the BOM.
- p33-34 K01, K02 - LOW - job data. Volume controls are named SPK-1-nn and counted in zone speaker totals on the riser lists; AMP-1-06 has no zone (spare) but still has cable ZN-06-01.
- p37 N01 - LOW - job data. Old Tag cells "INT-FE-5 (2nd)", "INT-30 (2nd)", "INT-61 (2nd)" print to the customer; four of five multisensors have the same Heading 293 degrees.
- p32 I02 - LOW. Sheet is four rows and otherwise blank (overflow of I01).
- Checked and fine: Drawing List against 44 title blocks; Legend 248 Devices = BOM total 248; cameras 102 on Legend, C01, C02, N01/N02, BOM; doors 19 and intercoms 8 everywhere; K02 zone totals 95 speakers and 286 W match the riser; job name and address same on every Sheet; no "Plot", "undefined", "NaN"; smallest type on customer Sheets is the backdrop's own room names.

## Englewood Parks (Englewood Parks.pdf, 28 pages) - all pages read

Drawing List matches all 28 title blocks; Legend typical codes and Sheet columns resolve; Legend 64 Devices = BOM total 64; 59 cameras on Legend, C03, G01, licenses; scale labels match bar scales on B01-B06; cable totals (A1 145 ft, A7 685 ft) add up. Plans read clean: no bubble over a label, nothing cut. (The folder also holds "cameras.pdf", Nov 3, not the issued set; not read.)

- p25 O03 and p26 O04 - HIGH - job data (typical text). N5 and N7 notes say a longer run "gets the NetWay pole switch (N13)". There is no N13 in this set (Legend stops at N7).
- p21 M01 - MEDIUM - job data (typical text). Note 4 prints an authoring instruction to the customer: "This detail names no radio. Type the maker's radio, its mount and its PoE injector, and its beam and reach on the Device." Key 1 reads "Point-to-Point Radio, PoE" with no maker though the job has the Ubiquiti NS-5AC.
- p22 M02 - MEDIUM - job data (typical). Key lists parts 1 to 5 but only bubbles 1 and 5 are on the picture; the wiring half is one empty box "Battery, 5G Modem and PoE Unit" with no cable, port or camera drawn. Notes say "EDC deck" and "no solar panel is in this quote" (internal wording; "EDC deck" also on plan notes B01, B03, B04 and the Drawing List's "Attached" row).
- p11 C02, p14 D02, p17 G02, p18 G03 - MEDIUM - job data or code. Snack Shop IDF: riser lands 6 cables on the new NETWAYSP8WP switch; G02 Terminations counts 2 runs (C-1-26, PTP-1-01); Patching Schedule gives a switch and port only to those two and leaves C-1-25, -27, -28, -29 blank; Cable Schedule sends those four to "SW-Snack Shop IDF" with no port.
- p16 G01 against p19-20 G04/G05 - MEDIUM - job data. Surge protector DTK-MRJPOE is listed on 5 cameras in the Camera Schedule (N5 x2, N7 x3) and in both N5 and N7 keys, but the BOM Parts row is Qty 3 (N7 only); the Head End adds 3 more as SP-1 to SP-3 in the Score Board. Reads as either 2 short or the N5 cameras double counted with SP-1/SP-2.
- p12 C03 - LOW - code. Bus label "Local Area Network (LAN), 3 Switches" above a list of six closets.
- p16 G01 - LOW - job data. C-1-29 prints "No lens figures" and has no view angle, heading, purpose or reach. C-1-17, -18, -19 (Maintenance Room, indoor per plan note 5) are In/Out "Outdoor". Old Tags "EXT-1 (second)", "EXT-1 (third)" print to the customer.
- p18 G03 - LOW - code. Cable Type for A1X reads "Ethernet, Data, Existing Cable Reused (No New Cable), Existing CAT5e/CAT6 (existing, reused)" (said three times). To column mixes "PoE Switch", "PoE Switch (By Others)", "PoE Network Switch" for the same switch. All Pathway cells "Estimate: no route drawn".
- p2 A02 - LOW - code. Cable Types row label "A1X" breaks onto two lines ("A1" / "X"), same as Kent's "U1 H".
- p19-20 G04/G05 - job data (by design, listed once). TBD maker/part: Junction Box (14), PoE Injector per the radio's maker (2). A7 has no maker (part "CAT 6"). "Junction Box (See Note 2)" has no Note 2 on the BOM Sheet. PTP rows in the Patching Schedule describe the radio as "Equipment".
- p23-28 O01-O06 - LOW - job data (typical). Details call the cable A1 where the job cable is A1X; N1-N3 drawings are headed "Recessed/Surface Ceiling Mounted - Interior" for outdoor domes; N6 and R1-R4 keep "Exterior (Podium)", "Outdoor Panel", "Stone Wall".
- p5 B02 - LOW. Plan pushed to the right with the notes floating mid-left in a blank third of the Sheet.

## CPC High Point (CPC High Point Campus.pdf, 18 pages) - all pages read

Drawing List matches all 18 title blocks; Legend 23 Devices = BOM total 23; 13 strobes on Legend, C03, schedule, BOM; S1 1,313 ft and A1 150 ft add up; strobe loads per expansion add up; scale labels match bar scales on B01-B05; job name and address the same on every Sheet.

- p12 G01 - HIGH - job data. MDF wall key item 2 reads "Middle Atlantic, 10U Wall Cabinet with the Bogen Nyquist Paging Head End (Type V17), MA-EWR-10-17SD" and the wall lists "PA-1-01, MA-EWR-10-17SD". This job has no Nyquist head end (the PA is by others; PA-1-01 is the X6 tie-in), there is no V17 in the set, and no such cabinet in the Bill of Materials.
- p18 X03 - HIGH - job data (typical text). X6 note 3 names "(Paging Type V15)", which does not exist here (Legend has V1 only). The X6 picture is a "LENS-2 Controller" cabinet (LENS-2 Rev 3, a second K-202-DVA) on a LENS IP job; BOM X6 rows carry part "LENS-2" / "LENS-2 Controller Cabinet" while C03 and the Legend call X6 the Viking DNA-510, which has no BOM row (nor has the K-202-DVA).
- p12 G01 against p7 B04, p8 B05, p10 C02 - HIGH/MEDIUM - job data. Enclosure Schedule puts EXP-1-02 and EXP-1-03 in "MDF (Admin Building)" and the MDF wall's "Equipment to fit" lists all three expansions; the plans, riser and Cable Schedule put EXP-1-02 in IDF HS and EXP-1-03 in IDF GR, and those two IDF wall layouts do not list them.
- p13 G02 - MEDIUM - code or job data. Cable row LDS-01-01 (S2) has no To end and no Terminations. Backbone rows BB-01, BB-02 have no length (BOM: "2 runs (2 on backbones)" with no footage, part TBD).
- p13 G02 - MEDIUM - code. Paging Zone Schedule prints a junk row for IP speakers: zone "All Call", no amp, Tap W 0, Cable "U1" (no U1 in this job's Cable Types; the job has U4), Max Allowed 9000.
- p10 C02, p13 G02, p14 G03 - MEDIUM - job data. Riser draws an A1 from EXP-1-02 and EXP-1-03 to the patch panel and C03 counts them as network Devices, but there is no A1 cable row and no Patching Schedule row for any EXP; LENS-1-01 is in the Patching Schedule with no switch or port and has no cable row.
- p12 G01 - LOW - code. MDF Terminations rows name two Devices but count 3 runs ("PP-1: IPS-1-01, LENS-1-01 ... 3", same for SW-MDF). Enclosure Schedule Panel Type and Panel Layout Drawing cells blank.
- p11 C03 - LOW - code/job data. "Lockdown Buttons (Typ. of 2)" hangs both on the LAN though LDS-1-01 is hard wired; "Paging Head End" is used for both the Viking DNA-510 and the PA by others; "LAN, 3 Switches (By Others)".
- p7 B04 - LOW - job data. Backdrop is cropped: walls run open off the top of the plan; odd scale 3/64" = 1'-0". Exterior strobes ST-E-1-06 and ST-E-1-08 sit clear of any wall. p6 B03: ST-E-1-03 and ST-E-1-04 also float off the building; backdrop prints "CPC Behavoiral Healthcare School" (source typo). p8 B05: the backdrop's top wall stops just short of the Note block and the right wall is cut.
- p5-8 - LOW - job data. Note 3 says "See C02" on B02, B04, B05 and "See C01" on B01, B03.
- p2 A02 - LOW - job data. Abbreviations list C Camera and IC Intercom, neither in the job. S1, S2, U4 have no maker (part "18/2", "22/4").
- p14 G03 - job data (by design, listed once). Fiber N1 part TBD.
- p13 G02 - LOW - job data. LENS Device Schedule "Run (ft)" filled on only 4 of 13 strobes; "Lands On" blank for the head end rows.

## Hillsdale GGW (George G. White Middle School.pdf, 23 pages) - all pages read

Drawing List matches all 23 title blocks; typical codes and Sheet columns resolve; counts agree (Legend 143 = BOM 123 new + 20 future; 11 panels, 19 gateways, 71 wireless locks, 19 wired doors, licenses 88 + 3 + 2); scale labels match bar scales; title block the same on every Sheet. Cleanest of the five.

- p10 G01, p11 G02, p14 G05 against p17 H03 - MEDIUM - job data. Lock power supplies LPS-2-01 and LPS-3-01 (AL600ULACM, plus 4 of the 6 BT126 batteries) are in the Enclosure Schedule, both IDF wall layouts and the BOM, but feed nothing: the Power Supply Board Schedule lists only LPS1-1-01, no cable lands on them, and H03 shows the AC43s powering all their locks wet. Enclosure Schedule also gives them no Panel Type or layout drawing.
- p12-13 G03/G04, p16 H02, p23 M01 - MEDIUM - job data. Every chained gateway cable says "Red: Separate 12 VDC supply +" (10 of 19 PIMs), and M01 note 5 says each PIM needs its own 250 mA power, but no such supply is named in any schedule or the BOM; H02's Power Budget for the AC12 reads "Feeds: Nothing yet, 0 mA" though the panel carries three gateways. (This may be what LPS-2-01 and LPS-3-01 are for; the set does not say.)
- p12-13 G03/G04 - MEDIUM - code. Cable rows ACP-1-01 to ACP-3-02 (11 rows) have no To end (same as Kent and Davion's pattern). From Location is blank on every door and gateway row.
- p4 B01 - LOW - code. Bubbles CR-1-07 and CR-1-31 print the cable half as "A1,L" (cut short; riser says E1, A1, L4 and the schedule adds L3). C01 riser label "E1,A1,L4" leaves out L3 for the same two doors.
- p4 B01 - LOW - code. Crowded at the Main Office: DS-1-01, DS-1-02, IC-1-01, CR-1-06, -07, -17, -18 bubbles touch, three leaders cross, the IC symbol sits on the reader symbols. The "ACP-1-01 to ACP-1-05" label runs over the backdrop wall and a faded bubble.
- p6 B03 - LOW - code. Two ACP symbols at IDF 3 have no name label (B01 and B02 print "ACP-n-01 to ..."); the IDF 3 label box sits across the wall line. Backdrop is cut along the bottom edge.
- p5 B02 - LOW - job data. CR-2-02 and CR-2-30 are drawn outside the building line (stair doors, top left and top right).
- p9 D01, p10 G01 - LOW - job data. IC-1-01 Location blank in the Patching and Intercom Schedules; DS-1-01/02 Location reads "Main Office 110, or where the District asks".
- p15 H01 - LOW - job data. Both intercom doors (032C, B106A) print Port "Relay 1". p14 G05: AL600ULACM and BT126 print "Where: ACP-1-01" (it is LPS-1-01). H01 labels the box AL600ULXB, key says AL600ULACM.
- p19 I02 - LOW - code. Access Control Board cell for the three intercom rows reads "The intercom controls it" (a sentence in an ID column). Point Description column empty on all rows.
- p20-21 L01, L02 - LOW - job data (typical). Notes name "AC12, AC42 or AC62"; the job uses AC43.
- p12-13 - LOW - job data. Every Pathway cell "Estimate: no route drawn".
- No TBD parts in this set. Electric strike, junction box and existing rack have no maker (by others).

## Patterns across the five sets

1. Typical text names codes or gear the set does not have: V15/V17 (Kent, CPC), N13 (Englewood), Ditek surge protector with no BOM row (Davion, Kent), wrong part numbers in detail keys (Kent), LENS-2 controller on a LENS IP job (CPC), authoring instruction printed as a note (Englewood M01). Owner: job data (typical text).
2. Cable Schedule rows for panels with no To end (Kent, GGW; CPC LDS-01-01). Owner: code.
3. "Junction Box (See Note 2)" on BOM Sheets that have no Note 2 (Davion, Kent, Englewood). Owner: code or typical name.
4. Lock power supply and its batteries print "Where: ACP-x" instead of the LPS box (Davion, Kent, GGW). Owner: code.
5. Terminations counts on wall layouts that do not match the Devices named in the same row (Davion, CPC, Englewood). Owner: code.
