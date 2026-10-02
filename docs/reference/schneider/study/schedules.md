# Schedule sheets in the Schneider sets

Research note for the schedule sheets: enclosure (G), board (H), point and wireless lock (I), intercom (K), door (L, 550 Madison only), camera (N), and the network and switch tables that sit near them. Source PDFs are in `references/schneider/`. Page numbers are PDF pages, starting at 1. Headers below are verbatim from the sheet. Where Schneider stacks a header on two lines, it is written on one line. "Floor C(M)" means contract floor with the marketing floor in brackets, as in `27(28)`.

## Short version

- Every schedule is an Excel table pasted onto an ANSI B sheet with the normal Schneider title block on the right. Some Galaxy tables still show Excel filter arrows in the header. Headers are bold, mostly on white. 550 Madison and the RCH intercom sheets use a grey header row.
- No schedule has a totals row. The only totals are on the architect's telecom sheet (T-202.00) and Columbia's recording storage table.
- Rows are grouped by **where they terminate**, not by floor. The first one or two columns (Termination Location, then Enclosure) are merged cells spanning their rows. Inside a group, rows run in board and channel order, which roughly follows floor order. Camera and intercom schedules are flat lists sorted by floor, then device number.
- Revisions show as a cloud around the changed rows plus a numbered delta triangle. Notes such as "Pending SE-RFI-042" go in the last Notes column, never a footer. The one footnote is on SE-011 SEC-I11: "* Doors are pending RFI response."
- No schedule in any set has IP address, switch, or switch port columns. Network data lives in two other places: 550 Madison SEC-D01 (an IP table) and the RCH telecom sheet (port counts per IDF). Cameras and intercoms only carry "Termination Location", meaning the closet.

## Where each column comes from

- **From the device:** point or device name, door tag, floor, location or description, device list, camera type, mount, surface, ceiling and wall type, manufacturer, model or part numbers, typical or installation detail, cable codes, lock type, unlock on fire alarm.
- **From the panel or termination:** termination location (closet), termination enclosure, access control board, board terminations (port strings), lock power from plus channel, device power from plus channel, board address, powered by, power from output, intercom termination board plus port.
- **From the network:** only 550 Madison SEC-D01 (IP Address, Subnet Mask, Gateway, VLAN, all "TBD") and RCH T-202.00 (port and switch counts per IDF). Board schedules mark PoE devices with "Network Switch" in Powered By and "POE" in Power From Output.

## 1. Enclosure schedule

**SE-011 SEC-G01 "Enclosure Schedule", p36.** Columns: `Floor C(M)` | `Location` | `Enclosure Name` | `Description` | `Enclosure Part Number` | `Panel Type` | `Panel Layout Drawing` | `Notes`.
- `C | IT Room C-10 | ACP-C-01 | Unified Access Control Enclosure | FPO150/250-2C82D8PE8M3 | A | SEC-H03 |`
- `27(28) | IT/FA 27-11 | LPS-28-01 | Lock Power Enclosure | FPO250-2C8E1 | M | SEC-H11 | Bulletin 3 Enclosure`
- Sorted by floor, from the cellar up to the EMR. Location is merged per room. Panel Type is a letter (A–M, G1, G2) that links to a panel layout sheet.

**Columbia SEC-I02, p50 (top table) "Enclosure Schedule".** Columns: `Location` | `Enclosure Name` | `Description` | `Type`. Example: `Cellar East POE | ACP-C-01 | Access Control Panel | Unified`. Type is `Unified` or `LPS`.

**Galaxy core and shell SEC-I22, p110 (sheet title "ACS Schedule").** Same four columns as Columbia. Example: `SDF-C-TRW | 310-P05-B01 | Large Enclosure DSNY02 | Unified`. Type can also be `TPS` (turnstile power supply). Fitout packages put the same table on a shared board sheet: P1 SEC-I03-P1 p17, P2 SEC-I05-P2 p28, P3A SEC-I03-P3A p21, P4 SEC-I04-P4 p25.

