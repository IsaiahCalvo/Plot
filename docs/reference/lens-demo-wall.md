# LENS deep study: cabinets, buttons, strobes, power, wiring

> Copied into the repo 2026-10-02 from the research scratchpad, scrubbed of customer names, people outside EDC, prices and IP addresses. Photo and crop paths (`lens/...`) name the research folder, which is not in the repo. Plot's built defaults: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

Second, deeper pass over EDC's LENS demo wall: 63 full-resolution photos (5712×4284), one 3-second video (48.mov, 4 frames at 1 fps, it only pans the access-control cabinet), and EDC's LENS brochures, package sheet, case studies and the LENS patent. It replaces the parts and wiring sections of `docs/reference/lens-cabinet.md`.

Every connection below carries one tag:

- **[seen]**: visible in a photo (photo number given).
- **[manual]**: inferred from the part's manual or datasheet, not visible.
- **[alt]**: a valid other way to wire it, per the manual. Not what this wall does (or not provable).

Captioned crops are in `lens/crops/annotated/` (no IP labels). Raw crops are in `lens/crops/`.

## 0. Corrections to the first pass

1. **The 66 block is not one label per pair.** It is a 50-pair split block. Pairs 1 to 25 are the left column, pairs 26 to 50 the right column. Each label box names two different pairs: the "<" line is left pair N, the ">" line is right pair N+25. Left = cabinet side (boards), right = field side (buttons, strobes). So "Drac GR LED / Strobes A" does **not** mean Drac is on strobe circuit A. They just share a label box. (26, 12)
2. **The dialer is a Viking K-202-DVA** (Two Input Voice Dialer / Announcer), board 262336 Rev A, firmware chip "K202P 1.0". Not "K-202-DVR". The yellow "261113" is a serial sticker. (06, 05)
3. **DNA-510 board is 260842 Rev C**, chip "DNA-510 V1.1.24". (06)
4. **Access cabinet power distribution is a PDS8, not a PDS8CB.** The PDS8 box is ticked in red. (16)
5. **LENS Exp-2 is photos 27 and 49**: a grey Altronix BC400 box with an **AL1012ULXB + ACM8** (the door carries the eFlowNA8 sheet). Not a stock eFlow102NB board. Its door LEDs: AC/BATT ALARM (lit red in 24) and Power. (24, 27, 49, 14)
6. **The ControlByWeb X-410 in the LENS IP cabinet is not wired.** Its plug is empty, its Ethernet port is empty, its Power LED is off. It is a spare or a demo of the "up to 6 I/O devices" idea. (05)
7. **The AtlasIED modules are 1522LR built by ControlByWeb** (same housing as the X-410). Their inputs are optically isolated and need 4 to 26 V DC, so a dry button needs a wetting voltage. That is what the Vout terminal is for. [manual]
8. **Two door notes on LENS IP, not one.** Outside: "Attention: power cycling all equipment requires 8 minutes and 30 seconds; the Fusion server alone about 6 minutes." Inside: a handwritten "Ideas LENS-IP" checklist (see §3.2). (01, 37)
9. **The wired lockdown button is an STI Stopper Station** (blue, "LOCK DOWN", red octagon PUSH, lift cover), wired with two 22/2 cables tagged "Button" and "LED". (50)
10. **The LENS IP lockdown buttons are network devices.** Each cover has an IP label and a black Cat cable; labels read "Main Office button" and "Gym button". (01, 45)
11. **The 4-wire LED strobe** has red, black, yellow and grey leads (power plus pattern/sync). (08)
12. **Button box enclosures are two sizes**: Saginaw SCE-8N604LP (8×6×4) and SCE-10N804LP (10×8×4), both NEMA 1. (15, 28)
13. **The LENS-2 board carries an STI module** at W1, silkscreen "MODEL LT-1", "PCB-LT-1-R04", with relay N.O./N.C. and time-setting jumpers. (60)
14. **"Mitel Trig1 / Trig2" are the patent's two ring-detect lines.** EDC's patent US 9,553,992 B1 (assigned to Eastern DataComm) triggers only when two PBX extensions ring at the same time. That matches the J2 "ONE/TWO calls" jumper on the LENS-2 board. [manual: patent]
15. **The 10 W and 40 W solar panel strips** belong to the LENS III wireless option ("solar powered battery backup for receivers" in the package sheet). On the bench they are fed from a DC barrel plug. (10)
16. **Algo adapters identified** from their panels: Algo 8301 Paging Adapter & Scheduler (SIP/MCAST/INPUT/OUTPUT LEDs, AUX IN/OUT) and Algo 8373 Zone Paging Adapter (LINE OUT, RELAY OUT, RELAY/SW INPUT, CH1 to CH3, AMP IN). (35, 61)
17. **The "Gateway EDC" box** is a Schlage ENGAGE gateway (white, antenna, blue LED). [guess from shape] (56)

## 1. Parts list

"Unreadable" = no label in any photo. "Guess" = from shape or job, not a label.

### 1.1 LENS-2 cabinet (black, "LENS by Eastern DataComm, powered by Altronix", gooseneck mic on top) — photos 06, 12, 26, 41, 60

| # | Part | Exact model / marking | Notes | Photo |
|---|---|---|---|---|
| 1 | Back plate | Altronix TED1 "Eastern Datacomm Enclosure Sub-Assemblies" | UL subassembly label | 26 |
| 2 | Power supply/charger | Altronix AL1012ULXB (12 V DC, 10 A) | DC out used; AC-fail, BAT-fail relays and BAT terminals empty | 26 |
| 3 | Announcer board | Viking DNA-510, board 260842 Rev C, fw V1.1.24 | 13.8 V AC adapter via barrel (black cord) [manual] | 06 |
| 4 | Dialer board | Viking K-202-DVA, board 262336 Rev A | 12 V DC barrel J3, RJ11 "TELCO" J2 (empty on bench) | 06, 60 |
| 5 | Logic board | EDC LENS-2 Rev 3 | P1 50-pin Amphenol (25-pair) to the 66 block | 26, 60 |
| 5a | – daughter cards | LDB1, LDB2 | Lockdown-button input cards, each with a relay and a 2-pos power plug | 60 |
| 5b | – daughter cards | TDR1, TDR2 (pin cards marked "4925") | Time delay relay cards; TDR4 header also on board | 60 |
| 5c | – module at W1 | STI "LT-1" (PCB-LT-1-R04) — tentative read | Timer/latch relay, N.O./N.C., time-setting jumpers | 60 |
| 5d | – on-board | PB1 STROBES ON, PB2 RESET, PB3 LED RESET (red cap), TB1 POWER (+12 V, GND), LED2 POWER ON | | 60 |
| 5e | – jumpers | J1 LEDs ON/OFF, J2 Calls ONE/TWO, J3 PBX DIS/ENA | | 60 |
| 6 | Punch block | 66-type, 50 pair, split (1–25 left, 26–50 right), printed label strip | Model unreadable | 12, 26 |
| 7 | Fuse block | 6-way DIN blade fuse block, green, same family as CZH-LABS; label "B A SPARES MP" | 3 tan (5 A by colour), 3 violet (3 A by colour). Input V+/V- 4-pos | 26, 60 |
| 8 | Desk mic | Gooseneck, model unreadable | Live page into the DNA-510? (guess) | 41 |

