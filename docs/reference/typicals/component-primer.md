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

## Where Plot uses this page

| Generator | Labels taken from here |
|---|---|
| `presets/door-a1.ts` `CARD_READER_OSDP` | RS-485 A, RS-485 B, +12 VDC, GND |
| `presets/door-a1.ts` `CARD_READER_WIEGAND` | HID Signo terminals 1–10, Wiegand colours |
| `presets/door-a1.ts` door contact, lock | form C contacts, lead colours (SE-011), lock power Red/Black |
| `presets/door-strike.ts` | strike pigtails; REX sensor by function |
| `presets/camera-n1.ts` | P3265-LV, TP3202, Cat6, outlet, patch cord |