550 Madison has no enclosure schedule. Each points list sheet is one panel.

## 2. Board schedules (ACS board, power supply, power distribution, Netlink)

**SE-011 SEC-H01 "ACS Board Schedule", p41.** Table title "Access Control System Board Schedule", shown twice side by side. Columns: `Location` | `Enclosure Name` | `Access Control Board Name` | `Part Number` | `Typical Wiring Detail` | `Powered By` | `Power From Output` | `Board Address` | `Notes`.
- `IT Room C-10 | ACP-C-01 | GW-C-01 | RS485 V2 | A1(SEC-J01) | Network Switch | POE | N/A |`
- `IT/FA 5-11 | ACP-5-EL | RM1-5-EL | WEC200 | E2(SEC-J03) | PS1-5-EL-PDB1 | 1 | N/A |`
- `EMR 35-03 | ACP-36-EL | OM1-36-EL | Elevator Relay | E1(SEC-J03) | PS1-36-EL-PDB1 | 1 | 1 |`
- Location, Enclosure, and Powered By are merged. Rows are grouped by room, then enclosure, then board.

**SE-011 SEC-H02 "Power Supply and Distribution Board Schedules", p42.** Two tables.
- Left table (header typo "Power Sypply Board Schedule"): `Location` | `Enclosure Name` | `Power Supply Board Name` | `Part Number` | `Typical Wiring Detail` | `Output Voltage` | `Fire Alarm Tie-In` | `Dip Switch & Jumper Settings` | `Notes`. Example: `IT Room C-10 | ACP-C-01 | LPS1-C-01 | FPO250 | B1(SEC-J01) | 24 | Yes | |`.
- Right table, "Power Distribution Board Schedule": `Location` | `Enclosure Name` | `Power Distribution Board Name` | `Part Number` | `Term. Detail` | `Powered By` | `Fire Alarm Tie-In` | `Dip Switch & Jumper Settings` | `Notes`. Example: `MDF 4-03 | ACP-4-03 | PS1-4-03-VC | B100 | B3(SEC-J02) | PS1-4-03 | No | JP3-POS1 |`.

**Columbia SEC-I02, p50.** Three board tables under the enclosure table.
- Access Control System Board Schedule: `Location` | `Enclosure Name` | `Access Control Board Name` | `Part Number` | `Term. Detail` | `Detail Drawing Reference` | `Board Power From` | `Power Channel` | `Board Address` | `Notes`. Example: `2nd Elec/IT Closet | ACP-2-01 | SC1-2-01 | M2150-8DBC | X5 | SEC-J04 | CPS1-2-01 | 1 | 0 |`.
- Power Supply Board Schedule: `Location` | `Enclosure Name` | `Power Supply Board Name` | `Part Number` | `Term. Detail` | `Detail Drawing Reference` | `Output Voltage` | `Notes`. Example: `Cellar East POE | LPS-C-01 | LPS1-C-01 | AL600ULXB | Y3 | SEC-J07 | 24 |`.
- Power Distribution Board Schedule: `Location` | `Enclosure Name` | `Power Distribution Board Name` | `Part Number` | `Term. Detail` | `Detail Drawing Reference` | `Power From` | `Fire Alarm Tie-In` | `Dip Switch & Jumper Settings` | `Notes`. Example: `Cellar East POE | LPS-C-01 | LPS1-C-01-PDB1 | ACM8CB | Z1 | SEC-J07 | LPS1-C-01 | Yes | |`.