### 1.2 LENS Exp-2 (grey box under the LENS-2 cabinet, joined by conduit) — photos 14, 24, 27, 29, 49

| # | Part | Exact model | Notes | Photo |
|---|---|---|---|---|
| 1 | Enclosure | Altronix BC400 (grey) | Door: "LENS Exp-2", Power LED, AC/BATT ALARM LED; EDC ENS plate | 24, 49 |
| 2 | Power supply/charger | Altronix AL1012ULXB (12 V, 10 A) | AC-fail relay wired (black lead); red/black to door LEDs | 27 |
| 3 | Access power controller | Altronix ACM8 (8 outputs, 2.5 A each, 10 A main fuse) | "Control" input wired; only Output 7 wired | 27 |
| 4 | Door sheet | Altronix eFlowNA8 series | Kit family; nearest catalog kit is eFlow102NA8 (12 V, 9.3 A) | 14 |
| 5 | Outside barrier strip | 8-pos double row, model unreadable | Field strobe circuits (guess) | 24, 49 |
| 6 | Battery | none seen | AC/BATT ALARM lit is consistent with no battery | 24 |

### 1.3 LENS IP cabinet (black, "LENS by Eastern DataComm", Altronix-built) — photos 01, 05, 37

| # | Part | Exact model | Notes | Photo |
|---|---|---|---|---|
| 1 | Back plate | Altronix TED1 (EDC sub-assembly) | | 05 |
| 2 | Power supply/charger | Altronix AL400ULXB2 (board also printed AL300ULXB2; AL400 box ticked) | DIP set "On = 12 V". RL2 AC-fail and RL3 BAT-fail relays wired. 15 A battery fuse, 5 A mains fuse | 05 |
| 3 | Fuse block | CZH-LABS D-1384 Ver 1.0, 6-way DIN, LED per fuse | All 6 outputs (V1–V6) wired; violet fuses (3 A by colour) | 05 |
| 4 | Notification server | Singlewire InformaCast Fusion Server (appliance) | 12 V barrel from the fuse block; Ethernet; carries a SIP extension label | 05 |
| 5 | I/O module | AtlasIED 1522LR Logic/Relay Module, tag "AC Power and Battery" | Likely the InformaCast variant IP-1522LR (guess); PoE + 9–28 V DC | 05 |
| 6 | I/O module | AtlasIED 1522LR, tag "Reset and Strobes" | same | 05 |
| 7 | I/O module | ControlByWeb X-410 | **Not wired, not powered** | 05 |
| 8 | Dialer | Viking K-202-DVA (same board as LENS-2) | Backup police call | 05 |
| 9 | Battery | 12 V sealed lead-acid; note says 9 Ah, "8 hr plus". Brand unreadable | Fast-on leads to AL400 BAT | 05, 37 |
| 10 | DIN rail + grommets | | Field cables leave through a yellow grommet; blue wire nut on a strobe splice | 05 |

### 1.4 Network and power outside the cabinets

| Part | Model | Notes | Photo |
|---|---|---|---|
| PoE switch | Netgear 8-port (model label unreadable), adapter ADS-130DK-48-1 (54 V, 2.4 A) | Network for buttons, 8180, Fusion, 1522LRs | 01, 43, 59 |
| UPS | APC Back-UPS Pro 1500 S | Under the wall | 02, 55 |

### 1.5 Field devices

| Part | Model | Notes | Photo |
|---|---|---|---|
| Lockdown button, LENS IP | Network panic button (black square plate, lit red mushroom) under an STI Universal Stopper cover printed "LOCKDOWN / LIFT HERE". Button model unreadable; CyberData-style SIP/PoE emergency button (guess) | 2 on the wall: "Main Office", "Gym". Black Cat cable | 01, 38, 45 |
| Lockdown button, wired | STI Stopper Station, blue (SS24xx family), "LOCK DOWN", red octagon "PUSH". Suffix unreadable | Leads tagged "Button" and "LED" | 50 |
| ENS button box, 4 buttons | Saginaw SCE-10N804LP (guess for this one) with cream sub-plate; 4 flush momentary push buttons (chrome 2-ear bezel, black cap; Edwards 1776-style, guess) | EVACUATE BUILDING, SHELTER IN PLACE, STROBES ON, RESET; nylon terminal strip inside | 44 |
| ENS button box, 2 buttons | Saginaw SCE-8N604LP (guess for this one) | STROBES ON, RESET | 33, 46 |
| ENS box door | Blue plate "Emergency Notification System, Eastern DataComm", quarter-turn latch | | 07, 38, 40, 50 |
| LED strobe | Clear-lens surface LED light bar, 4 leads (red, black, yellow, grey). Model unreadable | Taped over on the bench | 08 |
| Red beacon | Rotating/LED red beacon, model unreadable | On top of the access cabinet | 01, 25 |
| IP speaker | Algo 8180IC | Leads: Audio (line out), Relay (dry), Speaker (aux) | 01, 21 |
| Paging adapter | Algo 8301 | | 13, 35, 61 |
| Zone paging adapter | Algo 8373 | | 13, 35, 61 |
| Solar panel feed points | Barrier strips "10 W SOLAR PANEL", "40 W SOLAR PANEL" | LENS III wireless receiver power | 10 |
| Wall/ceiling speakers | Bogen S86T725PG8WVR, MB8TSQVR/MB8TSLVR | 25/70 V | 09, 11, 51 |

### 1.6 Paging gear on the wall (context)

Bogen PCM2000 (PCM-TIM, PCM-CPU, PCM-ZPM), Bogen TPU-100B amps (2), Bogen VAR-1, a boxed Viking DNA-510, Bogen Nyquist NQ-E7030 (stack), NQ-P0100, NQ-E7010, Yealink-made Bogen SIP phones, Sapling clock. (18, 19, 23, 32, 34, 36, 39, 47, 52, 63, 64)

### 1.7 Access-control cabinet (i-PRO, powered by Altronix) — photos 03, 04, 16, 17, 22, 25, 31, 53, 54, 56, 57, video 48

