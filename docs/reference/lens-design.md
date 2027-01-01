# LENS design: how it works and what Plot should draw by default

> Copied into the repo 2026-10-02 from the research scratchpad, scrubbed of customer names, people outside EDC, prices and IP addresses. Photo and crop paths (`lens/...`) name the research folder, which is not in the repo. Plot's built defaults: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

Research for Plot (EDC shop drawings), 2026-10-02. Builds on `lens/DEEP-LENS.md` (demo wall photo study) and `docs/reference/lens-cabinet.md`. Adds EDC's own design documents and quotes found in ClickUp (read only), the maker documents, and the rules that shape school lockdown systems.

Confidence tags used below:

- **High**: stated in an EDC document, a maker document, or seen in a photo.
- **Medium**: two or more sources point the same way, but nothing states it.
- **Low**: a reasoned guess. Plot can default to it, but Isaiah should confirm.

No customer names, people, or prices appear here. ClickUp sources are named by what they are, not by job.

## 0. What changed since DEEP-LENS (new facts)

1. **EDC's own LENS part numbers exist** (from a 2025 LENS 3 quote in ClickUp). They map the product: `LENSBASE3A` (LENS 3 base bundle: controller with config, wireless notification base station, one Stopper lockdown station with cable, ATS signboard and integrator), `LENSLD1` (bright blue lockdown button, key to reset), `LENSBE3` (button enclosure, 3 buttons plus Reset), `LENSEXP-2` (LENS Expansion Module, "2 supplies"), `LENSACI` (access control integration), `LENSINTTEL3` (non-Mitel phone integration; `LENSINTTEL2` is a Cisco/VoIP lockdown extension), `LENSINTPAG5` (paging integration), `LENSWRI1` / `LENSWRO1` (indoor / outdoor RF receiver), `LENSWRPAG` (RF receiver for paging integration), `LENSANTEXT` (LENS-3 large antenna), `LENSRECT16B` (strobe/beacon Rect 16, blue), `LENSRECT37B` (strobe/beacon Rect 37 with bezel, blue), `LENSCC1` to `LENSCC6` (connecting cables: PBX, button/Stopper/panic button, strobe/beacon/horn/speaker, paging), `LENSUPS1500` (1500 VA UPS). **High.**
2. **The strobes are Tomar RECT-37 and RECT-16 LED lights, blue.** "RECT37" and "RECT16" match Tomar's RECT series exactly (3×7 in. and 6 in. vehicle-grade LED warning lights, 12 to 24/28 V DC). Tomar RECT leads are red (+), black (−), yellow (sync), blue (alternate pattern). That matches the 4-lead strobe on the demo wall (red, black, yellow, grey). **High** for the model family, **Medium** for exact lead colors on the 37.
3. **EDC's wiring rule for strobes is written down:** "Strobes: 18/2 home-run to nearest LENS PSU. Do not daisy-chain strobes." Also "ATS Integrator connected via 18/2 to LENS Headend" and "All Lockdown Buttons are PoE and require a Cat6 run. Do not share with cameras or access control." (2026 LENS IP design sheet in ClickUp.) **High.**
4. **"ATS" is American Time**, not a generic sign. ATS signboards and the EverAlert Integrator (`LENSEAIV3`, ATS Dynamic Display 22 in. `LENSEADV3`). The integrator takes a dry contact on Input 1 or 2. American Time limits a contact run to 15 to 25 ft from the integrator, so it sits at the LENS headend. **High.**
5. **LENS III wireless is Visiplex-style UHF.** The patent says "UHF radio based notification system" with about a one-mile range. A 2026 EDC call note talks about a "Visiplex replacement" using Sure-Fi two-channel relay kits at 12 V with solar panels. **Medium** that the current receivers are Visiplex.
6. **TDR = time delay relay used to stop loops.** EDC's multi-building lockdown flowchart: "TDR unit in place to prevent system loops. Allows for only 1 signal direction (up to 30 seconds)." That explains the TDR cards on the LENS-2 board: when two LENS controllers trigger each other, the TDR blocks the echo. **High.**
7. **The LENS-2 board is the "LENS 3 controller".** EDC flowcharts call the hard-wired head end the "LENS3 CONTROLLER". So "LENS-2" is the board revision; LENS I, II, III are package tiers on the same controller. **Medium.**
8. **LENS IP buttons are CyberData-style SIP/PoE panic buttons.** The CyberData 011049 SIP Call/Panic Button is 4.53 in. square, PoE 802.3af, 1 A 30 V DC dry relay, registers to InformaCast, and CyberData names the STI-14300NC cover for it. That matches the black square plate under a Stopper cover on the wall. **Medium-high.**
9. **Default LENS IP job size from a real 2026 EDC design (one elementary school):** 1 LENS IP headend, 1 LENS IP expansion, 9 exterior + 4 interior RECT37 strobes, 3 PoE lockdown buttons (main office, cafeteria, media center), 1 ATS signboard + integrator, 1 Algo 8180, tie-in to Nyquist PA (NQ-E7010 I/O) and InformaCast; headend lands 6 strobes, expansion 7. Network: headend 3 PoE + 1 non-PoE port, expansion 2 PoE ports. **High.**
10. **Tag scheme EDC already uses on floor plans:** `LDB-n` lockdown button, `ST-E-n` exterior strobe, `ST-I-n` interior strobe, `EXP` expansion, `ATS` signboard, `LENS IP` headend panel. **High.** Plot should use these tags.

## 1. The rules around it