**Galaxy core and shell SEC-I23 to I28, pp111–116.** These use Columbia's columns, with "Board Power From" spelled `Board Power From` and `Power Channel`.
- ACS board (I23–I25): `SDF-C-TRW | 310-P03-B01 | 310-R0301/02 | LNL-1320-S3 | A3 | SEC-J02 | CPS1a-P03-B01-PDB1 | 1 | 1`. Each enclosure has one `LNL-X3300` controller row (`310-C03`, Board Address `N/A`) and then LNL-1320 reader boards and LNL-1100 I/O boards, addressed from 1.
- Power supply (I26): Columbia's columns plus `Fire Alarm Tie-In` and `Dip Switch & Jumper Settings` after Output Voltage.
- Power distribution (I27): `Location | Enclosure Name | Power Distribution Board Name | Part Number | Term. Detail | Detail Drawing Reference | Power From | Dip Switch & Jumper Settings | Notes`. Example: `SDF-10-TRE | 310-P58-F10 | CPS1a-P58-F10-PDB1 | M8P | C2 | SEC-J04 | CPS1a-P58-F10 | JP1-POS1 |`.
- **Netlink Board Schedule** (I28, Galaxy only): `Termination Location` | `Enclosure` | `Name` | `Part Number` | `Termination Detail` | `Detail Drawing Ref.` | `Powered By` | `Powered By Channel`. Example: `SDF-C-TRW | 310-P05-B01 | NL-P05-B01 | NLX Network module | D2 | SEC-J05 | CPS1a-P05-B01 | NL1/NL4 Power`.
- The fitout packages put all of these tables on one or two "ACS Schedules" sheets (P1 SEC-I03-P1 p17; P2 SEC-I05/I06-P2 pp28–29; P3A SEC-I03/I04-P3A pp21–22; P4 SEC-I04/I05-P4 pp25–26).

550 Madison has no board schedule. The board model, address, and serial show in the merged left cells of each points list.

## 3. Access control point schedules (one row per door or point)

**SE-011 SEC-I02 to I06 "ACS Point Schedule", pp56–63** (I02 p56, I03 p57, I04 p58, I05 p59, I05A p60, I05B p61, I05C p62, I06 p63). Table title "Access Control System Point Schedule". Columns: `Termination Location` | `Termination Enclosure` | `Point Name` | `Floor C(M)` | `Point Description` | `Access Control Board` | `Device List` | `Access Control Board Terminations` | `Lock Power Terminations` | `Device Power Terminations` | `Typical Wiring Detail` | `Unlock on FA` | `Notes`.
- `IT Room C-10 | ACP-C-01 | D-SC-01 | SC | Stair D (C1-27) | GW-C-01 | CR(T1),DC(T1),REX(T1),LU(T1) | CR(L1)-READER / DC(L3)-INPUT/IN2 / REX(L2-WHT/GRN)-INPUT/IN1 / (E1)-OUT/OUT1(Jumper to PDB) | LPS1-C-01-PDB1 / LU(L4-RED/BLK)-O1(A/B) | | A1(SEC-L01) | Yes |`. The slashes mark line breaks inside one cell.
- `… | D-C-02 | C | Restaurant C-11 | GW-C-13 | CR(T1),DC(T1),REX(T1),LU(T1),PB(T1) | … | A4(SEC-L02) | Yes | Pending RFI response (Push button type)`
- In SE-011 every door has its own wireless or PoE gateway board (GW-C-01, GW-C-02, …), so Access Control Board is one row per door. A door with two readers takes two sub-rows under one merged Point Name (D-C-01).
- Device List codes are the hardware type IDs from the legend: CR card reader, DC door contact, REX, LU lock, PB push button, each with a type `(T#)`.

**SE-011 SEC-I07 "Access Control System (Service Cab B5) Point Schedule", p64**, and **SEC-I08 "Access Control System (Elevator Destination Dispatch) Point Schedule", p65.** These use the same columns but drop `Unlock on FA`. Elevator floor selection rows look like `EMR 35-03 | ACP-36-EL | Floor 13 | EMR | Floor Selection - 13 (MF:14) | OM2-36-EL | OUT(T1) | OUT(E1)-OUT(11/23) | | | E2(SEC-L06) |`. EDD kiosk rows look like `CR-SC-EL | SC | Elevator Kiosk | RM1-C-EL | CR(T2) | CR(L1)-READER | | | E1(SEC-L06)`.

