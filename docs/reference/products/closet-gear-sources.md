# Closet gear: facts from the makers' own documents

Facts for panel layouts and closet wall fields. Every value below comes from the maker's PDF or page named in its row, read on 2026-10-02. Page numbers are PDF page numbers (printed page numbers match unless noted). Where a document is not public, the section says so. Nothing is guessed.

## Summary

| Model | H x W x D in | Input | Output / draw | Source |
|---|---|---|---|---|
| Mercury LP1502 | board 6 L x 8 W x 1 H | 12 to 24 VDC ±10% | 500 mA max board; readers add up to 600 mA (300 mA each); USB adds 270 mA | Mercury PLT-05244 A.7 p20-21 |
| Mercury MR52-S3 | board 8 L x 6 W x 1 H | 12 to 24 VDC ±10% | 550 mA max, readers extra (300 mA each). Lenel twin: 550 mA at 12 V, 330 mA at 24 V | Mercury PLT-05248 A.6 p15; Lenel LNL-1320-S3 sheet p2 |
| Altronix AL600ULACM | 15.5 x 12.23 x 4.5 | 115 VAC 60 Hz, 3.5 A | 6 A at 12 or 24 VDC, 8 outputs, 3.5 A fuse each | ACM datasheet p1-2; ACM guide p2-3 |
| Altronix AL400ULPD8 | 13 x 12.5 x 3.25 | 115 VAC 60 Hz, 3.5 A max | 4 A at 12 VDC or 3 A at 24 VDC, 8 outputs, 3.5 A fuse each | AL400ULX datasheet p1-2 |
| Altronix Trove2M2 | 27.25 x 21.5 x 6.5 | none (enclosure) | TM2 backplane 25.375 x 19.375 | Trove2M2 datasheet p1 |
| LSP E8M2 / E8M3 | 36 x 30 x 6.5 | none (enclosure) | E8M2 8 Mercury slots, E8M3 14 | E8M2 sheet p1-3; E8M3 sheet p1-3 |
| LSP FPO150 | board 8.25 L x 5.5 W x 2.5 H | 120/230 VAC, 2.5 A | 12 A at 12 V, 6 A at 24 V | FlexPower Gen 2 manual p22-23 |
| LSP FPO250 | board 8.25 L x 5.5 W x 2.5 H | 120/230 VAC, 3.2 A | 20 A at 12 V (18 A charging), 10 A at 24 V | FlexPower Gen 2 manual p22 |
| LSP M8 / M8P | board 6 x 4 x 1.4 | 12 or 24 VDC, 12 A max | 8 zones, 3.0 A (M8) / 2.5 A (M8P) each | M8 manual p2 |
| LSP D8 / D8P | board 4 x 2.5 x 1.0 | 12 A max | 8 outputs, 3 A (D8) / 2.5 A (D8P) each | D8 manual p2 |
| AMAG M2150-8DBC / 8DC | board 10.24 H x 11.03 W | not public | not public | AMAG M2150 US datasheet p2-3 |
| AMAG MN-CAB3A / 4A / 5 | 21.7 x 16.5 x 3.7 / 22 x 19.7 x 4.1 / 26.2 x 20.8 x 4.1 | 20 VAC or 24 VDC into PSU | 3.5 A / 3.5 A / 6 A at 12 VDC | AMAG M2150 US datasheet p6 |
| Lenel LNL-X3300 | board 6 L x 5 W x 1 H | 12 to 24 VDC ±10% | 250 mA max | LNL-X3300 datasheet p2 |
| Lenel LNL-1320-S3 | board 8 L x 6 W x 1 H | 12 to 24 VDC ±10% | 550 mA at 12 V, 330 mA at 24 V, plus readers | LNL-1320-S3 datasheet p2 |
| Bogen NQ-SYSCTRL | 1.70 x 8.0 x 10.25 (half rack, 1RU) | 100 to 240 VAC, 1.5 A max | no PoE | NQ-SYSCTRL spec sheet p2 |
| Bogen NQ-E7030 | 1.70 x 17.63 x 7.32 | 100 to 240 VAC, 3.2 A max | 24 ports, 120 W total at 25 V | NQ-E7030 spec sheet p1-2 |
| Bogen NQ-A4060-G2 | 3.43 x 8.00 x 13.48 (half rack, 2RU) | 85 to 265 VAC, 4 A max | 4 x 60 W at 25 V / 4 ohm | Gen 2 amp spec sheet p2 |
| Bogen NQ-A4120-G2 | 3.43 x 8.00 x 13.48 (half rack, 2RU) | 85 to 265 VAC, 6 A max | 4 x 120 W at 25 V / 4 ohm | Gen 2 amp spec sheet p2 |
| Bogen TPU60B | 8-3/8 x 14-1/4 x 3-5/8 | 120 VAC 60 Hz, 1.5 A | 60 W RMS; 25 V, 25 V CT, 70 V, 16 ohm | TPU B spec sheet p2 |
| Bogen UTI1 | 5-1/4 x 12-1/4 x 2-1/2 | 120 VAC, 0.5 A | 24 VDC 1 A aux out | UTI1 spec sheet p2 |
| Algo 8180 | 7 x 4 x 2.6 | PoE 802.3af Class 0 | 12.95 W max at device, 2.5 W idle | 8180 product sheet p2 |
| Algo 8186 | 11 x 6.6 x 10.5 | PoE 802.3af Class 0 | 12.95 W max at device, 2.0 W idle | 8186 product sheet p2 |

Board sizes are listed the way each maker prints them. Mercury prints the LP1502 as "8 inches W x 6 inches L x 1 inches H" and the MR52-S3 as "6 inches W x 8 inches L x 1 inches H". It is the same 6 x 8 in footprint turned 90 degrees.

## Where the app's current guesses disagree

