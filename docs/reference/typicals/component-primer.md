# Component primer: the parts in Plot's door, camera and turnstile typicals

What each part does, what every terminal or conductor carries, the words the real products print, and how it reaches the panel. The typical generator (`src/document/typical-gen/`) labels terminals from this page, not from guesses. Researched 2026-10-01. Sources are listed under each part; "SE-011" is Schneider's Rock Center shop drawing set (SEC-L01 page 81, SEC-O01 page 95, cable legend page 2).

## How a door like A1 works, in one paragraph

The card reader reads a credential and sends it to the access control panel over RS-485 (OSDP). The panel decides, then switches power to the lock through a lock power supply. The door contact tells the panel whether the door is shut. The request-to-exit (REX) switch inside the lock tells the panel someone is leaving from the inside, so opening the door is not reported as forced. Because the lock sits in the moving leaf, its wires cross from the frame to the door through a power transfer hinge. All four cables meet the door in a junction box above the ceiling and home-run to the panel and the lock power supply.

## Composite cable L1–L4 (one jacket per door)

SE-011's cable legend (page 2) lists the door cable as type **L**, Remee 725937, plenum, with four cables inside:

| Code | Use | Construction | Remee part | Conductors as SE-011 draws them |
|---|---|---|---|---|
| L1 | Card reader (OSDP) | 22 AWG 1 pair + 18 AWG 2 conductor | 725936 | White, Green (the data pair); Red, Black (power) |
| L2 | Request to exit | 22 AWG 4 conductor | 725224 | White, Green used (NO + C); Red, Black spare, cut in the box |
| L3 | Door contact | 22 AWG 2 conductor | 725220 | Red, Black |
| L4 | Door lock | 18 AWG 4 conductor | 725184 | Red, Black drawn (the other two are not drawn by Schneider) |

Why these sizes: the lock carries the most current (an electrified mortise lock draws up to 0.4 A at 24 V, a strike up to 0.5 A at 12 V), so it gets 18 AWG to limit voltage drop; data and dry contacts carry milliamps and use 22 AWG. RS-485 needs a twisted pair, which is why L1 is "1 pair" plus a separate power pair. Verkada requires every conductor to be shielded, with the drain grounded at one end only.