**Columbia SEC-I01 "Access Control Schedules", p49.** Table title "Access Control System Point Schedule". Columns: `Termination Location` | `Termination Enclosure Name` | `Access Control Board Name` | `Floor (Const.)` | `Floor (Market.)` | `Door Tag (Arch.)` | `Point Name` | `Point Description` | `Access Control Board Terminations` | `Lock Power From` | `Lock Power Channel` | `Device Power From` | `Device Power Channel` | `Typical Detail` | `Detail Drawing Reference` | `Cables` | `Lock Type (Fail Saf/Sec)` | `Unlock on Fire Alarm` | `Notes`.
- `2nd Elec/IT Closet | ACP-2-01 | SC1-2-01 | 2 | 2 | E2-05 | D-2-05 | Break Room | (CR, DC, REX, L)-Door 6 | LPS1-2-01-PDB1 | 3 | | | A6 | SEC-L03 | L | FSaf | |`
- `… | 6 | 6 | E6-04 | D-6-04 | Terrace North Entrance | (CR, DC, L)-Door 3, (CR)-Door 4 | … | 2 | | | A3 | SEC-L02 | L, C1 | FSaf | | No request to exit motion sensor or push buttons RFI 657`
- Each board also gets non-door rows for the enclosure tamper and AC fail inputs: `TSW-ACP-2-01 | ACP-2-01 Tamper | TSW-TMP | - | E1` and `ACF-2-01 | 2nd Elec/IT Closet AC Fail | ACF | - | E1`.
- Above the table sits an "Access Control Board Terminations Legend" with columns `ACS Board Termination Point` | `Description` | `Example` | `Example Description`. Example row: `C# | Card Reader Port # | CR-C1 | Wire card reader to card reader port 1 on the assigned ACS Board`.

**Galaxy core and shell SEC-I02 to I21 "ACS Schedules", pp90–109.** These use Columbia's columns, with two changes. Point Name splits into `Point Name (Cerami)` and `Point Name (Sec. Consult.)`, and there is one floor column, `Floor (Const.)`. There is no Unlock on Fire Alarm column.
- `SDF-11-TRW | 310-P60-F11 | 310-R6001/02 | 12 | 12-210A | 310-R6001 | B12A-04 | 12-CRW | CR-C1, DC-IN1, REX-IN2, L-OUT1, TS-TMP, ACF-ACF | LPS1a-P60-F11-PDB1 | 1 | | | A1 | SEC-L01 | L | FSec |`
- SEC-I01 (p89) has no points. It holds a **Hardware Legend**: `Hardware Type ID` | `Hardware Category` | `Hardware Subcategory` | `Provided By` | `Description` | `Manuf.` | `Part Number` | `Device Voltage`. Example: `CR(T1) | Card Reader | Standard | SE | Card Reader | HID | 40NKS02000000 | 12`. It also has the terminations legend. This is the closest thing to a bill of materials in any set, but it has no quantities.
- In the fitout packages (P1 SEC-I02-P1 p16; P2 SEC-I02–I04-P2, e.g. p26; P3A SEC-I02-P3A; P4 SEC-I02–I03-P4), Point Name goes back to one `Point Name` column. Hardware legend: P2 SEC-I01-P2 p24.