| Part | Model | Notes |
|---|---|---|
| Power supply/charger | Altronix eFlow4NB (eFlow4NB box ticked) on TM1 plate | 12/24 V, 4 A; DC and BAT terminals both used |
| Power distribution | Altronix PDS8 (PDS8 ticked, not PDS8CB) | Dual input, 8 outputs, violet 3 A fuses, 10 A input fuse |
| Access power controller | Altronix ACM4 | 4 trigger inputs (IN/GND ×4), FACP interface, 4 outputs; output 2 LED lit |
| Door controller | Mercury MP1502 ("MP Series Intelligent Controller") | VIN from PDS8; RS-485 port 2 to PIM; reader 1 gray cable |
| Wireless lock hub | Schlage PIM400-485 | 12/24 V in; RS-485 (RDA−, TDA−, RDB+, TDB+, GND), 2/4-wire jumper; 22/4 cable |
| Gateway | Schlage ENGAGE gateway (guess), tagged "Gateway EDC" | |
| Reader | HID multiCLASS SE keypad, "Reader 1" | |
| Door contact | Surface contact, "DPI-1" | |
| Exit button | "PUSH TO EXIT", green, "RTE-BT" (Alarm Controls style) | |
| Motion REX | "MOTION DETECTOR", model unreadable | |
| Buttons | Black flush buttons tagged LOCKDOWN and RESET (same style as ENS boxes) | |
| Beacon | Red beacon on top | |

## 2. Wire-by-wire trace

### 2.1 LENS-2 66 block: layout and the label strip (photos 12, 26)

How the block is built [seen]:

- Four clip columns. Left half = pairs 1–25 (number tabs on the far left). Right half = pairs 26–50 (tabs on the far right).
- **Inner-left clips** carry a 25-pair cable in standard colour order: pairs 16, 17, 18 show yellow-blue, yellow-orange, yellow-green stubs. So left pair N = 25-pair cable pair N = LENS-2 **P1** pair N. That cable runs from the bottom of the block to P1.
- **Outer-left clips**: red/black cabinet wires on pairs 1, 2, 3, 6, 8, 15, 22, 23, 24 (power supply, Viking boards, board power).
- **Inner-right clips**: a red/black pair stub on every row 26–50.
- **Outer-right clips**: field side. A red/black loop on pair 34.
- Each printed label box covers one row of both halves: top line "< …" = left pair N, bottom line "… >" = right pair N+25.

Label transcription (exact text) and reading:

| Left pair | Left label (cabinet/P1 side) | Right pair | Right label (field side) | What it most likely is |
|---|---|---|---|---|
| 1 | LENS Power | 26 | LD Button | L: 12 V into the LENS-2 board (red/black from AL1012ULXB DC out [seen]). R: lockdown station 1, push-button contact |
| 2 | Strobes On | 27 | LD Power | L: board input from a Strobes On button. R: lockdown station 1, LED supply |
| 3 | Reset | 28 | LD Button | L: board input from a Reset button. R: lockdown station 2, push-button contact |
| 4 | Strbs A Sw | 29 | LD Power | L: board output, switched 12 V to strobe circuit A. R: lockdown station 2, LED supply |
| 5 | Strbs B Sw | 30 | Strobes On | L: switched 12 V to strobe circuit B. R: Strobes On button box 1 |
| 6 | 202 Trigger | 31 | Strobes On | L: dry contact to K-202-DVA **IN1** (red/black seen). R: Strobes On button box 2 |
| 7 | TDR 2a2b NC | 32 | Reset | L: timer relay pole 2 NC contacts (reset/break path). R: Reset button box 1 |
| 8 | 510 Trigger | 33 | Reset | L: dry contact to DNA-510 **TRIG IN** 6–7 (red/black seen). R: Reset button box 2 |
| 9 | To Mitel NO | 34 | Reset (202) | L: dry NO contact to the PBX (a contact-closure input on the Mitel side). R: reset pair to K-202-DVA **RES** (red/black loop seen) |
| 10 | Mitel Trig1 | 35 | 510 Audio | L: PBX analog extension 1 (ring-detect line 1). R: DNA-510 audio out to paging |
| 11 | Mitel Trig2 | 36 | 510 Relay | L: PBX analog extension 2 (ring-detect line 2). R: DNA-510 page-trigger relay (NO/COM) to paging |
| 12 | TDR 3a NO | 37 | Strobes A | Timer relay pole 3, side a, NO |
| 13 | TDR 3a3b NC | 38 | Strobes A | Pole 3 shared NC |
| 14 | TDR 3b NO | 39 | Strobes A | Pole 3, side b, NO |
| 15 | LD Button | 40 | Strobes A | L: lockdown button contact as it reaches the board (red/black seen) |
| 16 | Drac GR LED | 41 | Strobes A | L: green "normal" lamp of a remote indicator/reset station |
| 17 | Drac Red LED | 42 | Strobes A | L: red "triggered" lamp of the same station |
| 18 | Drac Reset | 43 | Strobes A | L: reset key/button of the same station |
| 19–21 | (blank) | 44–46 | Strobes B | spare left pairs |
| 22 | Pwr 202 | 47 | Strobes B | L: 12 V to K-202-DVA (red/black seen) |
| 23 | Pwr LENS | 48 | Strobes B | L: 12 V to LENS-2 TB1 (red/black seen) |
| 24 | Pwr LD But | 49 | Strobes B | L: 12 V for lockdown-button LEDs (red/black seen) |
| 25 | Power Feed | 50 | Strobes B | L: 12 V feed in |

Notes:

- Right pairs 37–43 (7 positions) are all "Strobes A", 44–50 (7) all "Strobes B". That is one home-run pair per strobe, up to **7 strobes per circuit, 14 total** on this block. The inner-right red/black stubs on every row look like bridge jumpers that parallel the 7 pairs of each circuit [guess].
- The board's LED legend next to LDB1 reads "GREEN: NORMAL S… / RED: ALL TRIGGERED". The "Drac" pairs match that: green lamp = normal, red lamp = triggered, plus a reset. **"Drac" is most likely the name of a site, room or remote station** that got a lit status/reset station, not a product. Nothing in the photos or brochures names it.
- **TDR contacts**: "2a2b NC" is a break contact used in the reset/latch loop. "3a NO / 3a3b NC / 3b NO" is a changeover set on strobe circuit A: with one side, strobes A run steady; with the NC path, they flash or hand over to B. This reading is a guess; only the LENS-2 schematic can settle it.

### 2.2 LENS-2 cabinet power (26, 60, 06)

| From | To | Wire | Tag |
|---|---|---|---|
| 120 V AC cord (black/white/green) | AL1012ULXB L/G/N plug | 3-wire cord | [seen] |
| AL1012ULXB DC + / − (spade crimps) | 66 block pair 1 "LENS Power" and a butt-spliced pigtail | red/black | [seen] |
| 66 block pairs 22–25 (Pwr 202, Pwr LENS, Pwr LD But, Power Feed) | K-202-DVA barrel, LENS-2 TB1, LD LEDs | red/black | [seen] at block; destinations [manual/guess] |
| LENS-2 TB1 (+12 V, GND) | LDB1, LDB2 card power plugs | red/black short leads | [seen] (60) |
| 6-way fuse block input V+/V− | AL1012ULXB DC (guess) | red + white jacketed 22/2 ("…0268 METERS" print) | [seen] input; source [guess] |
| Fuse 1 "B" | strobe circuit B | red/black | [seen] one output wired; destination by label |
| Fuse 2 "A" | strobe circuit A | – | by label |
| Fuses 3–4 "SPARES" | – | – | by label |
| Fuses 5–6 "MP" | unknown load ("MP" may be mic preamp or main panel) | – | Open question |
| DNA-510 power | 13.8 V AC adapter, 1.25 A (barrel) | black cord | [manual] (black barrel cord seen) |
| AL1012ULXB AC-fail / BAT-fail relays | not wired | – | [seen] |
| AL1012ULXB BAT + / − | not wired (no battery in cabinet) | – | [seen] |

