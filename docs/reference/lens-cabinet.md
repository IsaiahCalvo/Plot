# LENS cabinet: what is in it

What EDC's LENS (Lockdown and Emergency Notification System) panels hold, read from 63 photos and 1 video of EDC's demo wall and test bench, taken 2026-10-02. Checked against EDC's LENS brochures.

The wall is a lab, not one job. It shows two generations side by side:

- **LENS-2**: the older, phone-system kind. It has a black Altronix-built cabinet with a Viking announcer, a dialer board, EDC's own LENS-2 board, and a 66 punch block.
- **LENS IP**: the newer kind. It has a second black cabinet with an InformaCast Fusion server, web I/O relays, and a battery.

Around them are the field devices (buttons, key switches, strobes, speakers), the paging gear the LENS talks to (old Bogen PCM2000 and TPU amps, new Bogen Nyquist), and a separate access-control cabinet.

Photo numbers are the album order, 01 to 64 (48 is a short video). Full-size copies are kept outside the repo.

## Parts

"Unreadable" means the photo does not show a model. "Guess" means I read the part's shape or job, not a label.

### LENS-2 cabinet (black, "LENS by Eastern DataComm, powered by Altronix")

| Part | Maker | Model | What it does | Photos |
|---|---|---|---|---|
| Cabinet | Altronix for EDC | Unreadable (door says LENS-2, power light) | Holds the LENS-2 parts | 01, 41 |
| Power supply/charger | Altronix | AL1012ULXB on a TED1 back plate ("Eastern Datacomm Enclosure Sub-Assemblies") | 12 V DC, 10 A, battery charging, AC-fail and battery-fail relays | 26, 62 |
| Announcer board | Viking | DNA-510 (chip label "DNA-510 V1.1.24", board 260842) | Plays the recorded lockdown message into paging | 06, 26 |
| Dialer board | Viking (guess from the LENS IP door note) | Board marked K-202-DVR, 262396 Rev A | Dials out on a trigger (the 66 block calls it "202") | 06, 26 |
| LENS-2 board | EDC | LENS-2 Rev 3 | EDC's logic board. Lockdown-button cards (LDB1, LDB2), timer relay cards (TDR1, TDR2), Strobes and Reset buttons (PB1, PB2), jumpers for LEDs, one or two calls, and PBX. 25-pair connector (P1) to the punch block | 06, 26, 60 |
| Punch block | Unreadable | 66 block, 50 pairs | Every field wire lands here. Labels are listed under "How it is wired" | 12, 26 |
| Fuse block | Unreadable (same style as CZH-LABS) | 6 fuses, labeled "B A SPARES MP" | Fused 12 V to strobe circuits A and B, spares | 26, 60 |
| Desk mic | Unreadable | Gooseneck mic on the cabinet top | Live announcements (guess) | 41 |

### LENS IP cabinet (black, "LENS by Eastern DataComm")

| Part | Maker | Model | What it does | Photos |
|---|---|---|---|---|
| Cabinet | Altronix for EDC | Unreadable. Door note says power-cycling needs several minutes | Holds the LENS IP parts | 01 |
| Power supply/charger | Altronix | AL400ULXB2 on a TED1 back plate | 12 or 24 V DC (switch), battery charging, AC-fail and battery-fail relays | 05 |
| Fuse block | CZH-LABS | D-1384 | DIN-rail 6-way fused DC split | 05 |
| Notification server | Singlewire | InformaCast Fusion Server | The LENS IP brain. It sends pages, calls, and texts | 05 |
| Web I/O | ControlByWeb | X-410 | 4 relays and 4 inputs on the network | 05 |
| Logic/relay modules | AtlasIED | 1522LR (two) | Network relays and inputs. One is labeled "AC Power and Battery", the other "Reset and Strobes" | 05 |
| Dialer board | Viking (the door note says "Viking dialer") | Same board as K-202-DVR (261113 sticker) | Backup call to police if the InformaCast call fails | 05, 37 |
| Battery | Unreadable | 12 V sealed lead-acid. The door note says 9 Ah, "8 hr plus" | Standby power | 05, 37 |
| PoE switch | Netgear | Unreadable, 8 ports, 54 V 2.4 A adapter ADS-130DK-48-1 | Network for the buttons, speaker, and server. The note says "external PoE switch" | 01, 43, 59 |
| UPS | APC | Back-UPS Pro 1500 S | AC backup for the wall | 02, 55 |

### Field devices on the wall