**550 Madison SEC-I01 to I15 "<panel> POINTS LIST"** (submittal pp28–42; review set pp27–41). This is one sheet per panel, and the panel name is in the sheet title ("ACP-SC2-01 Points List"). Columns: `Network Controller` | `Board` | `Channel Number` | `Point Name (Construction)` | `Point Name (Marketing)` | `Field Device` | `Description/Location` | `Contact Status` | `Unlock Upon Exit Request` | `Scheduled Lock` | `Scheduled Unlock` | `Door Type` | `Control Loop` | `Notes`.
- Each door channel is four sub-rows, one per field device: Card Reader `N/A`, Door Contact `NCSerPar`, REX Device `NOSerPar`, Electric Lock `NO/COM`. Example: `1 | D-SC2-03 | D-SC-03 | Card Reader / Door Contact / REX Device / Electric Lock | Existing Stair L | … | A1 | | Fail-Safe`.
- Every channel prints, including empty spares (channels 7–8, unused Input 4–8 and Output 1–4). Alternate channels get grey shading.
- The merged left cell holds the controller data: "Controller Name: ACP-SC2-01 / Serial Number: TBD / Model Number: M2150-8DBC / Version Number: TBD". The Board cell reads "M2150-8DBC / Board 1 / Address: 01". The first rows are panel points: `ts_ACP-SC2-01 | Tamper Switch | NC/COM` and `SC2 AC FAIL | Power Supplies | NO/COM`.

## 4. Wireless lock schedules (SE-011 only)

**SEC-I09, I10 "Wireless Lock Gateway Schedule", pp66–67.** Three copies of the table run side by side. Columns: `Device Name` | `Floor CF(MF)` | `Outlet ID Tag` | `Description` | `Device Location` | `Termination Location`.
- `WG-SC-01 | SC | C-10.C1.S01 | Wireless Gateway | Corridor (C1-04) | IT Room (C-10)`
- `WG-20-05 | 19(20) | 19.19.S05 | Wireless Gateway | Hotel Suite Vestibule | IT/FA (19-11)`
- Outlet ID Tag is the cabling outlet label: closet, floor, then S##. This is the only patching-style column in any schedule.

**SEC-I11 to I14 "Wireless Lock Schedule", pp68–71.** Four copies of the table run side by side. Columns: `Point Name (SE)` | `CF (MF)` | `Door Tag (Arch)` | `Point Description` | `Typ. Detail (SE)` | `Detail Drawing Reference`.
- `D-5-01 | 5 | T-04 | Room 01 | C1 | SEC-L04`
- `D-5-27* | 5 | T-23 | Mechanical Balcony Access Door | TBD | TBD`. The asterisk links to the footnote "* Doors are pending RFI response."
- Sorted by floor, then point number. Blank rows separate groups. These rows have no board or termination columns. Each lock pairs with a gateway over radio.

## 5. Intercom schedules (SEC-K)

**SE-011 SEC-K01 "Intercom Schedule", p76.** Table title "Intercom System", with a grey header. Columns: `Location` | `Floor C(M)` | `Device Name` | `Description` | `Termination Location` | `Cable` | `Type` | `Intercom Manufacture` | `Model Number`.
- `Security Room (1-18) | 1 | ICM-1-01 | Video Intercom Master Station | Tele Rm (O&O 2-11) | A1 | K1 | Aiphone | IX-MV7-HB`
- `Stair A (H-05) | 15(16) | IC-16-02 | IP Intercom with camera | IT/FA 15-11 | A1 | K2A | Aiphone | IX-DV`
- Cable is a cable type code from the legend. Type is the typical detail code.

**SE-011 SEC-K01A "Intercom Schedule", p77**, and the as-built copy in `RCH - Intercom System Details As-Built`, p1. Table title "AOR Intercom System". Columns: `Location` | `Floor C(M)` | `Device Name (Cerami)` | `Description` | `Termination Location` | `Termination Board` | `Termination Port` | `Cable` | `Type` | `Intercom Manufacture` | `Model Number`.
- `Elevator Lobby (C-14) | C | IC-C-01 | Emergency Call Station | IT/FA 15-11 | Supervisor 1 | 2 | E1 | K4 | Rath | 2400-808NSP`
- `Security Room (1-18) | 1 | ICM-1-02 | Command Center Phone | IT/FA 15-11 | Distribution Board 1 | D1-2 | (2) E1 | K3 | Rath | 2500-56XNC`
- This is the only intercom schedule with board and port columns, because area of refuge stations are hardwired to Rath supervisor boards. The as-built has the same 34 rows as Rev 2.