| App guess | What the maker says | Source |
|---|---|---|
| LP1502 draws 300 mA itself | 500 mA maximum, reader and USB ports not included | Mercury PLT-05244 p20 |
| LP1502 reader 150 mA | 300 mA maximum per reader port; 600 mA for both ports | Mercury PLT-05244 p12, p20 |
| MR52 draws 250 mA | 550 mA maximum, reader current not included. Lenel prints the same board as 550 mA at 12 V and 330 mA at 24 V | Mercury PLT-05248 p15; Lenel LNL-1320-S3 p2 |
| AL600ULACM input 1.9 A | 3.5 A at 115 VAC | ACM datasheet p1; ACM guide p2 |
| AL600ULACM 15.5 x 12 in | 15.5 x 12.23 x 4.5 in | ACM datasheet p2 |
| AL400ULPD8 13.5 x 13 in, 4 A | 13 x 12.5 x 3.25 in; 4 A at 12 VDC but only 3 A at 24 VDC | AL400ULX datasheet p1-2 |
| Trove2M2 36.25 x 27.25 in | 27.25 x 21.5 x 6.5 in. (36.12 x 30.125 x 7.06 in is the Trove3M3.) The Trove install guide prints the width as 21.75 in | Trove2M2 datasheet p1; Trove guide p2 |
| FPO150 12 A, FPO250 20 A | Right at 12 V only. At 24 V: 6 A and 10 A. For UL 2610 the FPO250 is derated to 12 A at 12 V and 8 A at 24 V | FlexPower Gen 2 manual p22 |
| E8M2 36 x 30 in | Right; depth is 6.5 in | E8M2 sheet p1 |
| Reader port D0/TR+, D1/TR- | Reversed. Mercury prints D0 with TR- and D1 with TR+ ("DAT/D0 ... TR- (A)", "CLK/D1 ... TR+ (B)"; MR52 drawing "D1/CLK/TR+", "D0/DAT/TR-") | Mercury PLT-05244 p7; PLT-05248 p8 |
| Reader order VO, GND, D0, D1, LED, BZR | Printed pin order is 1 GND, 2 DAT/D0, 3 CLK/D1, 4 BZR, 5 LED, 6 VO | Mercury PLT-05244 p7 |
| Inputs IN DC / IN REX | Mercury prints no door roles. Each input is two terminals with the same name (TB4-1 IN2, TB4-2 IN2, TB4-3 IN1, TB4-4 IN1). Door contact and REX are assigned in host software | Mercury PLT-05244 p6 |
| Relay K NO / K C / K NC | Terminals print NO, C, NC (LP1502 TB10-1 NO, TB10-2 C, TB10-3 NC). "K1" to "K4" are relay LED names | Mercury PLT-05244 p7, p17 |

## 1. Mercury LP1502 intelligent controller

Document: *Mercury LP1502 Controller Installation and Specifications*, PLT-05244 Rev A.7, February 2026 (A.6, August 2024, has the same facts).

| Fact | Value | Source page |
|---|---|---|
| Board size | 8 in W x 6 in L x 1 in H (203.2 x 152.4 x 25 mm) | p21 |
| Weight | 9 oz (255 g), board only | p21 |
| Power | 12 to 24 VDC ±10%, 500 mA maximum (reader and USB ports not included) | p20 |
| Reader ports | 600 mA maximum (add 600 mA to primary power current); 300 mA maximum each reader | p12, p20 |
| Micro USB port | 5 VDC, 500 mA max (add 270 mA to primary power current) | p20 |
| 12 V vs 24 V draw | Not split by voltage in the Mercury manual. Altronix's Trove guide lists LP1502 (as Lenel LNL-2220) at "12-24VDC 500mA max." | p20; Trove guide p8 |
| Readers, inputs, relays | 2 reader ports; 8 supervised/unsupervised inputs plus tamper and UPS fault; 4 Form-C relays, NO 5 A, NC 3 A at 30 VDC resistive | p4, p20 |
| Fire alarm input | None on the board. No FAI terminal is printed | p6-7 |

Terminal blocks, in printed order (p6-7):

| Header | Pins as printed |
|---|---|
| TB1 | 1 GND, 2 FLT (power fault input); 3 GND, 4 TMP (cabinet tamper input); 5 GND, 6 VIN 12 to 24 V DC (power input) |
| TB2 | Not used |
| TB3 | 1 GND, 2 TR- (B), 3 TR+ (A) (SIO port, 2-wire RS-485) |
| TB4 | 1 IN2, 2 IN2, 3 IN1, 4 IN1 |
| TB5 | 1 IN4, 2 IN4, 3 IN3, 4 IN3 |
| TB6 | 1 IN6, 2 IN6, 3 IN5, 4 IN5 |
| TB7 | 1 IN8, 2 IN8, 3 IN7, 4 IN7 |
| TB8 (Reader 1) | 1 GND, 2 DAT/D0 (Data/Data 0/TR- (A)), 3 CLK/D1 (Clock/Data 1/TR+ (B)), 4 BZR, 5 LED, 6 VO (reader power) |
| TB9 (Reader 2) | same as TB8 |
| TB10 | 1 NO, 2 C, 3 NC (Out 1); 4 NO, 5 C, 6 NC (Out 2) |
| TB11 | 1 NO, 2 C, 3 NC (Out 3); 4 NO, 5 C, 6 NC (Out 4) |

The manual labels the RS-485 A and B inconsistently: TB3 pairs TR- with (B), the reader rows pair TR- with (A). Wire by the + and - marks.

Jumpers (p8): J5 RS-485 end-of-line terminator OFF/ON; J7 reader power 12V (only if VIN is over 20 V) or PASS (VIN passed through; must be PASS at 12 V in); J19 backup battery OFF/ON; J2 Ethernet; J6 Micro USB; J8 microSD; J10-1 to J10-4 remote status LEDs; J1, J3 factory use.