| Part | Maker | Model | What it does | Photos |
|---|---|---|---|---|
| Lockdown button, LENS IP | EDC LENS label on a cover-guarded red mushroom button | Unreadable. Has an IP address label, so PoE (guess) | Starts a lockdown. Clear "LOCKDOWN / LIFT HERE" cover | 01, 38, 45 |
| Lockdown button, wired | Unreadable (STI-style Stopper cover) | Blue "LOCK DOWN" cover, red octagon "PUSH" | Wired lockdown trigger with an LED pair | 50 |
| ENS button box, 4 buttons | Box: Saginaw Control (SCE) | SCE-8N604LP enclosure. Buttons unreadable | EVACUATE BUILDING, SHELTER IN PLACE, STROBES ON, RESET | 44 |
| ENS button box, 2 buttons | SCE (guess, same box) | Unreadable | STROBES ON, RESET | 33, 46 |
| ENS box, closed | SCE | Blue plate "Emergency Notification System, Eastern DataComm", quarter-turn latch | How the button boxes look shut | 07, 08, 38, 40, 50 |
| LENS expansion box | EDC | "LENS Exp-2", power light, AC/BATT ALARM light | Extra power and relays (guess) | 24 |
| Power and relay box | Altronix | eFlow102NA8 (AL1012ULXB plus ACM8 eight-relay board) | 12 V, 8 fused relay outputs. Likely what is inside LENS Exp-2 (guess) | 14, 27, 29, 49 |
| IP speaker | Algo | 8180IC | SIP speaker with relay out. Wires labeled Audio, Relay, Speaker | 01, 21, 45 |
| Paging adapter | Algo | Unreadable (AUX in/out, SIP/MCAST lights; 8301 style, guess) | SIP or multicast audio into analog paging | 13, 35, 61 |
| Zone paging adapter | Algo | Unreadable (CH1 to CH3, AMP IN, relay; 8373 style, guess) | Splits a page to 3 analog zones | 13, 35 |
| Red beacon | Unreadable | Red rotating beacon on top of the access cabinet | Visual alert | 01, 25 |
| LED strobe bar | Unreadable | Clear-lens strobe, taped over | Strobe output | 08 |
| Solar panel terminals | Unreadable | Terminal strips labeled 10 W and 40 W solar panel | Feeds for outdoor solar strobes or beacons (guess) | 10 |
| Ceiling speaker | Bogen | S86T725PG8WVR (S86-T725 driver) | 70/25 V paging speaker | 09, 51 |
| Wall baffle speaker | Bogen | MB8TSQVR / MB8TSLVR | 70/25 V paging speaker, 4 W tap | 11 |
| Terminal strips | Unreadable | Barrier strips, 4 to 12 positions | Speaker taps, button and LED wiring | 01, 09, 10, 21, 50 |

### Paging gear the LENS talks to

| Part | Maker | Model | What it does | Photos |
|---|---|---|---|---|
| Paging system | Bogen | PCM2000: PCM-TIM, PCM-CPU, PCM-ZPM | Old analog paging. TIM is the phone line, ZPM has zones A to C | 32, 64 |
| Amplifiers | Bogen | TPU-100B (Amp 1), TPU100B (Amp 2) | 100 W paging amps | 18, 34 |
| Voice relay | Bogen | VAR-1 | Turns on a relay when audio is present | 39 |
| Announcer | Viking | DNA-510 Digital Mass Notification Announcer (boxed) | Recorded messages into the old paging | 32, 36, 47 |
| IP paging | Bogen | Nyquist NQ-E7030 analog station bridge (7), NQ-P0100 matrix mixer pre-amp, NQ-E7010 I/O controller | New IP paging on the bench | 23, 52, 63 |
| Phones | Bogen by Yealink | Unreadable | SIP desk phones (the "dial a code" trigger) | 19 |
| Master clock | Sapling | Unreadable | Clock system on the wall | 47 |

### Access-control cabinet (i-PRO powered by Altronix)

Not LENS, but on the same wall, and the LENS lockdown can hand off to it.

| Part | Maker | Model | What it does | Photos |
|---|---|---|---|---|
| Cabinet | i-PRO / Altronix | Unreadable | Holds the door controller | 01, 30 |
| Power supply | Altronix | eFlow4NB on a TM1 plate | 12 or 24 V, 4 A | 25, 53 |
| Power distribution | Altronix | PDS8CB | 8 fused outputs | 16, 25 |
| Access power controller | Altronix | ACM4 | 4 relay outputs for locks, fire alarm release input | 16, 22 |
| Door controller | Mercury | MP1502 | Intelligent controller for readers and wireless locks | 17, 22 |
| Wireless lock hub | Schlage | PIM400-485 (COM400 radio) | Links wireless locks over RS-485 | 04, 31, 54, 57 |
| Gateway | Unreadable (labeled "Gateway EDC") | Unreadable | Wireless lock gateway (guess) | 01, 56 |
| Card reader | HID | multiCLASS SE keypad reader | Reader 1 | 01, 42 |
| Door contact | Unreadable | Surface contact, "DPI-1" | Door position | 42 |
| Exit button | Alarm Controls (ASSA ABLOY) | Unreadable | Push to exit (RTE-BT) | 03, 20, 58 |
| Motion sensor | Unreadable | Unreadable | Request-to-exit motion detector | 03 |
| Push buttons | Unreadable | Black flush buttons, same as the ENS boxes | LOCKDOWN and RESET on the access panel | 03, 56 |