| Rule | What it says | What it means for Plot | Confidence |
|---|---|---|---|
| NJ Alyssa's Law (A764, signed 2019-02-06, N.J.S.A. 18A:41-10) | Every NJ public school needs a silent panic alarm (or a DOE-approved alternative) **directly linked to local law enforcement**. It must follow national standards "including NFPA and UL" and be installed by a licensed person. | Every LENS job must show a path from each lockdown button to police: InformaCast 911/dispatch call, Viking dialer on a phone line, or both. Plot's checker should fail a job with no police path. | High |
| Alyssa's Law elsewhere | FL (2020), NY (2022), TX and TN (2023), UT, OK, LA (2024), GA, WA, OR (2025); 11 states by Oct 2025. Rules vary from "must use a device" to "consider it". | Same police-path check. Name the state on the cover sheet. | High |
| "Silent" | The alarm to police is silent; the school-wide notice (PA, strobes) is a school choice. LENS does both. | Draw the police link as its own line on the riser. | Medium |
| NFPA 72 Chapter 24 (ECS / mass notification) | Visible appliances used only for mass notification should be **amber** (or coordinated with the emergency plan); **clear means fire**. A listed MNS has supervision rules. | LENS is not a listed fire/MNS panel, so its circuits are not NFPA-supervised. Never draw LENS strobes on fire NAC circuits, never clear lenses. Blue is the school-plan color EDC uses. | High (rule), Medium (how it applies) |
| Color codes in schools | Blue for lockdown is the most common (NY, NJ, and an NJ district on EDC's case study page: "high visibility, blue strobe lights"). Green = evacuate, amber/orange = shelter in some districts; red/yellow/blue/green schemes exist. | Default strobe color = blue. Offer split color only if the district plan asks. | High for blue = lockdown |
| Kari's Law / RAY BAUM'S Act | Phones must dial 911 direct and send a dispatchable location. | Affects the phone system, not LENS wiring. The InformaCast 911 call should speak the school name and address. | High |

## 2. Answer 1: how LENS works end to end

### 2.1 LENS-2 (hard-wired controller; LENS I, II, III packages)

The EDC LENS-2 board is a relay-logic controller. Every field wire lands on a 50-pair 66 block and reaches the board on a 25-pair cable to P1.

| Event | What happens, step by step | Confidence |
|---|---|---|
| **Lockdown, button** | 1. Someone lifts the Stopper cover and pushes. The NO contact closes the "LD Button" pair. 2. The LDB card latches; board lamps go green to red ("all triggered"); the station LED lights through "LD Power". 3. "510 Trigger" closes into the Viking DNA-510 trigger input; the 510 grabs the PA with its relay ("510 Relay" into the paging priority/EM input) and plays the lockdown message as 600 Ω line-level audio ("510 Audio"). EDC's flowchart: "Analog PA, 600 Ohm line level audio + relay closure". 4. "202 Trigger" closes Viking K-202-DVA IN1; it dials up to 7 numbers (911, police, admins) on a POTS line and plays a 1-minute message. 5. The board switches 12 V to strobe circuits A and B; the Exp-2 ACM8 follows on its Control input. 6. "To Mitel NO" closes into the phone system for screen pops, phone calls, texts, app alerts. 7. Optional: a contact to the RF base station (LENS III wireless strobes, horns, signs), to the ATS integrator (signboards), and to access control (`LENSACI`). | High for steps 1, 3, 4, 5; Medium for 2, 6, 7 |
| **Lockdown, phone code** | A staff member dials the code (EDC flowcharts use a 4-digit code). The PBX plays "Lock Down initiating in 4, 3, 2, 1"; hanging up cancels. Then the PBX rings two analog extensions at once ("Mitel Trig1", "Mitel Trig2"). The board fires only when both ring together (patent AND gate). J2 picks one or two calls; J3 turns the PBX trigger on or off. Then same as the button. | High (patent + labels) |
| **Lockdown, app** | The phone-system or third-party app (Mitel Revolution, an "I Love U Guys" style app) closes a paging relay / contact into the controller ("Paging relay: connects Revolution to LENS" is a quote line). | Medium |
| **Strobes On** | A button (box or PB1 on the board) turns strobes on only: no message, no calls. Staff use it during a live announcement so deaf and hard-of-hearing students get a visual cue. EDC's package sheet: "Strobes On button for alternate announcements" (LENS II and III). | High |
| **Reset** | Key-to-reset on the Stopper, a Reset button in the box, or PB2 on the board clears the latch: strobes off, lamps back to green, "Reset (202)" stops the dialer. "TDR 2a2b NC" is the break contact in the reset loop. | Medium |
| **Evacuate / Shelter in Place** | LENS III only. The `LENSBE3` box (3 buttons plus Reset) carries Evacuate, Shelter in Place, Strobes On, Reset. Each event uses its own DNA-510 message slot (5 messages, 10 tones) and can use K-202-DVA IN2 with its own call list. Strobes are the same blue strobes. Where they land on the board is not visible; most likely spare LDB/TDR inputs or the RF base station. | Medium (what), Low (where it lands) |
| **Multi-building** | Each building's controller sends a contact to the other through a TDR so the echo cannot re-trigger for about 30 s. | High |

### 2.2 LENS IP (InformaCast based)

The brain is Singlewire InformaCast Fusion (cloud) with an on-site **InformaCast Fusion server** appliance in the LENS IP cabinet. Inputs and outputs are network devices.

| Event | What happens | Confidence |
|---|---|---|
| **Lockdown, IP button** | The PoE SIP panic button (CyberData 011049 style, under an STI cover) places a SIP call / sends an event to InformaCast. InformaCast runs the "Lockdown" scenario: audio to IP speakers (Algo 8180) and into the PA (Nyquist NQ-E7010 I/O, or Algo 8301/8373 into analog paging); text and audio to phones, PC pop-ups, email, SMS, app; an automated call to 911 and a direct call to local dispatch speaking the school name and address; a command to the IP-1522LR "Reset and Strobes" relays, which switch fused 12 V to the strobe circuits; a contact to the ATS integrator for signboards. | High (EDC 2026 design sheet + wall) |
| **Lockdown, wired Stopper** | Stopper NO contact to an IP-1522LR input with wetting voltage. Same scenario. | Medium |
| **Lockdown, phone code** | Any VoIP phone dials a reserved lockdown extension (`LENSINTTEL2`, Cisco CUCM). InformaCast DialCast matches the dialed number to the Lockdown scenario. | High |
| **Backup police call** | An IP-1522LR relay closes K-202-DVA IN1; the Viking dials police on its own POTS line (or ATA port) if the InformaCast call fails. Door note: "local dialer to call police for alternate call to InformaCast call". | High |
| **Strobes On** | Box button to 1522LR "Reset and Strobes" In1. InformaCast closes the strobe relays only. | Medium |
| **Reset** | Box button to 1522LR In2. InformaCast ends the scenario, opens the strobe relays, pulses the dialer RES. | Medium |
| **Evacuate, Shelter in Place** | **Default: a third IP-1522LR tagged "Evacuate and Shelter"**: Evacuate on In1, Shelter on In2, each starting its own InformaCast scenario with its own audio, text and call list, and the same strobe relays. Alternative: the ControlByWeb X-410 already on the DIN rail (4 inputs) through an InformaCast HTTP/webhook trigger. EDC's 2026 design programs "Lockdown / Evacuate / All-Clear"; a call note says districts usually tie only Lockdown to access control. | Medium (third 1522LR), Low (X-410) |
| **Supervision ("OPTICS")** | AL400ULXB2 AC-fail and battery-fail relays into 1522LR "AC Power and Battery" In1/In2. A power fault becomes an InformaCast event (email/text to the school and EDC). InformaCast also watches every IP endpoint (button, speaker, 1522LR) for registration loss. | High |
| **Power cycle** | About 8.5 minutes for the whole cabinet, 6 for the Fusion server (door note). | High |

### 2.3 Where Evacuate and Shelter land on LENS IP (short answer)

On a third IP-1522LR (or the X-410 as a fallback), wired from a 4-button box (`LENSBE3`) on one 22/6 cable. They start their own InformaCast scenarios. They flash the same blue strobes, steady or with the Tomar alternate-pattern lead so staff can tell them apart. **Medium.**

## 3. Answer 2: what "Drac" most likely is

The 66 block has three left-side pairs in a row: "Drac GR LED", "Drac Red LED", "Drac Reset". The LENS-2 board legend reads "GREEN: NORMAL / RED: ALL TRIGGERED".

**Best guess (Medium-low): a remote status-and-reset station named for its place.** It has a green "normal" lamp, a red "triggered" lamp and a reset key, wired back on three pairs (one cable, 22/6). "Drac" is most likely a short name for a room, building or site that had one, as the block was labeled for a past job or demo. It is not a product: no maker, part number, ClickUp record (search for "Drac" returns nothing) or EDC document uses the word.

Second guess (Low): the access-control handoff (`LENSACI`): green = doors normal, red = lockdown sent, reset = release. Against it: the LED pairs drive lamps, and an access interface needs a contact out, not lamps.

What Plot should do: offer a **"Remote status / reset station"** device (green lamp, red lamp, reset key; 22/6 home run; LENS-2 pairs 16 to 18) and do not use the word "Drac" in the app.

## 4. Answer 3: default cable per connection

Plot default first; why and confidence after. "Plenum" (CMP) is the default jacket for ceiling runs; outdoor runs go in raceway with wet-rated (CMX/OSP) cable.

| Connection | Plot default | Conductors used | Max run Plot should allow | Why | Confidence |
|---|---|---|---|---|---|
| Strobe (RECT37, RECT16) to LENS PSU / relay / fuse | **18/2 stranded, one home run per strobe** | red +, black − | warn > 250 ft at 12 V, fail > 400 ft (voltage drop, §6) | EDC rule "18/2 home-run to nearest LENS PSU, no daisy-chain" | High |
| Strobe with sync or pattern brought back | 18/4 (or 18/2 + 22/2) | + − sync pattern | same | Tomar yellow/blue leads; only if the district wants pattern by event | Low |
| Beacon (rotating / LED) | 18/2 home run | + − | same as strobe | same circuit type as strobe | Medium |
| Wired lockdown button (STI Stopper) to I/O or 66 block | **22/4** | pair 1: NO + C; pair 2: LED + − | 1,000 ft to a 1522LR / LENS-2 input | Wall shows 2 × 22/2 "Button" + "LED"; one 22/4 does the same | Medium-high |
| Stopper direct to an ATS EverAlert integrator (no LENS) | 18/2 per maker | NO, C | 15 to 25 ft | American Time INST-3394 / long-distance note | High |
| IP lockdown button (PoE SIP) to PoE switch | **Cat6, own switch port** | 4 pairs | 328 ft (100 m) | EDC rule "dedicated PoE Cat6; do not share with cameras or access control" | High |
| 2-button box (Strobes On, Reset) | **22/4** | wet +, In1, In2, spare | 1,000 ft | Seen landed on the 1522LR | High |
| 4-button box `LENSBE3` (Evacuate, Shelter, Strobes On, Reset) | **22/6** | wet +, 4 buttons, spare/−; 22/8 if buttons are lit | 1,000 ft | 1 common + 4 contacts | Medium |
| Remote status/reset station ("Drac") | 22/6 | green lamp pair, red lamp pair, reset pair | 1,000 ft | 3 block pairs | Medium |
| ATS integrator to LENS headend (contact) | **18/2** | relay C + NO into integrator Input 1 | 15 ft from the relay (integrator sits in/next to the headend) | EDC design sheet + American Time limit | High |
| IP speaker (Algo 8180), Algo 8301/8373, IP-1522LR, Fusion server | Cat6 | – | 328 ft | PoE / Ethernet | High |
| DNA-510 / paging gateway audio to analog PA head end | 22/2 shielded | 600 Ω line level | 500 ft | EDC flowchart "600 Ohm line level" | High |
| DNA-510 / gateway relay to PA priority / EM input | 22/2 | NO, C | 500 ft | same | High |
| Viking K-202-DVA to phone line | 1 pair (Cat3/Cat6, RJ11 at the dialer) to a POTS line or an ATA (quotes show a Cisco SPA122) | tip, ring | per telco | Viking manual; "POTS line here" on EDC design | High |
| PBX to LENS-2 phone trigger (Trig1, Trig2) | 1 Cat5e/Cat6 (2 pairs used) from 2 analog station ports | 2 pairs | per PBX | patent + labels | High |
| LENS-2 to PBX contact ("To Mitel NO") | 1 pair of the same cable | NO, C | – | label | Medium |
| LENS-2 board P1 to 66 block | 25-pair Cat3, 50-pin Amphenol (factory, inside the cabinet) | 25 pairs | – | seen | High |
| Field side of LENS-2 66 block | each device's own cable punched on its labeled pair | – | – | seen | High |
| LENS-2 to Exp-2 ACM8 Control | 22/2 in conduit | +, − | 25 ft (cabinets touch) | seen | High |
| PSU DC to fuse block, fuse to boards | 18/2 (red/black), factory | – | – | seen | High |
| AL400 / AL1012 AC-fail and battery-fail to 1522LR | 22/4 | 2 form C contacts | in cabinet | seen | High |
| Fire alarm interface (if asked) | 22/2 from a LENS relay to an FACP monitor module | NO, C | – | EDC flowchart shows "Fire System contact closure" | Low |
| Access control interface `LENSACI` | 22/2 dry contact from a LENS relay to the door controller input or ACM trigger | NO, C | – | EDC design note "dry contact / relay per design" | Medium |
| RF receiver (LENS III) power | 18/2 from local 12 V, or solar panel 18/2 | + − | 250 ft | seen solar strips | Medium |
| 120 V to headend, expansion, ATS display, UPS | by the electrician | – | – | EDC prereq list | High |

Gauge note: 22 AWG is enough for every dry contact (a few mA). 18 AWG is for anything that carries strobe current. Plot should never pick 22 AWG for a strobe home run longer than 50 ft.

## 5. Answer 4: default parts lists

### 5.1 New LENS IP job (one school, about 50,000 to 100,000 sq ft)

Counts follow a real 2026 EDC LENS IP design. Plot adds one row per placed device; the counts are a starting point.

| Qty | Part (EDC part no. if known) | Maker / model | Notes | Confidence |
|---|---|---|---|---|
| 1 | LENS IP headend cabinet | Altronix-built black enclosure, TED1 backplate | One per building, at the IDF / PA rack | High |
| 1 | – power supply | Altronix AL400ULXB2 set to 12 V DC (about 4 A) | AC-fail and battery-fail relays used | High |
| 1 | – battery | 12 V 9 Ah SLA ("8 hr plus") | | High |
| 1 | – fuse block | CZH-LABS D-1384, 6 outputs, 3 A fuses | | High |
| 1 | – notification server | Singlewire InformaCast Fusion server | Needs internet; firewall allows Fusion, no proxy/TLS intercept. Own AC adapter on the UPS, not on the 12 V supply | High |
| 2 | – I/O | AtlasIED IP-1522LR | "AC Power and Battery", "Reset and Strobes" | High |
| 1 | – I/O for Evacuate/Shelter | AtlasIED IP-1522LR | Only with a 4-button box | Medium |
| 1 | – backup dialer | Viking K-202-DVA | Needs a POTS line or ATA port | High |
| 1 | LENS IP expansion (`LENSEXP-2` style) | Altronix AL1012ULXB + ACM8 (eFlow102NA8 kit) in BC400 box | Add when strobes > about 6 on the headend; 2 PoE ports at it | High |
| 3 | IP lockdown button (`LDB-n`) | CyberData 011049 SIP/PoE panic button (InformaCast) + STI cover | Main office, cafeteria, media center (or gym) | Medium-high |
| 9 | Exterior strobe (`ST-E-n`) | Tomar RECT-37, blue, with bezel (`LENSRECT37B`) | One per main entrance and play/parking side | High |
| 4 | Interior strobe (`ST-I-n`) | Tomar RECT-37 blue (RECT-16 blue for small halls) | Gym, cafeteria, main halls, music room | High |
| 1 | Button box (optional) | `LENSBE3` (Saginaw SCE-10N804LP, 4 buttons) or 2-button SCE-8N604LP | At the main office | Medium |
| 1 | ATS signboard + integrator | American Time EverAlert 22 in. display + EverAlert Integrator | Main entrance; display needs Wi-Fi and 120 V | High |
| 1 | IP speaker | Algo 8180 SIP | Outdoor/loud area tie-in | High |
| – | PA tie-in | Bogen Nyquist NQ-E7010 I/O (or Algo 8301/8373 into analog PA) | Often by the PA scope | High |
| 1 | PoE switch ports | headend 3 PoE + 1 non-PoE, expansion 2 PoE, plus 1 PoE per button | District switch or EDC 8-port PoE | High |
| 1 | UPS | 1500 VA (`LENSUPS1500`) + wall shelf | | High |
| – | Phone tie-in | Reserved lockdown extension on the district VoIP | `LENSINTTEL2` | High |
| – | Licenses | InformaCast Fusion endpoints / Reach | Not drawn | High |

### 5.2 LENS-2 add-on job (school already has a LENS-2 controller)

| Qty | Part | Lands on | Confidence |
|---|---|---|---|
| n | Tomar RECT-37 / RECT-16 blue strobes (`LENSRECT37B`, `LENSRECT16B`) | 66 block right pairs 37 to 43 (circuit A) and 44 to 50 (circuit B), up to 7 each, then Exp-2 | High |
| 1 per 7 to 8 strobes over 14 | LENS Exp-2 (`LENSEXP-2`): AL1012ULXB + ACM8 in BC400 | ACM8 Control from LENS-2 "Strbs A/B Sw" | High |
| n | STI Stopper blue lockdown button, key to reset, LED (`LENSLD1`; STI SS2400LD-EN family) | right pairs 26/27 and 28/29 (2 stations on the stock block) | Medium |
| 0-1 | Button box `LENSBE3` (4) or 2-button | right pairs 30 to 33 (Strobes On, Reset) | Medium |
| 0-1 | ATS signboard + EverAlert integrator | contact from a LENS-2 relay | High |
| 0-1 | Remote status/reset station | left pairs 16 to 18 | Medium |
| – | Connecting cables `LENSCC2` (buttons), `LENSCC3` (strobes) | 22/4, 18/2 per §4 | Medium |
| 0-1 | RF receivers (`LENSWRI1`, `LENSWRO1`), antenna `LENSANTEXT` | LENS III only | Medium |

## 6. Answer 5a: the LENS riser Plot should generate

### 6.1 LENS IP riser (default)

```
FIELD (per floor)                 HEADEND (IDF / PA rack)                         OUTSIDE / OTHERS
[LDB-1..n IP button]--Cat6 PoE-->[PoE switch]--Cat6--[InformaCast Fusion server]==internet==> InformaCast Fusion cloud
[Algo 8180 SIP spkr]--Cat6 PoE-->[PoE switch]--Cat6--[IP-1522LR "AC Power & Battery"]       |--> 911 + local dispatch call
                                 [PoE switch]--Cat6--[IP-1522LR "Reset & Strobes"]          |--> phones, PC pop-ups, SMS, app
                                 [PoE switch]--Cat6--[IP-1522LR "Evacuate & Shelter"]       |--> Nyquist NQ-E7010 / PA head end
[Button box 2 or 4]--22/4 or 22/6-------------------> 1522LR inputs
[ST-I-n / ST-E-n strobes]--18/2 home runs-----------> D-1384 fuse --> 1522LR relay (headend, up to ~6)
[ST-E-n strobes]--18/2 home runs--------------------> LENS IP Expansion: AL1012ULXB + ACM8 outputs (up to 8 groups)
                                 1522LR relay --22/2--> Expansion ACM8 Control
                                 1522LR relay --18/2--> ATS EverAlert Integrator In1 --(Wi-Fi)--> [ATS signboard] (120 V)
                                 1522LR relay --22/2--> K-202-DVA IN1 --1 pair--> POTS line / ATA (backup police call)
                                 AL400ULXB2 + 12 V 9 Ah battery <-- 120 V (electrician); UPS 1500 VA
District VoIP phone --dial lockdown extension--> InformaCast DialCast (no wire)
Access control (option) <--22/2 dry contact-- 1522LR relay
```

### 6.2 LENS-2 riser (add-on)

Same field side. Every button, strobe and phone pair home-runs to the 66 block. The PBX gives 2 analog extensions (Trig1, Trig2) and takes 1 contact. The DNA-510 feeds the PA head end (600 Ω audio + priority relay). The K-202-DVA takes a POTS line. Strobes A and B (up to 7 each) land on the block; more strobes go through Exp-2. LENS III adds the RF base station and antenna, with RF receivers driving remote strobes, horns and signs.

## 7. Answer 5b: wiring typicals (terminal to terminal)

Terminal names are the makers' own. Colors are Plot defaults for the drawing.

**T1. IP lockdown button (LENS IP).** Button RJ45 (PoE) → Cat6 → PoE switch port (dedicated, labeled "LDB-n"). Cover: STI cover over the button. Nothing else. **High.**

**T2. Wired Stopper to IP-1522LR.** Cable 22/4.

| From | Conductor | To |
|---|---|---|
| 1522LR Vout | red | Stopper switch C |
| Stopper switch NO | white | 1522LR In1+ |
| 1522LR Gnd | black jumper (in cabinet) | 1522LR In1− |
| Strobe circuit A switched + (after relay) | green | Stopper LED + (lights while lockdown is on) |
| D-1384 V− | black (pair 2) | Stopper LED − |

Medium. Vout's voltage is not in the datasheet; if it is missing, use a fused 12 V output from the D-1384 as the wetting supply (input range 4 to 26 V DC, about 1 to 8.5 mA).

**T3. 2-button box (Strobes On, Reset) to 1522LR "Reset and Strobes".** Cable 22/4. Red: Vout → both button C (jumpered in the box). White: Strobes On NO → In1+. Green: Reset NO → In2+. Black: spare. In cabinet: Gnd → In1− and In2−. **High** (seen).

**T4. 4-button box `LENSBE3` to 1522LR "Evacuate and Shelter" + "Reset and Strobes".** Cable 22/6. Red: wetting + → all 4 button C. White: Evacuate NO → 1522LR#3 In1+. Green: Shelter NO → 1522LR#3 In2+. Blue: Strobes On NO → 1522LR#2 In1+. Yellow: Reset NO → 1522LR#2 In2+. Black: spare. Both modules: Gnd → In−. **Medium.**

**T5. Strobe on a headend relay.** Cable 18/2 home run. D-1384 Vn + (3 A fuse) → 1522LR 1C; 1522LR 1NO → strobe red (+); D-1384 Vn − → strobe black (−). Strobe yellow (sync) and blue/grey (pattern): cap off at the strobe, or tie all yellow leads together at the cabinet for sync if the run carries them. Several strobes: one 18/2 per strobe, joined at the cabinet terminal strip, never daisy-chained in the field. **High** for path, **Medium** for lead colors.

**T6. Strobes on the LENS IP expansion.** 1522LR 2C/2NO → 22/2 → ACM8 Control +/− (dry trigger). ACM8 Output n (fail-secure: power on when triggered) + / − → 18/2 home run → strobe red / black. Up to 8 outputs, 2.5 A each, 10 A total. **High.**

**T7. Backup dialer.** 1522LR "AC Power and Battery" 2C / 2NO → 22/2 → K-202-DVA IN1 / GND. K-202-DVA J2 TELCO (RJ11) → 1 pair → POTS line or ATA FXS port. K-202-DVA J3 12 V barrel ← D-1384 output. Optional: a 1522LR relay → K-202-DVA RES / GND to stop calls on Reset. **High.**

**T8. ATS signboard.** 1522LR relay C / NO → 18/2 (≤ 15 ft) → EverAlert Integrator Input 1 (two-pin plug). Integrator: Ethernet to a non-PoE switch port, 9 V DC wall adapter. Signboard: Wi-Fi + 120 V (or PoE++ / central DC). Never land Stopper LED wires on the integrator. **High.**

**T9. Power supervision.** AL400ULXB2 RL2 (AC fail) C / NC → 22/4 pair 1 → 1522LR#1 In1+ (wetted from Vout) / In1−. RL3 (battery fail) C / NC → pair 2 → In2+ / In2−. Fail-safe wiring: the input opens on fault. **High.**

**T10. Wired Stopper to LENS-2.** 22/4. Switch C / NO → 66 block right pair 26 (station 1) or 28 (station 2). LED + / − → right pair 27 or 29. Inside: left 24 "Pwr LD But" feeds the LED pairs; left 15 "LD Button" → P1 → LDB card. **High** (labels).

**T11. Strobe on LENS-2.** 18/2 home run → 66 block right pair 37 to 43 (A) or 44 to 50 (B). Block bridges each group to left 4 "Strbs A Sw" / left 5 "Strbs B Sw". Fuse block A / B protects each circuit. **High** (labels).

**T12. PA tie-in (LENS-2 or a paging gateway).** DNA-510 terminals 2-3 (Audio Out 2, 600 Ω) → 22/2 shielded → PA head end aux / page input. DNA-510 8-9 (N.O. / COM) → 22/2 → PA priority / EM contact input. LENS IP with Nyquist: none (network); Nyquist NQ-E7010 contact input from a 1522LR relay if the PA needs a hard trigger. **High.**

## 8. Answer 5c: checks for Plot's circuit checker

Load values Plot uses, all at 12 V DC. Updated 2026-10-02 from the makers' documents (links in Sources, "Load figures"):

| Load | Plot uses | Source | Confidence |
|---|---|---|---|
| Tomar RECT-37 (blue) | 0.79 A flashing (supply, fuse, battery, voltage drop); 1.53 A peak kept on the part | The RECT-37 housing holds Tomar's R37 LED lamp. Tomar R37 Revolution single-color warning light: "Single Color (50% Duty Cycle): 0.79 Amps", "Maximum Input Current: 1.53A at 12.8VDC" | High (figure), Medium (that EDC's LENSRECT37B is this lamp) |
| Tomar RECT-16 (blue) | 0.76 A | Tomar RECT-16: "0.76 amps in steady burn at +12VDC" (0.41 A at 24 V). No flashing figure given | High |
| InformaCast Fusion server | not on the 12 V supply | Singlewire IPTA-IFS appliance: "Level 6 AC-DC adapter", non-PoE LAN port. Plugs into the 1500 VA UPS | High |
| IP-1522LR on DC | 0.233 A max each | AtlasIED ATS007164 data sheet: "PoE and/or 9-28 VDC", "Max Current 233 mA" | High |
| K-202-DVA | 0.5 A (adapter rating, an upper bound) | Viking manual: "Power: 120V AC/12V DC 500 mA, UL listed adapter provided". No idle or dialing draw published | High (rating), Low (real draw is lower) |
| Viking DNA-510 | not on the 12 V supply | Own 13.8 VAC 1.25 A adapter (demo wall, Viking manual) | High |
| ATS EverAlert Integrator | not on the 12 V supply; output relay 1 A max | Quick start: "Power Supply AC-9VDC Wall Plug"; output relay "maximum switched current and carrying current of 1A" | High |
| STI Stopper LED | 0.03 A (estimate) | STI data sheet gives only "12-24VAC/VDC LED"; no current | Low |
| LENS-2 board | 0.25 A (estimate) | not published | Low |
| PoE devices (button, Algo 8180, 1522LR) | 15.4 W each at the switch (802.3af) | IEEE | High |

