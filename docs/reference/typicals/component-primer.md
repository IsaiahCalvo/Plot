# Component primer: the parts in Door Type A1 and Camera Type N1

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

## REX motion sensor (A5, not on A1)

A PIR over the door on the secure side. Bosch DS160: 12–30 V AC/DC, two form C relays (1 A at 30 V). Relay 1 goes to the panel's REX input (the panel wants NO + C); relay 2 can cut maglock power. Its printed terminal words were not found in the documents read (the Bosch install manual link returned 404), so Plot names its terminals by function (`Relay 1 NO`, `Relay 1 C`, `Power +`, `Power −`) without pin numbers until the product page is confirmed. Source: Bosch DS160 product page (`door-hardware-common.md`).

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

## AV and paging (family S)

Researched 2026-10-01 for the S family (`presets/av-*.ts`). Plot's AV typicals are **S1–S10** (S = speakers and paging). S is clear of Schneider's door (A–G), intercom (K), misc (M) and camera (N–R) families, and matches the "S1, S2 ..." speaker types Elyon used on Schneider's Rock Center AV set. Field cables: **P1** 16 AWG 2 C speaker cable (the 25 V / 70 V line), **P2** Cat5e for a Nyquist CAN bus, **P3** 18 AWG 2 C (24 VDC), **P4** telephone line cord (tip and ring), **A1** CAT6 to a PoE port (Schneider's camera code), plus **DC** / **AC** supply cords at the head-end.

### How a 70 V paging line works, in one paragraph

A paging amplifier's 70 V output is a constant-voltage line: full power is 70.7 V on the line, whatever the load. Every speaker carries a small step-down transformer; its primary taps (4, 2, 1, 1/2, 1/4, 1/8 W on a Bogen T725) set how many watts that speaker draws. Speakers connect **in parallel** across the two wires (hot to the chosen tap, common to COM), never in series: in series, one open speaker silences the rest and the taps no longer mean anything. The amplifier must cover the sum of the taps; common practice keeps the sum at or under 80% of its rating. A 25 V line works the same way with the same tap labels. Bogen: "Do not ground speaker lines." Sources: Bogen, Series/Parallel Speaker Wiring (connectivity drawing, 2012); Bogen S86/S810 specification sheet 54-7777-06R2 (T725 taps); Bogen M-Class Connectivity drawing ("Do not ground speaker lines!"); Bogen Wire Loss Chart.

### Analog ceiling speaker: Bogen S86T725PG8WBR (S1)

**What it is.** 8 in cone (6 oz magnet) on a 13 in steel grille, 3-1/4 in deep, with the T725 transformer; the BR model adds a rear screw terminal strip for the taps (VR / VK add a volume control). 95 dB at 1 W / 4 ft.

| Terminal (as Plot names it) | Carries |
|---|---|
| COM | line common (P1 Black) |
| 1/8 W, 1/4 W, 1/2 W, 1 W, 2 W, 4 W | line hot, on the one tap the plan calls for (P1 Red) |