[alt] The AL1012ULXB fail relays (form C, NC/C/NO) can drive the LENS-2 board or a K-202-DVA input so a power loss dials out. The LENS IP cabinet does exactly this with its I/O modules.

### 2.3 Viking boards (same in both cabinets) (05, 06, 60)

**DNA-510 terminal strip, 11 positions** (silkscreen "REC | AUD OUT 2 | LINE IN | TRIG IN | N.O. COM N.C. | GND"; manual numbering):

| Pos | Function (manual) | Wired on LENS-2? | Goes to |
|---|---|---|---|
| 1–2 | Optional message record input | no | – |
| 2–3 | Audio Loop Out 2 (600 Ω line level, same as RCA "Audio Out 1") | yes, red/black [seen] | 66 block right 35 "510 Audio" → paging amp/head-end aux or page input [manual] |
| 4–5 | Phone line input (dedicated line, PBX analog station, or unused trunk port) | no (bench) | [manual] PBX analog port or trunk port |
| 6–7 | Trigger input, dry, programmable NO/NC, momentary or held | yes, red/black [seen] | 66 block left 8 "510 Trigger" ← LENS-2 relay |
| 8 | − / N.O. relay | yes [seen] | 66 block right 36 "510 Relay" |
| 9 | +12 V / COM relay | yes [seen] | same pair |
| 10 | N.C. relay | no | – |
| 11 | Earth ground (optional) | no | – |
| RCA in / RCA out 1 | Audio loop in (BGM pass-through) / audio out | not used | [alt] use RCA out instead of 2–3 |
| Barrel | 13.8 V AC 1.25 A adapter | yes [seen cord] | |

JP5 picks the page-trigger output: dry relay (1 A 30 V DC) or 12 V DC (20 mA) [manual]. The relay closes a paging system's page/priority input (on the wall: Bogen PCM-CPU "EM/SC" or TIM) while the message plays [manual + guess].

**K-202-DVA J1, 6 positions** (silkscreen "IN1 GND IN2 GND RES EARTH") plus J2 RJ11 "TELCO" and J3 12 V DC barrel:

| Terminal | Function (manual) | LENS-2 | LENS IP |
|---|---|---|---|
| IN1 / GND | Input 1, dry contact, NO or NC programmable; dials up to 7 numbers, plays its own 1-minute message | red/black → 66 block left 6 "202 Trigger" [seen] | red/black pair [seen]; source = a 1522LR relay [guess] |
| IN2 / GND | Input 2 (second event: own numbers, own message) | not wired | not wired |
| RES / GND | Reset: stops the dial sequence | red/black → 66 block right 34 "Reset (202)" [seen] | a pair is wired near RES [seen, position unsure] |
| EARTH | Surge ground | no | no |
| J2 TELCO | POTS line or PBX analog port | empty on bench | empty on bench |
| J3 | 12 V DC, 500 mA | 66 block "Pwr 202" | D-1384 output (black barrel cord) [guess] |

[alt] IN2 could carry a second event (for example Evacuate) with its own message and call list.

### 2.4 LENS Exp-2 (27, 49)

| From | To | Wire | Tag |
|---|---|---|---|
| 120 V AC cord | AL1012ULXB L/G/N | 3-wire | [seen] |
| AL1012ULXB DC + / − | ACM8 main power input (under the cover plate) | red/brown leads | [seen] leads, [manual] destination |
| AL1012ULXB AC-FAIL relay | door AC/BATT ALARM LED (with red/black to the door) | black lead + red/black pair | [seen] |
| ACM8 "Control" + / − | LENS-2 cabinet (through the conduit), red/black | red/black | [seen] at ACM8; source [guess]: LENS-2 "Strbs A Sw" or "Strbs B Sw" |
| ACM8 Output 7 | down to the outside barrier strip / field | red/black | [seen] |
| ACM8 Outputs 1–6, 8 | unused | – | [seen] |

ACM8 facts [manual]: 8 trigger-follow outputs, each fuse-protected (2.5 A), selectable fail-safe (power on until triggered) or fail-secure (power on when triggered), or dry form C. The trigger is a dry NO/NC contact, an open collector sink, or a wet 5–24 V DC input. One trigger drives all 8 outputs. DIP switches add the fire-alarm-disconnect per output.

What Exp-2 is for: more strobe power and more fused strobe circuits than the LENS-2 fuse block can give (10 A at 12 V, 8 fused outputs, one trigger) [inferred].

### 2.5 LENS IP cabinet (05)

**Power**

| From | To | Wire | Tag |
|---|---|---|---|
| 120 V AC cord (black/white/green) | AL400ULXB2 L/G/N | 3-wire | [seen] |
| AL400ULXB2 DC + / − | D-1384 input V+ / V− | red/black in white jacket | [seen] |
| AL400ULXB2 BAT + / − | 12 V 9 Ah battery (fast-on) | red/black | [seen] |
| D-1384 V1…V6 (each + / −) | Fusion server barrel, K-202-DVA barrel, 1522LR #1 Vin, 1522LR #2 Vin, strobe circuit(s) | red/black pairs (one black/white zip cord) | [seen] six outputs used; per-output destination [inferred] |
| PoE switch | 1522LR #1, 1522LR #2, Fusion (Ethernet), buttons, Algo 8180 | Cat cable | [seen] |

The 1522LRs take PoE **and** 9–28 V DC [manual]; the cabinet feeds both, so the modules stay up on battery when the PoE switch loses power [inferred].

**AL400ULXB2 supervision relays** [seen + manual]: RL2 (NC C NO) and RL3 "Bat Fail" (NC C NO) are form C dry contacts. Wires are landed on RL2 (green and red visible at NC and C). A Belden 6500UE (22 AWG 2-conductor plenum) runs along the board.

**AtlasIED 1522LR terminal order** (14-pos 3.81 mm plug, top to bottom) [seen silkscreen]: Vin+, Vin−, Vout, Gnd, In1+, In1−, In2+, In2−, 1C, 1NC, 1NO, 2C, 2NC, 2NO. Inputs are optically isolated, 4–26 V DC; relays are form C, 3 A at 24 V DC [manual].