What the numbers mean for a job (80% rule): the LENS IP head end's fixed load is 0.97 A (two 1522LRs and the dialer), so its AL400ULXB2 (3.2 A usable) takes two RECT-37 (2.55 A, 64%); a third is 83%. The expansion's AL1012ULXB takes ten RECT-37 (7.9 A), three per ACM8 output. A LENS-2 (AL1012ULXB, 0.75 A fixed) takes nine, six per 5 A circuit. Battery on the default job (head end, expansion, 3 buttons, 6 strobes): (0.97 x 4 + 2.55 x 0.25) / 0.8 = 5.6 Ah, inside 9 Ah. EDC's 2026 design put six RECT-37 on the head end; at Tomar's figure that is 4.7 A of strobes on a 4 A supply, so Plot moves four of them to the expansion.

Second check (2026-10-02, ClickUp read-only plus Tomar's catalog): EDC's quotes list the part only by its own number and words, "LENSRECT37B, Strobe/Beacon Rect 37 w/ bezel (BLUE)" and "LENSRECT16B, Strobe/Beacon Rect 16 (BLUE)". EDC's 2026 LENS design sheets and meeting notes say only "RECT37" or "RECT16", with no maker part number, no amps and no load math; the six-on-the-head-end layout is a sales layout, not a power calculation. Tomar sells no RECT-37 lamp of its own: the RECT-37 is a housing for the R37 Revolution lamp, and every R37 warning lamp page gives the same figures (0.79 A single color at 50% duty, 1.53 A maximum at 12.8 VDC); the R37 bezel is the "w/ bezel". No lower figure was found, so Plot keeps 0.79 A. If EDC's supplier names a different lamp, change `products.ts` and the X5, X6 and X11 notes.

| # | Check | Rule | Fail / warn |
|---|---|---|---|
| 1 | Police path | Every job with a lockdown button has a police path: an InformaCast 911/dispatch call, or a K-202-DVA with a phone line, or both. | Fail if none (Alyssa's Law). Warn if only one. |
| 2 | PSU budget | Sum of steady loads on each supply ≤ 80% of rating (AL400ULXB2 4 A, AL1012ULXB 10 A). Strobes counted at steady current. | Fail > 100%, warn > 80%. |
| 3 | Output / fuse budget | Each D-1384 output ≤ its fuse (3 A); each 1522LR relay ≤ 3 A and ≤ 24 V DC; each ACM8 output ≤ 2.5 A; EverAlert output ≤ 1 A. | Fail. |
| 4 | Battery | Ah ≥ (standby A × 4 h + alarm A × 0.25 h) / 0.8. 9 Ah default. | Warn. (LENS is not a listed ECS, so 4 h, not NFPA's 24 h, is the default; say so on the sheet.) |
| 5 | Strobe voltage drop | V drop = I × 2 × L × R. 18 AWG R = 6.39 Ω per 1,000 ft. Supply 13.8 V, strobe minimum 10.5 V (drop ≤ 3.3 V). At 0.79 A (RECT-37) that is about 327 ft; at 0.76 A (RECT-16) about 340 ft. | Warn > 250 ft, fail when drop > 3.3 V. Fix: 16/2, or a closer expansion. |
| 6 | No daisy chain | Each strobe has its own home run to a LENS supply. | Fail (EDC rule). |
| 7 | Strobe circuit assignment | Every strobe has a circuit (fuse + relay or ACM8 output, or LENS-2 A/B pair). LENS-2: ≤ 7 per circuit on the stock block. | Fail if unassigned; warn if > 7 on LENS-2. |
| 8 | Strobe color and type | Blue by default; never clear (clear means fire); exterior strobes are outdoor rated with bezel. | Warn. |
| 9 | Not on fire alarm | No LENS strobe on an FACP NAC; any FACP link is a dry contact through a monitor module. | Fail. |
| 10 | Wetting voltage | Every 1522LR input with a dry contact has a source (Vout or fused 12 V) between 4 and 26 V DC, and In− tied to its return. | Fail. |
| 11 | Illumination wiring | Stopper LED pairs never land on a contact input or on the ATS integrator. | Fail. |
| 12 | Contact distances | ATS integrator input ≤ 15 ft from its contact; dry contacts to 1522LR ≤ 1,000 ft. | Fail / warn. |
| 13 | Network | Every IP device on Cat6 ≤ 328 ft; lockdown buttons on their own PoE port (not shared with cameras / access control); count PoE ports and W per switch. | Fail > 328 ft, warn on shared port or PoE budget > 80%. |
| 14 | Reset path | Every system with strobes has a Reset (button, key, or board button), and every Stopper has key reset or a box Reset. | Warn. |
| 15 | Supervision | Power: AC-fail and battery-fail must reach an input (LENS IP) — warn if missing. Field circuits: LENS has no end-of-line resistors by default (not a listed panel); IP endpoints are watched by InformaCast. Mark wired Stopper and strobe runs "not supervised" on the sheet. If the job flag "Supervised field wiring" is on (AHJ asks), require an EOL resistor (the value the I/O maker states) at the far device and NC + NO contacts. | Warn / info. |
| 16 | Phone trigger (LENS-2) | Phone code needs 2 analog station ports (Trig1, Trig2) and J3 on ENA. | Warn if missing. |
| 17 | Loop guard | Two LENS controllers that trigger each other need a TDR in each direction. | Fail. |
| 18 | Tags | Buttons `LDB-n`, strobes `ST-E-n` / `ST-I-n`, expansion `EXP`, signboard `ATS`, unique per job. | Warn. |

## 9. Open questions for Isaiah (each with the default Plot uses until he answers)

1. Plot uses blue Tomar RECT-37 for every strobe (RECT-16 for small halls). Tell us if EDC buys a different strobe now.
2. Plot draws LENS IP buttons as a CyberData-style PoE button under an STI cover. Tell us the real model if it differs.
3. Plot lands Evacuate and Shelter on a third IP-1522LR. Tell us if EDC uses the X-410 instead.
4. Plot calls the "Drac" pairs a "remote status / reset station". Tell us if Drac is something else.
5. Plot assumes 4 hours of battery and no end-of-line resistors on LENS field wiring. Tell us if a district or fire marshal has asked for more.

## Sources

EDC and ClickUp (read only, no names): LENS 3 COPS-grant quote with `LENS*` part numbers (2025); LENS IP design sheet with wiring rules, tags and counts (2026); multi-building LENS3 controller flowchart with TDR note (2024); LENS IP Base design (2026); two LENS 3 kickoff notes listing RECT16 / RECT37 / RECT37B strobes, `LENSWRI1` / `LENSWRO1`, `LENSANTEXT`, hard-wired buttons (2025); a 2026 LENS IP call note (Visiplex replacement, Sure-Fi relay kit, illuminated IP panic buttons). ClickUp search for "Drac": 0 results. ClickUp searches hit intermittent server errors, not the daily limit.

EDC public: LENS brochure, LENS + OPTICS brochure, LENS package sheet (I, II, III), LENS IP page, emergency notification page, case study pages (one names blue strobes). Patent [US 9,553,992 B1](https://patents.google.com/patent/US9553992B1/en). Photos and `lens/DEEP-LENS.md`.

Laws and standards: [Alyssa's Law NJ (Campus Safety)](https://www.campussafetymagazine.com/press-releases/alyssas-law-panic-alarms-n-j-schools/64020/); [NJ A764 bill text](https://legiscan.com/NJ/text/A764/2018); [SIA: three states join Alyssa's Law, Oct 2025](https://www.securityindustry.org/2025/10/06/three-states-join-the-nationwide-push-for-alyssas-law/); [CSE: ENS best practices for schools (NFPA 72 Ch 24, amber)](https://www.csemag.com/emergency-notification-systems-best-practices-for-specifying-in-schools/); [CSE: mass notification strobes](https://www.csemag.com/?p=4422); [blue lockdown lights (TBR News)](https://tbrnewsmedia.com/?p=36962).

Load figures (2026-10-02): [Tomar R37 Revolution single-color warning light (0.79 A flashing, 1.53 A max at 12.8 VDC)](https://automotive.tomar.com/products/r37-revolution-series-single-color-warning-led-light); [Tomar RECT-37 replacement housing (holds the R37 LED lamp)](https://automotive.tomar.com/products/rect-37-replacement-housing); [Tomar R37 technical data](https://automotive.tomar.com/blogs/product-technical-data/tagged/r37-multifunction); [Tomar RECT-16 (0.76 A steady at 12 VDC)](https://automotive.tomar.com/products/rect-16); [Singlewire regulatory: InformaCast Fusion Server Appliance IPTA-IFS, AC-DC adapter](https://singlewire.com/regulatory); [AtlasIED IED1522LR data sheet ATS007164 (233 mA, PoE and/or 9-28 VDC)](https://atlasIED.com/ATS007164-IED1522LR-Data-Sheet.pdf); [Viking K-202-DVA manual (12 VDC 500 mA adapter)](https://vikingelectronics.com/wp-content/uploads/K-202-DVA.pdf); [Viking K-202-DVA product page](https://vikingelectronics.com/products/k-202-dva/); [EverAlert Integrator quick start (9 VDC wall plug, 1 A output relay)](https://www.american-time.com/wp-content/uploads/2021/08/INST-EAI-EverAlert-Integrator-QuickStart.pdf); [STI Stopper Station data sheet (LED 12-24 VAC/VDC, no current)](https://cbdigitaletl-prod.s3.amazonaws.com/products-pdf/5190_10_STI%20Stopper%20Station%20Series%20Data%20Sheet.pdf).

Makers: [Tomar RECT-16 specs](https://automotive.tomar.com/products/rect-16); [Tomar RECT-37 housing](https://automotive.tomar.com/products/rect-37-replacement-housing); [AtlasIED IED1522LR datasheet](https://atlasIED.com/ATS007164-IED1522LR-Data-Sheet.pdf); [AtlasIED IP-1522LR](https://api.atlasied.com/ip-1522lr); [CyberData 011049](https://www.cyberdata.net/products/011049-sip-call-button); [STI SS2424LD-EN](https://firealarm.com/product/sti-ss2424ld-en/); [Viking K-202-DVA](https://vikingelectronics.com/products/k-202-dva/); [Viking DNA-510 manual](https://www.ipphone-warehouse.com/content/pdf/viking/viking-dna-510-product-manual.pdf); [American Time INST-3394 STI to EverAlert](https://www.american-time.com/wp-content/uploads/2023/06/INST-3394-Wiring-Instructionsfor-STI-Lockdown-Button.pdf); [EverAlert Integrator quick start](https://www.american-time.com/wp-content/uploads/2021/08/INST-EAI-EverAlert-Integrator-QuickStart.pdf); [EverAlert long-distance note](https://www.american-time.com/wp-content/uploads/2023/08/EverAlert-Long-Distance-Integrator-Connections-with-Relay.pdf); [Algo InformaCast / DialCast guide](https://docs.algosolutions.com/docs/singlewire-informacast-integration-guide.md); [Visiplex VNS5100 (asmag)](https://www.asmag.com/product_detail.aspx?id=19762).