The words printed on the BR strip were not found; terminals are named by function (as A5's REX sensor). **Mounting:** Bogen RE84 recessed enclosure (back can), 12-1/4 in dia x 4-1/2 in deep, with a mounting ring and foam liner; Bogen TB8 tile bridge, 22-3/4 x 3/4 x 14-1/2 in, carries speaker, grille and can onto the ceiling grid in 2 x 2 and 2 x 4 tile. In a hard lid the RE84 sits on support rails across the framing (by others). Both hang from the structure on their own support wire (by others).

Sources: Bogen S810 specification sheet 54-7777-08A (https://www.fullcompass.com/common/files/19452-S810Specifications.pdf); Bogen S86/S810 sheet (https://cdn.shopify.com/s/files/1/2470/6910/files/WBS8T725.pdf); RE84 (https://www.123securityproducts.com/re84.html, Rexel listing); TB8 data sheet (https://www.ipphone-warehouse.com/content/pdf/bogen/Bogen-TB8-Datasheet.pdf).

### Wall baffle speaker: Bogen WBS8T725BR (S2)

S86 speaker and T725 transformer in a wall baffle angled 13.5 degrees down: 9-1/2 W x 9-1/2 H x 5-1/4 D (top), 3-1/4 D (bottom). BR = terminal strip, same taps as S1. Because it is 5-1/4 in deep, ADA 307.2 puts its bottom at or above 80 in in a path of travel; S2 uses 90 in to centre (bottom 85-1/4 in), close to Elyon's 7'-6" terrace speakers. Bogen: aim baffles in a hall the same way, about one every 20 ft. Sources: Bogen WBS8 / WBS810 spec sheet (https://www.bogen.com/sites/default/files/2021-01/wbs8_810_specsheet.pdf); `bogen.md`; `ada-and-heights.md`.

### Horn: Bogen SPT15A (S3)

Reentrant horn, 15 W continuous, 9 in dia x 9-1/4 in deep, weatherproof all-metal, indoor or outdoor. A seven-position rotary selector sets the tap: 70 V at 15, 7.5, 3.8, 1.8, 0.9 W; 25 V at 15, 7.5, 1.8, 0.94, 0.46 W (settings Bogen marks with an asterisk must not be used). Screw terminals for the line (Plot names them + and −). Mounts to a 4 in square electrical box with the Bogen HSES10 strap, to an I-beam with the BC1 clamp; the TCSPT1 terminal cover takes a conduit fitting outdoors. Sources: Bogen SPT15A data sheet 54-7612-05D (https://ipphone-warehouse.com/content/pdf/bogen/Bogen-SPT15A-Datasheet.pdf); Bogen Horn Speaker Mounting Strap and SPT15A tap-setting drawings (connectivity drawings).

### Siren (S4)

A 24 VDC electronic siren (placeholder product, by others): two terminals, + and −, on 18/2 (P3). The paging system switches it with a dry relay contact at the head-end: Bogen's UTI1 AUX contact and the Nyquist speaker relay are each rated 2 A at 30 VDC (the Nyquist relay is for 12 / 24 V circuits only). The supply's + goes to the relay common, the normally open contact to the siren's +. Sources: Bogen UTI1 manual (https://www.bogen.com/sites/default/files/2021-01/uti1_manual.pdf, specifications: contact closure 2 A at 30 VDC); `bogen.md` (Nyquist relay).

### Strobe: Algo 8128 (S5, S6)

SIP strobe, 4.8 x 4.8 x 3 in, PoE 802.3af Class 0 (15.4 W budget at the switch), one RJ45; plastic bracket for single or double gang boxes, wall or ceiling. Relay input and output exist but S5 and S6 do not use them. **Height:** NFPA 72 puts a wall strobe's lens 80–96 in AFF; Plot keeps the strobe's centre in that band (`codeBand`) and refuses an override outside it. It is a paging alert, not a listed fire alarm appliance. Sources: Algo 8128 product sheet (https://www.algosolutions.com/resources/product-sheets/8128); `ada-and-heights.md` (NFPA 72).

### IP horn: Algo 8186 (S6)

SIP horn, 116 dB, 11 x 6.6 x 10.5 in, PoE 802.3af Class 0, one RJ45, mounts on a wall, ceiling or double gang box, IP65. 10-1/2 in deep, so its bottom stays at or above 80 in (ADA 307.2). On S6 it sits over the 8128 on one centre line (strobe lens 84 in, horn bottom 94-3/4 in). Source: Algo 8186 product sheet (https://www.algosolutions.com/resources/product-sheets/8186).

### IP speakers: Bogen Nyquist NQ-S1810CT-G3 and NQ-S1810WT-G3 (S7, S8)

Each Nyquist speaker is a PoE 802.3af Class 3 device with its own 10 W amplifier: one CAT6, no 70 V line, no tap. Ceiling model: 13 in grille, 3-1/4 in deep, RE84 back can with TB8 (tile) or MR8 ring. Wall baffle: 9.2 W x 10 H x 5.2 D in, on a gang box. Terminals besides the RJ45: Form C relay (`NC`, `Common`, `NO`, `G`; 2 A at 30 VDC) and a pluggable CAN block (`CAN_H`, `CAN_L`, `5V`, ground) for call switches. Source: `bogen.md` (NQ-S1810CT-T1 data sheet, NQ-S1810WT-G3 install guide).

### Call switch: Bogen NQ-E7020 (S8)

Digital call switch on a single gang box (decora plate), 1.54 x 4.2 x 1.15 in, powered by the speaker's CAN bus (5 VDC, 15 mA). Back screw terminals as printed: **GND, CL, CH, 5V**, wired to the speaker's ground, CAN_L, CAN_H, 5V. CAN_H and CAN_L on one twisted pair of Cat5 (24 AWG solid copper, never copper-clad aluminum); 5V and ground on any pair. **End of line:** the last switch on the bus has its termination switch ON (no resistor to fit). Operable part: 48 in AFF max to the top (ADA 308); S8 uses 44 in to centre. Sources: NQ-E7020 spec sheet and application manual (links in `bogen.md`).

### Volume attenuator: Bogen AT35A (S9)

A wall volume control for a group of 25 V / 70 V speakers: 35 W max load (AT10A: 10 W), ten levels in 3 dB steps (6 dB at the two lowest) plus off, dual gang. Wired as Bogen's Speaker Line Attenuator drawing: **Red** lead to the line's 70 V, **Black** to COM, **Green** out to the speakers' taps; the speakers' COM stays on the line COM, and the speakers after it stay in parallel. Where pages must override the volume setting, Bogen's override version adds a relay driven by the paging interface (PCMZPM, UTI1 AUX contact, UTI312). Sources: Bogen AT35A / AT10A product page (https://www.bogen.com/product/specialty-electronics/attenuators-at35a-at10aatp35-atp10); Bogen Speaker Line Attenuator and Speaker Line Attenuator with Override drawings.

### Head-end: Bogen MVP130BG and TPU60B (S10)

**MVP130BG** SIP paging interface: one RJ45 (10/100) to the LAN, an FXS/FXO port (RJ11) to Bogen paging equipment, powered by its supplied 24 VDC supply (200 mA min). Registers to the phone system as an extension; pages on ring or DTMF. Size not published on the pages read (Plot draws 6 x 1.5 x 4 in, approximate). **TPU60B** telephone paging amplifier, 60 W, 14-3/16 W x 8-3/8 H x 3-5/8 D in, wall mount (RPK82 rack kit optional); outputs 16 Ω, 25 V, 25 V CT, 70 V. Bogen's drawing "Typical Amplifier Wiring from MVP130BG" runs the MVP130BG's FXS/FXO cord to the amplifier's **TEL** screw terminals; the zone leaves on **70 V** and **COM**. The amplifier plugs into a 120 VAC receptacle by its cord. Zone budget: 80% of 60 W = 48 W of taps. Sources: Bogen MVP130BG listing (ADI) and MVP130BG connectivity drawings; TPU60B listing (https://www.fullcompass.com/prod/022970-bogen-tpu60b-telephone-paging-amplifier-60w-with-alc).

### Bogen art Plot uses

`scripts/typical-gen/extract-bogen.py` lifts line work only (PyMuPDF `get_drawings()`, item by item inside a clip, no raster, no text) into `symbols/bogen-symbols.ts`: the 8 in cone speaker side view (24 V Self-Amplified System sheet; section and wiring sizes), the T725 transformer coils (Speaker with Recessed Volume Control sheet) and the attenuator knob with its detents (Speaker Line Attenuator sheet). Isaiah approved manufacturer drawings in EDC's internal shop drawings.

## Where Plot uses this page

| Generator | Labels taken from here |
|---|---|
| `presets/door-a1.ts` `CARD_READER_OSDP` | RS-485 A, RS-485 B, +12 VDC, GND |
| `presets/door-a1.ts` `CARD_READER_WIEGAND` | HID Signo terminals 1–10, Wiegand colours |
| `presets/door-a1.ts` door contact, lock | form C contacts, lead colours (SE-011), lock power Red/Black |
| `presets/door-strike.ts` | strike pigtails; REX sensor by function |
| `presets/camera-n1.ts` | P3265-LV, TP3202, Cat6, outlet, patch cord |
| `presets/av-speakers.ts` S1–S3 | T725 taps (COM, 1/8–4 W), SPT15A + / −, RE84, TB8, HSES10, TCSPT1 |
| `presets/av-alerts.ts` S4–S6 | siren + / −, Algo 8128 / 8186 RJ45, NFPA 72 lens band |
| `presets/av-ip.ts` S7–S8 | Nyquist RJ45, CAN_H / CAN_L / 5V / GND, NQ-E7020 GND / CL / CH / 5V |
| `presets/av-head.ts` S9–S10 | AT35A Red / Black / Green leads, MVP130BG FXS/FXO, TPU60B TEL / 70 V / COM |