1522LR #1 "AC Power and Battery":

| Terminal | Wire seen | Reading | Tag |
|---|---|---|---|
| Vin+ / Vin− | red / black from the top (fuse block) | 12 V | [seen] |
| Vout | red jumper | wetting voltage out to the Altronix relay commons | [seen] wire, [manual] use |
| Gnd | black jumper | to In1− and In2− | [seen] black jumpers |
| In1+ | red from the AL400 relay cable | AC-fail contact (RL2) | [inferred] |
| In2+ | red/black from the same cable | Battery-fail contact (RL3) | [inferred] |
| 2C / 2NC / 2NO | white cable with a purple mark, red/black | relay 2 out; most likely K-202-DVA IN1 (backup police call) | [seen] wire, [guess] destination |

1522LR #2 "Reset and Strobes":

| Terminal | Wire seen | Reading | Tag |
|---|---|---|---|
| Vin+ / Vin− | red / black | 12 V | [seen] |
| Vout, Gnd, In1+, In1−, In2+, In2− | a 22/4 (red, white, black, green, jacket number-marked) plus black jumpers from Gnd to In1− and In2− | 2-button box: red = Vout to both button commons, white = Strobes On → In1+, green = Reset → In2+, black = spare or LED return | [seen] wires, [inferred] colour-by-function |
| 1C / 1NO | red/black in a white jacket + red jumper | relay 1 switches fused 12 V to strobe circuit A | [seen] wires, [inferred] function |
| 2C / 2NO | two red singles to a blue wire nut at the grommet | relay 2 switches 12 V to strobe circuit B (or the same circuit) | [seen] wires, [inferred] function |

ControlByWeb X-410 [seen order]: Vin+, Gnd, Rly1, Rly2, Rly3, Rly4, Com, In1+, In2+, In3+, In4+, Gnd, Data (1-Wire), 5Vo. Nothing landed. [alt] It adds 4 relays (shared Com) and 4 inputs, enough for Evacuate and Shelter in Place buttons plus 2 more strobe zones or beacons.

The inside note "Ideas LENS-IP" (37), checked items:

- Power supply can power the Fusion server ✓, the Viking dialer ✓, up to 4 strobes (not checked).
- AC-fail circuit through I/O to raise an event on AC failure ✓; battery-fail likewise ✓.
- Local dialer calls police as an alternate to the InformaCast call ✓.
- Up to 6 I/O devices on DIN rail, giving 8 form C outputs and 8 inputs ✓ (4 × 1522LR = 8 + 8).
- 9 Ah battery for lengthy backup, "8 hr plus" ✓.
- External PoE switch ✓.

### 2.6 Field device wiring (01, 08, 10, 21, 44, 50)

| Device | Terminals / leads | Cable seen | Lands on | Tag |
|---|---|---|---|---|
| STI Stopper Station (wired LD) | switch contact pair; LED pair | 22/2 tagged "Button", 22/2 tagged "LED" | 8-pos barrier strip, positions 2–3 and 5–6 | [seen] |
| same, back to LENS-2 | button pair → 66 block right 26/28 "LD Button"; LED pair → 27/29 "LD Power" | 22/4 or 2 × 22/2 | | [inferred from labels] |
| LENS IP lockdown button | RJ45 PoE | black Cat cable | PoE switch | [seen] |
| ENS button box, 2-button | Strobes On (NO), Reset (NO), common | 22/4 | 1522LR #2 | [seen at 1522LR] |
| ENS button box, 4-button | Evacuate, Shelter, Strobes On, Reset (NO) + common | 22/6 (or 2 × 22/4) | X-410 / more 1522LR inputs, or LENS-2 board inputs | [inferred] |
| LED strobe | red +, black −, yellow and grey = flash pattern / sync | 18/2 to 22/2 home run (22/4 if pattern/sync is carried back) | 16-pos barrier strip | [seen leads], [guess] lead function |
| Algo 8180IC | "Audio" line out, "Relay" dry NO, "Speaker" aux speaker out | three 22/2 | 12-pos barrier strip | [seen] |
| Solar feeds | + / − | 22/2 or 18/2 | "10 W SOLAR PANEL", "40 W SOLAR PANEL" strips | [seen] |

[alt] Algo 8180IC relay output: fused 12 V → relay → strobe, so an InformaCast page can light a local strobe without a 1522LR.
[alt] STI Stopper Stations come with momentary or latching switches and with or without LED/horn; the LED needs 12–24 V DC [manual, family-level].

### 2.7 Access-control cabinet (16, 17, 22, 31, 53, video)

| From | To | Wire | Tag |
|---|---|---|---|
| eFlow4NB DC + / − | PDS8 IN1 (10 A input fuse) | red/black | [seen] |
| eFlow4NB BAT + / − | battery leads (fast-ons) | red/black | [seen] |
| PDS8 outputs (3 A fuses, jumper per output IN1/IN2/OFF) | MP1502 VIN/GND, PIM400-485 power, ACM4 power, reader | red/black pairs | [seen] wires, [manual] destinations |
| MP1502 RS-485 (TR+, TR−, GND) | PIM400-485 TDB+, TDA−, GND (2-wire mode) | 22/4 (white, green data; red, black power) | [seen] at PIM |
| MP1502 Reader 1 | HID multiCLASS SE keypad | grey 6-conductor | [seen] |
| MP1502 inputs | DPI-1 contact, RTE button / motion REX, LOCKDOWN and RESET buttons | 22/2 or 22/4 | [manual], buttons [guess] |
| MP1502 relay outputs | ACM4 trigger IN1–IN4 (IN/GND) | 22/2 | [manual] typical |
| ACM4 outputs (fused 3 A, 4 channels) | locks, the red beacon | 18/2 | [manual]; output 2 LED lit [seen] |
| ACM4 FACP interface | fire alarm release (jumpered on the bench) | – | [seen] jumper |

[alt] LENS → access lockdown handoff: a LENS relay (LENS-2 "To Mitel NO" style contact, or a 1522LR/X-410 relay) into an MP1502 input that runs a lockdown procedure, or straight into the ACM4 trigger. No wire between the LENS cabinets and the access cabinet is visible.

## 3. How LENS works, end to end

### 3.1 LENS-2 (hard-wired, phone-system based)

The LENS-2 board is the brain. It reads contacts in, latches, and closes contacts out. Every field wire reaches it through the 66 block and the 25-pair cable to P1.

**Lockdown (button)**