DIP switch S1, 4 switches (p9): all OFF is normal mode. 1 ON = enable default login (admin / password) for five minutes. 2 ON = factory default communication (192.168.0.251). 1 and 2 ON = OEM defaults, or bulk erase prompt at power up. 4 ON = report and act as an EP1502. S2 is the reset button.

## 2. Mercury MR52-S3 reader interface

Document: *Mercury MR52-S3 Reader Interface Installation and Specifications*, PLT-05248 Rev A.6, February 2026. Cross-check: LenelS2 *LNL-1320 Series 3 Dual Reader Interface Module* datasheet (Honeywell, 2025/12), which is the same board.

| Fact | Value | Source page |
|---|---|---|
| Board size | 6 in W x 8 in L x 1 in H (152 x 203 x 25 mm) | p15; drawing p4 (6.00 x 8.00 in, 8 mounting holes 0.156 in) |
| Weight | 11 oz (312 g) | p15 |
| Power | 12 to 24 VDC ±10%, 550 mA maximum (reader current not included) | p15 |
| Draw by voltage | 12 VDC at 550 mA, 24 VDC at 330 mA, plus reader current | Lenel LNL-1320-S3 datasheet p2 |
| Older Series 2 nominal | 12 VDC at 450 mA nom., 24 VDC at 270 mA nom. (Lenel LNL-1320 S2) | Altronix Trove guide p8 |
| Reader power | 12 VDC regulated (VIN over 20 V) or VIN passed through, 300 mA max each reader | p7, p15 |
| Outputs | Six Form-C relays, NO 5 A, NC 3 A at 30 VDC resistive | p15 |
| Inputs | 8 supervised/unsupervised (1k/1k EOL), plus 2 dedicated: cabinet tamper and power fault | p9, p15 |
| Fire alarm input | None on the board | p4 |

Terminal blocks, as printed on the board drawing (p4) and wiring figures (p6, p8):

| Header | Pins as printed |
|---|---|
| TB1 | IN1, IN1, IN2, IN2 |
| TB2 | IN3, IN3, IN4, IN4 |
| TB3 | IN5, IN5, IN6, IN6 |
| TB4 | IN7, IN7, IN8, IN8 |
| TB5 | TMP, GND, PFL, GND |
| TB6 | TR+, TR-, NC, NC, GND (2-wire RS-485 to the controller) |
| TB7 | VIN, VOUT, GND (VOUT is the same as VIN) |
| TB8 (Reader 1), TB9 (Reader 2) | pin 1 GND, D0/DAT/TR-, D1/CLK/TR+, BZR, LED, VO |
| TB10 | RLY 1: NC, C, NO; RLY 2: NC, C, NO |
| TB11 | RLY 3: NC, C, NO; RLY 4: NC, C, NO |
| TB12 | RLY 5: NC, C, NO; RLY 6: NC, C, NO |

Relay blocks are listed top to bottom as drawn; the pin-1 dot sits at the NO end of the lower relay in each block, so pin 1 of TB10 is RLY 2 NO. The section 2.2 heading says "2-wire RS-485 TB10" but the figure under it, and the board drawing, show TB6. Treat TB6 as correct.

Jumpers (p10): J1 reader power 12V or PT (pass-through; must be PT at 12 V in); J4 RS-485 termination, first and last units only. All other jumpers are factory use.

DIP switch, 8 positions (p11-12): S1 to S5 address 0 to 31 (binary, S1 = 1). S6 and S7 baud: both OFF 115,200 (2,400 before firmware 1.38.1); S6 ON 9,600; S7 ON 19,200; both ON 38,400. S8 ON = encrypted communication required. Factory reset (p12): all switches OFF, power cycle, toggle S8 ON within 3 seconds.

## 3. Altronix AL600ULACM (AL600ULXB supply + ACM8 access power controller)

Documents: *ACM Series datasheet*, Rev. 06222023; *ACM Series Installation Guide*, Rev. 050819; *Trove Mercury/LenelS2 Installation Guide*, Rev. TMERC101817.

| Fact | Value | Source page |
|---|---|---|
| Enclosure | 15.5 x 12.23 x 4.5 in (393.7 x 310.6 x 114.3 mm) H x W x D; holds two 12 Ah batteries | datasheet p2-3; guide p3 |
| Weight | 10.3 lb product, 11.6 lb shipping | datasheet p2 |
| AC input | 115 VAC 60 Hz, 3.5 A current draw; supply board input fuse 5 A/250 V; no battery fuse on AL600ULACM | datasheet p1-2; guide p2 |
| DC output | 12 VDC or 24 VDC at 6 A total, set by SW1 on the supply board (ON = 12 V, OFF = 24 V) | guide p2-3 |
| Stand-by (40 Ah) | 12 V: 5.5 A for 4 h, or 0.5 A for 24 h, each plus 5 min alarm at 5.5 A. 24 V: 5.75 A for 4 h, or 0.75 A for 24 h | guide p2 |
| Outputs | 8 switched outputs (fail-safe and/or fail-secure, or dry Form C 5 A when the fuse is pulled), plus 8 unswitched aux outputs | guide p3-4 |
| Output fuses | 3.5 A each (ACM8). ACM8 main fuse 10 A. The datasheet chart column "Individual Output Rating" prints 2.5 A; the guide chart and both texts print 3.5 A | guide p2-3; datasheet p1 |
| ACM8 board draw | 12 VDC at 0.5 A max, or 24 VDC at 0.3 A max | Trove guide p6 |
| Trigger inputs | 8, normally open dry contact or open collector sink | guide p3-4 |
| Supervision | AC FAIL and BAT FAIL Form C, 1 A at 28 VDC | guide p6 |

Terminals, as printed (guide p6-7):

