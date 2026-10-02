# Schneider shop drawings: Sections G and H survey

Research only. Sources live in `references/schneider/` (private, Schneider's property; do not copy out).
Renders used for this survey were made at 100 dpi into the session scratchpad, not the repo.
Everything in quotes or code spans is verbatim from the PDF. "(inferred)" marks my reading, not printed text.
Page numbers are 1-based PDF page numbers, not sheet numbers.

Sets covered:

| Key | File | Job no. | Sheet size |
|---|---|---|---|
| RCH | `Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf` | NC22N5380 | 1224 x 792 pt (ANSI B, landscape) |
| RCH-T | `Rockefeller Center Hotel/RCH - Telecom Rooms and Rack Elevations Rev1 - 2025-01-27 - 16 pages.pdf` | NC22N5380 | 1224 x 792 pt (p1 transmittal 612 x 792; pp9-11 architect sheets 4320 x 2592) |
| 550 | `550 Madison/550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf` | NC19N4470 | 1224 x 792 pt (p1 transmittal 612 x 792) |
| COL | `Columbia University/Columbia Site O - Security Shop Drawings Rev4 - 2024-03-01 - 68 pages.pdf` | NC21N4937 | 1224 x 792 pt as displayed; pages are stored 792 x 1224 with `/Rotate 90` (p1 transmittal 612 x 792) |
| GAL | `Project Galaxy - 310 Hudson/Galaxy Core and Shell - Combined Rev3 - 2023-04-26 - 158 pages.pdf` | NC22N5225 | 1224 x 792 pt |

All title blocks read "Drawing Size ANSI B" and, on G/H sheets, "Drawing Scale None".

## 1. Page index

### RCH (SE-011)

| Sheet | Title block title | Page | Content |
|---|---|---|---|
| SEC-G01 | Enclosure Schedule | 36 | Enclosure schedule |
| SEC-G02 | Wall Layouts | 37 | Wall Layout IT Room C-10; Wall Layout IT/FA 7-11 |
| SEC-G03 | Wall Layouts | 38 | Wall Layout Tele CL 32-11; Wall Layout EMR 35-03; Typical Wall Layout Detail A |
| SEC-G04 | Rack Elevations | 39 | MDF (4-03) Server Cabinet Elevation; AOR Rack (IT/FA 15-11) Elevation |
| SEC-G05 | Wall Layouts | 40 | Wall Layout MDF Room MDF 4-03; Typical Wall Layout Detail B (not in the README index) |
| SEC-H01 | ACS Board Schedule | 41 | "Access Control System Board Schedule" (two side-by-side tables) |
| SEC-H02 | Power Supply and Distribution Board Schedules | 42 | "Power Sypply Board Schedule" [sic] + "Power Distribution Board Schedule" |
| SEC-H03..H14 | Panel Layouts | 43-54 | Panel Types A, B, C, C, E, F, G, H, I+J+M, K, N, G1+G2 |

Panel layout sheet to type (title text on sheet): H03 p43 "Panel Type A – Layout Details (ACP-C-01)"; H04 p44 "Panel Type B … (ACP-C-02)"; H05 p45 "Panel Type C … (ACP-4-01)"; H06 p46 "Panel Type C … (ACP-4-02)"; H07 p47 "Panel Type E … (ACP-4-03)"; H08 p48 "Panel Type F … (ACP-33-01)"; H09 p49 "Panel Type G … (ACP-YY-EL)"; H10 p50 "Panel Type H … (ACP-36-EL)"; H11 p51 "Panel Type I … (CP-36-EL)", "Panel Type J … (ACP-C-03)", "Panel Type M … (LPS-YY-01)"; H12 p52 "Panel Type K … (ACP-33-02)"; H13 p53 "Panel Type N … (ACP-7-01)"; H14 p54 "Panel Type G1 … (ACP-C-EL)", "Panel Type G2 … (ACP-18-EL)".

Discrepancies inside the set (worth knowing, not copying): G01 says ACP-4-02 is Panel Type D but H06 titles it "Panel Type C"; G01 says ACP-7-01 is Type F on SEC-H08, but H08 is titled for ACP-33-01 and ACP-7-01 appears as "Panel Type N" on H13.

### RCH-T (Telecom Rooms and Rack Elevations Rev1)

Drawing list (p3): SE-T-A01 Cover Page; SE-T-A02 Drawing List; SE-T-B01 "Cellar IT Room C-10 Coordination Layout" (p4); SE-T-B02 "4th Floor MDF Room Coordination Layout" (p5); SE-T-B17..B19 "IDF Rooms Coordination Layout" (p6-8); architect telecom sheets T-200.00..T-202.00 (p9-11); SE-T-G01..G05 "Rack Elevations" (p12-16). Systems Description on these is "Telecom System".

### 550 Madison (77-page Rev2)

There is no enclosure schedule, no board schedule, no power-supply schedule and no separate panel layout sheet. Sheet G holds "Wallfield Layouts" that also list what goes in each ACP. Board-level data lives in per-ACP "Points List" sheets (I series).

| Sheet | Drawing list title | Page |
|---|---|---|
| SEC-G01..G04 | WALLFIELD LAYOUTS SHEET 1..4 | 22-25 |
| SEC-G05 | LOBBDY DESK DETAIL [sic] | 26 |
| SEC-G06 | RACK ELEVATION DETAIL | 27 |
| SEC-I01..I15 | ACP-xx POINTS LIST (one per controller, e.g. "ACP-SC2-01 POINTS LIST") | 28-42 |
| SEC-J01..J07 | ACCESS CONTROL PANEL TYPICAL TERMINATIONS M2150-8DBC / 8DC / 4DBC / 4DC / 2DBC / DBU / I/O MODULES | 43-49 |
| SEC-J08 | LOCK POWER SUPPLY TYPICAL TERMINATIONS MAXIMAL33D | 50 |
| SEC-J09 | LOCK POWER SUPPLY TYPICAL TERMINATIONS AL600ULACM | 51 |
| SEC-J10 | TYPICAL TERMINATIONS ACP PS AL1012ULXPD8 | 52 |

### Columbia Site O (Rev4)

| Sheet | Title | Page |
|---|---|---|
| SEC-G01 | Security Walfield Layouts [sic] | 45 |
| SEC-H01..H03 | Security Panel Layouts | 46-48 |
| SEC-I01 | Access Control Schedules (ACS board terminations legend + point schedule) | 49 |
| SEC-I02 | Access Control Schedules (Enclosure, ACS Board, Power Supply Board, Power Distribution Board schedules) | 50 |
| SEC-J01 | Typical Termination Information (naming convention, DBU DIP table) | 51 |
| SEC-J02..J07 | Typical ACS Terminations (M2150 2DBC, 4DBC, 8DBC, 8DC, …, power) | 52-57 |

No rack elevation sheet in this set.

### Galaxy Core and Shell (Rev3)

| Sheet | Title | Page |
|---|---|---|
| SEC-G01 | Security Wallfield Layouts (wall-layout index table) | 59 |
| SEC-G02..G10 | Security Wallfield Layouts (Wall Layout A..O) | 60-68 |
| SEC-H01..H20 | Security Enclosure Layouts (Panel Type A..T) | 69-88 |
| SEC-I22 | ACS Schedule: "Enclosure Schedule" | 110 |
| SEC-I23..I25 | ACS Schedule: "Access Control System Board Schedule" | 111-113 |
| SEC-I26 | ACS Schedule: "Power Supply Board Schedule" | 114 |
| SEC-I27..I28 | ACS Schedule: "Power Distribution Board Schedule" | 115-116 |
| SEC-J01 | Typical Termination Information (naming convention, S1 DIP table) | 117 |
| SEC-J03, J04 | ACS Typical Terminations (FPO150, B100, M8/M8P jumpers, FAI) | 119, 120 |

No rack elevation sheet. Galaxy contains no AMAG at all: a text search of all 158 pages finds zero hits for "AMAG", "M2150" or "MN-CAB" (it is LifeSafety Power + Lenel throughout).

## 2. Enclosure schedule

None of the four sets prints notes under the enclosure schedule. None has a "power source" or circuit column; electrical load is shown instead in an "Equipment / Current(A)" table on each wall layout (section 5).

### RCH SEC-G01 (p36)

Table title (top left, bold): `Enclosure Schedule`. Columns, in order:

| # | Header (line breaks shown as /) | Width pt |
|---|---|---|
| 1 | Floor C(M) | 56.3 |
| 2 | Location | 55.5 |
| 3 | Enclosure / Name | 46.5 |
| 4 | Description | 165.7 |
| 5 | Enclosure Part Number | 106.5 |
| 6 | Panel / Type | 27.7 |
| 7 | Panel Layout / Drawing | 69.0 |
| 8 | Notes | 78.8 |

Table bbox x 80.1-686.1, total 606.0 pt; 20 rows. Location cells are merged vertically per room.

Sample rows (verbatim):

```
C       | IT Room C-10 | ACP-C-01  | Unified Access Control Enclosure | FPO150/250-2C82D8PE8M3 | A | SEC-H03 |
4       | MDF 4-03     | ACP-4-01  | Unified Access Control Enclosure | FPO150/250-2C82D8PE8M3 | C | SEC-H05 | Refer to RFI 567
17(18)  | IT/FA 17-11  | LPS-18-01 | Lock Pow er Enclosure            | FPO250-2C8E1           | M | SEC-H11 | Bulletin 3 Enclosure
EMR     | EMR 35-03    | CP-36-EL  | Media Converter Enclosure        | RET1-181207GY-P        | I | SEC-H11 |
```

Other Description values: "Duress Alarm and Device Pow er Enclosure" (AL400ULACM, struck through with rev cloud 2), "Unified EDD Access Control Enclosure", "Unified Elevator Access Control Enclosure". Other Notes values: "Updated in Bulletin 3". Floor column uses construction floor with marketing floor in parentheses, e.g. "27(28)", "32(33)", and "C", "EMR".

Tag format (inferred from rows, no legend printed in G01): `ACP-<floor>-<nn>` access control panel, `LPS-<floor>-<nn>` lock power, `CP-<floor>-EL` control panel, `ACP-<floor>-EL` elevator ACP. Floor token is the marketing floor (LPS-18-01 sits on construction floor 17). Board tags nest inside: `LPS1-C-01`, `DPS1-C-01`, `PS1-4-03`, then distribution boards `LPS1-C-01-PDB1`, `PS1-4-03-VC` (B100 converter).

### COL SEC-I02 (p50, top table)

Title `Enclosure Schedule`. Columns: `Location` 88.4 | `Enclosure Name` 82.5 | `Description` 101.2 | `Type` 27.9 (total 300.0 pt, row height 11.1 pt).

```
Cellar East POE  | ACP-C-01 | Access Control Panel | Unified
2nd Elec/IT Closet | LPS-2-01 | Lock Pow er Supply  | LPS
26th Elec/IT Closet | ACP-26-02 | Access Control Panel | Unified
```

Tag rule printed on SEC-J01 (p51), verbatim:

```
XX#-YY-ZZ – used for enclosures, access control system boards
XX#a-YY-ZZ – used for power supply boards
XX#a-YY-XX-AA# - used for power distribution boards
XX – represents enclosure, ACS board, or PS board type
YY – represents floor number where enclosure is located
ZZ – represents unique enclosure number
# - represents unique board ID (for power supply boards and power distribution boards only)
Enclosure Types (XX#): ACP access control panel / LPS lock power supply / CPS controller power supply / CP control panel
Ex.: ACP-02-01 – access control panel 1 on 2nd floor
Access Control Board Types (XX#): SC smart controller (database, network) / RM reader module / IM input module
Ex.: SC1-02-01 – smart controller 1 inside ACP-02-01
Power Supply Board Types (XX#a)
- lower case "a" indicates that the power supply board is located inside a unified enclosure
(enclosure that contains both the ACS boards and PS boards)
XX: LPS lock power supply / CPS controller power supply / PS power supply
Ex. 1: LPS1-02-01 – power supply board 1 inside LPS-02-01 enclosure
Ex. 2: LPS1a-02-01 – power supply board 1 inside ACP-02-01 enclosure
Power Distribution Board Types (AA#): PDB power distribution board
Ex. 1: LPS1-02-01-PDB1 – power distribution board 1 powered by lock power supply board 1 inside LPS-02-01
Ex. 2: LPS1a-02-01-PDB1 – power distribution board 1 powered by lock power supply board 1 inside ACP-02-01
```

(In practice the schedules print floor without a leading zero: ACP-2-01, ACP-C-01.)

### GAL SEC-I22 (p110)

Title `Enclosure Schedule`. Columns: `Location` 57.5 | `Enclosure Name` 53.9 | `Description` 136.5 | `Type` 30.5 (total 278.4 pt; header row 20.4 pt; 52 rows).

```
SDF-C-TRW | 310-P05-B01 | Large Enclosure DSNY02            | Unified
SDF-C-TRW | 310-T01-B01 | Turnstile Power Supply Enclosure  | TPS
SDF-9-TRW | 310-P52-F09 | Small Enclosure DSNY01            | Unified
```

Location is the closet ("SDF-<floor>-TRW/TRE/TERW/TERE"). Large Enclosure DSNY02 = FPO150/250-2M82M8PNLXE8M3-WP-DSNY02; Small Enclosure DSNY01 = FPO250-B100M8M8PNL4E6M1-WP-DSNY01 (inferred by matching the G01 column headers and H-sheet keys).

Tag rule printed on SEC-J01 (p117), verbatim:

```
310-PYY-FZZ – used for access control enclosures
310-TYY-FZZ – used for turnstile power supply enclosures
310-RYYZZ – used for reader interface module boards
310-CYY – used for intelligent system control boards
310-IYYZZ-ZZ – used for input control boards
XX#a-PYY-FZZ – used for power supply boards
XX#a-PYY-FZZ-AA# - used for power distribution boards
YY – represents enclosure number (each enclosure in building gets unique enclosure number)
ZZ – represents port number(s) within enclosure
FZZ – represents floor number
Ex.: 310-P02-B01 – second enclosure in the building that is located in Cellar 1
Ex.: 310-R0103/04 – reader module with reader ports 3 and 4 inside enclosure 01
Ex.: 310-I0101-16 – first input board inside enclosure 011
TPS turnstile power supply (added to LPS / CPS / PS list)
Ex. 1: LPS1a-P02-F04 – power supply board 1 inside 310-P02-F04 enclosure
Ex. 1: LPS1a-P02-F04-PDB1 – power distribution board 1 powered by lock power supply board 1 inside 310-P02-F04
```

So `310-P05-B01` = building 310, enclosure P05 (5th enclosure in the building, numbered building-wide), floor B01 (cellar). Floors print as `B01` (cellar), `F02`..`F20`.
Inconsistency: the Wall Layout N sheet (p67) labels the turnstile boxes "TPS-CW-01..03", not 310-T01-B01..T03-B01.

### GAL SEC-G01 (p59) wall-layout index (acts as a second enclosure count table)

Columns: `Floor (Const.)` 61.5 | `Location` 48.0 | `Wall Layout Typical Detail` 105.8 | `Drawing Reference` 78.7 | `FPO150/250-2M82M8PNLXE8M3-WP-DSNY02 Quantity (5.7 A Max Current)` 105.8 | `FPO250-B100M8M8PNL4E6M1-WP-DSNY01 Quantity (3.2 A Max Current)` 109.5 | `Turnstile Power Supply Enclosure Quantity (4.4 A Max Current)` 95.2 | `Max Current (A)` 67.5 (total 672.0 pt).

```
C | SDF-C-TRW | N | SEC-G09 | 3 | 1 | 3 | 33.5
9 | SDF-9-TRW | I | SEC-G05 | 1 | 1 |   | 8.9
10 | SDF-10-TRW | B | SEC-G02 |  |   |   |
```

### 550 Madison

No enclosure schedule. Enclosures are only named on wallfield layouts: `ACP-SC2-01`, `LPS-SC2-01`, `ACP-PS-SC2-01` (ACP power supply enclosure), `ACP-ELEV-SC2-01`, `TS-PS-C-01` (turnstile PS). Pattern (inferred): `<type>-<floor>-<nn>` with floor tokens SC2, SC1, C, 01, 02, 03, 05, 37, 38.

## 3. Board schedule and power supply schedules

### RCH SEC-H01 (p41) `Access Control System Board Schedule`

Two copies of the table side by side. Left table (x 72.4-500.6, 60 rows):

| # | Header | Width pt |
|---|---|---|
| 1 | Location | 56.3 |
| 2 | Enclosure / Name | 46.5 |
| 3 | Access / Control / Board Name | 54.8 |
| 4 | Part Number | 57.0 |
| 5 | Typical / Wiring Detail | 56.3 |
| 6 | Powered By | 66.0 |
| 7 | Power / From / Output | 45.7 |
| 8 | Board / Address | 45.8 |

The right table adds `Notes` (29.2 pt) as column 9. Samples:

```
IT Room C-10 | ACP-C-01  | GW-C-01  | RS485 V2       | A1(SEC-J01) | Netw ork Sw itch   | POE | N/A
IT/FA 17-11  | ACP-18-EL | RM1-18-EL| WEC200         | E2(SEC-J03) | PS1-18-EL-PDB1     | 1   | N/A
EMR 35-03    | ACP-36-EL | OM1-36-EL| Elevator Relay | E1(SEC-J03) | PS1-36-EL-PDB1     | 1   | 1
```

### RCH SEC-H02 (p42) `Power Sypply Board Schedule` [sic]

| # | Header | Width pt |
|---|---|---|
| 1 | Location | 56.2 |
| 2 | Enclosure / Name | 46.4 |
| 3 | Power / Supply / Board Name | 54.7 |
| 4 | Part / Number | 44.2 |
| 5 | Typical / Wiring Detail | 56.2 |
| 6 | Output / Voltage | 36.7 |
| 7 | Fire / Alarm / Tie-In | 40.4 |
| 8 | Dip Switch & / Jumper / Settings | 56.2 |
| 9 | Notes | 29.2 |

```
IT Room C-10 | ACP-C-01 | LPS1-C-01 | FPO250 | B1(SEC-J01) | 24 | Yes |          |
IT Room C-10 | ACP-C-01 | DPS1-C-01 | FPO150 | B2(SEC-J01) | 12 | Yes |          |
MDF 4-03     | ACP-4-03 | PS1-4-03  | FPO75  | B3(SEC-J02) | 24 | Yes |          |
(struck)     | ACP-C-03 | PS1-C-03  | AL400ULX | B5(SEC-J04) | 24 | No |         |
```

### RCH SEC-H02 (p42) `Power Distribution Board Schedule`

Columns: `Location` 77.2 | `Enclosure Name` 46.5 | `Power Distribution Board Name` 72.0 | `Part Number` 38.3 | `Term. Detail` 54.7 | `Powered By` 54.8 | `Fire Alarm Tie-In` 40.5 | `Dip Switch & Jumper Settings` 56.3 | `Notes` 29.3.

```
IT Room C-10 | ACP-C-01 | DPS1-C-01-PDB1 | D8   | C4(SEC-J03) | DPS1-C-01 | Yes |          |
MDF 4-03     | ACP-4-03 | PS1-4-03-VC    | B100 | B3(SEC-J02) | PS1-4-03  | No  | JP3-POS1 |
IT/FA 17-11  | ACP-18-EL| PS1-18-EL-PDB1 | D8   | C4(SEC-J03) | PS1-18-EL | No  |          |
```

Fire alarm and DIP in RCH (verbatim):
- Power supply rows: "Fire Alarm Tie-In" = "Yes" for every FPO row; "No" only for the deleted AL400ULX row. "Dip Switch & Jumper Settings" is blank on every power-supply row.
- Distribution rows: "Yes" on every PDB in ACP-xx-0n and LPS enclosures (D8, D8P, C8); "No" on the elevator/EDD D8 PDBs (PS1-18-EL-PDB1, PS1-28-EL-PDB1, PS1-36-EL-PDB1) and every B100 "-VC" row. The only filled DIP/jumper value in the whole set is "JP3-POS1" on the B100 rows (PS1-4-03-VC, PS1-7-01-VC, PS1-33-02-VC).
- SEC-J02 (p73) and SEC-J03 (p74) jumper legends: "A. Fire Alarm Interface (FAI)", "POS 1: FAI Enabled", "POS 2: FAI Disabled", "POS 1: Fair-Secure (NO)" [sic], "POS 2: Fail-Safe (NC)", "POS 1: B1 Buss Voltage", "POS 2: B2 Buss Voltage", "C & E. Wet/Dry Output (MUST SET BOTH SAME)", "F. Output Invert", "RED = FAI", "BLU = INPUT INVERT", "WHT = OUTPUT INVERT", "Buss 1 Voltage: 24VDC", "Buss 2 Voltage: 12VDC". FPO input: "Contact Input from FACP (By others)" (p72).
- Wall layouts (pp37, 38, 40) draw a box "Fire Alarm Tie-In (by others)" next to the trough.
- Risers (pp30-34): "(ACP) required a Fire Alarm Relay (by others)".
- Board Address is "N/A" except elevator relay boards OM1..OM5-36-EL = 1..5.

### COL SEC-I02 (p50)

`Access Control System Board Schedule`: `Location` 76.3 | `Enclosure Name` 46.5 | `Access Control Board Name` 53.8 | `Part Number` 57.9 | `Term. Detail` 54.7 | `Detail Drawing Reference` 48.0 | `Board Power From` 56.1 | `Power Channel` 40.1 | `Board Address` 41.2 | `Notes` 29.3 (total 503.9).

```
Cellar East POE    | ACP-C-01 | SC1-C-01 | M2150-4DBC  | X4 | SEC-J03 | CPS1-C-01 | 1 | 0 |
2nd Elec/IT Closet | ACP-2-01 | RM1-2-01 | M2150-8DC   | X6 | SEC-J05 | CPS1-2-01 | 1 | 0 |
6th Elec/IT Closet | ACP-6-02 | IM1-6-02 | M2150-AC24/4| X8 | SEC-J06 | CPS1-6-02 | 1 | 0 |
```

`Power Supply Board Schedule`: `Location` 83.9 | `Enclosure Name` 46.5 | `Power Supply Board Name` 54.8 | `Part Number` 49.4 | `Term. Detail` 54.7 | `Detail Drawing Reference` 48.0 | `Output Voltage` 36.9 | `Notes` 29.4 (total 403.6). No fire alarm or DIP column here.

```
Cellar East POE    | ACP-C-01 | CPS1a-C-01 | PSU-KIT   | Y1 | SEC-J07 | 12
2nd Elec/IT Closet | ACP-2-01 | CPS1a-2-01 | PSU-6     | Y2 | SEC-J07 | 12
2nd Elec/IT Closet | LPS-2-01 | LPS1-2-01  | AL600ULXB | Y3 | SEC-J07 | 24
```

`Power Distribution Board Schedule`: `Location` 76.3 | `Enclosure Name` 46.5 | `Power Distribution Board Name` 72.1 | `Part Number` 39.6 | `Term. Detail` 54.7 | `Detail Drawing Reference` 48.0 | `Power From` 56.1 | `Fire Alarm Tie-In` 46.8 | `Dip Switch & Jumper Settings` 56.2 | `Notes` 29.3 (total 525.6).

```
Cellar East POE    | LPS-C-01 | LPS1-C-01-PDB1 | ACM8CB | Z1 | SEC-J07 | LPS1-C-01 | Yes |
2nd Elec/IT Closet | LPS-2-01 | LPS2-2-01-PDB1 | ACM8CB | Z1 | SEC-J07 | LPS2-2-01 | Yes |
```

All five PDB rows say "Yes"; DIP column blank on every row.
Note the schedule writes `CPS1-C-01` under Board Power From but `CPS1a-C-01` in the PS schedule and panel layouts.

COL point schedule SEC-I01 (p49), `Access Control System Point Schedule`, columns: `Termination Location` | `Termination on Enclosure Name` | `Access Control Board Name` | `Floor (Const.)` | `Floor (Market.)` | `Door Tag (Arch.)` | `Point Name` | `Point Description` | `Access Control Board Terminations` | `Lock Power From` | `Lock Power Channel` | `Device Power From` | `Device Power Channel` | `Typical Detail` | `Detail Drawing Reference` | `Cables` | `Lock Type (Fail Saf/Sec)` | `Unlock on Fire Alarm` | `Notes`. Above it, `Access Control Board Terminations Legend` (`ACS Board Termination Point` | `Description` | `Example` | `Example Description`): "C# | Card Reader Port # | CR-C1 | Wire card reader to card reader port 1 on the assigned ACS Board"; "IN# | Input Port # | DC-IN1 | Wire door contact to input port 1 …"; "OUT# | Output Port # | L-OUT1 | Wire lock pow er supply trigger to output 1 …"; "TMP | Dedicated Tamper Sw itch Input | TSW-TMP"; "ACF | Dedicated AC Fail Alarm Input Port | ACF-ACF". Sample: `ACP-C-01 | SC1-C-01 | C | C | C-01 | D-C-01 | Bike Storage Room | (CR, DC, REX, L)-Door 1 | LPS1-C-01-PDB1 | 1 | | | A5 | SEC-L03 | L | FSaf`. The "Unlock on Fire Alarm" column is empty on every row visible at 100 dpi.

COL DIP/jumper/address (verbatim): SEC-J01 p51 `DBU Unit Dip Switch Address Table` (ADDRESS 1-32 vs A4 A5 A6 A7 A8, e.g. "1 OFF OFF OFF OFF OFF", "2 ON OFF OFF OFF OFF"). SEC-J02 p52: "SW1 DIP SWITCHES: 9600: OFF 19200: OFF 38400: ON A4 to A8: Address (see table)", "SW4 DIP SWITCHES: MEM: ON RS485: OFF P3: ON P4: ON", "LK1 Jumper: POS 1 POS 2". p56: "LK1 Jumper (ADR1) See Addresses", "LK2 Jumper (ADR0)", "Set LK1 TO POSITION 0 (OFF)". SEC-J07 p57 (Altronix ACM8CB): "Set FACP interface dipswitches per schedule", "Turn Switch 1-8 ON to de-activate FACP", "Held Closed Dry Contact Input from FACP", "FA Cable", "NO C NC +IMP- T + RET FACP INTERFACE". Board Address column is "0" for every board.

### GAL SEC-I23..I25 (p111-113) `Access Control System Board Schedule`

`Location` 56.3 | `Enclosure Name` 51.0 | `Access Control Board Name` 67.5 | `Part Number` 55.5 | `Term. Detail` 32.2 | `Detail Drawing Reference` 47.3 | `Board Power From` 85.5 | `Power Channel` 39.7 | `Board Address` 42.0 (total 477.0, header 36.0 pt high). No Notes column.

```
SDF-C-TRW | 310-P03-B01 | 310-C03      | LNL-X3300   | A1 | SEC-J02 | CPS1a-P03-B01-PDB2 | 7 | N/A
SDF-C-TRW | 310-P03-B01 | 310-R0301/02 | LNL-1320-S3 | A3 | SEC-J02 | CPS1a-P03-B01-PDB1 | 1 | 1
SDF-C-TRE | 310-P09-B01 | 310-I0901-16 | LNL-1100-S3 | A4 | SEC-J02 | CPS1a-P09-B01-PDB1 | 3 | 17
```

### GAL SEC-I26 (p114) `Power Supply Board Schedule`

`Location` 56.2 | `Enclosure Name` 52.5 | `Power Supply Board Name` 63.0 | `Part Number` 48.0 | `Term. Detail` 54.8 | `Detail Drawing Reference` 48.0 | `Output Voltage` 36.8 | `Fire Alarm Tie-In` 48.0 | `Dip Switch & Jumper Settings` 56.2 | `Notes` 29.3 (total 492.8).

```
SDF-C-TRW | 310-P03-B01 | CPS1a-P03-B01 | FPO150       | B1 | SEC-J03 | 12 |  | N/A
SDF-C-TRW | 310-P77-B01 | CPS1a-P77-B01 | B100         | B3 | SEC-J03 | 12 |  | JP3-POS1
SDF-C-TRW | 310-T01-B01 | TPS1-T01-B01  | Fastlane PS  |    | SEC-T07 | 24 |  | N/A
```

Fire Alarm Tie-In is blank on every row; DIP column is "N/A" except B100 rows "JP3-POS1".

### GAL SEC-I27..I28 (p115-116) `Power Distribution Board Schedule`

`Location` 77.3 | `Enclosure Name` 52.5 | `Power Distribution Board Name` 86.2 | `Part Number` 48.0 | `Term. Detail` 34.5 | `Detail Drawing Reference` 48.0 | `Power From` 63.0 | `Dip Switch & Jumper Settings` 56.2 | `Notes` 29.3 (total 495.0). No Fire Alarm Tie-In column here.

```
SDF-C-TRW | 310-P03-B01 | CPS1a-P03-B01-PDB1 | M8P         | C2 | SEC-J04 | CPS1a-P03-B01 | JP1-POS1
SDF-C-TRW | 310-P03-B01 | LPS1a-P03-B01-PDB1 | M8          | C1 | SEC-J04 | LPS1a-P03-B01 | JP1-POS1
SDF-C-TRW | 310-T01-B01 | TPS1-T01-B01-PS    | Fastlane PS | 0  | SEC-J03 | TPS1-T01-B01  | N/A
```

GAL fire alarm / DIP text (verbatim): SEC-J03 p119 FPO150 board "FIRE ALARM INTFC C NC NO", "Normally Open Held Closed Dry Contact Input from FACP", "Style 1 FAI"; B100 "JP 3", "DC OUT is the Jumper Selectable Output voltage (typically 12V or adjustable)", "Set each jumper to route power from PS1 (Buss 1) or PS2 (Buss 2) for each output per ACS Schedule". SEC-J04 p120: "Jumper/Switch Configuration", "Set each jumper to respective position for each output per ACS Schedule", "_ FAI". SEC-J01 p117: `Access Control Board S1 Dip Switch Address Table` (ADDRESS 0..31 vs S1-1..S1-5; e.g. "1 ON OFF OFF OFF OFF").

### 550 Madison

No board or power-supply schedule. Board data sits in the Points List left columns (p28, SEC-I01): `Network Controller` | `Board` | `Channel Number` | `Point Name (Construction)` | `Point Name (Marketing)` | `Field Device` | `Description/Location` | `Contact Status` | `Unlock Upon Exit Request` | `Scheduled Lock` | `Scheduled Unlock` | `Door Type` | `Control Loop` | `Notes`. The Network Controller cell reads "Controller Name: ACP-SC2-01 / Serial Number: TBD / Model Number: M2150-8DBC / Serial Number: TBD / Version Number: TBD"; the Board cell reads "M2150-8DBC / Board 1 / Address: 01" then "M2150-AC8/4 / Board 1". Channel Number "1".."8", then "Input 1".."Input 8", "Output 1".."Output 4". Each door channel has four Field Device rows: Card Reader (N/A), Door Contact (NCSerPar), REX Device (NOSerPar), Electric Lock (NO/COM). Notes give "Fail-Safe", "Fail-Secure", "TBD".
550 fire alarm/DIP (verbatim): SEC-J08 p50 and SEC-J09 p51 (Altronix ACM8CB): "Set FACP interface dipswitches per schedule", "Turn Switch 1-8 ON to de-activate FACP", "Normally Open Held Closed Dry Contact Input from FACP", "FA Cable", "Set to 24V" (AL600ULXB). There is no schedule in the set that those notes point to. SEC-J01 p43 (M2150-8DBC): "SW10 DIP SWITCHES: MEM: ON RS485: OFF P3: ON P4: ON P5: OFF", "SW9 DIP SWITCHES: P6: OFF 9600: OFF P7: OFF 19200: OFF P8: ON". p44 (8DC): "Link Center & Left Pins to set to Address 1 (when connected to DBU only).", "Link Center & Right Pins to set to Address 5 (when connected to any other database controller).". Wallfield layouts draw "N.C. Dry Contact Fire-Tie (By Others)".

## 4. Panel layouts

### RCH (SEC-H03..H14, p43-54)

Sheet anatomy (Type A, p43, the fullest): title "Panel Type A – Layout Details (ACP-C-01)" centered over a frame split into two panes labeled in italics "Door" (left) and "Enclosure" (right). Each board is a rectangle with its tag on top and a circled key number. Right side of the sheet: "Termination Schedule", "Typical Terminal Blocks Layout", and below the frame "Typical Terminal Block Wiring". Leader callouts: "Cable Saddle (Typ.)", "See Note 1". Labeled zones: "Low Voltage", hatched "Space Reserve for Batteries" with a vertical dimension "4.00". Battery count and size are not stated on any RCH panel sheet.

Type A / B / C key (p43-46; A/B/C identical keys), verbatim with the nested numbering exactly as printed:

```
(1) LifeSafety Power, Unified Enclosure w/door backplate, FPO150/250-2C83D8PE8M2
   (1) LifeSafety Power, Enclosure w/Door Mounting, E8M2
   (2) LifeSafety Power, Power Supply, FPO150
   (3) LifeSafety Power, Power Supply, FPO250
   (4) LifeSafety Power, Distribution Module, D8
   (5) LifeSafety Power, Distribution Module, C8
   (6) VingCard, Gateway, RS485 V2
   (7) Double-Level Terminal Blocks
   (8) Wire Trough (1.5" W x 2" H)
   (9) Wire Trough (2.5" W x 2" H)
Note:
1. Provide Cable Sleeve to protect cables crossing the panel door hinge.
2. See SEC-I series for termination details
```

(The key prints 2C83D8PE8M2 while G01 and the wall layouts print 2C82D8PE8M3.)
Boards drawn in Type A: Enclosure pane: LPS1-C-01 (2), DPS1-C-01 (3), LPS1-C-01-PDB1 and -PDB2 (5), DPS1-C-01-PDB1 and -PDB2 (4), gateways A–H (6), terminal block strip (7), troughs (8), (9). Door pane: gateways I–P (6). Gateway side labels "INPUT", "OUTPUT", "CAT6" in red.

Position letters and termination table (`Termination Schedule`, columns `Position` | `Device Name*` | `LPS termination*` | `Port #`):

```
A | GW-C-01 | LPS1-C-01-PDB1 | 1
H | GW-C-08 | LPS1-C-01-PDB1 | 8
I | GW-C-09 | LPS1-C-01-PDB2 | 1
P | GW-C-16 | LPS1-C-01-PDB2 | 8
* Terminate Gateway Output 1 to the dedicated Lock Power Distribution Board (LPS1a-C-01-PDB1 or LPS1a-C-01-PDB2) ports. Refer to SEC-Jxx Series for detail.
```

Terminal block names (`Typical Terminal Blocks Layout`): "T1: Terminal Block (Card Reader - RS485)", "T2: Terminal Block (Card Reader - Power)", "T3: Terminal Block (Request-to-Exit)", "T4: Terminal Block (Door Contact)", "T5: Terminal Block (Lock Power)". Wiring diagram labels: "Pre-Wired in Panel Shop", "From Field Devices", "Upper Terminal", "Lower Terminal", "22AWG (Typ.)", "18AWG"; gateway pins "OUT 1 (+)", "OUT 1 (-)", "RS485 (A)", "RS485 (B)", "IN 1 (+)", "IN 1 (-)", "IN 2 (+)", "IN 2 (-)"; PDB pins "Output (+)", "Output (-)", "Input (A)", "Input (B)"; field ends "To Card Reader", "To Request-to-Exit", "To Door Contact", "To Lock"; wire colors "Wt", "Gn", "Rd", "Bk".

Type E / K / N (p47, 52, 53), single-pane enclosure + door, key:

```
(1) Lifesafety Power, Unified Enclosure, FPO250-B1002C8D8E4M includes:
   (1) Lifesafety Power, Enclosure, E4M
   (2) LifeSafety Power, Power Supply, FPO250
   (3) LifeSafety Power, Distribution Module, D8P
   (4) LifeSafety Power, Distribution Module, C8
   (5) LifeSafety Power, DC to DC Converter Module, B100
(6) VingCard, Gateway, RS485 V2
(7) Double-Level Terminal Blocks
Note:
1. See SEC-I series for termination details
```

Boards: PS1-4-03 (2), PS1-4-03-PDB1 (3), PS1-4-03-PDB2/PDB3 (4), PS1-4-03-VC (5), GW-4-33/34 enclosure, GW-4-35 door. "Space Reserve for Batteries".

Type G / G2 (p49, 54) key: "(1) LifeSafety Power, Unified Enclosure w/door backplate, FPO150-2D8PE6M1 includes: (1) LifeSafety Power, Enclosure w/Door Mounting, E6M1 (2) LifeSafety Power, Power Supply, FPO150 (3) LifeSafety Power, Distribution Module, D8 (4) Promag, Ethernet Access Controller, WEC200 (5) Wire Trough (1.5" W x 2" H)". G notes: "1. YY represents 2 digit floor number." "2. This typical panel layout applies to the following rooms: - 5th IT/FA - 27th IT/FA".
Type G1 (p54): "Lifesafety Power, Unified Enclosure, FPO75-D8PE2M includes: Lifesafety Power, Enclosure, E2M / LifeSafety Power, Power Supply, FPO75 / LifeSafety Power, Distribution Module, D8 / Promag, Ethernet Access Controller, WEC200".
Type H (p50) key: "(1) LifeSafety Power, Unified Enclosure, FPO150-2D8PE6M includes: (1) …Enclosure w/Door Mounting, E6M1 (2) …Power Supply, FPO150 (3) …Distribution Module, D8 (4) VingCard, Gateway, RS485 V2 (5) VingCard, Relay Module (6) Single-Level Terminal Blocks (7) Wire Trough (1.5" W x 2" H)". Terminal blocks T1..T74 under "Terminal Blocks Wiring Details", each 8-block group colored Red, Black, White, Green, Brown, Blue, Orange, Yellow; callouts "To OM1-36-EL See SEC-J03 Detail E1", "OM1-36-EL RLY 1-4", "To Elevator Controller. See SEC-L06 for exact point termination", cable tags "D2", "E1", "G1", "G4", "To Travel Cables", "CR-EL-B5".
Type I (p51): "Kele, RET1 Control Panel Enclosure, RET1-181207GY-P / Kele, Perforated Panel / Comnet, 4 Port Media Converter, CLFE4EOC / Comnet, 1 Port Media Converter, CLFE1EOC". Type J: "Altronix, Power Supply, AL400ULACM includes: Altronix, Power Supply/Charger, AL400ULXB / Altronix, Power Distribution Board, ACM8". Type M (LPS-YY-01): "Lifesafety Power, Unified Enclosure, FPO250-2C8E1 includes: Lifesafety Power, Enclosure, E1M / LifeSafety Power, Power Supply, FPO250 / LifeSafety Power, Distribution Module, D8P"; note "3. This lock power panel only for the fail-safe stair doors. No batteries are needed for this panel."

### COL AMAG panel layouts (SEC-H01..H03, p46-48)

Format: title "<tag> (<room>)", subheading "Panel Layout", plain rectangles with tags and circled numbers, then "Components" with a numbered list. No door pane, no terminal blocks, no batteries drawn.

| Panel (page) | Enclosure | Boards inside | Power supply | Transformer |
|---|---|---|---|---|
| ACP-26-01 (p46) | AMAG, Enclosure, MN-CAB3A | SC1-26-01 = AMAG, Database Controller, M2150-2DBC | CPS1a-26-02 = AMAG, Power Supply, MN-PSU-KIT | AMAG, Transformer, MN-TRANS-75-UL |
| ACP-C-01 and ACP-C-03 (p46) | MN-CAB3A | SC1-C-ZZ = M2150-4DBC | CPS1a-C-ZZ = MN-PSU-KIT | MN-TRANS-75-UL |
| ACP-6-01 (p46) | MN-CAB3A | SC1-6-01 = M2150-8DBC; IM1-2-01 [sic] = AMAG, 8-Input 4-Output Module, M2150-AC8/4 (mounted on top of the SC) | CPS1a-6-02 = MN-PSU-KIT | MN-TRANS-75-UL |
| ACP-2-01 (p47) | AMAG, Enclosure, MN-CAB5 | SC1-2-01 = M2150-8DBC; IM1-2-01 = M2150-AC8/4; RM1-2-01 = AMAG, Door Controller, M2150-8DC | CPS1a-2-01 = AMAG, Power Supply, MN-PSU-6 | AMAG, Transformer, MN-TRANS-150-UL |
| ACP-YY-02 (p47) | AMAG, Enclosure, CAB3A | IM1-YY-02 = AMAG, Input/Output Controller, M2150-AC24/4 | CPS1a-YY-02 = MN-PSU-KIT | MN-TRANS-150-UL |
| ACP-2-02 (p48) | AMAG, Enclosure, CAB3A | SC1-2-02 = AMAG, Database Controller, M2150-DBU; IM1-2-02 = M2150-AC24/4 | CPS1a-2-02 = MN-PSU-KIT | MN-TRANS-150-UL |
| LPS-YY-01 (p48) | Altronix, Enclosure, BC400 | LPS1-YY-01 = Altronix, Power Supply/Charger, AL600ULXB; LPS1-YY-01-PDB1 = Altronix, Power Distribution Board, ACM8CB | | |
| LPS-2-01 (p48) | Altronix, Enclosure, BC800 | LPS1-2-01 and LPS2-2-01 = AL600ULXB; LPS1-2-01-PDB1 and LPS2-2-01-PDB1 = ACM8CB | | |

MN-CAB4A does not appear in Columbia. MN-PSU-6A and MN-PSU-MKII appear only on SEC-J07 (p57): "Typical Terminations (CPS#-YY-ZZ) Detail Y1 / AMAG MN-PSU-MKII Power Supply Board" and "Detail Y2 / AMAG MN-PSU-6A Power Supply Board". The schedule's Term. Detail column ties PSU-KIT rows to Y1 and PSU-6 to Y2, so the drawn board for MN-PSU-KIT is the MN-PSU-MKII (inferred). MN-PSU terminals: "12V OUT +", "12V OUT -", "AC MON +", "AC MON -", "BATTERY +", "BATTERY -", "F1 Out".."F4 Out", "In"; wire tags "PWR-XX-YY-ZZ", "ACF-XX#-YY-ZZ", "Transformer Cables", "To Transformer", "GND"; one "12V DC Battery" per AMAG PSU. AL600ULXB (Detail Y1 for LPS): "Set to 24V", two "12V DC Battery", "Incoming 120VAC", "BATT-XX#-YY-ZZ", "ACF-XX#-YY-ZZ", "To next Power Supply". ACM8CB (Detail Z1): inputs "Door 1 Unlock".."Door 8 Unlock" tagged "PS-D-YY-ZZ", outputs "Door 1 Lock Output".."Door 8 Lock Output" tagged "LU-D-YY-ZZ" / "L4", "OUTPUT 1".."OUTPUT 8" "NC C NO COM", "Termination for Fail-Secure Locks", "Termination for Fail-Safe Locks", "Termination for Constant Power (See note 2)". Battery size (Ah) is not printed anywhere.

How doors map to ports (COL): the point schedule's "Access Control Board Terminations" column, e.g. "(CR, DC, REX, L)-Door 1" or "PBIN-IN1, PBOUT-IN2, ADO-OUT1", read with the legend C#/IN#/OUT#/TMP/ACF. Lock power is "Lock Power From" (e.g. LPS1-C-01-PDB1) plus "Lock Power Channel" (1-8).

### 550 Madison AMAG contents (from "ACP Enclosure Contents" tables on wallfield layouts, p22-25)

| Enclosure (key text) | Size label | ACPs and verbatim contents |
|---|---|---|
| AMAG, Access Control Enclosure, MN-CAB3A | 21.89"x16.68"x4.06"(HxWxD) | ACP-SC2-01 "M2150-8DBC, M2150-AC8/4"; ACP-05-01 "M2150-4DBC, M2150-AC8/4"; ACP-37-01 "M2150-2DBC, M2150-AC8/4"; ACP-38-01 "M2150-DBU, M2150-AC24/4"; ACP-01-01 "M2150-8DBC, M2150-AC8/4"; ACP-01-02 "M2150-2DBC, M2150-AC8/4" |
| AMAG, Access Control Enclosure, MN-CAB4A | 22.24"x19.94"x4.06"(HxWxD) | ACP-SC1-01 "M2150-8DBC, M2150-4DC, (2) M2150-AC8/4"; ACP-02-01 "M2150-2DBC, M2150-AC24/4" |
| AMAG, Access Control Enclosure, MN-CAB5 | 26.22"x20.81"x4.13"(HxWxD) | ACP-C-01 and ACP-C-02 "M2150-8DBC, M2150-8DC, (2) M2150-AC8/4"; ACP-03-01 "M2150-8DBC, M2150-8DC, M2150-AC8/4, M2150-OC4/8" |
| AMAG, Elevator Controller Enclosure, M2150-ELEV | 20"x20"x6.8"(HxWxD) | ACP-ELEV-SC2-01, -05-01, -38-01 "M2150-ELEV, Relay Boards 1 & 2"; ACP-ELEV-38-02 "M2150-ELEV-EXT, Relay Boards 1 & 2" |

550 has no MN-PSU and no MN-TRANS anywhere: controller power is a separate wall box "Altronix, ACP Power Supply, AL1012ULXPD8" (15.5"x12"x4.5", tag ACP-PS-xx). Lock power is "Altronix, Lock Power Supply, AL600ULACM" (15.5"x12"x4.5") or "Altronix, Lock Power Supply, Maximal33D" (26"x19"x6.25"). Turnstiles: "KELE, Turnstile Transformer Enclosure, KEL-HC30246" (30"x24"x6"). Door-to-port mapping is the Points List: one M2150 board, "Channel Number" 1-8, each with Card Reader / Door Contact / REX Device / Electric Lock rows. Lock-supply wire tags on SEC-J08: "LU-D-YY-ZZ", "PS-D-YY-ZZ", "BATT-XX#-YY-ZZ", "ACF-XX#-YY-ZZ", "PWR-REX-YY-ZZ".

### GAL panel layouts (SEC-H01..H20, p69-88)

Same layout grammar as RCH: title "Panel Type A – Layout Details (310-PYY-FZZ)", "Panel Layout", panes "Door" and "Enclosure", "Components" list, "Note:". Large enclosure key (Types A–O, Q, T), verbatim:

```
(1) LifeSafety Power, Unified Enclosure w/door backplate, FPO150/250-2M82M8PNLXE8M3-WP-DSNY02 includes
   (1) LifeSafety Power, Unified Enclosure, E8M3
   (2) LifeSafety Power, Power Supply, FPO150
   (3) LifeSafety Power, Power Supply, FPO250
   (4) LifeSafety Power, Distribution Module, M8P
   (5) LifeSafety Power, Distribution Module, M8
   (6) LifeSafety Power, Network Module, NLX
(7) Lenel, Intelligent System Controller, LNL-X3300
(8) Lenel, Dual Reader Interface Module, LNL-1320-S3
Note:
1. YY represents the unique enclosure number, FZZ represents 2 digit floor number.
2. Network Module NLX mounted underneath the Distribution Module M8 (CPS1a-PYY-FZZ-PDB2).
3. This typical panel layout applies to the following Access Control Panel: 310-P05-B01, 310-P11-B01, 310-P15-F02, …
```

Type A tags: door "310-CYY" (LNL-X3300); enclosure LPS1a-PYY-FZZ, CPS1a-PYY-FZZ, CPS1a-PYY-FZZ-PDB1/PDB2, LPS1a-PYY-FZZ-PDB1/PDB2, NL-PYY-FZZ, and eight "310-RYY01/02".."310-RYY15/16" readers. Other types swap in "Lenel, Single Reader Interface Module, LNL-1300-S3" and "Lenel, Input Control Module, LNL-1100-S3" (tags 310-RYYnn, 310-IYY01-16, 310-IYY17-32).
Small enclosure key (Types P, R, S; p84, 86, 87): "LifeSafety Power, Unified Enclosure, FPO250-B100M8M8PNL4E6M1-WP-DSNY01 includes: (1) LifeSafety Power, Enclosure w/door backplate, E6M1 (2) LifeSafety Power, Power Supply, FPO250 (3) LifeSafety Power, DC to DC Converter Module, B100 (4) LifeSafety Power, Distribution Module, M8P (5) LifeSafety Power, Distribution Module, M8 (6) LifeSafety Power, Network Module, NL4", plus Lenel modules. No terminal-block strip, no battery area, no battery count on any Galaxy H sheet.

## 5. Wall layouts

Common grammar across all four sets (RCH p37-38, 40; 550 p22-25; COL p45; GAL p60-68):
- One to four room details per sheet, side by side, separated by thin vertical rules. Each detail has its own bold title on top.
- A light-gray filled rectangle is the plywood. The plywood is labeled only by text inside its lower-left corner, never dimensioned on its outer edge: "Fire-rated Plywood, 8'x4'(HxW)(by others)" (also "8'x5'(HxW)", "8'x2'(HxW)" in GAL N, and "Fire‐rated Plywood, (by others)" with no size in COL Layout C). Several sheets of plywood sit edge to edge for long walls.
- Enclosures are white rectangles drawn to scale (inferred: proportions match the size labels). Tag text centered at the top inside the box (e.g. "ACP-C-01"), circled key number in the middle, size label inside the lower-left corner in the form `36"x30"x6.5"(HxWxD)`.
- A vertical wiring trough runs beside the enclosures, with short stub rectangles (nipples) at each enclosure edge. RCH label: "Wiring Trough (4" x 4")" (rotated 90°). 550 label: "4" Square Trough with Tamper Proof Fasteners (Typical)" (horizontal trough across the top). COL and GAL: "Wiring Trough" / "Wiring Tough" [sic, COL].
- Power: gray junction boxes on a vertical conduit at the left edge, captioned at the top "Incoming 120VAC (by others)" (550: "(By Others)" italic; GAL N: "Incoming 120VAC (by SJ Electric)"). Data: "Incoming Security Cables" with two short conduit stubs at the top edge. Conduit callouts: RCH "2" EMT (Typ.)" with arrow; 550 "2" EMT Conduit (Typical)" and a vertical dimension "2" (Typical)"; RCH spacing callout "2" (Typ.)".
- Fire alarm: a small empty box beside the trough labeled "Fire Alarm Tie-In (by others)" (RCH, COL, GAL) or "N.C. Dry Contact Fire-Tie (By Others)" (550). 550 C-12 adds "Note: For turnstiles, each master pedestal must be connected to an independent relay."
- Dimensions: RCH only, drawn as plain architectural dimension lines between enclosure edges, e.g. vertical "6'-2"", "1'-10"", "5'-4"", "4'-2"", "2'-6"" and horizontal "4'-1 5/8"", "2'-2"", "2'-5"". These measure the enclosure group, not plywood and not height above floor. No set gives a mounting height above finished floor on a wall layout (only the 550 rack sheet shows "42"" to the floor). No scale text: every title block says "Drawing Scale None".
- Key below each detail: circled number + "<Maker>, <Description>, <Part>", e.g. RCH "LifeSafety Power, Unified Enclosure, FPO150/250‐2C82D8PE8M3", "Altronix, Power Supply, AL400ULACMCB"; 550 "AMAG, Access Control Enclosure, MN-CAB3A", "Altronix, Lock Power Supply, AL600ULACM", "Altronix, ACP Power Supply, AL1012ULXPD8", "Enclosure for Media Converter (Transceiver)"; COL "AMAG, Enclosure, MN-CAB3A", "Altronix, Power Supply, AL600ULACMCB", "Altronix, Power Supply, Maximal33D"; GAL "LifeSafety Power, Unified Enclosure, FPO150/ 250-2M82M8PNLXE8M3-WP-DSNY02", "Fastlane, Turnstile Power Supply Enclosure".
- Notes under the key, verbatim: RCH "Notes: 1. See SEC-H series for enclosure details."; GAL "Notes: 1. Dotted lines represent space needed for Fitout enclosures." and "2. Fastlane Power Supply requires 4" of space above and in front of power supply to allow sufficient space for effective cooling and room for cable access."; typical callouts "Typical for: 17th IT/FA - ACP-18-EL / 27th IT/FA - ACP-28-EL" (RCH), "Typical for the Following Locations: 6th Floor IDF / 26th Floor IDF" (COL), "Typical for Rooms SC2-19, 5-07, 5-08, and 23-16" (550 title).
- Load table at bottom left of each detail: `Equipment` | `Current(A)` rows per enclosure, last row `Total` (bold italic). E.g. RCH C-10: "ACP-C-01 5.7 / ACP-C-02 5.7 / ACP-C-03 3.5 (struck) / ACP-C-EL 1.6 / Total 16.5"; COL A: "ACP-YY-01 .73 / ACP-YY-02 .73 / LPS-YY-01 3.5 / Total 4.96"; GAL N: "Fitout Enclosure | Not in Scope"; 550 adds a second table `ACP Enclosure Contents` (or `ACP` | `ACP Enclosure Contents`, or `Closet` | `ACP Enclosure Contents`).
- GAL dotted (dashed) enclosures and trough = future fitout space. GAL enclosure labels add contents under the tag: "310-P76-F20 / (1) LNL-X3300, (1) Netlink NLX / (2) Network Drops Total".
- Detail titles: RCH "Wall Layout IT Room C-10", "Typical Wall Layout Detail A"; 550 room names "IT/Security Closet SC2-48", "Existing EMR SC2-18"; COL "Typical Wall Layout A", "Typical Wall Layout B (2nd Elec/IT Closet)"; GAL "Wall Layout A (SDF-20-TRE)" .. "Wall Layout N (SDF-C-TRW)".

## 6. Rack elevations

RCH SEC-G04 (p39). "MDF (4-03) Server Cabinet Elevation", subheading "Front". Dark-gray cabinet, U numbers 45 (top) to 1 (bottom) printed down the right rail. Items top to bottom: "Patch Panel, 48P, CAT6" (U43-42, key 2); empty; "Elevator Destination Dispatch Server" (key 4, U17-16); "Access Control Server (By others)" (key 5, U15-14); "Video Directory Server" (key 6, U13); "Video Archiver" (key 6, U12-11). Key: "1 Chatsworth, Cabinet, TSZ1528147 / 2 Belden, 48 Port Patch Panel, RV6PPF2U48BK / 4 Braxos, Elevator Destination Dispatch Server, Steward Server. See Note 1 / 5 Dell, Video Directory Server, PowerEdge R250 / 6 Dell, Video Archiver, PowerEdge R760xd2". Note: "1. Coordinate the connection between servers and elevator server with SE, GC, and Elevator contractors. Elevator contractor to determine exact location of the Elevator System Server." Second detail "AOR Rack (IT/FA 15-11) Elevation", "Front View" and "Side View" on plywood: U 22..1; top to bottom "Supervisor 1", "Supervisor 2", "Supervisor 3" (key 2), Distribution board (3) on rackshelf (4), UPS (5) on shelf, Battery (6) on shelf; left dims "6RU", "4RU", "4RU", "6RU"; side view "1'-0"" depth and "3'-6 5/16"" height. Key: "19" Wall Mount Open Frame Racks, 22U / Rath, AOR Intercom Supervisor Boards, 2500-56SPRVSR / Rath, AOR Intercom Distribution Board, 2500-56XNC / 1 RU Rackshelf / Rath, Uninterrupted Power Supply, 2500-PWRUPS / Rath, Battery". Note "1. See RFI-838 response for exact location."

RCH-T SE-T-G01 (p12). "IDF Rack Elevation Detail (IT Room C-10)": cabinet "IDF Rack 1" drawn closed on plywood with a dashed zoom wedge to the open rack. Top to bottom: "Fiber Enclosure" (3), "Cable Manager" (4), then alternating "Patch Panel, 24P, CAT6" (7) / "Network Switch" (9) pairs, "Patch Panel, 24P, CAT6 (Note 1)", "Patch Panel, 24P, CAT6A" (5), empty, "UPS" (2) at bottom. Side callouts "See Note 2". "SP Rack Elevation Detail (IT Room C-10)": "SP Rack 1".."SP Rack 4", each "Reserve for Service Provider equipment", with vertical cable sections between. Key format "Chatsworth, Wall Mounted Floor Support Cabinet 40U, 13492-772", "APC, UPS, SMX2000LVUS", "Belden, Fiber Enclosure, ECX-02U", "Chatsworth, 2U Horizontal Cable Manager, 35441-702", "Network Switch, 48 Ports (by others)", "Chatsworth, Rack 2-Post 45U, 46353-703", "Chatsworth, Double-Sided Narrow Vertical Cable Section, 12096-703". Notes: "1. Due to access control panel network requirement, additional 24P Patch Panel and 24P Switch are required." "2. Per 4/16/24 Network Meeting, Extell IT agreed "sandwiching" 48 port switches between 24 port patch panels is preferred method as it results in cleanest installation and patching." Room coordination sheets (SE-T-B01, B17) are 1/2"=1'-0" or 3/8"=1'-0" part plans with blue "IDF RACK" boxes, a hatched "Space for ACPs Door Clearance" zone and a solid blue "ACPs" strip.

550 SEC-G06 (p27). Frame title "Telecom Meet Me Room (5-18) Network Rack Details", sub-title "Rack A-2 Elevation". Black rack with orange U numbers 45..1 on both rails; "Incoming 120VAC (By Others)" box on top. Top to bottom: "PDU (By Others)" leader at U25; (3) "1.7" x 17.7" x 28.4"" at U23 (1U); empty; "Reserved for Spare Equipment" dashed U11-10; (2) "3.41" x 17.08" x 27.71"" U9-8 (2U); (1) "1.68" x 17.08" x 28.13"" U6 (1U); "Junction Box for Power (By Others)"; "UPS (By Others)" U2-1; "Floor" hatch. Dimensions "84"" overall and "42"" floor to U22; "1U"/"2U" ticks. Key: "1 Dell, PowerEdge R440, Access Control System Server / 2 Dell, PowerEdge R540, Video Surveillance System Server / 3 Tripp Lite, B040-008-19, 8-Port 1U KVM Switch with 19" LCD". Table `Equipment` | `MAX Power Draw`: "ACS Server 6.55A @ 120VAC / VSS Server 13.10A @ 120VAC / KVM Switch 1.40A @ 120VAC / Total 21.05A @ 120VAC".

COL and GAL Core & Shell have no rack elevation.

## 7. Measured typography (PyMuPDF `get_text("dict")`, sizes in pt)

All G/H sheets are 1224 x 792 pt (17 x 11 in, ANSI B landscape). COL pages are stored portrait 792 x 1224 with /Rotate 90; sizes below are unaffected. Fonts are ArialMT / Arial-BoldMT (Excel-pasted tables and Visio text) with Calibri on some Visio labels. Values like 8.26 vs 8.24 vs 8.23 are the same 8.25-ish Excel paste scaled slightly differently.

| Element | RCH | 550 | COL | GAL |
|---|---|---|---|---|
| Title-block sheet title (e.g. "Enclosure Schedule") | 9.96 Arial | 10.02 Arial | 10.02 Arial | 9.96 Arial |
| Title-block project name | 9.0 Arial | n/m | 9.0 Arial | n/m |
| Other title-block text (address, job no., sheet no.) | 8.04 Arial | n/m | n/m | n/m |
| Revision block text | 6.0 Arial | n/m | n/m | n/m |
| Status stamp ("For Record" / "Submitted") | 12.0 Calibri, red | serif red "SUBMITTED" (image text, n/m) | 12.0 Calibri | 12.0 Calibri (inferred same) |
| Schedule table title ("Enclosure Schedule" in table) | 8.26 Arial Bold | — | 8.23 Arial Bold | 7.78 Arial Bold (encl.), 8.24 (board/PS/PDB) |
| Schedule header cells | 8.26 / 8.24 Arial Bold | 6.17 Verdana Bold (Points List) | 8.23 Arial Bold | 7.78 (encl.) / 8.24 Arial Bold |
| Schedule body cells | 8.26 / 8.24 Arial | 6.17 Verdana (Points List) | 8.23 Arial; point schedule 4.21 | 7.78 (encl.) / 8.24 Arial |
| Panel-layout detail title ("Panel Type A – Layout Details …") | 9.96 Arial Bold | — | 10.02 Arial Bold | 9.96 Arial Bold |
| Panel-layout sub-headings ("Panel Layout", "Components") | — | — | 7.98 Arial Bold | 8.04 Arial Bold |
| Panel-layout key text | 8.04 Arial | — | 7.98 Arial | 8.04 Arial |
| Panel-layout "Note:" heading / note lines | 9.96 Arial Bold / 8.04 Arial | — | — | 8.04 Arial / 8.04 Arial |
| Board tags inside panel layout | 8.04 Arial | — | 7.98 Arial | 8.04 Arial |
| "Door"/"Enclosure" pane labels | 8.04 Arial Italic | — | — | 8.04 Arial Italic |
| Termination Schedule (RCH H03) | header 10.78 Calibri Bold, body 10.78 Calibri | — | — | — |
| Big zone labels ("Cable Saddle", "Low Voltage", "Space Reserve for Batteries") | 12.0 Arial | — | — | — |
| Wiring-diagram small text ("Pre-Wired in Panel Shop", "Upper") | 6.0 Arial; "22AWG (Typ.)" 5.04 | — | — | — |
| Wall-layout detail title | 8.04 Calibri Bold | 7.98 Arial Bold | 7.98 Arial Bold | 8.04 Calibri Bold |
| Wall-layout key text | 6.96 Arial | 7.02 Arial | 7.02 Arial | 6.96 Arial |
| Wall-layout notes | 6.96 Arial | — | 7.02 Arial ("Typical for the Following Locations:") | 6.96 Arial |
| Labels on wall (tag, size, plywood text, trough) | 6.0 Arial (tag, size, plywood); trough & FA tie-in 6.0 Calibri; "Incoming 120VAC", "2" EMT (Typ.)" 5.04 Arial | 6.0 Arial; "Incoming …" 6.0 Arial Italic; plywood 6.0 Calibri | 6.0 Arial; plywood, "Incoming 120VAC" 6.0 Calibri | 6.0 Arial; "Incoming 120VAC" 6.0 Calibri |
| Wall dimensions | 8.04 Calibri | — | — | — |
| Load table (Equipment / Current(A)) | 6.82 Arial Bold header, 6.82 body | n/m (~7) | 7.02 Arial Bold header | 6.85 Arial Bold header |
| "ACP Enclosure Contents" table | — | 6.0 Arial Bold header, 6.0 body | — | — |
| Rack detail title | 8.04 Calibri Bold | n/m (~12 Verdana Bold, image) | — | — |
| Rack key | 6.96 Calibri | n/m (~10, image) | — | — |
| Rack U numbers / item labels | 5.04 Calibri / 6.0 Calibri | orange, n/m | — | — |
| Galaxy G01 index table body | — | — | — | 6.76 Arial |

n/m = not measured. Table column widths (pt) are listed with each schedule in section 2 and 3. Summary, one example per set:

- Enclosure schedule: RCH 56.3 / 55.5 / 46.5 / 165.7 / 106.5 / 27.7 / 69.0 / 78.8 (606.0); COL 88.4 / 82.5 / 101.2 / 27.9 (300.0); GAL 57.5 / 53.9 / 136.5 / 30.5 (278.4).
- Board schedule: RCH 56.3 / 46.5 / 54.8 / 57.0 / 56.3 / 66.0 / 45.7 / 45.8 (+ Notes 29.2); COL 76.3 / 46.5 / 53.8 / 57.9 / 54.7 / 48.0 / 56.1 / 40.1 / 41.2 / 29.3; GAL 56.3 / 51.0 / 67.5 / 55.5 / 32.2 / 47.3 / 85.5 / 39.7 / 42.0.
- Power-supply schedule: RCH 56.2 / 46.4 / 54.7 / 44.2 / 56.2 / 36.7 / 40.4 / 56.2 / 29.2; COL 83.9 / 46.5 / 54.8 / 49.4 / 54.7 / 48.0 / 36.9 / 29.4; GAL 56.2 / 52.5 / 63.0 / 48.0 / 54.8 / 48.0 / 36.8 / 48.0 / 56.2 / 29.3.
- Header row heights: about 33.6-36.0 pt for three-line headers (COL, GAL); data rows about 10-11 pt (COL enclosure schedule row 11.1). Schedules start at the sheet's top-left inside the border (x ≈ 60-82, y ≈ 18-40) and stack downward; two-up schedules split at x ≈ 560-600.

550 Madison has no enclosure, board or power-supply schedule, so no widths for it.

## 8. What to copy for Plot (short)

- Enclosure schedule: RCH form is the richest (Floor, Location, Enclosure Name, Description, Enclosure Part Number, Panel Type, Panel Layout Drawing, Notes). COL and GAL use the 4-column form (Location, Enclosure Name, Description, Type with Unified / LPS / TPS).
- Board schedule columns: Location, Enclosure Name, Access Control Board Name, Part Number, Term. Detail, Detail Drawing Reference, Board Power From, Power Channel, Board Address, Notes.
- Power supply schedule: Location, Enclosure Name, Power Supply Board Name, Part Number, Term. Detail, Detail Drawing Reference, Output Voltage, Fire Alarm Tie-In, Dip Switch & Jumper Settings, Notes. Distribution schedule: same with Power Distribution Board Name and Power From.
- Fire alarm tie-in is a Yes/No column (RCH on PS + PDB, COL on PDB only, GAL column present but blank). DIP/jumper is a free-text column, almost always blank or "N/A"; the only real values are "JP3-POS1" (B100) and "JP1-POS1" (M8/M8P).
- Panel layout: Door pane + Enclosure pane, boards as labeled rectangles with circled key numbers, nested numbered key "includes:", notes. Wall layout: gray plywood with text label, scaled white enclosures with tag/size, trough, 120VAC conduit, FA tie-in box, key, notes, Equipment/Current table.