## How it is wired

Only what the photos show. Guesses are marked.

**Power**

- 120 V AC feeds each Altronix board on a 3-wire green plug (05, 26, 27). The APC UPS sits under the wall (02, 55).
- The Altronix board feeds 12 V DC to a fuse block, and the fuse block feeds each device on its own red/black pair (05, 26).
- The LENS IP battery hangs off the Altronix BAT terminals (05).
- On LENS-2, the punch block carries named power pairs: "Pwr 202", "Pwr LENS", "Pwr LD But", "Power Feed", "LENS Power", and "LD Power" (12).
- Altronix AC-fail and battery-fail relays wire into the network I/O, so a power loss becomes an alarm event. The AtlasIED module is labeled "AC Power and Battery" (05), and the door note says the same (37).

**Relays and triggers**

- Lockdown buttons close a contact. On LENS-2 that contact lands on the punch block ("LD Button") and goes to the LENS-2 board (12).
- The LENS-2 board fires the timer relays (TDR) and the triggers: "202 Trigger" to the dialer and "510 Trigger" to the announcer (12).
- Strobes run on two circuits, A and B. The TDR contacts switch them: "TDR 3a NO", "TDR 3a3b NC", and "TDR 3b NO" go to "Strobes A" (12).
- "Strbs A Sw", "Strbs B Sw", and "Strobes On" come from the Strobes On button. "Reset" from the Reset button clears the TDR latch ("TDR 2a2b NC") (12).
- The phone system can also trigger it: "Mitel Trig1" goes to "510 Audio", "Mitel Trig2" to "510 Relay", and "To Mitel NO" to "Reset (202)" (12).
- "Drac GR LED", "Drac Red LED", and "Drac Reset" go to a lit device on strobe circuit A. I can't tell what "Drac" is (12).
- On LENS IP, the AtlasIED module labeled "Reset and Strobes" switches the strobes and reads Reset (05).
- The Algo 8180 has its own relay pair, labeled "Relay", on a terminal strip (21).

**Audio**

- LENS-2: the Viking DNA-510 plays the message into the paging line input. The TIM and the VAR-1 are on the same path (guess, from the "510 Audio" label and the wiring in 32 and 64). The Bogen ZPM zone outputs go to the TPU amps, then 70 V to the speakers on terminal strips (09, 11, 18, 34).
- LENS IP: InformaCast pages the Algo 8180 and the Algo adapters over the network. The Algo zone adapter feeds analog amps or zones (guess, 35). The Nyquist bridge carries analog stations into IP paging (23).

## What Plot needs to draw a LENS panel layout

A default LENS IP backboard, built from the newer cabinet. All of these are real parts seen in the photos. The counts are a starting point, not a rule.

1. Backboard with wire duct across the top and bottom (01).
2. LENS IP cabinet (Altronix-built, EDC door label), containing:
   - Altronix AL400ULXB2 on a TED1 plate
   - CZH-LABS D-1384 fuse block on DIN rail
   - Singlewire InformaCast Fusion Server
   - ControlByWeb X-410
   - AtlasIED 1522LR, 2 (one for power and battery alarms, one for reset and strobes)
   - Viking dialer board (K-202-DVR)
   - 12 V battery, 9 Ah
3. LENS expansion box ("LENS Exp-2"), with an Altronix eFlow102NA8 inside (guess) for strobe power and relays.
4. Netgear 8-port PoE switch with its power brick.
5. ENS button box (SCE-8N604LP) with EVACUATE BUILDING, SHELTER IN PLACE, STROBES ON, and RESET. A 2-button box (STROBES ON, RESET) is the smaller option.
6. LENS lockdown button with cover, 1 at the panel. Per school, the field count is about 3 (see `edc-project-types.md`).
7. Algo 8180IC IP speaker.
8. Algo paging adapter and zone adapter, when the school keeps analog paging.
9. Terminal strips for strobe circuits A and B, speaker taps, and button LEDs.
10. APC Back-UPS Pro 1500 S under the panel.

For a LENS-2 (older) panel, swap item 2 for the LENS-2 cabinet: Altronix AL1012ULXB on TED1, Viking DNA-510, Viking K-202-DVR, EDC LENS-2 Rev 3 board, 50-pair 66 block, and the 6-fuse block.

Still to confirm with EDC:

- The model of the lockdown buttons and the strobes.
- What "Drac" is.
- Which Algo adapters these are.
- Whether "LENS Exp-2" really holds an eFlow102NA8.