| Board | Terminals |
|---|---|
| Power supply board | L, G, N (do not use G); + DC -; AC FAIL NC, C, NO; BAT FAIL NC, C, NO; + BAT - |
| ACM8 power | - Power + (lock power); - Control + (ACM8 power) |
| ACM8 trigger inputs | IN, GND for INPUT 1 to INPUT 8 |
| ACM8 outputs | NC, C, NO, COM for OUTPUT 1 to OUTPUT 8 (fail-safe on NC and COM, fail-secure on NO and COM, aux on C and COM) |
| FACP interface input | T, + INPUT - (drawing shows + INP - and + RET -) |
| FACP interface output | NC, C, NO, Form C 1 A at 28 VDC |

Fail-safe or fail-secure is not a jumper. It is the terminal you land on: NC for fail-safe, NO for fail-secure (guide p4).

Fire alarm interface (guide p4, p7): a normally closed, normally open, or polarity-reversal (signaling circuit) input from the FACP removes power from selected outputs. Latching or non-latching. The two 4-position DIP switches SW1 to SW8 on the ACM8 pick which outputs follow the FACP: switch OFF = that output follows the fire alarm; ON = it does not. For a polarity-reversal (wet) input, cut the jumper next to the TRG LED (intact = dry input).

Other jumpers: J1 and J2 (cut both to give the ACM8 its own control power on "- Control +"); J3 (intact = DC input, cut = AC input); "AC delay" on the supply board (cut to delay the AC fail report to 6 hours) (guide p5, p7).

## 4. Altronix AL400ULPD8 and AL400ULPD8CB

Documents: *AL400ULX Series datasheet*, Rev. 08062026; *AL400ULX Series Installation Guide*, Rev. 013019.

| Fact | Value | Source page |
|---|---|---|
| Enclosure | 13 x 12.5 x 3.25 in (330.2 x 317.5 x 82.6 mm) H x W x D; two 7 Ah batteries. The "X" models (AL400ULXPD8) use the 15.5 x 12.23 x 4.5 in box | datasheet p2-4 |
| Weight | 7.2 lb product, 9.0 lb shipping | datasheet p2 |
| AC input | 115 VAC 60 Hz, 3.5 A max; input fuse 5 A/250 V; battery fuse 15 A/32 V | datasheet p1-2 |
| DC output | 4 A at 12 VDC or 3 A at 24 VDC continuous, SW1 ON = 12 V, OFF = 24 V | datasheet p2; guide p3 |
| Outputs | 8 (PD8UL board), fused 3.5 A each, non power-limited. AL400ULPD8CB (PD8ULCB): PTC 2.5 A each, Class 2 power-limited | guide p2, p7 |
| Fire alarm interface | None. The AL400ULPD8 has no FACP input. Fire alarm use is "Special Applications" only | guide p5 |
| DIP switches | None besides SW1 (voltage select) | guide p3 |
| Jumpers | J1 on the supply board: cut to delay the AC fail report 6 hours | guide p6 |

Terminals (guide p6-7): supply board L, G, N; + DC -; AC Fail NC, C, NO; Bat Fail NC, C, NO; + BAT -. PD8UL/PD8ULCB outputs 1P to 8P (positive) and 1N to 8N (negative).

## 5. Altronix Trove2M2

Documents: *Trove2M2 / TM2 datasheet*, Rev. 05252023; *Trove Mercury/LenelS2 Installation Guide*, Rev. TMERC101817.

| Fact | Value | Source page |
|---|---|---|
| Enclosure | 27.25 x 21.5 x 6.5 in (692 x 546 x 165 mm) H x W x D. The install guide prints 27.25 x 21.75 x 6.5 in | datasheet p1, p4; guide p2 |
| Weight | 37.1 lb product, 40.85 lb shipping | datasheet p1 |
| Backplane TM2 | 25.375 x 19.375 x 0.3125 in, 8.0 lb, removable | datasheet p1 |
| Door backplane TMV2 (order separately) | 23.75 x 18.125 x 0.3125 in | datasheet p1 |
| Batteries | Datasheet: up to four 12 V/12 Ah. Install guide: up to two 12 V/12 Ah in Trove2 | datasheet p1; guide p2 |
| Knockouts | one 2 in conduit, sixteen 1 in / 3/4 in double | datasheet p1 |
| What the backplate holds | Mercury LP1502, LP4502, MR52, MR16IN, MR16OUT (pem pattern D); LP2500, MUX8 (C); LP1501, MR62e (E); MR50 (F); Altronix supplies AL400ULXB2, AL600ULXB, AL1012ULXB, AL1024ULXB2, eFlow, ACM8 (A); ACM4, PD4UL, PD8UL, MOM5, VR6 and similar (B) | datasheet p2 |
| Slots on TM2 | The position chart shows 4 power positions (A over B) in the left column and 3 Mercury board positions (C/D/E/F) in the right column | datasheet p2 |
| Slots on TMV2 door backplane | 6 Mercury board positions (C/D), 3 of them with a B power position overlaid | datasheet p2 |

## 6. LifeSafety Power (FlexPower)

Documents: *FlexPower E8M2 MCLASS Power Enclosure* (P01-819_2, July 2025); *FlexPower E8M3* (P01-916_02, 04/25); *FlexPower Generation 2 DC Power System Installation Manual* (P03-040 Rev A24, 04/25); *M8 / M8P Installation Manual* (P03-036 Rev A10, 01/25); *D8 / D8P Installation Manual* (P03-007 Rev A11, 02/21); *NetLink NL4 and NLX Installation and Operation* (P03-37 Rev A16); *Unified Power Solutions Mercury Wall Mount Integrated Power Systems* brochure (AADSS1258225).

### Enclosures