Sources: SE-011 page 2 (cable types table); ADI listing for Remee 725937 ("22/4 unshielded, 22/2 unshielded, 22/2 and 18/2 shielded, 18/4 unshielded plenum access control cable", https://www.adiglobaldistribution.us/Product/RM-725937M1Y); Verkada "Recommended wires for access controllers" (`docs/reference/products/verkada-access.md`).

## OSDP card reader (RS-485)

**What it does.** Reads cards, phones or PINs and talks to the panel with OSDP (Open Supervised Device Protocol, SIA). OSDP runs on RS-485: two data wires, half duplex, plus a power pair. Unlike Wiegand it is two-way and supervised, so the panel knows if the reader is cut or swapped.

**Terminals and what they carry.**

| Terminal | Signal | HID Signo (terminal 1–10 or pigtail) | Verkada AD34 pigtail | Brivo Smart Reader | Colour on L1 |
|---|---|---|---|---|---|
| RS-485 A | Data line A of the twisted pair | 3, White, "RS485-A" | White, `RS485-A` | 3, Green, "OSDP RS485A" | White |
| RS-485 B | Data line B of the twisted pair | 4, Green, "RS485-B" | Green, `RS485-B` | 4, White, "OSDP RS485B" | Green |
| +12 VDC | Reader power from the panel | 1, Red, "+VDC" (12 V DC) | Red, `+12V` | 1, Red, "5–24 VDC" | Red |
| GND | Power return (and signal reference) | 2, Black, "Ground (RTN)" | Black, `GND` | 2, Black, "Ground" | Black |
| Drain | Cable shield | Bare, "Drain" (pigtail) | Silver, `Drain` | — | not drawn |

**A and B, not + and −.** The plain RS-485 standard calls A the inverting line, but many makers print "A+" anyway, and HID warns its older iCLASS readers had A and B reversed. The safe rule is A to A and B to B by the printed letter, so Plot prints **RS-485 A** and **RS-485 B** with no sign. Verkada's own intercom block prints `RS-485 B+` and `RS-485 A-`, which agrees with the standard and shows why a sign copied from one product can be wrong on another. Note the colours differ by maker (Brivo puts A on green), so the colour on the drawing is the cable's, matched to the letter.

**To the panel.** L1 lands on the panel's reader port: A, B, + and − (Verkada AC42 RS-485 block `+ - A B`; Brivo ACS300 `RXD+ RXD- GND ... 12VDC`). Over 200 ft, HID calls for a 120 Ω termination resistor across A and B at each end of the bus.

**Plot labels:** `RS-485 A`, `RS-485 B`, `+12 VDC`, `GND`.

Sources: HID Signo Reader Install Guide PLT-03704 Rev. A.4 (Nov 2022), wiring table page 3 (copy: https://lsc.com.au/Documents/Hid%20Signo%20Installation%20Guide.pdf; HID: https://www.hidglobal.com/documents/hid-signo-reader-installation-guide-2020k4040k-multi-language); Verkada AD34 datasheet and AC42 install guide (`verkada-access.md`); Brivo mullion Smart Reader V2 install guide (`brivo.md`).

## Wiegand card reader

**What it does.** Same job, older one-way protocol. The reader pulses two data lines, Data 0 and Data 1, low for each 0 or 1 bit. The panel drives LED and beeper inputs to show granted or denied. No supervision: a cut data wire looks like "no card".

**Terminals** (HID Signo terminal-strip model, numbered 1–10 as HID prints them; colours are the pigtail model's):

| HID terminal | Description (HID) | Pigtail | Wired on Plot's A1 Wiegand variant |
|---|---|---|---|
| 1 | +VDC | Red | yes, Red |
| 2 | Ground (RTN) | Black | yes, Black |
| 3 | Wiegand Data 1 | White | yes, White |
| 4 | Wiegand Data 0 | Green | yes, Green |
| 5 | LED Input (GRN) | Orange | yes, Orange (panel GLED) |
| 6 | Beeper Input | Yellow | no |
| 7 | Hold Input | Blue | no |
| 8 | LED Input (RED) | Brown | yes, Brown (panel RLED) |
| 9 | Tamper 2 (RLY2) | Violet/White | no |
| 10 | Tamper 1 (RLY1) | Violet | no |

**To the panel.** Verkada's Wiegand block is `D0 D1 RLED GLED`, with reader power from the RS-485 block's `+`/`-`; Verkada's own table gives the same colours (Red +, Black −, Green D0, White D1, Brown red LED, Orange green LED). HID allows 500 ft at 18 AWG for Wiegand, which is why Wiegand runs use 18 AWG 6 conductor (SE-011's C1, Remee 725228S).

**Plot labels** (HID's words, shortened to fit the box, with HID's terminal number): `+VDC: 1`, `Ground (RTN): 2`, `Data 1: 3`, `Data 0: 4`, `LED (GRN): 5`, `Beeper: 6`, `Hold: 7`, `LED (RED): 8`, `Tamper 2: 9`, `Tamper 1: 10`.

Sources: HID Signo Install Guide PLT-03704 page 3; `verkada-access.md` (wire colours table, Wiegand block).

### The reader SE-011 draws on A1

SEC-L01 draws a ten-terminal reader: `RS-485: A: 12`, `RS:485: B: 11`, `Exit Button: 10`, `Exit Button (GND): 9`, `Door Switch: 8`, `Door Switch (GND): 7`, `Relay 1: 6`, `Relay 1: 5`, `Power In +24DV: 2`, `Power In -: 1`, wired White, Green to A, B and Red, Black to power. It is an RS-485 (OSDP) reader with its own door inputs and a relay, not a Wiegand reader; its maker is not named, and its labels carry two typos. Plot no longer copies it: A1 uses the OSDP reader above, and the Wiegand variant uses HID's real terminals.

## Door contact (door position switch, DPS)

**What it does.** A reed switch in the frame head and a magnet in the top of the leaf. With the door shut the magnet holds the reed in one position; when the door opens it flips. The panel uses it to report "door forced" and "door held open".

**Contacts.** A form C (SPDT) contact has three leads: common (C), normally open (NO) and normally closed (NC). "Normally" here means the reed's state with the magnet away, that is, with the door open. SE-011 writes this in the box: "When the door is open". So with the door shut and the magnet present, C–NO is closed and C–NC is open: the C–NO pair is the closed loop a panel expects from a shut door. A plain two-lead "closed loop" contact (Interlogix 1078) is the same circuit with only that pair brought out. Honeywell's 944 form C contact documents the same rule: NO + C for a normally open circuit, NC + C for normally closed.

| Lead (SE-011) | Contact | Wired |
|---|---|---|
| Red | NO | L3 Red |
| Brown | C | L3 Black |
| White | NC | spare, left in the box |

**To the panel.** L3 lands on the panel's door position input and its return: Verkada `DPI` and the GND next to it ("DPI is expected normally closed", i.e. closed when the door is shut), Brivo ACS300 `CONTACT` and `COM`. With supervision on, the end-of-line resistors go at the contact, not the panel (Verkada 1 kΩ, Brivo 2 kΩ).

**Plot labels:** the leads are pigtails, so Plot writes their colours (SE-011's Red, Brown, White), not terminal words. The lead colours of SE-011's contact are not published (its maker is not named); GRI and Honeywell form C contacts use other colours, so the real product's colours replace these once the job names it.

Sources: SE-011 SEC-L01; Honeywell 944-2GY (https://www.alarmgrid.com/products/honeywell-944-2gy); Interlogix 1078 and EOL notes in `docs/reference/products/door-hardware-common.md`; `verkada-access.md`; `brivo.md`.

## REX switch built into an electrified mortise lock

**What it does.** A micro-switch in the lock case that moves when the inside lever is turned. It tells the panel a person is leaving, so the panel shunts the door contact (no "forced door" alarm) and can log the exit. It does not unlock anything: egress is mechanical through the inside lever.

**Contacts.** Form C, like the door contact: C, NO, NC. The panel's REX input expects normally open (Verkada: "REX is expected normally open"), so the cable lands on **NO and C** and NC is left unused.

| Function | Schlage L-Series harness colour | SE-011 lead colour | Wired on A1 |
|---|---|---|---|
| RX NO | Blue (pin 3) | White | L2 White |
| RX C | Green (pin 5) | Black (middle lead) | L2 Green |
| RX NC | Yellow (pin 4) | Red | not used |

SE-011 does not name the lock, and its lead colours differ from Schlage's; Plot keeps SE-011's on A1 and takes the real lock's colours from the library once the lock is chosen.

**To the panel.** L2 (22 AWG 4 conductor) lands on the panel's REX input and its return (Verkada `REX1` + GND, Brivo ACS300 `REX` + `COM`). Two conductors are spares, cut in the junction box.

Sources: Schlage L-Series electrified mortise lock installation instructions 48124648 (wiring harness table: "Power Red pin 1, Black pin 2; RX Normally Open Blue 3, Normally Closed Yellow 4, Common Green 5", https://allegion.ca/content/dam/allegion-us-2/web-files/schlage/installation-documents/48124648%20L-Series%20ELR%20IS-a.pdf); Schlage L909x data sheet 004998 Rev. 01/24 ("RX and latch monitoring switches are Form C"; "accepts 12V or 24V DC"; "0.4 amp maximum current draw (24V)"; "case-mounted switch allows selection between EL and EU operation").

## Electrified mortise lock: fail safe and fail secure

**What it does.** A mortise lock whose outside lever is locked or freed by a solenoid. It has two power leads (Schlage: Red pin 1, Black pin 2) and auto-senses 12 or 24 V DC.

- **Fail safe (EL, "electrically locked")**: power locks the outside lever; with power off the door is free. Used where the fire code wants free entry when the alarm drops power.
- **Fail secure (EU, "electrically unlocked")**: power frees the outside lever; with power off it stays locked. The inside lever always lets people out, so egress is never blocked.

SE-011's door note says exactly this: "In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress."

**To the panel.** L4 (18 AWG) runs from the lock power supply, not straight from the panel, because the supply's outputs are fire-alarm released. Through the power transfer hinge, the lock's + and − land on one switched output of the supply. The panel's lock relay (Form C `NC COM NO`) triggers that output. Verkada for a wet relay: fail secure LOCK + to `NO`, fail safe LOCK + to `NC`, LOCK − to `COM`.

**Plot labels:** pigtails, written by colour: Red (+), Black (−).

## Electric strike (A5, not on A1)

A solenoid keeper in the latch jamb that frees the latch. HES 9600: 12 VDC 500 mA or 24 VDC 250 mA, continuous duty; ships fail secure, field changeable. Two plug-in pigtails, one marked "12 VDC" and one "24 VDC": the installer uses the one for the supply voltage. No hinge needed, since the strike is in the frame. Source: HES 9400/9500/9600 installation instructions (`door-hardware-common.md`).

**Plot labels:** pigtails Red (+), Black (−).

## REX motion sensor (Bosch DS160)

**What it does.** A PIR on the wall or ceiling over the door, on the secure side. When a person walks up to leave, it closes a relay so the panel knows the exit is legitimate (no "forced door"), and its second relay can break maglock power so the door opens with no help from the panel.

**Terminals** (updated 2026-10-01, hardware round). SE-011 prints the DS160's whole strip on SEC-L03 B4 and SEC-L07 G1, in two printed blocks, and the DS160/DS161 installation manual gives the functions:

| Block | Printed word (SE-011) | What it is (Bosch manual) |
|---|---|---|
| 1 | `12-30VAC/VDC (-)`, `12-30VAC/VDC (+)` | Power, 12–30 V AC or DC; 39 mA at 12 VDC in alarm |
| 1 | `R Terminal` | Sequential-logic / keycard input, or remote control of the sounder; needs a normally closed contact |
| 1 | `D Terminal` | Door contact monitor input; normally closed door contact |
| 1 | `Tamper Contact (T)` ×2 | Cover tamper, normally closed |
| 2 | `Normal Closed (NC)`, `COMMON (C)`, `Normal Open (NO)` | Relay 1, form C, 1 A at 30 V; latch time 0.5–64 s |
| 2 | `Normal Closed (NC)`, `COMMON (C)`, `Normal Open (NO)` | Relay 2, the same |

SE-011 wires it on L2 (22 AWG 4C): Black to (−), Red to (+), Green to relay 1 COMMON, White to relay 1 NO. Plot's G1 and B4 draw all twelve terminals in Schneider's two blocks (6.75 pt pitch, two pitches between blocks, words in Calibri). Plot's older A5 keeps its four function-named terminals.

**For a maglock** relay 2's C and NC sit in series in the lock power, so detection drops the lock directly (IBC 1010.2.11, sensor release of electrically locked egress doors).

Sources: SE-011 SEC-L03 (page 83) and SEC-L07 (page 87); Bosch DS160/DS161 installation manual (https://cdn.commerce.boschsecurity.com/public/documents/Installation_manual_Installation_Manual_enUS_91122114699.pdf; terminal R, D, T functions as quoted by Bosch's manual); Bosch DS160 product page (`door-hardware-common.md`).

## REX push button

**What it does.** A button inside the door. Pressed, it drops maglock power directly and, in some buttons, also signals the panel.

- **Pneumatic, form Z** (SE-011 SEC-L03 B4 "Pneumatic Push Button (Form Z Contact)"; Columbia SEC-L04 A9 the same): a separate normally open and normally closed contact, four leads: White/White NO, Red/Red NC. The pneumatic dashpot holds the contacts for a set time after release.
- **Form C** (Galaxy SEC-L05 D2 "Push Button (by others)"): White NO, Black C, Red NC.
- **Securitron EEB2 / EEB3N** (timer button for maglocks): Red +12/24 V, Black 0 V, White "to +V", Green "to lock + wire". The button contact and the 30 s timer relay are both in series between White and Green ("double break"), so it must sit in the lock's + lead, powered from the lock's own supply.

**Plot:** `rexPushButton()`; B4 puts the form Z NC pair in the lock's + lead between the motion sensor's relay 2 and the maglock. Mounted 42" (inside the 15–48" ADA reach range).

Sources: SE-011 SEC-L03; Columbia SEC-L04; Galaxy SEC-L05; Securitron EEB2/EEB3N installation instructions PN 500-12600 Rev. C (https://accesshardware.com/wp-content/uploads/2014/08/Securitron-EEB-Series-is.pdf).

## Electromagnetic lock (Securitron M62)

**What it does.** An electromagnet on the head stop and an armature plate on the door; powered, it holds the door closed with 1,200 lb. Always fail safe: no power, no hold. Because it holds the door with no mechanical latch, the code requires a motion sensor and a button (or a panic device switch) that drop its power directly.

| Lead | What it is (Securitron PN 500-10420, section 5.3) |
|---|---|
| Red, Black | +12 or +24 VDC (auto sensing), 0 V. 250 mA at 12 V, 150 mA at 24 V. Reverse polarity: will not operate |
| Yellow, Blue, Brown | Door position switch (`D` models): Blue–Yellow closed when the door is closed, Brown–Yellow closed when open. 30 VDC, 125 mA max |
| White, Green, Orange | BondSTAT bond sensor (`B` models): Green–White closed when the lock is on and secure, Orange–White when off or not secure. 30 VDC, 1 A max |

On a pair, both locks' DPS contacts go in series (blue of one to yellow of the other), and the same for BondSTAT.

**Plot:** `maglock({ dps, bond })`; B4 uses the DPS version ("Magnetic Lock w/ Built-in Door Contact", as SE-011 names it). Leads drawn by Securitron's colours; SE-011's box shows White/Black/Red for its (unnamed) lock's contact.

Source: Securitron Magnalock M32/M62/M82B installation instructions PN 500-10420 Rev. F (https://static-mpc-spear-production.assaabloy.com/asfe//Fetchfile.aspx?id=45247).

## Exit device (crash bar) with REX and electric latch retraction

**What it does.** A push bar across the door; pushing it retracts the latch, so egress is always free. Two electric options matter to security:

- **RX switch** (Von Duprin): a form C switch that operates when the bar is pushed: the panel's REX signal. RX-LC (low current, 50 mA, for panel inputs): Blue NO, Green C, Yellow NC (RX, 2 A: Red common). Switch shown with the latchbolt extended and the bar not pushed.
- **QEL** (quiet electric latch retraction): a motor that pulls the latch back on command, so a valid card read opens the door with no strike or lock. 24 VDC only, 1.0 A inrush (0.5 s), 0.14 A holding; two wires, not polarized; powered by a Von Duprin PS900-series supply with a 900-2RS (or 2Q, 4R, 4RL) board, whose input takes the panel's dry contact. 18 AWG to 200 ft one way.

Wires cross to the frame through an electric power transfer: EPT-2 for two wires, EPT-10 for three or more, or an electrified hinge or door loop.

**Plot:** `exitDevice({ qel })`; B3 puts a QEL device with RX on the active leaf and an RX device on the inactive leaf. QEL lead colours are not printed in the booklet; Plot draws Red and Black until the job names the device.

Source: Von Duprin Electrical Options Booklet (QEL pages 2–4, RX page 12, LX page 15), copy at https://s3.amazonaws.com/s3-absupply-net/pdf/Von_Duprin_Electrical_Options_Booklet.pdf; Allegion knowledge base "EL/QEL power requirements".

## Electrified power transfer hinge

**What it does.** A hinge with wires through its knuckle, so conductors can cross from the frame to the moving leaf without a loop of exposed cable. It is passive: each pin on the frame side is joined to the same pin on the leaf side. McKinney's QC8 (ElectroLynx) is the common 8-wire, 4-circuit version with a plug on each side; Schlage locks plug into it with their own harness.

**Terminals.** Eight pass-through conductors, numbered 1–8. SE-011 shows the strip with eight pins and uses four: L4 Red and Black (lock power) and L2 White and Green (REX). Spares stay unused. Pin order is not a signal property; Plot hands pins out left to right in cable order, the way SE-011 does.

**Limits.** QC8 conductors are fine (28 AWG, rated 4 A continuous at 24 V per the reseller listing), so lock current is fine but the voltage drop of the run up to the hinge is carried by L4's 18 AWG.

**Plot labels:** pin numbers are not printed on the drawing (SE-011 shows dots); the strip is named "Electrified Power Transfer Hinge (by others)", and the colour abbreviations (Rd, Bk, Wt, Gn) are written under it.

Source: McKinney TA2714 QC8 listing (https://www.doorwaysplus.com/shop/hita27144-5-26d-qc8-mckinney-ta2714-qc8-4-5-x-4-5-626-electrolynx-8-wire-electric-hinge-2029).

## Junction box

**What it does.** A box above the ceiling on the secure side, over the door, where the composite cable from the panel breaks out into the four cables and the conduits to the reader, contact and hinge start. It holds splices only; no terminals. On A1 it is "by others" (the electrician). SE-011 draws it dashed on the entry view (it is on the far face) and solid on the exit view.

## Access control panel: inputs and outputs a door uses

| Panel point | What it reads or drives | Verkada AC42 (per door) | Brivo ACS300 (per door) |
|---|---|---|---|
| Reader port | OSDP data A/B plus 12 V reader power, or Wiegand D0/D1/LEDs | RS-485 `+ - A B`; Wiegand `D0 D1 RLED GLED` | RS-485 `RXD+ RXD- GND TXD+ TXD- 12VDC`; Wiegand `DATA0 DATA 1 GND BUZZ 12 VDC GRN LED RED LED` |
| Door position input | Door contact loop, closed when shut | `DPI` + GND | `CONTACT` + `COM` |
| REX input | REX contact, open until someone exits | `REX1`, `REX2` + GND | `REX` + `COM` |
| Lock relay | Switches lock power (wet) or a dry contact to the lock power supply | `NC COM NO`, wet 12/24 V or dry | `NO COM NC`, wet 12 V 350 mA or dry |
| Fire alarm input | Drops all wet relays on alarm | `FAI+ FAI- FAI_P` | — |

Sources: `verkada-access.md` (AC42 install guide page 16), `brivo.md` (ACS300 quick reference sheet).

## Lock power supply

**What it does.** A 12/24 V DC supply with battery backup and switched, fire-alarm-released outputs, so a door's lock power does not ride on the panel's own small supply. Altronix AL600ULACM: eight independently controlled 12 or 24 V DC outputs, each fail safe or fail secure, 6 A total; eight trigger inputs (normally open or open collector) driven by the panel's lock relays; an FACP interface that releases any or all outputs on alarm.

**On A1.** L4 home-runs "To Lock Power Supply", landing on one output's + and −. The panel's lock relay triggers that output (a separate pair inside the panel enclosure, not on the door typical).

Source: Altronix AL600ULACM data sheet (https://www.altronix.com/library/pdf/data_sheets/DSAL600ULACMR.pdf).

## Cat6 cable and a PoE camera (N1)

**Cat6.** Four twisted pairs, 23 AWG (SE-011 type A1: "23AWG – 4P, Ethernet, Data (CAT 6), Belden"), terminated T568B on both ends: pins 1–2 white-orange / orange, 3–6 white-green / green, 4–5 blue / white-blue, 7–8 white-brown / brown. 100 m (328 ft) channel limit including patch cords.

**PoE.** The switch sends DC power on the same pairs as data (802.3af / at Type 1 on two pairs; 802.3bt on all four). The camera has one RJ45 for both.

**AXIS P3265-LV.** PoE IEEE 802.3af/802.3at Type 1 Class 3, typical 4.8 W, max 8.9 W; connectors: RJ45 10BASE-T/100BASE-TX PoE, plus a 4-pin I/O block (not used on N1). Dome Ø149 mm, 103 mm tall. Recessed in a ceiling tile with the AXIS TP3202 recessed mount (Ø179 mm trim, 252 mm tile bracket).

**Telecom outlet.** A Cat6 jack (keystone) in a box above the ceiling, where the horizontal cable ends, so the camera can be swapped with a patch cord instead of re-terminating the home run. SE-011 home-runs type A1 "To PoE Switch (By Others)", labels it `C-yy-zz`, and writes "thru J-hooks or 3/4" conduit".

**Patch cord.** A short factory Cat6 cord, plug to plug, from the outlet's jack to the camera's RJ45. The wiring diagram draws plugs, not conductors, because nothing is terminated in the field.

Sources: Axis P3265-LV datasheet (https://www.axis.com/dam/public/22/3e/37/datasheet-axis-p3265-lv-dome-camera-en-US-506684.pdf); Axis P3265-LV and TP3202 dimension drawings (axis.com support pages, listed in `scripts/typical-gen/extract-axis.py`); SE-011 page 2 (type A1).

## Camera kinds and their ports (camera typicals N to R)

Every camera in the library is an IP camera on one Cat6 (or Cat6A) home run with PoE. The wiring diagram draws plugs and jacks, not conductors, because nothing is terminated in the field; only the ground wire of a surge protector and the power lead of a split camera's supply are wires. Extra I/O (alarm in/out, audio, 12 VDC) exists on many cameras but no Schneider typical wires it, so the library shows only the RJ45.

| Kind | What it is | Ports the typical draws | Power | Library examples |
|---|---|---|---|---|
| Fixed dome | Lens in a clear bubble on a base; ceiling or wall | RJ45 (PoE). Axis adds a 4-pin I/O block, i-PRO prints `ALARM IN 1`–`3`, Hanwha "2 configurable I/O" (not wired) | 802.3af Class 3 (Axis P32, Hanwha XND-C6083RV 12.95 W), Verkada CD43 af / at with IR | Axis P3265-LV/LVE, P3245-LV/V/LVE, P3247-LVE; Verkada CD43, CD63-E; i-PRO WV-S22500-V3L, WV-S25500-V3LN; Hanwha XND-C6083RV |
| Mini (compact) dome | The same, Ø 4 in or less | RJ45 (PoE) | Axis M3045-V Class 1, M3065-V/M3075-V Class 2; i-PRO WV-S35402-F2L 8.6 W | Axis M3045-V, M3065-V, M3075-V (elevator); Verkada CM42; i-PRO WV-S35402-F2L |
| Bullet | Long body on a wall or ceiling plate, sun shield | RJ45 (PoE); i-PRO also 12 VDC and `ALARM IN 1`–`3` | Verkada CB53-E 802.3at; i-PRO 802.3af 11.5 W; Axis P1445-LE Class 3 | Axis P1445-LE (550 S1), Verkada CB53-E, i-PRO WV-S15500-V3LN |
| Fisheye (360) | One fisheye lens, low disc | RJ45 (PoE) | Axis M3068-P Class 2; Verkada CF83-E 802.3at; i-PRO WV-S4556L 12.5 W | Axis M3068-P (Galaxy N3), Verkada CF83-E, i-PRO WV-S4556L |
| Panoramic (180) | Several sensors behind one window, stitched | RJ45 (PoE) | Class 4 | Axis P3807-PVE, P3827-PVE |
| Multi-sensor (multi-directional) | Three or four heads you aim one by one under one cover | RJ45 (PoE+ or PoE++) | Verkada CH53-E 802.3bt Type 3; i-PRO WV-S8544L 802.3at Class 4; Hanwha PNM-9080VQ PoE+ | Axis P3727-PLE, Verkada CH53-E, i-PRO WV-S8544L, Hanwha PNM-9080VQ |
| Dual-lens (dual-sensor) | Two heads under one cover; Hanwha's PNM-7000VD takes separate lens modules (SLA-2M6000D, keyed on 550 P1) | RJ45 (PoE or PoE+) | Verkada CY53-E 802.3at | Axis P4705-PLVE (Rock Center R1), Verkada CY53-E, Hanwha PNM-7000VD |
| Split (modular) | A small sensor head on a cable to a main unit that holds the network and power | Main unit: RJ45 network (PoE), sensor connector, power terminal. SE-011 O1 shows the T8007 supply on Axis's 3-pin connector `-` `+` `L` (TU6001) and the sensor on TU6005 plenum cable; 550 R1's FA54 main unit takes 12 VDC from its own supply | Main unit PoE, or the maker's supply | Axis F2105-RE + F9111, F1035-E + F41, FA1105 + FA54; Verkada CM42-S (USB-C sensor cable) |
| Corner (elevator) | Wedge that fills a cab corner, vandal resistant | RJ45 (PoE), usually through a media converter on the travel cable | Class 3 | Axis Q8414-LVS (550 E2) |

**In-line parts in the chain.**

- **Surge protector.** Ditek DTK-MRJPOE (and the shielded DTK-MRJPOES): one RJ45 in, one RJ45 out, all 8 pins protected, an external ground screw; PoE 802.3af/at. Schneider grounds it with "Ground Wire (Min. 14AWG)" to "To Ground (Max Resistance 25 Ohms)" inside an indoor box (Rock Center Q2, Galaxy N6–N16, Columbia N3). Schneider labels the switch-side jack OUT and the camera-side jack IN; Ditek's own page read here does not print jack words, so the library keeps Schneider's.
- **Media converter (Ethernet over coax).** Two ends of one link over the elevator travel cable's coax: a BNC on the coax side, an RJ45 on the network side. Comnet CLF1EOC (Rock Center O1, "Ethernet-over-Coax Extender"), Altronix eBridge100TM (550 E1/E2, "M/C Transceiver", RG59), Axis T8642 (Columbia O1, `R` in the machine room, `T` in the cab).
- **Telecom outlet / data outlet.** As on N1. Columbia calls it "Data Outlet (by others)", Galaxy "Telecom Outlet (By others)" on a "Common Pathway (By Others)", 550 Madison "8-pin Modular Jack".

**Mount accessories.** Each is the maker's own part: recessed kits (Axis TP3201, TP3202, TQ3201-E, T94B05L, T94M02L, TM3201; Verkada ACC-MNT-REC-2, -HREC-1; i-PRO WV-QEM500-W), pendant kits and caps (Axis TQ3101-E, TP3103-E, T94T01D, T94B02D, T94N01D, T94V02D, T94K01D; Verkada ACC-MNT-PEND-1, -HPEND-1; Hanwha SBP-300HM6, SBP-329HM, SBP-167HMW), wall arms (Axis T91E61, T91H61, T91D61, TQ5001-E; Verkada ACC-MNT-ARM-1; i-PRO WV-QWL500-W; Hanwha SBP-300WM/WM1), corner and pole brackets (Axis T91A64, T91B57; Verkada ACC-MNT-CORNER-1, -POLE-1; i-PRO WV-QCN500-W, WV-QPL500-W; Hanwha SBP-300KM), back boxes and box adapters (Axis T94B01P, T94S01P, TQ1601-E, T94B02M; Verkada ACC-MNT-SJBOX-1; i-PRO WV-QJB500-W), and the telescopic pipe (Axis T91B50).

**Heights.** Wall, arm and corner cameras default to 8'-0" AFF to the camera center under a 9'-0" ceiling; poles 12'-0" or higher. Every camera keeps its lowest point at 80 in AFF or higher (2010 ADA 307.4), and a wall part deeper than 4 in stays above 80 in (307.2); `camera-heights.ts` checks both and that a wall camera stays under the ceiling. Galaxy N17 sets its camera bottom to the 12'-4" light fixtures, as its note says.

Sources: Axis dimension drawings and datasheets from each product's support page on axis.com (the PDFs and clips are listed in `scripts/typical-gen/extract-camera-art.py`); Verkada datasheets for CD43, CD63-E, CB53-E, CF83-E, CH53-E, CY53-E, CM42-S (https://docs.verkada.com/docs/video-security-cd43-datasheet.pdf and siblings, read 2026-10-01, including their accessory lists); i-PRO and Hanwha pages in `docs/reference/products/i-pro.md` and `hanwha-vision.md`; Ditek DTK-MRJPOE product overview (https://www.adiglobaldistribution.pr/Product/DK-MRJPOE); Schneider's camera sheets: SE-011 pages 95–99, 550 Madison Rev2 pages 66–72, Columbia Site O Rev4 pages 67–68, Galaxy Core and Shell Rev3 pages 146–151.

## Glass-break detector (Honeywell FG-1625T)

**What it does.** A microphone that listens for the two sounds of breaking glass (the thud, then the shatter) and opens its alarm relay. Used on glass doors and storefronts.

**Terminals** (installation manual): `V+`, `V-` (6–18 VDC, 12 mA typical, 22 mA max), `NC`, `EOL`, `C`, `NO` (form C alarm relay on the T model, 100 mA at 25 VDC), `TMPR` (cover and wall tamper, T model). The EOL terminal parks the end-of-line resistor at the detector.

**Mounting.** At least 6.5 ft (78") off the floor, within 25 ft of the protected glass, 3.3 ft from air ducts and sounders. Plot mounts it at 90" on the wall on the secure side.

**Plot:** `glassBreak()`; G5 wires V+/V- for power and C + NC as a closed loop to a panel input.

Sources: Honeywell FG-1625 / FG-1625T installation guide and data sheet (https://alarmgrid.com/documents/honeywell-fg-1625-and-fg-1625t-install-guide).

## Overhead door contact

A heavy-duty magnetic contact for overhead and roll-up doors: the switch is set in or on the floor at the jamb, the magnet on the door's bottom bar, the lead runs in armored cable. Galaxy SEC-L05 D1 and D2 draw it as a form C contact with Red, Black, White leads ("When the door is open"), supervised with GRI's 6644-1 resistor assembly (1 kΩ series, 1 kΩ across). **Plot:** `overheadContact()`: Red NO, Black C, White NC, slot `floor`. Sources: Galaxy SEC-L05 (page 129).

## Door operators (sliding, roll-up, swing)

The operator is furnished and wired by the door installer. The security side sees one dry-contact input that opens the door: Galaxy SEC-L05 D2 labels it "Roll-Up Door Operator: Open Input"; SEC-L08 G5 shows the swing operator's input the same way, driven from a panel output (cable D1, `OUT-…`). A sliding operator also has its own lock, mode switch and activation sensors, all by others. ADA wall actuators (Galaxy SEC-L08: `12-24 VAC/VDC` ×2, `COM`, `N.O.`, `N.C.`) trigger the operator, not the panel. **Plot:** `doorOperator(id, "sliding" | "rollUp" | "swing")` with `Open Input` and `Common`; `adaActuator()`.

## Turnstile control I/O

A turnstile controller has its own logic; the access panel only grants passages and listens.

| Point | Direction | What it does | Source |
|---|---|---|---|
| `Enter`, `Exit` with `Ground` | in | A panel relay closes Enter (or Exit) to Ground: one passage that way | 550 Madison SEC-T04, Gunnebo access card |
| `FACP` | in | Fire alarm: the lane frees in both directions | same |
| `General Alarm` | out | Forced passage, tamper | same |
| `24VDC`, `Common` | power | The card's DC supply terminals | 550 Madison SEC-T04, Gunnebo DTC card |
| Entry / Exit passage `NO`, `C` | out | Dry contact pulsed after each passage, so a grant is used once and tailgating can be flagged | generic: dormakaba Alvarado, Boon Edam, 2M ("Pass out") |

**Plot:** `turnstileController()`; T1 lands the panel's two relays on Enter, Exit and Ground (one cable) and the passage outputs on a second cable. The FACP input is wired by the fire alarm contractor. The passage terminal words are generic until the job's turnstile sheet names them.

## Local power supply for latch retraction (Von Duprin PS914, 900-2RS)

24 VDC supply with option boards. The 900-2RS board's terminals: `SC` (switch common) with inputs `I1`, `I2` (dry contacts from the panel), outputs `O1`, `O2` to the devices, `GND`. Individual mode: I1 drives O1, I2 drives O2; sequential mode: I1 drives both. Fail secure output only if the AHJ approves. **Plot:** `powerSupplyPs914()`; B3's L4 home-runs "To Exit Device Power Supply". Source: Von Duprin Electrical Options Booklet page 4.

## Combined or separate hardware

| Job | Combined part | Separate parts |
|---|---|---|
| REX | Mortise lock with built-in REX (A1); exit device with RX (B3) | Motion sensor (G1, B4); push button (B4, D2, D5) |
| Door position | Maglock with built-in DPS (B4) | Door contact (A1, G1, B3, G5); overhead contact (D2) |
| Locking | Mortise lock; exit device with QEL | Strike (G1, D5); maglock (B4) |

## AV and paging (family V)

Researched 2026-10-01 for the V family (`presets/av-*.ts`). Plot's AV typicals are **V1–V10** (V = voice and paging). No Schneider set uses V (they use A–I, K, L, M, N–R and S; 550 Madison has a Camera Type S1) and Elyon's Rock Center AV set tags a "Speaker S7", so S was dropped. Field cables: **U1** 16 AWG 2 C speaker cable (the 25 V / 70 V line), **U2** Cat5e for a Nyquist CAN bus, **U3** 18 AWG 2 C (a dry contact pair: alert contact to the UTI1 tone trigger, UTI1 AUX contact to the siren), **A1** CAT6 to a PoE port (Schneider's camera code). U is in no cable legend of the four Schneider jobs or Elyon's set. Cords (the UTI1's modular cord to the trunk port, the line cords) and the UTI1-to-TPU60B audio pair inside the rack are cords and rack wiring, not field cables, and carry no code.

### How a 70 V paging line works, in one paragraph

A paging amplifier's 70 V output is a constant-voltage line: full power is 70.7 V on the line, whatever the load. Every speaker carries a small step-down transformer; its primary taps (4, 2, 1, 1/2, 1/4, 1/8 W on a Bogen T725) set how many watts that speaker draws. Speakers connect **in parallel** across the two wires (hot to the chosen tap, common to COM), never in series: in series, one open speaker silences the rest and the taps no longer mean anything. The amplifier must cover the sum of the taps; common practice keeps the sum at or under 80% of its rating. A 25 V line works the same way with the same tap labels. Bogen: "Do not ground speaker lines." Sources: Bogen, Series/Parallel Speaker Wiring (connectivity drawing, 2012); Bogen S86/S810 specification sheet 54-7777-06R2 (T725 taps); Bogen M-Class Connectivity drawing ("Do not ground speaker lines!"); Bogen Wire Loss Chart.

### Analog ceiling speaker: Bogen S86T725PG8WBR (V1)

**What it is.** 8 in cone (6 oz magnet) on a 13 in steel grille, 3-1/4 in deep, with the T725 transformer; the BR model adds a rear screw terminal strip for the taps (VR / VK add a volume control). 95 dB at 1 W / 4 ft.

| Terminal (as Plot names it) | Carries |
|---|---|
| COM | line common (U1 Black); T725 lead Black |
| 25V 4W, 25V 2W, 25V 1W | 25 V only; leads Brown, Red, Orange |
| 70V 4W, 70V 2W, 70V 1W | also 25 V 1/2, 1/4, 1/8 W (the same impedance); leads Yellow, Green, Blue |
| 70V 1/2W, 70V 1/4W, 70V 1/8W | 70 V only; leads Violet, Gray, White |

The T725 has one common and nine taps, because the same watts at 25 V and 70 V need different impedances (Z = V²/P: 1 W is 5,000 Ω at 70.7 V and 625 Ω at 25 V). Bogen's NQ-S1810CT-T1 guide prints "70V/4W yellow wire, 25V/4W brown wire, COM black wire" on the same T725; the full lead table above is the T725 chart. The words printed on the BR screw strip are not legible in Bogen's photo, so the strip is drawn with the tap each screw carries. The line hot (U1 Red) goes on the one tap the plan calls for, written under the speaker as "Tap: 1 W @ 70 V". **Mounting:** Bogen RE84 recessed enclosure (back can), 12-1/4 in dia x 4-1/2 in deep, with a mounting ring and foam liner; Bogen TB8 tile bridge, 22-3/4 x 3/4 x 14-1/2 in, carries speaker, grille and can onto the ceiling grid in 2 x 2 and 2 x 4 tile. In a hard lid the RE84 sits on support rails across the framing (by others). Both hang from the structure on their own support wire (by others).

Sources: Bogen S810 specification sheet 54-7777-08A (https://www.fullcompass.com/common/files/19452-S810Specifications.pdf); Bogen S86/S810 sheet (https://cdn.shopify.com/s/files/1/2470/6910/files/WBS8T725.pdf); RE84 (https://www.123securityproducts.com/re84.html, Rexel listing); TB8 data sheet (https://www.ipphone-warehouse.com/content/pdf/bogen/Bogen-TB8-Datasheet.pdf).

### Wall baffle speaker: Bogen WBS8T725BR (V2)

S86 speaker and T725 transformer in a wall baffle angled 13.5 degrees down: 9-1/2 W x 9-1/2 H x 5-1/4 D (top), 3-1/4 D (bottom). BR = terminal strip, same taps as V1. Because it is 5-1/4 in deep, ADA 307.2 puts its bottom at or above 80 in in a path of travel; V2 uses 90 in to centre (bottom 85-1/4 in), close to Elyon's 7'-6" terrace speakers. Bogen: aim baffles in a hall the same way, about one every 20 ft. Sources: Bogen WBS8 / WBS810 spec sheet (https://www.bogen.com/sites/default/files/2021-01/wbs8_810_specsheet.pdf); `bogen.md`; `ada-and-heights.md`.

### Horn: Bogen SPT15A (V3)

Reentrant horn, 15 W continuous, 9 in dia x 9-1/4 in deep, weatherproof all-metal, indoor or outdoor. A seven-position rotary selector sets the tap: 70 V at 15, 7.5, 3.8, 1.8, 0.9 W; 25 V at 15, 7.5, 1.8, .94, .48 W (settings Bogen marks with an asterisk must not be used). Two screws on the terminal plate, printed **1** and **2** on Bogen's tap sheet. Positions 1–5 are the 70 V taps (0.9, 1.8, 3.8, 7.5, 15 W) and 3–7 the 25 V taps (.48, .94, 1.8, 7.5, 15 W); Bogen marks 6 and 7 at 70 V and 1 and 2 at 25 V with an asterisk (must not be used), so the tap is written as a position: "Tap: Position 4 (7.5 W @ 70 V)". Mounts to a 4 in square electrical box with the Bogen HSES10 strap, to an I-beam with the BC1 clamp; the TCSPT1 terminal cover takes a conduit fitting outdoors. Sources: Bogen SPT15A data sheet 54-7612-05D (https://ipphone-warehouse.com/content/pdf/bogen/Bogen-SPT15A-Datasheet.pdf); Bogen Horn Speaker Mounting Strap and SPT15A tap-setting drawings (connectivity drawings).

### Siren: Edwards 5530M-24N5 (V4)

Edwards Adaptatone multi-tone signal with the 24 V input board, on its own 120 VAC (0.10 A standby, 0.36 A tone on, Table 3). The input board's screws are **IN4**, **N**, **+VS**, **GND**. V4 wires it as Edwards' **Figure 6 (dry relay contact, method 2)**: the UTI1's AUX COM and N.O. (U3, Red and Black) on IN4 and +VS, N jumpered to GND. Mounting is Edwards' Figure 1: the signal box screwed flat to the wall, the horn on top of it, wires brought in by raceway through the 1/2" knockouts in the box bottom (Wiring step 1). The incoming 120 VAC is butt-spliced to the two black leads and earth ground to the green/yellow lead inside the signal box, tie-wrapped apart from the signal leads (Wiring step 2, Figure 4), so V4 draws two raceways and splices the power in the signal box. The UTI1's tone trigger is set to **Tone Follow Contact** (UTI1 manual, Tones and Feature Codes, code 21; the default 23 is a 3 second burst), so the tone and the AUX event last as long as the alert contact is closed. Height per Schneider's SEC-M01 M3 note: 18" below finished ceiling, or 7'-0" AFF to center. Sources: Edwards 5530M/5530MHV installation sheet P/N 3100006 rev 4; Bogen UTI1 manual (https://www.bogen.com/sites/default/files/2021-01/uti1_manual.pdf).

### Strobe: Algo 8128 (V5, V6)

SIP strobe, 4.8 x 4.8 x 3 in, PoE 802.3af Class 0 (15.4 W budget at the switch), one RJ45; plastic bracket for single or double gang boxes, wall or ceiling. Relay input and output exist but V5 and V6 do not use them. **Height:** NFPA 72 puts the whole wall strobe lens 80–96 in AFF; Plot keeps the whole 4.8 in face in that band (`codeBand` with `spanIn`), so the centre stays 82.4–93.6 in, and refuses an override outside it. It is a paging alert, not a listed fire alarm appliance. Sources: Algo 8128 product sheet (https://www.algosolutions.com/resources/product-sheets/8128); `ada-and-heights.md` (NFPA 72).

### IP horn: Algo 8186 (V6)

SIP horn, 116 dB, 11 x 6.6 x 10.5 in, PoE 802.3af Class 0, one RJ45, mounts on a wall, ceiling or double gang box, IP65. 10-1/2 in deep, so its bottom stays at or above 80 in (ADA 307.2). On V6 it sits over the 8128 on one centre line (strobe lens 84 in, horn bottom 94-3/4 in). Source: Algo 8186 product sheet (https://www.algosolutions.com/resources/product-sheets/8186).

### IP speakers: Bogen Nyquist NQ-S1810CT-G3 and NQ-S1810WT-G3 (V7, V8)

Each Nyquist speaker is a PoE 802.3af Class 3 device with its own 10 W amplifier: one CAT6, no 70 V line, no tap. Ceiling model: 13 in grille, 3-1/4 in deep, RE84 back can with TB8 (tile) or MR8 ring. Wall baffle: 9.2 W x 10 H x 5.2 D in, on a gang box. Terminals besides the RJ45: Form C relay (`NC`, `Common`, `NO`, `G`; 2 A at 30 VDC) and a pluggable CAN block (`CAN_H`, `CAN_L`, `5V`, ground) for call switches. Source: `bogen.md` (NQ-S1810CT-T1 data sheet, NQ-S1810WT-G3 install guide).

### Call switch: Bogen NQ-E7020 (V8)

Digital call switch on a single gang box (decora plate), 1.54 x 4.2 x 1.15 in, powered by the speaker's CAN bus (5 VDC, 15 mA). Back screw terminals as printed: **GND, CL, CH, 5V**, wired to the speaker's ground, CAN_L, CAN_H, 5V. CAN_H and CAN_L on one twisted pair of Cat5 (24 AWG solid copper, never copper-clad aluminum); 5V and ground on any pair. **End of line:** the last switch on the bus has its termination switch ON (no resistor to fit). Operable part: 48 in AFF max to the top (ADA 308); V8 uses 44 in to centre. Sources: NQ-E7020 spec sheet and application manual (links in `bogen.md`).

### Volume attenuator: Bogen AT35A (V9)

A wall volume control for a group of 25 V / 70 V speakers: 35 W max load (AT10A: 10 W), ten levels in 3 dB steps (6 dB at the two lowest) plus off, dual gang. Wired as Bogen's Speaker Line Attenuator drawing, whose leads read **70V RED**, **COM BLACK** and **GREEN**: 70V RED to the line's 70 V, COM BLACK to COM, GREEN out to the speakers' taps, spliced in the double gang box; V9 mounts it 48 in AFF to centre, as Elyon's Rock Center volume controls; the speakers' COM stays on the line COM, and the speakers after it stay in parallel. Where pages must override the volume setting, Bogen's override version adds a relay driven by the paging interface (PCMZPM, UTI1 AUX contact, UTI312). Sources: Bogen AT35A / AT10A product page (https://www.bogen.com/product/specialty-electronics/attenuators-at35a-at10aatp35-atp10); Bogen Speaker Line Attenuator and Speaker Line Attenuator with Override drawings.

### Head-end: Bogen UTI1 and TPU60B (V10)

**V10 is one building's head-end in one rack:** telephone system → UTI1 → TPU60B → 70 V zone. Ruling and evidence: `docs/ui/build-v3/typical-gen/audit/v10-head-end.md`.

**UTI1** universal telephone interface: the telephone system's loop start trunk port plugs into its **TRUNK/PAGE PORT** jack by modular cord, slide switches at **LS** and **TRUNK** (UTI1 manual, PBX Loop Start Trunk Port, page 7; Bogen's "PBX to UTI1 switch set up"). The UTI1 supplies the trunk's 24 V talk battery and follows its loop; **GND STRT** is left unconnected, being used only with a ground start trunk (V10 note 7). Its **PAGE ONLY** T and R are transformer-isolated audio outputs, "also compatible with amplifier inputs" (page 11), and feed the TPU60B's TEL input. **+** and **−** on that strip are 24 VDC for self-amplified speakers and stay unused. Its tone trigger (**TN**, **C**) takes the alert contact, and the tone goes out on PAGE ONLY with the pages; its **AUX CONTACT** (N.C., COM, N.O., GND STRT; dual form, 2 A at 30 VDC) starts the siren (V4).

**TPU60B** telephone paging amplifier, 60 W, 14-3/16 W x 8-3/8 H x 3-5/8 D in (RPK82 rack kit, 5U): **TEL** T and R is "a 600-ohm, dry-loop, balanced input" (TPU manual 54-5900-01F, page 6), and Figure 4 there runs it "to PBX pageport or telephone paging access device". The UTI1 is that access device: Blue on T, Black on R, as Bogen's "UTI312 to TPU Amplifiers" draws an interface onto TEL. The zone goes out on **70 V** and **COM**, **GND** to the rack ground bar. It ships with a shorting clip between COM and GND; V10 leaves it in place (a grounded 70 V line). Zone budget: 80% of 60 W = 48 W of taps.

**MVP130BG** VoIP gateway (a Multi-Tech MultiVOIP sold by Bogen) is **not** in V10. Bogen's guide (mvp130.pdf) documents one use: a pair on an always-on pass-through link carrying a page from one site to another (page 3, Figure 1: Corporate to Branch A and Branch B; page 6 step 3, page 10 step 7, page 12 steps 9 and 10). It belongs in a second-building detail, not drawn yet: one MVP130BG on the UTI1's PAGE ONLY ("UTI1 to MVP130BG"), the other on the far TPU's TEL ("Typical Amplifier Wiring from MVP130BG"). The two-rack preset that drew it is at commit e47e8ff (`presets/av-head-end.ts`).

V10 draws one 19 in wall-mount rack: the TPU60B on its RPK82 at the top, 2 in open below it (TPU manual page 5: amplifier at the top of the rack, or 12 in open above it, and at least 2 in below), then a shelf with the UTI1 standing on it at Bogen's 12-3/16 W x 5-1/4 H x 2-1/2 D in (UTI1 manual page 18; a wall-mount box, drawn face out), a power strip on a duplex receptacle and a ground bar. No patch panel: nothing in the rack has a network port. Sources: UTI1 manual; TPU manual 54-5900-01F; Bogen "PBX to UTI1 switch set up", "UTI312 to TPU Amplifiers" and "Core 8X8 w/ UTI1 and M Class Amp" drawings; TPU60B listing (https://www.fullcompass.com/prod/022970-bogen-tpu60b-telephone-paging-amplifier-60w-with-alc); RPK82 listing (https://www.fullcompass.com/prod/045601-bogen-rpk82-rack-mount-kit-for-tpu25b-60b-100b).


| Generator | Labels taken from here |
|---|---|
| `presets/door-a1.ts` `CARD_READER_OSDP` | RS-485 A, RS-485 B, +12 VDC, GND |
| `presets/door-a1.ts` `CARD_READER_WIEGAND` | HID Signo terminals 1–10, Wiegand colours |
| `presets/door-a1.ts` door contact, lock | form C contacts, lead colours (SE-011), lock power Red/Black |
| `presets/door-strike.ts` | strike pigtails; REX sensor by function |
| `presets/camera-n1.ts` | P3265-LV, TP3202, Cat6, outlet, patch cord |
| `camera-catalog.ts`, `presets/camera-*.ts` | camera kinds, power, mount accessories, surge protector and media converter ports |
| `presets/hardware-locks.ts` | mortise lock, strike, maglock (M62), exit device (QEL, RX-LC), power transfers (QC8, EPT-2, EPT-10) |
| `presets/hardware-devices.ts` | door contact per leaf, DS160 strip, push buttons (form Z, form C), ADA actuator, FG-1625T |
| `presets/hardware-more.ts` | overhead contact, door operators, turnstile I/O, PS914 |
| `presets/door-separate.ts`, `door-pair.ts`, `openings.ts`, `turnstile.ts` | presets B4, G1, B3, D2, D5, G5, T1 |
| `presets/av-speakers.ts` V1–V3 | T725 COM and nine 25 V / 70 V taps, SPT15A 1 / 2 and selector positions, RE84, TB8, HSES10, TCSPT1 |
| `presets/av-alerts.ts` V4–V6 | Edwards 5530M-24N5 IN4 / N / +VS / GND and its power leads, UTI1 AUX CONTACT, Algo 8128 / 8186 RJ45, NFPA 72 lens band |
| `presets/av-ip.ts` V7–V8 | Nyquist RJ45, CAN_H / CAN_L / 5V / GND, NQ-E7020 GND / CL / CH / 5V |
| `presets/av-head.ts`, `av-head-parts.ts` V9–V10 | AT35A 70V RED / COM BLACK / GREEN leads, UTI1 strips and TRUNK/PAGE PORT, TPU60B TEL / 70 V / COM / GND |