1. Someone lifts the Stopper cover and pushes. The station's switch closes the "LD Button" pair (right 26 or 28). [seen labels]
2. The matching LDB card on the LENS-2 board sees the closure and the board latches "triggered". The board's status lamps go from green (normal) to red (all triggered); the station LED lights through "LD Power"; a remote green/red "Drac" station follows. [labels + legend; logic inferred]
3. "510 Trigger" closes → the DNA-510 starts the lockdown message (with an alert tone if programmed). Its own relay ("510 Relay") grabs the paging system's priority input and its audio ("510 Audio") goes to the paging amps, so every PA speaker plays the message. [manual]
4. "202 Trigger" closes → the K-202-DVA dials up to 7 numbers (police, 911 centre, administrators) on its phone line and plays the input-1 message (up to 1 minute, the location of the activation). [manual]
5. The board switches 12 V to strobe circuits A and B ("Strbs A Sw", "Strbs B Sw") through the timer relays; the fuse block's A and B fuses protect them. Exp-2's ACM8 follows its Control input and powers its own strobe outputs. [labels + Exp-2 wiring; logic inferred]
6. "To Mitel NO" closes a contact into the Mitel phone system, which runs the phone side: screen pops on PCs and phones, calls to desk and cell phones, smartphone app alert. [brochure + label; Mitel side not visible]
7. The timer relays (TDR) hold or time the outputs (for example how long strobes run or how long the message repeats). [guess; settings not readable]

**Lockdown (phone code)** — LENS I/II with a Mitel

1. Someone dials the lockdown code on any phone. The Mitel plays a countdown ("Lock Down initiating in 4, 3, 2, 1"); hanging up cancels. [patent]
2. The Mitel then rings two analog extensions at once: "Mitel Trig1" and "Mitel Trig2" (left 10, 11). [patent + labels]
3. The board's ring detectors see both ring together (AND) and trigger exactly as a button would. J2 "ONE / TWO calls" picks whether one ringing line is enough; J3 "PBX DIS / ENA" turns the phone trigger off or on. [patent + jumper silkscreen; jumper meaning inferred]

**Strobes On** — LENS II/III

The Strobes On button (box pair 30/31 → board "Strobes On" left 2; or PB1 on the board) turns on the strobe circuits only. No message, no calls. Staff use it while they make a live announcement, so deaf or hard-of-hearing people and noisy rooms get a visual cue. [package sheet: "Strobes On button for alternate announcements"]

**Reset**

The Reset button (box pair 32/33 → board "Reset" left 3; or PB2 on the board) clears the latch: strobes off, lamps back to green. The board also pulses "Reset (202)" so the dialer stops calling. "TDR 2a2b NC" is the break contact in that reset path. PB3 "LED RESET" on the board clears the triggered lamps. [labels; logic inferred]

**Evacuate and Shelter in Place** — LENS III only

The LENS-2 block has no Evacuate or Shelter pairs. On a LENS III job each event button would get its own message slot (the DNA-510 holds 5 messages and 10 tones) and its own dialer input (K-202-DVA IN2), plus the same strobes and signs. The 4-button box on the wall shows the button set, not where it lands. [manual + package sheet; landing unknown]

**Power**: 12 V from the AL1012ULXB through fuses. No battery is fitted on the bench (in a real job one would sit on the BAT terminals). [seen]

### 3.2 LENS IP (network based, InformaCast)

The InformaCast Fusion server is the brain. Buttons and contacts become network events; outputs are network relays, IP speakers and SIP calls.

**Lockdown**

1. Someone pushes a network lockdown button (Main Office, Gym). It sends its event over the network to the Fusion server. [seen IP-labelled buttons; protocol not visible]
2. InformaCast runs the "Lockdown" notification:
   - audio to IP speakers (Algo 8180IC) and, through the Algo 8301 and 8373, into the existing analog paging zones (and Bogen Nyquist where installed);
   - text and audio to desk phones, PC screen pops, email, SMS and mobile app;
   - a SIP call to police with a recorded message (the Fusion server has its own SIP extension);
   - a relay command to 1522LR "Reset and Strobes": relays 1 and 2 close and switch fused 12 V to the strobes. [seen modules; behaviour from InformaCast + note]
3. Backup call: a 1522LR relay closes K-202-DVA IN1, and the Viking dialer calls police on its own phone line in case the InformaCast call fails. [note "local dialer to call police for alternate call to InformaCast call"; wiring inferred]

**Strobes On**: button box → 1522LR "Reset and Strobes" In1 → InformaCast turns the strobe relays on, nothing else. [inferred]

**Reset**: button box → 1522LR In2 → InformaCast ends the active notification and opens the strobe relays (and can pulse the dialer RES). [inferred]