| Fact | Value | Source page |
|---|---|---|
| E8M2 size | 36 H x 30 W x 6.5 D in (91 x 76 x 16.5 cm); 65 lb with main backplate | E8M2 p1, p3 |
| E8M2 Mercury slots | 8 slots for MR52 / LPxx (6 x 8 boards), or 8 MR16in / MR16out (6 x 8), or 8 LP2500 / MUX8 (6 x 5); up to 16 doors, dual voltage | E8M2 p1-2 |
| E8M3 size | 36 H x 30 W x 6.5 D in; 75 lb with main and door backplates | E8M3 p1, p3 |
| E8M3 Mercury slots | 14 for MR52 / LPxx or MR16 boards (8 on the main plate, 6 on the door); 8 for LP2500 / MUX8. LSP warns power or distribution space may run out before 14 | E8M3 p1-2 |
| Other E8 patterns | E8M main 6 boards; E8M1 main plus door 10 boards | E8M2 p2 |
| Batteries | 6.5 in depth fits 12 Ah batteries | E8M2 p1 |

### FPO150 and FPO250 power supplies

| Fact | FPO150 | FPO250 | Source page |
|---|---|---|---|
| AC input | 120 or 230 VAC +10%/-15%, 50-60 Hz, 2.5 A | same, 3.2 A | manual p22 |
| Input watts | 170 W | 287 W | brochure p2 |
| Output at 12 V | 12 A | 20 A (18 A if charging battery); UL 2610: 12 A max | manual p22 |
| Output at 24 V | 6 A | 10 A; UL 2610: 8 A max | manual p22 |
| Battery charge | 2 A max (adjustable) | 2 A max | manual p22 |
| Battery fuse | ATM 15 A | ATM 30 A | manual p22 |
| Fault relays | AC FLT and SYS FLT, 1 A at 24 VDC | same | manual p22 |
| Board size | 8.25 L x 5.50 W x 2.5 H in, 1.38 lb | same board | manual p23 |

Outputs and FAI (manual p7, p9-10): DC1 (TB1) is full current at all times and ignores the FAI. DC2 (TB1) carries full current and can be switched by the FAI. FAI input terminals (TB2), printed left to right **L, L, V-, I-, I+, V+**. I+ and I- take 9 to 30 V to activate. V+ and V- are a low-current aux voltage for driving the FAI from a dry contact or open collector. A normally closed contact across the two L terminals makes the FAI latch until that contact opens. Battery on BAT+ and BAT- fastons; V+/V- fastons power a NetLink module. Jumpers: battery type (SLA or LFP), BAT DET JP3 battery presence, JP1 cut for 230 VAC, earth ground fault jumper.

"FAI" is this input on the FPO, not a separate board. Lock boards (M8, C8) and D8 outputs on the B2 buss follow it.

### M8 / M8P managed lock module

| Fact | Value | Source page |
|---|---|---|
| Power input | 12 or 24 VDC nominal, 12 A maximum, 300 mA standby with all lock relays active | M8 p2 |
| Zones | 8 inputs (A, B per zone; dry contact, voltage on B, or open collector) and 8 outputs | M8 p2, p4 |
| Per output | M8: 3.0 A resistive, 3 A ATM fuse. M8P: 2.5 A resistive, Class 2 PTC | M8 p2, p5 |
| Modes | Per zone in software: FAI, constant, maglock, fail-safe or fail-secure strike. Zone 8 can be a dry contact (4 jumpers to "Dry") | M8 p2, p5 |
| Needs | Must be used with a NetLink module (SPI cable or optional RS485 board; RS485 address switches) | M8 p2, p5, p9 |
| Size | 6.00 x 4.00 x 1.4 in, 0.35 lb | M8 p2 |

Terminals (M8 p4-5): INPUT 1-8 as A B pairs; OUT1 to OUT8 as + - pairs; buss fastons B1, B2, BR; FlexIO connectors (carry FAI and fault); buss select jumpers J1 to J8 (position 1 = B1, 2 = B2).

### D8 / D8P distribution module

| Fact | Value | Source page |
|---|---|---|
| Input | 12 A maximum, 65 mA standby | D8 p2 |
| Per output | D8: 3 A resistive, fused. D8P: 2.5 A resistive, Class 2 PTC | D8 p2 |
| Outputs | 8 (OUT1 to OUT8), each set by JP1 to JP8 to buss B1 or B2 (or removed to disable) | D8 p3 |
| FAI | Only through the B2 buss: wire B2 to the FPO's DC2 and set a zone to B2. No FAI in a dual-voltage setup | D8 p4-5 |
| Size | 4.00 x 2.50 x 1.0 in | D8 p2 |

### NetLink NL4 / NLX / NLC

| Fact | Value | Source page |
|---|---|---|
| Ports | NL4: 4 ports. NLX: 8 ports plus RS485, to LSP supply and managed output boards | NetLink p5 |
| Power | 8 to 30 VDC, 60 mA nominal | NetLink p5 |
| Event input | 8 to 30 VDC, 15 mA max (for the cabinet tamper) | NetLink p5 |
| Outputs | NL4: 2 open collector, 50 mA (drive an RB8 relay). NLX: 2 Form C relays, 5 A | NetLink p5 |
| Current sensors | 0 to 20 A | NetLink p5 |
| Newer NLC | Brochure lists "NLC 32 managed modules via RS485 and 31 NXBs via OSDP" | brochure p2 |

## 7. AMAG Technology Symmetry M2150

Documents: *Symmetry MultiNODE M2150 Intelligent Controller vUS* datasheet (©2026, file AMAG-Symmetry-m2150-US-Feb26.pdf, 8 pages); the vINTL edition (Feb26) for part-number wording; *Symmetry MultiNODE M2150 EN-DBU* datasheet (Mar26). AMAG's installation manuals and power-supply sheets are **not public**: the amag.com media library and resources pages list only datasheets, and searches for MN-PSU-KIT, MN-PSU-6, MN-PSU-6A, MN-PSU-MKII, MN-TRANS-75-UL and MN-TRANS-150-UL found no AMAG document. Board current draw is not printed in any public AMAG document.