**550 Madison SEC-K01 "Intercom Schedule"** (submittal p53, review p52). Columns: `Intercom Name (Construction)` | `Intercom Name (Marketing)` | `Type` | `Floor: Marketing / Construction` | `Location` | `Terminating Room` | `Type` | `Model`. Floor is a two-level header.
- `ICM-SC1-01 | ICM-SB-01 | A | Studio B | Subcellar 1 | Existing S/R Office [SC1-26] | IT PoE Room 2 [SC1-39] | Master | IX-MV`
- The first Type is the typical letter. The second Type is the role (Master or Substation).

**Columbia SEC-K01 "Intercom Schedule", p58.** Two copies of the table run side by side. Columns: `Floor (Const.)` | `Intercom Name` | `Intercom Location` | `Termination Location` | `Typical Detail` | `Manufacturer` | `Model Number` | `Notes`.
- `2 | IC-2-01 | Terrace Exit/Entrance - Elevator Vestibule | A1- 3rd Elect/IT Closet, D1- 2nd Elect/IT Closet | A3 | Aiphone | IX-DVF-P |`
- `6 | IC-6-03 | Apartment | 5th Elect/IT Closet | A4 | Aiphone | IXG-2C7 | Pending CO Approval`
- Termination Location can name two closets, one for each cable code.

**Galaxy core and shell SEC-K01 "Intercom Schedule", p123.** Columns: `Location` | `Floor` | `Device Name (Cerami)` | `Device Name (Sec. Consult.)` | `Description` | `Termination Location` | `Cable` | `Type` | `Intercom Model`. Example: `WEST LOBBY | 1 | 310-F01-ICS01 | E1A-02 | Exterior IP Intercom with one button and HD Camera | SDF-2-TERW | A1 | K2 | 2N IP FORCE`. The fitout P2 SEC-K01-P2 (p30) drops the Sec. Consult. name: `Reception (03V12) | 3 | 310H-F03-ICS01 | Interior IP Intercom with camera | SDF-3-TRE | A1, E1 | K3 | 2N IP VERSO`.

## 6. Door schedule (550 Madison only)

**SEC-L01 "Door Schedule"** (submittal p55, review p54). This is the only stand-alone door list. The other sets put door data in the I-series point schedules. Columns: `Door Name (Construction)` | `Door Name (Marketing)` | `Consultant Door Name` | `Type` | `Floor: Construction / Marketing` | `Cable` | `Area Name` | `Terminating Room` | `Lock Type (Fail Saf/Sec)` | `Notes`.
- `D-01-05A | D-01-05A | 1-05A | D5 | 1 | Ground Floor | L, C1, D1(2) | Existing Ground Floor Lobby [1-05] | Security Command Center C-12 | Fail-Secure |`
- `TS-PED1 | TS-PED1 | TS-PED1 | N/A | 1 | Ground Floor | L, 12AWG-3C | Existing Ground Floor Lobby [1-05] | Existing Security Office C-14 | - | Turnstile ACS devices`
- Sorted by floor, from the lowest level up. Cable lists cable codes with counts, e.g. `D1(2)`. In the review set (Rev 2, 2021-03-19), the lock column is headed `Lock Failure`, the floor sub-columns read Marketing then Construction, and a clouded note says "Need to review latest door hardware schedule".

## 7. Camera schedules (SEC-N)

**SE-011 SEC-N01 to N05 "Camera Schedule", pp90–94.** Columns: `Device Name` | `Floor CF(MF)` | `Location` | `Camera Type` | `Device Description` | `In/Out` | `Surface` | `Ceiling Type` | `Wall Type` | `Installation` | `Cables` | `Manufacturer` | `Camera Part Number` | `Part Number 1` | `Part Number 2` | `Installation Detail` | `Termination Location`.
- `C-SC-01 | SC | Employee's Café (C1-01) | Fixed | Mini-Dome Camera | Indoor | Ceiling | Acoustical | N/A | Surface | A1 | Axis | P3265-LV | | | N1 | IT Room (C-10)`
- `C-1-01 | 1 | Retail (Exterior) | Multisensor | Mini-Dome 180° Camera | Outdoor | Wall | N/A | Stone | Pendant | A1 | Axis | P3807-PVE | TQ5001-E | TQ3101-E | P3 | Tele. RM (O&O 2-11)`
- Sorted by floor (SC, C, 1, 2 … MR), then camera number. There is no Notes column. Part Number 1 and 2 are the mounts and accessories.