**Evacuate / Shelter in Place**: more inputs (the idle X-410, or more 1522LRs, up to the note's "6 devices, 8 in, 8 out") start their own InformaCast notifications with their own audio, text and call lists. [alt]

**Supervision (the "OPTICS" idea)**: the AL400ULXB2's AC-fail and battery-fail relays feed 1522LR "AC Power and Battery" In1/In2. A power problem becomes an InformaCast event (email/text to the school and EDC). [note ✓ + seen relay wiring]

**Power and start-up**: AL400ULXB2 set to 12 V, 9 Ah battery ("8 hr plus"), fused to each device; PoE switch outside the cabinet; whole system needs about 8.5 minutes after a power cycle (Fusion alone about 6). [seen notes]

### 3.3 LENS-2 against LENS IP

| Job | LENS-2 | LENS IP |
|---|---|---|
| Brain | EDC LENS-2 Rev 3 board (relay logic, latches, timers) | Singlewire InformaCast Fusion Server |
| Lockdown button | Wired STI Stopper Station (contact + LED) | PoE network button under a Stopper cover |
| Phone-code trigger | Two PBX analog extensions ring together | Phone dials an InformaCast DialCast code (InformaCast feature) [manual, not seen] |
| PA message | Viking DNA-510 into the paging head-end | InformaCast audio to IP speakers; Algo 8301/8373 into analog paging |
| Police call | Viking K-202-DVA on a phone line | InformaCast SIP call; K-202-DVA as backup |
| Strobes | Board relays + TDRs, fuse block A/B, Exp-2 ACM8 | 1522LR relays + D-1384 fuses (Exp-2-style box for more) |
| Inputs/outputs | Contacts through a 66 block and 25-pair cable | Network I/O modules on DIN rail |
| Supervision | none wired on the bench | AC fail and battery fail into I/O |
| Cabling to field | Cat 3/22 AWG pairs to the 66 block | Cat 6 PoE for buttons/speakers; 22/4 for button boxes; 22/2–18/2 for strobes |

## 4. What Plot needs to draw a LENS job

### 4.1 Device symbols (floor plan Blocks)

One Category "LENS" (not IP) plus IP flags on the network ones. Suggested Series letter in brackets.

| Block | Seen as | IP? | Notes |
|---|---|---|---|
| Lockdown button, wired [LD] | STI Stopper Station, blue | no | Cover + octagon; mounts near main office, gym, cafeteria |
| Lockdown button, IP [LD] | Network button under Stopper cover | yes | Gets a Patching Schedule row |
| ENS button box, 2-button [BB] | SCE-8N604LP, Strobes On + Reset | no | |
| ENS button box, 4-button [BB] | SCE-10N804LP, Evacuate, Shelter, Strobes On, Reset | no | |
| Strobe / LED light bar [ST] | 4-lead clear LED light | no | Circuit A or B attribute |
| Beacon [ST] | red rotating/LED beacon | no | |
| Wireless strobe / horn / sign receiver [WR] | (LENS III, not on the wall) | no | Solar 10 W / 40 W option attribute |
| LED sign board [SB] | (LENS III, not on the wall) | yes | |
| IP speaker [SP] | Algo 8180IC | yes | |
| Paging speaker | Bogen ceiling / wall | no | Existing paging, often by others |
| LENS cabinet [LENS] | LENS-2 or LENS IP backbox | LENS IP: yes | Head-end, drawn on the riser and the panel layout |
| LENS Exp-2 [EXP] | BC400 grey box | no | |
| Remote status/reset station ("Drac") | not seen | no | Green normal / red triggered lamp + reset |

### 4.2 Cables per connection (conductor counts)

| Connection | Cable | Seen? |
|---|---|---|
| Wired LD station → LENS-2 66 block | 22/4 (button pair + LED pair) or 2 × 22/2 | 2 × 22/2 on bench [seen] |
| IP LD button → PoE switch | Cat 6 | [seen black Cat] |
| 2-button box → LENS IP 1522LR (or LENS-2 block) | 22/4 | [seen] |
| 4-button box → I/O | 22/6 (common + 4) | [inferred] |
| Strobe → fuse/relay | 18/2 (long runs) or 22/2 (short); 22/4 if pattern/sync wires go back | 22/2 plenum Belden 6500UE in LENS IP [seen] |
| Remote status/reset station | 22/6 (green lamp pair, red lamp pair, reset pair) | [inferred from 3 block pairs] |
| LENS-2 board P1 → 66 block | 25-pair Cat 3 with 50-pin Amphenol | [seen] |
| PBX → LENS-2 (Mitel Trig1, Trig2) | 2 analog station pairs (Cat 3/Cat 6, 1 pair each) | [labels] |
| LENS-2 → PBX contact ("To Mitel NO") | 1 pair | [label] |
| K-202-DVA → phone line | 1 pair, RJ11 (POTS or PBX analog port) | [manual] |
| DNA-510 line in | 1 pair from PBX analog station or trunk port | [manual] |
| DNA-510 audio → paging head-end | 22/2 shielded | [manual] |
| DNA-510 relay → paging priority input | 22/2 | [manual] |
| Algo 8180IC, 8301, 8373, Fusion, 1522LR | Cat 6 | [seen] |
| Algo 8373 zone outs → amp/zones | 22/2 shielded per channel | [manual] |
| LENS-2 → Exp-2 control | 22/2 through conduit | [seen] |
| Power supply DC → fuse block / boards | 18/2 | [seen red/black] |
| AL400 fail relays → 1522LR | 22/4 | [seen] |
| Solar panel → receiver | 18/2 | [seen strips] |
| 120 V AC to each power supply | 3-wire cord / branch circuit, by electrician | [seen] |

### 4.3 Cabinet layouts (board positions in the backbox)

Positions as seen, top to bottom, left to right. Sizes are not measured; draw to scale from the Altronix enclosure drawings once Isaiah confirms the enclosure model.

**LENS IP cabinet (05)**

```
+---------------------------------------------------------------+
| [TED1 plate: AL400ULXB2 PSU, top-left, ~60% width]  [D-1384   |
|                                                     fuse blk] |
|                                                               |
| [Viking K-202-DVA, mid-left]   [InformaCast Fusion, mid-right]|
|                                                               |
| [12 V 9 Ah    ] [===== DIN rail: X-410 | 1522LR | 1522LR ====]|
| [battery, on  ]                                               |
| [floor, left  ]        (grommet knockouts, bottom right)      |
+---------------------------------------------------------------+
Door outside: LENS logo, Power LED, "Attention" start-up note.
Door inside: "Ideas LENS-IP" list.
```

**LENS-2 cabinet (26)**

```
+---------------------------------------------------------------+
| [TED1 plate: AL1012ULXB PSU, top-left]          [66 block,    |
|                                                  50 pair,     |
| [Viking DNA-510 board] [Viking K-202-DVA board]  full height, |
|                                                  right side]  |
| [EDC LENS-2 Rev 3 board, bottom-centre, P1 Amphenol at right] |
| (conduit to Exp-2, bottom-left)     [6-way fuse blk, floor R] |
+---------------------------------------------------------------+
Top of cabinet: gooseneck mic. Exp-2 hangs directly below.
```

**LENS Exp-2 (27, 49)**

```
+------------------------------------+
| [AL1012ULXB PSU, top]              |  outside right:
| [cover plate]                      |  8-pos barrier strip
| [ACM8, 8 relay outputs, bottom]    |  (field strobes)
+------------------------------------+
Door: EDC ENS plate, AC/BATT ALARM LED, Power LED, "LENS Exp-2".
```

### 4.4 Riser (LENS IP job, one building)

```
 FIELD                                   MDF / IDF                       OUTSIDE
 -----                                   ---------                       -------
 [LD IP button] --Cat6--+
 [LD IP button] --Cat6--+--> [PoE switch] --Cat6--> [InformaCast Fusion] --SIP--> police / phones
 [Algo 8180IC ] --Cat6--+         |                 (in LENS IP cabinet)
 [Algo 8301/8373]--Cat6-+         +--Cat6--> [1522LR "AC Power & Battery"]
                                  +--Cat6--> [1522LR "Reset & Strobes"]
 [Button box 2/4] --22/4 or 22/6--------------> 1522LR inputs
 [Strobe A x n  ] --18/2 home runs-------------> 1522LR relay 1 (via D-1384 fuse)
 [Strobe B x n  ] --18/2 home runs-------------> 1522LR relay 2 (via D-1384 fuse)
                                                [K-202-DVA] --RJ11 1 pair--> POTS line (backup police call)
                                                [AL400ULXB2 + 9 Ah battery] -- 120 V AC
 Analog paging:  [Algo 8373] --22/2 sh per zone--> [paging amp] --70 V--> [speakers]
```

LENS-2 riser: same field side, but every button, strobe and phone pair home-runs to the 66 block; the PBX feeds 2 analog extensions (Trig1/Trig2) + 1 contact; the DNA-510 feeds the paging head-end; the K-202-DVA takes a phone line; Exp-2 adds strobe circuits.

### 4.5 Wiring typicals (terminal to terminal)

**Typical 1: 2-button box (Strobes On, Reset) to LENS IP "Reset and Strobes" 1522LR.** Cable 22/4. Inputs need a wetting voltage because the 1522LR inputs are optically isolated (4–26 V DC).

| # | From (device : terminal) | Conductor | To (device : terminal) | Tag |
|---|---|---|---|---|
| 1 | 1522LR : Vout | red | Box strip 1 → Strobes On button C and Reset button C (jumper) | [seen colour] / [inferred] |
| 2 | Box : Strobes On button NO | white | 1522LR : In1+ | [inferred] |
| 3 | Box : Reset button NO | green | 1522LR : In2+ | [inferred] |
| 4 | 1522LR : Gnd | black jumper | 1522LR : In1− and In2− | [seen] |
| 5 | Box | black | spare (or LED −, if lit buttons) | [inferred] |
| 6 | D-1384 : Vn + / − | red/black | 1522LR : Vin+ / Vin− | [seen] |

[alt] Use an external 12 V (fuse block output) as the wetting voltage instead of Vout: + → button commons, button → In+, In− → fuse block V−.
[alt] Land the same box on LENS-2: Strobes On → 66 block right 30/31, Reset → right 32/33 (one pair per button, dry contact, no wetting voltage; the board supplies it).

**Typical 2: 4-button box (Evacuate, Shelter in Place, Strobes On, Reset).** Cable 22/6.

| # | From | Conductor | To | Tag |
|---|---|---|---|---|
| 1 | I/O Vout (or fused 12 V +) | red | all 4 button commons (jumpered in the box) | [inferred] |
| 2 | Evacuate NO | white | I/O input A+ (X-410 In1+ or 1522LR In1+) | [alt] |
| 3 | Shelter NO | green | input B+ | [alt] |
| 4 | Strobes On NO | blue/yellow | input C+ | [alt] |
| 5 | Reset NO | brown/orange | input D+ | [alt] |
| 6 | I/O Gnd | black | input − (X-410 inputs share Gnd; 1522LR jumper Gnd → In−) | [manual] |

**Typical 3: wired lockdown station (STI Stopper) to LENS-2.** Cable 22/4 (or 2 × 22/2 as on the bench).

| # | From | Conductor | To | Tag |
|---|---|---|---|---|
| 1 | Station switch C | pair 1 a | 66 block right 26 "LD Button" (station 1) / 28 (station 2) | [seen labels] |
| 2 | Station switch NO | pair 1 b | same pair | [seen labels] |
| 3 | Station LED + | pair 2 a | 66 block right 27 "LD Power" / 29 | [seen labels] |
| 4 | Station LED − | pair 2 b | same pair | [seen labels] |
| 5 | (inside cabinet) left 24 "Pwr LD But" | red/black | feeds the LED pairs | [seen wires, path inferred] |
| 6 | (inside cabinet) P1 pair 15 "LD Button" | 25-pair | LDB card input | [seen label] |

**Typical 4: strobe on a LENS IP relay.** Cable 18/2 (22/2 on short runs; 22/4 if pattern/sync is needed).

| # | From | Conductor | To | Tag |
|---|---|---|---|---|
| 1 | D-1384 : Vn + (3 A fuse) | red | 1522LR : 1C | [seen red into C area] / [inferred] |
| 2 | 1522LR : 1NO | red | Strobe : + (red lead), via splice | [inferred] |
| 3 | D-1384 : Vn − | black | Strobe : − (black lead) | [inferred] |
| 4 | Strobe : yellow, grey | – | pattern / sync, set at the strobe or tie per maker | [guess] |

Several strobes on one relay: home-run each strobe and splice or bridge at the cabinet, keep the total under the relay's 3 A and the fuse rating. The note says the cabinet supply can carry "up to 4 strobes"; more strobes go on an Exp-2 (ACM8) or a separate supply. [note + manual]

**Typical 5: strobe on LENS-2 / Exp-2.**

| # | From | Conductor | To | Tag |
|---|---|---|---|---|
| 1 | LENS-2 "Strbs A Sw" (left 4) bridged to right 37–43 | pair | each Strobe A : + / − (one home run per position, up to 7) | [labels] |
| 2 | LENS-2 "Strbs B Sw" (left 5) bridged to right 44–50 | pair | each Strobe B : + / − (up to 7) | [labels] |
| 3 | LENS-2 relay (contact) | 22/2 via conduit | Exp-2 ACM8 : Control + / − | [seen at ACM8] |
| 4 | ACM8 : Output n (fail-secure, i.e. powered when triggered) | 18/2 | strobe group n : + / − | [seen Output 7] / [manual mode] |

## 5. Open questions for Isaiah (with my best guess)

1. **What is "Drac"?** Best guess: the name of a room or site that got a remote status station with a green normal lamp, a red triggered lamp and a reset key, wired back to the LENS-2 on three pairs.
2. **Which cabinet should a new job default to: LENS-2 or LENS IP?** Best guess: LENS IP for new work (the wall's notes are design notes for it), LENS-2 only for service and add-ons to old sites.
3. **What are the strobes and the IP lockdown button, by make and model?** Best guess: a 12 V four-lead LED light bar (pattern and sync on yellow and grey) and a PoE SIP emergency button (CyberData style) under an STI Universal Stopper cover.
4. **Where do Evacuate and Shelter in Place land on LENS IP?** Best guess: two more inputs (the idle X-410 or a third 1522LR), each starting its own InformaCast notification with the same strobes.
5. **What does "MP" on the LENS-2 fuse block feed, and what do the TDR timers do?** Best guess: "MP" is the gooseneck mic preamp; the TDRs set how long strobes and messages run after a trigger.
6. **Which LENS enclosure model and which cable does EDC standardise on for strobes?** Best guess: an Altronix-built black enclosure (TED1 sub-assembly) for both cabinets, and 18/2 for strobe home runs (22/2 only for short bench runs).

## Sources

Photos 01–64 and video 48 (lens/full, lens/view). EDC brochures: EDC-LENS.pdf, EDC-LENSOptics.pdf, LENSOPTICS-by-Eastern-DataComm.pdf, LENS-pkges.pdf (pages pk0/pk1), case studies (PDF and HTML). Patent [US 9,553,992 B1](https://patents.google.com/patent/US9553992). Viking [DNA-510 product manual](https://www.ipphone-warehouse.com/content/pdf/viking/viking-dna-510-product-manual.pdf); Viking K-202-DVA product pages ([atlasphones](https://atlasphones.com/collections/viking-paging-public-access/products/viking-k-202-dva-two-input-voice-dialer-announcer), [ipsecuritydepot](https://www.ipsecuritydepot.com/two-input-voice-dialer-announcer/k-202-dva/)). AtlasIED [1522LR data sheet](https://atlasIED.com/ATS007164-IED1522LR-Data-Sheet.pdf) and [IP-1522LR page](https://www.atlasied.com/ip-1522lr). Belden 6500UE ([22 AWG 2-conductor](https://nassaunationalcable.com/products/belden-6500ue-22-awg-2-conductor-7x30-stranding-bare-copper-300v-security-and-sound-cable)). Altronix ACM8/ACM4/PDS8/eFlow details from the board silkscreens and the eFlowNA8 door sheet; ControlByWeb X-410 terminal names from its label.