| Model | Doors | Board size | Source page |
|---|---|---|---|
| M2150-4DBC | 4 | 11.03 W x 10.24 H in (280 x 260 mm) | US p2 |
| M2150-8DBC (and 8DBC-OSDP) | 8 | 11.03 W x 10.24 H in | US p2 |
| M2150-2DBC | 2 | Named in the module and enclosure lists, but no longer in the US ordering table; size not printed | US p4, p6 |
| M2150-DBU | none (database only) | 9.45 W x 6.3 H in (240 x 160 mm), needs enclosure and PSU | US p3 |
| M2150-4DC | 4 | 6.89 W x 12.6 H in (175 x 320 mm) | US p3 |
| M2150-8DC (and 8DC-OSDP) | 8 | 11.03 W x 10.24 H in | US p3 |
| M2150-AC8/4 (plug-in module, 8 in / 4 out) | - | 4.53 W x 3.23 H in (115 x 82 mm). 2DBC, 2DC and the OSDP boards take one module; 4DBC and 4DC take two | US p4 |
| M2150-AC24/4 (RS-485 I/O controller, 24 in / 4 out) | - | 6.89 W x 12.6 H in. Each one cuts the controller's reader count by four | US p5 |

Common specs (US p8): relay outputs 30 VDC, 3 A max; door monitor and exit request inputs 2, 3 or 4 state supervision; DBC to DC RS-485 up to 3,000 ft, 16 readers per controller; Wiegand readers need a WIM4 or WIM8 module (US p7).

Enclosures and power (US p6; vINTL p6):

| Enclosure | Size W x H x D | Power supply | Holds |
|---|---|---|---|
| MN-CAB3A (+PSU-KIT) | 16.5 x 21.7 x 3.7 in (420 x 550 x 95 mm) | PSU-KIT, 3.5 A at 12 VDC from 20 VAC or 24 VDC | DBU plus one of AC24/4, OC4/24, 4DC, 2DC; or any two of 2DC, 4DC, AC24/4, OC4/24; or one 8DBC, 8DC, 8DBC-OSDP, 8DC-OSDP, 4DBC or 2DBC |
| MN-CAB4A (+PSU-KIT) | 19.7 x 22 x 4.1 in (500 x 560 x 105 mm) | US sheet: 3.5 A at 12 VDC. vINTL sheet names the kit "PSU-6" | DBU plus any two of AC24/4, OC4/24, 4DC, 2DC; or one 8DBC/8DC/4DBC/2DBC plus one of AC24/4, OC4/24, 4DC; or one 4DC/AC24/4/OC4/24 with up to two 2DC |
| MN-CAB5 (+PSU-KIT) | 20.8 x 26.2 x 4.1 in (529 x 666 x 105 mm) | 6 A at 12 VDC (20 VAC or 24 VDC in; vINTL footnote says 18 VAC or 24 VDC) | one or two of 8DBC or 8DC |
| MN-RAK3 | 19 in, 2U; needs a 32 in deep rack | 3.5 A at 12 VDC, 100 to 240 VAC in | same mix as CAB3A |

Terminal names: AMAG does not publish them. LifeSafety Power's *AMAG ProWire Product Companion* (P03-063 Rev A06, 12/24, p14-16) draws the 8DBC / 8DC board with these labels per door, which is the best public source but is not AMAG's own document:

| Group | Labels as drawn |
|---|---|
| READER n | 12V, TX-, TX+, RX-, RX+, 0V |
| DOOR n I/P | EX-, EX+, DR-, DR+ |
| LOCK n | BYPASS: NO, C, NC; RELEASE: NO, C, NC (two relays per door) |
| Board comms | COMMS+, COMMS-, shield to 0V/GND |
| Power | 12 VDC from the distribution board (LSP feeds it from D8-1) |

The same companion says the 8DBC and 8DC "require 12VDC power", and that power-supply fault reporting to the 8DBC needs an AC8/4 module (p16).

MN-PSU-KIT, MN-PSU-6, MN-PSU-6A, MN-PSU-MKII, MN-TRANS-75-UL, MN-TRANS-150-UL: **not public.** Only the enclosure lines above (3.5 A or 6 A at 12 VDC, 20 VAC or 24 VDC in) are printed.

## 8. LenelS2 LNL-X3300 and LNL-1320-S3

Documents: *LNL-X3300 Intelligent System Controller* datasheet (Honeywell, 2024/07); *LNL-1320 Series 3 Dual Reader Interface Module* datasheet (Honeywell, 2025/12). The old lenels2.com links now return 404 (LenelS2 moved to Honeywell); the files above are on buildings.honeywell.com. The Lenel hardware installation guides (terminal tables) are **not public**; they sit behind the LenelS2 partner portal.

| Fact | LNL-X3300 | LNL-1320-S3 | Source page |
|---|---|---|---|
| Size | 5.0 W x 6.0 L x 1.0 H in (127 x 152.4 x 25 mm) | 6 W x 8 L x 1 H in (152 x 203 x 25 mm) | p2 each |
| Weight | 4.1 oz (115 g) | 11 oz (312 g) | p2 each |
| Power | 12 to 24 VDC ±10%, 250 mA max | 12 to 24 VDC ±10%, 550 mA max plus readers | p2 each |
| By voltage | heat 10.2 BTU/hr at 12 V, 12.3 at 24 V | 550 mA at 12 V (22.5 BTU), 330 mA at 24 V (27.0 BTU) | p2 each |
| I/O | two 2-wire RS-485 ports (up to 64 devices); 2 inputs, tamper and power fault | 6 Form-C relays (NO 5 A, NC 3 A at 30 VDC); 8 inputs plus tamper and UPS fault; 2 readers, 300 mA each | p1-2 each |