**Galaxy core and shell SEC-N01 to N06 "Camera Schedules", pp140–145.** Columns: `Device Name (Cerami)` | `Device Name (Sec. Consult.)` | `Floor` | `Location` | `Camera Type` | `In/Out` | `Surface` | `Ceiling Type` | `Wall Type` | `Installation` | `Cables` | `Manufacturer` | `Part Number 1` | `Part Number 2` | `Part Number 3` | `Finish Color` | `Installation Detail` | `Termination Location` | `Notes`.
- `310-F01-C07 | C1A-07 | 1 | WEST LOBBY | Fixed | Indoor | Ceiling | Alum. Panel | N/A | Recessed | A1 | Axis | P3245-LV | TP3202 | | Graphite Gray (AL11) | N1 | SDF-2-TERW | CLG01 @ 16' Finished Ceiling (A-631, A-827)`
- Compared with SE-011, this adds Finish Color and Notes and drops Device Description.

**Galaxy fitout packages** (P1 SEC-N01–N02-P1 pp18–19; P2 SEC-N01–N05-P2 pp32–36; P3A SEC-N01–N02-P3A pp23–24; P4 SEC-N01–N03-P4 pp27–29). These use a slimmer table: `SE Device Name` | `Floor` | `Location` | `Camera Type (Fisheye/Fixed/360)` | `Environment (Indoor/Outdoor)` | `Surface (Wall/ Ceiling/Pendant)` | `Cable` | `MANUFACTURER` | `Mount Part Number 1` | `SE Installation Detail` | `Termination Location`. Example: `310H-F03-C01 | LEVEL 3 | CORRIDOR | Fixed | Indoor | CEILING | A1 | AXIS | P3245-LV | N3 | 3W.TR`. P1 heads the part column `Part Number`. P3A and P4 add `Consultant Device Name` after SE Device Name.

**Columbia SEC-N01 "Camera Schedule", p66.** Two copies of the table run side by side. Columns: `Floor (Const.)` | `Floor (Market.)` | `SE Camera Name` | `Camera Location` | `Cables` | `Termination Location` | `Typical Detail` | `Camera Typ.` | `Mounting Typ.` | `Environment` | `Manufacturer` | `Model#` | `Notes`.
- `C | C | C-C-01 | Bike Storage | A1 | Cellar East POE | N1 | Fixed Dome | Wall | Interior | Axis | P3245-V |`
- Below it sits the only calculated summary table in any set: "Approximate Recording Settings & Storage Calculation (Video Surveillance Server by others)". Columns: `Resolution` | `Video Compression` | `Image Complexity` | `Motion %` | `Frame Rate` | `Bandwidth` | `Retention Time` | `Required Storage (Excluding additional storage required for RAID configuration)`. Its one row: `1920x1080 | H.264 | Average | Average | 30 | 583.93 Mbit/s | 30 Days | 189.192 TB`.

**550 Madison SEC-N01 "Camera Schedule"** (submittal p65, review p64). Every camera fits on one dense sheet. Columns: `Camera Name (Construction)` | `Camera Name (Marketing)` | `Consultant Camera Name` | `Type` | `Floor: Construction / Marketing` | `Location` | `Terminating Room` | `Make` | `Model` | `Resolution` | `Frame Rate (FPS)` | `Recording` | `Motion Activity %` | `Mount: Surface / Style` | `Environment` | `Notes`.
- `C-SC2-01 | C-SC-01 | C2-C-001 | N3 | Sub-Cellar 2 | Studio C | Existing Corridor A [SC2-07] | IT/Security Closet SC2-48 | Axis | M3045-V | 1080p | 8 | 15 hours | 30% | Wall | Surface | Interior | Mounting type changed from consultant drawings due to field conditions`
- This is the only camera schedule with recording settings per camera. Intercom cameras appear here too (IC-SC1-01, model IX-DA, resolution "ONVIF Profile S").