Terminal names: not public from Lenel. The LNL-1320-S3 specs match the Mercury MR52-S3 line for line, and Altronix's Trove guide pairs "LNL-1320 / MR52" (Trove guide p8), so section 2's terminal list is the best public stand-in.

## 9. Bogen paging head end

Documents: *NQ-SYSCTRL Spec Sheet E7K* (750-00023B, 2021); *NQ-SYSCTRL Installation and Use Guide* (740-00067D); *Nyquist System Controller Setup Guide* (740-00206D, 2026); *NQ-E7030 Spec Sheet* (2024); *NQ-A4060-G2 / A4120-G2 / A4300-G2 Spec Sheet* (740-00153C); *TPU35B/60B/100B/250 spec sheet* (54-7836-02E); *UTI1 spec sheet*.

| Model | What it is | Rack | Size W x H x D | AC power | PoE | Source page |
|---|---|---|---|---|---|---|
| NQ-SYSCTRL | Nyquist system controller appliance (E7000 and C4000) | 1/2 rack width x 1RU; wall, rack or shelf; rack kit NQ-RMK02/03/04 | 8.0 x 1.70 x 10.25 in | 100 to 240 VAC 50/60 Hz, 1.5 A max, C14 inlet | none (2 x RJ45 data) | spec p1-2; guide p3 |
| NQ-E7030 | Analog Station Bridge: 24 station ports for legacy 25 V speakers and call switches | rack, wall or shelf; 1.70 in high | 17.63 x 1.70 x 7.32 in (without rack ears) | 100 to 240 VAC 50/60 Hz, 3.2 A max | none | spec p1-2 |
| NQ-A4060-G2 | 4-channel networked amp, 4 x 60 W (25 V / 4 ohm) or 2 x 120 W bridged (70 V / 25 V / 8 ohm) | 1/2 rack width x 2RU | 8.00 x 3.43 x 13.48 in | 85 to 265 VAC, 4 A max, 180 BTU/hr | none | amp spec p1-2 |
| NQ-A4120-G2 | same, 4 x 120 W or 2 x 240 W bridged | 1/2 rack width x 2RU | 8.00 x 3.43 x 13.48 in | 85 to 265 VAC, 6 A max, 270 BTU/hr | none | amp spec p1-2 |

Notes:

- No "NQ-SYSCON" exists. The current Nyquist server appliance is the NQ-SYSCTRL; the 2026 setup guide still names it (setup guide p4). It has one spec sheet for E7000 and one for C4000 with the same hardware.
- NQ-E7030 is confirmed as the **Analog Station Bridge** (ASB). Each port is 40 W max at 25 V; all 24 ports share 120 W. Speaker terminals print "S" and "S"; call switch inputs are dry contact; one CAN bus for NQ-E7020 call switches (E7030 spec p1-2).
- Bogen prints maximum AC current over the whole input range, not a figure at 120 V.
- The amp sheet covers the current Gen 2 parts. A first-generation NQ-A4060 / NQ-A4120 sheet was not checked.

TPU60B paging amplifier (TPU B spec sheet p1-2):

| Fact | Value |
|---|---|
| Power output | 60 W RMS |
| Speaker outputs | 25 V, 25 V CT, and 70 V, 16 ohms, balanced or unbalanced. Rated load is 60 W of speaker taps |
| AC power | 120 VAC 60 Hz, 1.5 A; 1.6 A circuit breaker; 211.7 BTU/hr |
| Size | 14-1/4 W x 8-3/8 H x 3-5/8 D in. The repo's 14.19 in width does not match; Bogen prints 14.25 in |
| Weight | 15 lb |
| Mounting | wall; rack needs an accessory kit for B models |

UTI1 telephone interface (UTI1 spec sheet p2):

| Fact | Value |
|---|---|
| AC power | 120 VAC, 0.5 A |
| Aux DC out | 24 VDC at 1 A (for amplified speakers) |
| Size | 12-1/4 W x 5-1/4 H x 2-1/2 D in. The repo's 12.19 in width does not match; Bogen prints 12.25 in |
| Weight | 5 lb |

## 10. Algo 8180 and 8186

Documents: *8180 Product Sheet* (algosolutions.com, uploaded 2026-06); *8186 Product Sheet* (uploaded 2026-09).

| Fact | 8180 SIP audio alerter | 8186 SIP horn | Source page |
|---|---|---|---|
| Size | 7 x 4 x 2.6 in (17.8 x 10.2 x 6.5 cm) | 11 x 6.6 x 10.5 in (28 x 16.8 x 26.7 cm) | p2 each |
| Weight | 1.0 lb | 5.0 lb | p2 each |
| PoE | 802.3af Class 0, 48 V, 15.4 W | 802.3af Class 0, 48 V, 15.4 W | p2 each |
| Max at device | 12.95 W | 12.95 W | p2 each |
| Idle | 2.5 W | 2.0 W | p2 each |
| Loudness | 106 dBA at 1 m (120 dBA with 1186 horn) | 116 dBA at 1 m | p2 each |
| Mounting | wall mount snap bracket included | wall, ceiling, or double gang box; gaskets for outdoor (IP65) | p2 each |
| I/O | relay input or relay output (shared terminal, pick one); relay out 30 V 50 mA NO; 8 ohm external speaker out (8 W); line out | relay input (NO or NC, supervised); relay out 30 V 50 mA NO | p2 each |

## Sources

Mercury (HID):
- [LP1502 Controller Installation and Specifications, PLT-05244 A.7](https://www.mercury-security.com/wp-content/uploads/2026/02/PLT-05244-A.7-Mercury-LP1502-Controller-Installation-and-Specifications.pdf) (A.6: [link](https://www.mercury-security.com/wp-content/uploads/2024/09/PLT-05244-A.6-Mercury-LP1502-Controller-Installation-and-Specifications.pdf))
- [LP1502 datasheet](https://www.mercury-security.com/wp-content/uploads/2023/10/HID_Mercury_LP1502_Intelligent-Controller_Datasheet.pdf)
- [MR52-S3 Reader Interface Installation and Specifications, PLT-05248 A.6](https://www.mercury-security.com/wp-content/uploads/2026/02/PLT-05248-A.6-Mercury-MR52-S3-Reader-Interface-Installation-and-Specifications.pdf)
- [MR52-S3 datasheet](https://www.mercury-security.com/wp-content/uploads/2023/10/HID_Mercury_MR52-S3_Controller_Datasheet.pdf)

Altronix:
- [ACM Series datasheet, Rev. 06222023](https://www.altronix.com/library/pdf/data_sheets/DS_ACMseries.pdf)
- [ACM Series Installation Guide, Rev. 050819](https://www.altronix.com/library/pdf/installation_instructions/ACMseries_DIP.pdf)
- [AL400ULX Series datasheet, Rev. 08062026](https://www.altronix.com/library/pdf/data_sheets/DS_AL400ULXseries.pdf)
- [AL400ULX Series Installation Guide, Rev. 013019](https://www.altronix.com/library/pdf/installation_instructions/AL400ULX_series_DIP.pdf)
- [Trove2M2 / TM2 datasheet, Rev. 05252023](https://www.altronix.com/library/pdf/data_sheets/DS_Trove2M2_TM2.pdf)
- [Trove Mercury/LenelS2 Installation Guide, Rev. TMERC101817](https://www.altronix.com/library/pdf/installation_instructions/Trove_M.pdf)

LifeSafety Power:
- [E8M2 MCLASS Power Enclosure](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250929.pdf)
- [E8M3 MCLASS Power Enclosure](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250930.pdf)
- [FlexPower Generation 2 DC Power System Installation Manual, P03-040 Rev A24](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250518.pdf) (same file at [im_fpo.pdf](https://www.lifesafetypower.com/docs/im_fpo.pdf))
- [M8 / M8P Installation Manual, P03-036 Rev A10](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250519.pdf)
- [D8 / D8P Installation Manual, P03-007 Rev A11](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250516.pdf)
- [NetLink NL4 / NLX Installation and Operation, P03-37 Rev A16](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1250520.pdf)
- [Unified Power Solutions Mercury wall mount brochure](https://www.lifesafetypower.com/content/dam/assa-abloy/americas/ems/lifesafety-power/document/AADSS1258225.pdf)
- [AMAG ProWire Product Companion, P03-063 Rev A06](https://www.lifesafetypower.com/docs/amag_wired_companion.pdf)

AMAG Technology:
- [Symmetry MultiNODE M2150 datasheet vUS, Feb 2026](https://amag.com/wp-content/uploads/2026/03/AMAG-Symmetry-m2150-US-Feb26.pdf)
- [Symmetry MultiNODE M2150 datasheet vINTL, Feb 2026](https://amag.com/wp-content/uploads/2026/03/AMAG-Symmetry-m2150-UK-INTL-Feb26.pdf)
- [Symmetry MultiNODE M2150 EN-DBU datasheet, Mar 2026](https://amag.com/wp-content/uploads/2026/03/AMAG-Symmetry-MultiNODE-M2150-EN-DBU-Mar26.pdf)

LenelS2 (Honeywell):
- [LNL-X3300 datasheet](https://buildings.honeywell.com/content/dam/hbtbt/en/documents/downloads/lenels2/products/hon-ba-lenels2-onguard-lnl-x3300-datasheet.pdf)
- [LNL-1320 Series 3 datasheet](https://buildings.honeywell.com/content/dam/hbtbt/en/documents/downloads/lenels2/products/hon-ba-lenels2-onguard-lnl-1320-series3-datasheet.pdf)

Bogen:
- [NQ-SYSCTRL Spec Sheet (E7K)](https://www.bogen.com/sites/default/files/2021-02/750-00023_NQ-SYSCTRL%20Spec%20Sheet_E7K.pdf) and [C4K](https://www.bogen.com/sites/default/files/2022-11/750-00018_NQ-SYSCTRL%20Spec%20Sheet_C4K.pdf)
- [NQ-SYSCTRL Installation and Use Guide, 740-00067D](https://www.bogen.com/sites/default/files/2022-08/740-00067D%20NQ-SYSCTRL%20System%20Controller%20Installation%20and%20Use%20Guide.pdf)
- [Nyquist System Controller Setup Guide, 740-00206D](https://www.bogen.com/sites/default/files/2026-07/740-00206D%20Nyquist%20System%20Controller%20Setup%20Guide.pdf)
- [NQ-E7030 Spec Sheet](https://www.bogen.com/sites/default/files/2024-08/NQ-E7030%20Spec%20Sheet.pdf) ([product page](https://www.bogen.com/product/education-e7000/nyquist-analog-station-bridge-nq-e7030))
- [NQ-A4060-G2 / A4120-G2 / A4300-G2 Spec Sheet, 740-00153C](https://www.bogen.com/sites/default/files/2025-12/740-00153C%20NQ-A4060-G2_A4120-G2_A4300-G2%20Spec%20Sheet.pdf)
- [TPU35B / TPU60B / TPU100B / TPU250 spec sheet](https://www.bogen.com/sites/default/files/2021-01/tpu250-100b-60b-35b_specsheet.pdf)
- [UTI1 spec sheet](https://www.bogen.com/sites/default/files/2021-01/uti1_specsheet.pdf)

Algo:
- [8180 Product Sheet](https://www.algosolutions.com/wp-content/uploads/2026/06/8180-Product-Sheet.pdf)
- [8186 Product Sheet](https://www.algosolutions.com/wp-content/uploads/2026/09/8186-Product-Sheet.pdf)