## 8. Network, switch, and patching tables

- **550 Madison SEC-D01 "Network Details"** (submittal p21, review p20). These are IP tables grouped by closet. Each closet heading (for example "Sub-Cellar 2 IT/Security Closet (SC2-48)") is followed by `Device Name` | `Description` | `Location` | `IP Address` | `Subnet Mask` | `Gateway` | `VLAN`. Example: `C-SC2-01 | PoE IP Camera | Existing Corridor A [SC2-07] | TBD | TBD | TBD | TBD`. Rows cover cameras, ACPs, intercoms, and workstations. Every network value is TBD. There is no switch or port column.
- **RCH Telecom Rooms and Rack Elevations, sheet T-202.00, p11.** This is the architect's sheet (SLCE), not Schneider's. It has five tables titled "IDF CLOSET - WAP / SECURITY / VOICE/DATA PATCH PANEL AND NETWORK SWITCH SCHEDULE", plus "FOOD & BEVERAGE …" versions. Columns: `IDF CLOSET` | `QUANTITY OF DEVICES` | `TOTAL NUMBER OF PORTS` | `REQUIRED NUMBER OF 24 PORT PATCH PANELS FOR STATION CABLING` | `REQUIRED NUMBER OF NETWORK SWITCHES (48 PORT) FOR STATION CABLING`. Voice/data uses 48-port panels. Security example: `C-10 | 29 | 29 | 2 | 1`. These tables have a **TOTALS** row (security: `411 | 411 | 20 | 17`; WAP: `230 | 251 | 18 | 17`). Rows are sorted by IDF floor (C-10, 2, 4, 5, 7 … 31).
- No set has a port-by-port patching schedule. The closest are the SE-011 Outlet ID Tag column (gateways) and K01A's Termination Board and Port columns.

## 9. Not found

- **Cable schedule:** none. Cable types appear only as codes (A1, E1, D1, L, C1) in Cable or Cables columns. The codes are defined on the legend sheet.
- **Device count or bill of materials:** none with quantities. The Galaxy Hardware Legend is the parts catalog. Riser sheets show counts per tag range (see `risers.md`).
- **AV or paging schedule:** the RCH AV set (Elyon, 18 pages) has a symbol legend, plans, rack elevations, and schematics, but no schedule table. Guest Room Data Outlet and IDF Coordination sets also have none.

## 10. Differences between sets that matter for a one-to-one match

- **Naming columns:** SE-011 uses one Point or Device Name, with the floor shown as C(M). 550 Madison uses Construction + Marketing (+ Consultant) names and two floor columns. Columbia uses Const. + Market. floors. Galaxy core and shell uses Cerami + Sec. Consult. names.
- **Point schedule shape:** SE-011, Columbia, and Galaxy use one row per point, grouped by closet, then enclosure, then board. 550 Madison uses one sheet per panel, with one channel per four-row block and spare channels printed.
- **Lock power:** SE-011 puts the PDB and output together in one "Lock Power Terminations" cell. Columbia and Galaxy split it into "Lock Power From" plus "Lock Power Channel", with matching Device Power columns.
- **Detail reference:** SE-011 joins code and sheet, as in `A1(SEC-L01)`. Columbia and Galaxy split them into `Typical Detail` + `Detail Drawing Reference`.
- **Board schedules:** SE-011 gives them their own H sheets with "Powered By / Power From Output". Columbia and Galaxy put them in the I series with "Board Power From / Power Channel". Only Galaxy has a Netlink table.
