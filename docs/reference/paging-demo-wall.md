# EDC demo wall: paging and audio, deep pass

> Copied into the repo 2026-10-02 from the research scratchpad, scrubbed of customer names, people outside EDC, prices and IP addresses. Photo and crop paths (`lens/...`) name the research folder, which is not in the repo. Plot's built defaults: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

Second pass over the 63 photos and 1 video, paging and audio only. Read with `docs/reference/lens-cabinet.md` (first pass). Every label below was read off a full-resolution crop; crops are in `lens/crops-paging/`. The video (48.mov, 3.3 s) shows only the access-control cabinet, so it adds nothing to paging.

How sure each line is:

- **Seen**: in the photo, wire landed on that terminal.
- **Manual**: not visible, but the maker's manual or drawing says this is how the terminal is used.
- **Alt**: another valid way the same parts can be wired.

Big picture: the wall is a training lab, not a working job. Only the old Bogen PCM2000 + TPU path and the Viking announcer are really wired. The two Algo adapters sit loose on a shelf with empty terminal plugs (13, 35, 61). The seven Nyquist bridges, the preamp and the I/O controller sit on a bench with only power and network cords (23, 52, 63).

## 1. Parts list (corrected)

| # | Part | Maker | Exact model | Seen as | Photos | Crop |
|---|---|---|---|---|---|---|
| 1 | Telephone interface module | Bogen | PCM2000 **PCMTIM**, newer version (PAGE PORT/TRUNK jack, VX/CC, GS/LS and P/P switches, 90V NGT RNG jack) | Wired | 32, 64 | 64_tim_full.jpg |
| 2 | Central processor module | Bogen | PCM2000 **PCMCPU** (SYS ID DIP S1–S4, RUN/PROGRAM, DATA LINK RCA, 12 VDC 1.5 A jack) | Wired | 32, 64 | 64_tim_cpu_terms.jpg |
| 3 | Zone paging module, 3 zones | Bogen | PCM2000 **PCMZPM** (TALKBACK DIP A–C, BGM OUT/IN DIP, LO PWR / HI PWR switch) | Wired | 32, 64 | 64_zpm_terms.jpg |
| 4 | PCM power supply | Bogen | PCMPS2, 12 VDC 1.5 A, barrel plug with ferrite (model from manual; brick not in frame) | Plugged | 64 | 64_cpu_zpm_gap.jpg |
| 5 | Paging amplifier "Amp 1" | Bogen | **TPU-100B**, 100 W, older front with APHEX knob | Wired | 18 | 18_half.jpg |
| 6 | Paging amplifier "Amp 2" | Bogen | **TPU100B**, 100 W, newer front with AUDIO ENHANCEMENT knob | Wired | 34 | 34_v.jpg |
| 7 | Voice-activated relay | Bogen | **VAR-1** (12–24 VDC jack; LINE/MIC input source; inputs 70V, 25V, 600, COM, MIC; AUDIO OUTPUT; two relay contacts; VOX SENS, DELAY) | Powered, partly wired | 39 | 39_v.jpg |
| 8 | Mass notification announcer | Viking | **DNA-510** (terminals 1 REC INPUT, 2–3 AUDIO OUT 2, 4–5 LINE INPUT, 6–7 TRIGGER INPUT, 8 N.O., 9 COM, 10 N.C. trigger output, 11 EARTH GND; 13.8 VAC power) | Wired; power plug hanging loose | 32, 36, 47 | 36_dna510_terms.jpg |
| 9 | IP paging adapter | Algo | **8301** Paging Adapter and Scheduler (front: RESET, RJ45, SIP / MCAST / INPUT / OUTPUT lights, AUX IN and AUX OUT 3.5 mm; rear: two 4-position plugs) | Not wired | 13, 35, 61 | 13_8301_rear.jpg |
| 10 | IP zone paging adapter | Algo | **8373** IP Zone Paging Adapter (rear: LINE OUT, RELAY OUT, RELAY/SW INPUT, RELAY OUTPUT, CH 3, CH 2, CH 1, AMP IN, each SHLD − +). Was "8373 style, guess"; labels now match Algo's manual | Not wired | 13, 35 | 13_8373_rear.jpg |
| 11 | Power brick next to the Algos | Unreadable | Black desktop adapter, IEC cord, barrel plug | Loose | 13 | — |
| 12 | IP speaker | Algo | **8180IC** (InformaCast version of the 8180 SIP audio alerter). Three pigtails labeled Audio, Relay, Speaker | Wired to a strip | 01, 21, 45 | 21_v.jpg |
| 13 | Analog station bridge | Bogen Nyquist | **NQ-E7030** ×7. 24 stations each, 4-pin plug per station marked S S A G, CAN 2.0 port, USB, IEC 100–240 VAC | Powered, no station wires | 23 | 23_v.jpg |
| 14 | Matrix mixer preamp | Bogen Nyquist | **NQ-P0100** | Powered, networked | 52 | _nq_misc.jpg |
| 15 | I/O controller | Bogen Nyquist | **NQ-E7010** (two 5-pin plugs marked 1 2 3 4 G on the front, USB) | Powered, terminals empty | 52, 63 | _nq_misc.jpg |
| 16 | Ceiling speaker | Bogen | **S86T725PG8WVR** grille; driver label "MODEL S86-T725", transformer part 83-488-000. Every tap lead lands on its own strip screw (training aid) | Wired | 09, 47, 51 | 51_s86_taplabel.jpg, 51_tapstrip.jpg |
| 17 | Wall baffle speaker | Bogen | **MB8TSQVR / MB8TSLVR** driver label, "70V/25V Speaker, 4W Maximum Power Tap" | Wired | 11 | _phones_speakers.jpg |
| 18 | Desk phones, 2 | Bogen, built by Yealink | Unreadable. 7 in touch screen, "By Yealink" badge. Looks like a Yealink SIP-T57W/T58 class phone; guess Bogen's Nyquist admin phone | Screen film still on | 19 | _phones_speakers.jpg |
| 19 | Master clock | Sapling | Unreadable. SMA-series look: red LED time, blue LCD ("The Sapling Company / Sch: 1"), 20-key pad, wall cabinet with a wiring cover, whip antenna on top (wireless transmitter) | Running | 47 | 47_sapling.jpg |
| 20 | Terminal strips | Unreadable | Barrier strips, 8 to 24 screws, used as zone and tap break-outs | Wired | 09, 21, 32, 51 | — |
| 21 | Telephone jack and 66-style biscuit | Unreadable | Beige surface jacks on the Algo shelf | Loose | 13, 47 | — |

Not found anywhere: a call-in switch for the analog system, a Bogen PCMTBM talkback module, a horn speaker, or a Nyquist server. The NQ-E7030 stations would take call switches, but none are wired.

### Tap table read from the S86-T725 label (photo 51)

| Lead | 70 V tap | 25 V tap |
|---|---|---|
| Black | COMMON | COMMON |
| White | 1/8 W | — |
| Grey | 1/4 W | — |
| Violet | 1/2 W | — |
| Blue | 1 W | 1/8 W |
| Green | 2 W | 1/4 W |
| Yellow | 4 W | 1/2 W |
| Orange | — | 1 W |
| Red | — | 2 W |
| Brown | — | 4 W |

This matches the table already in `docs/reference/products/bogen.md`.

## 2. Wire-by-wire trace

Terminal names are as printed on the part. "Pair" means one red and one black conductor in a white jacket unless noted. Colored cable ties (orange, yellow, red, blue) mark cables on the wall; I read them as zone or circuit markers, not as a rule I can prove.

### 2a. Legacy Bogen path: phone -> PCM2000 -> TPU -> 70 V zones -> speakers

| From | To | Cable | Status |
|---|---|---|---|
| Phone system or 66 block | PCMTIM **OVER RIDE** RJ jack | Multi-pair cable (orange, green, brown pairs), hand-crimped modular plug | **Seen** (64). The far end is out of frame |
| Phone system trunk or page port | PCMTIM **TRUNK / PAGE PORT** jack | — | **Seen empty** (64). **Manual**: pins 3–4 dry audio (T/R), pins 2–5 contact closure; VX = VOX start, CC = contact start; P/P = page port, TRUNK = loop/ground start trunk |
| PCMCPU **OUT PA / RT** | Amp 1 TPU-100B **TEL** T/R | Pair | **Seen** pair on OUT/RT; amp end hidden under the amp cover, where a red/black/green/white 4-wire cable lands on spade lugs (18). **Manual**: Bogen drawing "PCM2000, Three Zones, TPU Amplifier" wires exactly this |
| Amp 1 **70 V / COM** | PCMCPU **IN PA / RT** | Pair | **Seen** pair on IN/RT (64). **Manual**: same Bogen drawing. The amp's 70 V comes back into the PCM, which switches it to zones |
| Amp 2 TPU100B **70 V / COM** | PCMCPU **IN / RT LPBGM** (or HPBGM) | Pair | **Seen** a pair on the next two screws (64). **Manual**: PCM2000 sheet: "background music can also be continuously supplied to all zones not being paged with the addition of a second amplifier". So Amp 2 is the music amp. Its pair should land on **HPBGM** for 70 V music; the screws I see it on read as LPBGM. Confirm |
| PCMZPM **+ / − ZONE A** | Terminal strip, then speakers | Pair, orange tie | **Seen** (64, 32) |
| PCMZPM **ZONE B, ZONE C** | Terminal strip | Yellow- and red-tied cables run toward the strip | **Seen** cables; their ZPM screws are hidden behind the zone-A pair |
| PCMZPM **LO PWR / HI PWR** | — | Switch | **Seen** at HI PWR side (64). **Manual**: HI PWR when a central amplifier feeds passive 25/70 V speakers |
| PCMZPM **RD A, RD B, RD C, RD COM** | Nothing | — | **Seen empty**. **Manual**: open-collector relay drivers, shorted to RD COM when the zone pages; ≤12 VDC, ≤100 mA each. **Alt**: drive a relay to switch a zone strobe or a door-bell signal |
| PCMCPU **EM/SC – GND**, **AUX – GND** | A pair lands near these screws | Pair | **Seen** (64, unclear which of the two). **Manual**: EM/SC = emergency / shift-change trigger (contact closure, plays the emergency tone or bell to the emergency zone group); AUX = auxiliary trigger |
| PCMTIM **RLY ONE / RLY TWO** (NC, COM, NO) | One red lead lands on a relay screw | Single lead seen | **Seen**, partner hidden. **Manual**: two Form C contacts the PCM closes on programmed events. **Alt**: start the VAR-1, a strobe relay, or tell LENS a page is live |
| PCMTIM **NGT RNG / RT**, **BGM SRC** | Nothing | — | **Seen empty**. **Manual**: night ringer input (90 V ring or contact) and a music source input |
| PCMPS2 | PCMCPU 12 VDC jack | Barrel cord through a clamp ferrite | **Seen** |
| Each TPU | 120 VAC | Line cord | **Seen** (cords under the amps). **Manual**: TPU ships with COM and GND joined by a clip |

### 2b. 70 V speakers

| From | To | Status |
|---|---|---|
| Zone strip + | S86-T725 tap lead (Yellow = 4 W @ 70 V is the usual pick) | **Seen**: all ten leads land on their own strip screws so the tap can be changed with a jumper (51). Which one is live: unreadable |
| Zone strip − | Black COMMON | **Seen** black lead on strip (51) |
| Zone strip | MB8TSQVR wall baffle transformer leads | **Seen** leads go off the board (11). It is a VR model, so its volume control sits between line and transformer |
| **Manual / Alt** | Speakers on one zone are in parallel. Total tap watts per amp must stay under the amp's rating (100 W here). Use 25 V taps only if the amp's 25 V output feeds the line | — |

### 2c. Announcer, voice relay, and how LENS-2 pages

| From | To | Status |
|---|---|---|
| LENS-2 board ("510 Trigger" on the 66 block) | DNA-510 **6–7 TRIGGER INPUT** | **Seen** yellow-tied pair on 6–7 (36). **Manual**: N.O. or N.C., momentary or held, set in programming |
| DNA-510 **AUDIO OUT 2** (2 −, 3 +) | PCM2000, most likely the PCMTIM **OVER RIDE** jack (all-zone emergency page) | **Seen** orange-tied pair at screws 1–3 (36). The far end is not traceable. **Manual**: Viking: "Audio Loop Output 1, line level to paging amplifier, also on screw terminals 2 & 3". PCM2000 sheet: OVERRIDE "permits all-zone override paging from a dedicated telephone, trunk, or microphone" |
| **Alt** | DNA-510 audio into the TPU's TEL input or MIC/AUX input directly, skipping zones | — |
| DNA-510 **8 N.O. / 9 COM / 10 N.C.** | Nothing seen | **Manual**: page trigger output, relay (1 A 30 VDC) or 12 VDC 20 mA by jumper JP5. **Alt**: into PCMCPU EM/SC to seize all zones, or into TIM page-port contact pins 2–5 |
| DNA-510 **4–5 LINE INPUT** | Nothing seen | **Manual**: a phone line or analog station port, so a caller can dial in and fire messages. The 66 block's "Mitel Trig1 -> 510 Audio" suggests the Mitel side is wired on the block |
| VAR-1 **AUDIO OUTPUT** | Pair leaves the board | **Seen** (39); far end unknown |
| VAR-1 power | 12–24 VDC barrel | **Seen** |
| VAR-1 **LINE INPUT 70V/25V/600/COM**, **MIC INPUT**, relays | Nothing | **Seen empty**. **Manual**: VAR-1 listens to an audio line and closes its relay while audio is present. **Alt** (the usual use): 70 V/COM across a zone line; relay switches a strobe, mutes a classroom AV system, or keys a second system. **Alt**: MIC input from the gooseneck desk mic, AUDIO OUTPUT into the PCM OVER RIDE |

### 2d. IP path: Algo, Nyquist, and how LENS IP pages

Nothing in this group is wired on the wall, so every line is **Manual** or **Alt**.

| From | To | Note |
|---|---|---|
| PoE switch | 8301 RJ45 | 802.3af Class 0, under 4 W |
| 8301 **LINE OUT** (balanced, 600 Ω–10 kΩ) | PCMTIM PAGE PORT pins 3–4, or TPU **TEL** T/R | Page audio into the analog system |
| 8301 **RELAY OUT** (30 V, 50 mA, N.O.) | PCMTIM PAGE PORT pins 2–5 with switch on CC | Seizes the PCM. **Alt**: VX switch and no relay (VOX start) |
| 8301 **RELAY / SW INPUT** | LENS relay or a call button | Starts a stored message or a page |
| PoE switch | 8373 RJ45 | 802.3af |
| 8373 **LINE OUT** | TPU **TEL** T/R | — |
| TPU **70 V / COM** | 8373 **AMP IN** + / − | — |
| 8373 **CH 1, CH 2, CH 3** + / − | Three 70 V speaker zones | Replaces the PCMZPM. Algo: one 8373 switches up to 500 W at 70 V |
| 8373 **RELAY OUT** | TPU standby or music mute | Optional |
| InformaCast Fusion server (LENS IP cabinet) | 8180IC, 8301, Nyquist over the network | LENS IP sends SIP calls or multicast pages; no wires |
| 8180IC **Audio** pigtail (600 Ω, 0 dBm) | Strip "Audio" | **Seen** on strip (21). **Alt**: into a TPU TEL input so the 8180's page also plays on the 70 V speakers |
| 8180IC **Relay** pigtail (30 V, 50 mA, N.O.) | Strip "Relay" | **Seen**. **Alt**: drive a strobe relay or the LENS expansion relay board |
| 8180IC **Speaker** pigtail (8 Ω, 5.5 W) | Strip "Speaker" | **Seen**. **Alt**: an 8 Ω horn (Algo 1185 or 1186); the internal speaker switches off |
| NQ-E7030 station **S S** | One 25 V speaker | Up to 40 W per station, 120 W per bridge |
| NQ-E7030 station **A G** | Dry-contact call switch | Half-duplex talkback uses the speaker as the mic |
| NQ-E7030 **CAN 2.0** (5V, CH, CL, G) | NQ-E7020 digital call switches | Bogen CA-15C cable or Cat5 |
| NQ-E7010 inputs 1–8 + G | LENS relay outputs, fire panel, door contacts | Dry contact. Starts a Nyquist page, tone or message |
| NQ-E7010 outputs 1–8 | Strobe relays, bells, clock sync | Open collector, 500 mA each. PoE 802.3af or 48 VDC |
| NQ-P0100 line out | A legacy TPU **TEL** input | Puts Nyquist audio onto old 70 V zones. Its 4 inputs take mics, music, or the DNA-510 |

### 2e. Clock

| From | To | Status |
|---|---|---|
| Sapling master clock | Wireless clocks | **Seen** antenna; clocks not on the wall |
| Sapling master clock relays | PCMCPU **EM/SC** (shift-change bells) or an Algo 8301 relay input | **Alt**. Two cables (white, black) leave the clock's wiring cover; far ends hidden (47). The PCM2000 also offers "daily master clock synchronization" |

## 3. How EDC's paging setups work, in plain English

**Old Bogen analog (PCM2000 + TPU amps).** A person picks up a phone and dials the paging code. The phone system hands the call to the PCM2000's telephone module. The caller dials a zone number. The PCM sends the voice to one central amplifier. The amplifier turns it into a 70 V speaker line and sends it back into the PCM. The PCM switches that line onto the zones the caller picked. Every speaker on a zone hangs in parallel on one pair of wires, and a small transformer on each speaker sets how loud it plays (the tap). A second amplifier can play music to the zones nobody is paging. One PCM base system does 3 zones; it grows in 3-zone modules to 9, and with satellites to 99. The system is cheap and simple, but it has no intercom unless you add the talkback module, and every zone needs home-run speaker wire. EDC meets it on old schools and replaces or extends it.

**Nyquist IP (Bogen).** A Nyquist server runs paging, bells, intercom and emergency messages. New buildings get PoE IP speakers on Cat6: each speaker has its own amplifier and network address, so there is no amp rack and no zone wiring. Old buildings that already have 25 V speaker and call-switch wiring keep it: the NQ-E7030 bridge takes 24 old stations, powers their speakers and reads their call switches. The NQ-P0100 brings mics and music in and can feed an old amplifier. The NQ-E7010 reads contact closures (LENS, fire panel) and drives relays (strobes, bells). EDC's own job list shows this is the main paging work: elementary PA replacements reuse speaker wire through 24-port bridges; big high schools get hundreds of new IP speakers.

**Algo SIP endpoints.** Algo devices register to the phone system (or InformaCast) as phone extensions. The 8180 is a loud speaker you call. The 8301 is a one-box way to make an old amplifier answer a SIP call: its line output feeds the amp or the PCM page port and its relay keys the amp. The 8373 does the same and also switches one amp's 70 V output to three zones, so it can replace a PCM2000 zone module. EDC uses Algo when the customer keeps an analog paging system but the phones went VoIP, and for LENS IP, where InformaCast pages the Algo boxes.

**When each is used.** Analog Bogen: existing systems only, small repairs, or where the owner won't fund new cable. Nyquist with bridges: a school replacing its PA or intercom but keeping wire. Nyquist IP speakers: new construction or a large renovation with new Cat6. Algo: tying a new phone system or LENS IP into whatever amp is already there, and for single loud ringers, horns and strobes.

**How LENS ties in.** LENS-2 (old) fires a contact into the Viking DNA-510. The DNA-510 plays the stored lockdown message out of its audio port into the PCM2000's override input, so it reaches every zone at once. LENS IP (new) has an InformaCast server that sends the message over the network to Algo boxes and IP speakers; where the school still has analog paging, an Algo 8301 is the bridge into the old amp. Nyquist sites can take the LENS contact on an NQ-E7010 input instead.

## 4. What Plot needs

### 4a. What Plot already has

- Ten AV typicals, family V (`src/document/typical-gen/presets/av-*.ts`): V1 ceiling speaker (S86T725PG8WBR on RE84 and TB8), V2 wall baffle (WBS8T725BR), V3 horn (SPT15A), V4 siren, V5 IP strobe (Algo 8128), V6 IP horn (Algo 8186), V7 IP ceiling speaker (NQ-S1810CT-T1), V8 call switch (NQ-E7020), V9 attenuator (AT35A), V10 head end (Bogen UTI1 + TPU60B in a 12U rack, with RPK82).
- Cable codes (`src/document/cable-types.ts`): U1 16 AWG 2C speaker line 25/70 V, U2 Cat5e CAN bus, U3 18 AWG 2C dry contact, U4 22 AWG 1P page audio; A1 Cat6.
- The AV and Paging Schedule (`src/document/set-schedules/av.ts`): one row per speaker, horn, strobe, call switch, amplifier and paging interface, with a Tap column and a tap-watt total (`avTapWatts`).
- Rack fill puts U-coded runs on a "Head end" landing (`wall-fields/rack-fill.ts`); closet homes send speakers, Bogen and LENS to "paging" (`closet-homes.ts`).
- Stencils: Bogen ceiling S86, WBS8, MB8TSQ, MB8TSL, NQ-S1810CT/WT/WBC, SPT15A, NQ-E7020, RE84, TB8, CSD2X2; Algo 8180 and 8186 (`docs/ui/build-v3/stencils/bogen-lens.md`).

### 4b. Gaps, from this wall

| Gap | Why it matters | What to add |
|---|---|---|
| No zones | V10 is one zone (UTI1 into one amp). Every school has many | A zone object: name, amp, zone controller output, list of speakers, tap-watt sum |
| No PCM2000 | It is the analog head end EDC meets most | Parts PCMTIM, PCMCPU, PCMZPM, PCMPS2 with the terminal names in section 2a |
| TPU-100B | Wall has two; V10 only has TPU60B | Add TPU35B/60B/100B as one part with a watts field |
| Algo 8301, 8373 | The bridge from SIP / LENS IP into analog | Parts with the terminal names in 2d, plus typicals V11 and V12 below |
| Algo 8180 wired | Stencil exists, no typical | A typical: PoE drop plus optional relay, line out and 8 Ω speaker |
| Nyquist head end | NQ-E7030, NQ-P0100, NQ-E7010 and the server have no parts or stencils | Rack parts with station-port counts; a station typical on the bridge |
| Viking DNA-510, Bogen VAR-1 | LENS-2 audio path | Parts; DNA-510 as a LENS head-end item |
| Sapling master clock | Bells and clocks are 1 % of jobs but ride with paging | A master clock part with relay outputs and a wireless transmitter |
| MB8TSQVR | VR (volume) wall baffle on the wall; V2 is WBS8 | Add as a V2 option, with "volume control" noted |
| Voltage drop | 70 V runs fail when too long | A checker rule (4e) |

### 4c. Floor-plan symbols

| Symbol | Tag | Shows | Has now? |
|---|---|---|---|
| Ceiling speaker (circle with "S") | SPK | Analog 25/70 V; tap written beside it | Yes (V1) |
| IP ceiling speaker (circle with "S" and a dot or "IP") | IPS | PoE, Cat6 | Yes (V7) |
| Wall baffle speaker (half-circle on wall) | WSP | Tap, VR if volume control | Yes (V2) |
| Horn (trapezoid) | HS | Tap; indoor or outdoor | Yes (V3) |
| Speaker-clock (speaker plus clock face) | SPC | Nyquist NQ-S1810WBC | Stencil only |
| Call switch (square with "CS") | CS | Analog dry contact (E7030 A/G) or digital (E7020 CAN) | Digital only (V8) |
| Volume control (square with "VC") | VC | Attenuator on the line | Yes (V9) |
| Clock (circle with hands) | CL | Wireless, IP PoE, or wired | No |
| Amplifier (triangle) | AMP | Riser and head end only | Part only |
| Zone controller / paging interface (box) | PI | Riser and head end only | Part only |
| IP alerter / Algo 8180 | IPA | PoE box speaker | Stencil only |

### 4d. Cable types

| Code | Use | Cable | Conductors | Note |
|---|---|---|---|---|
| U1 | 70 V or 25 V speaker line, normal runs | 18 AWG 2C, plenum | 2 | **Proposed change.** Plot uses 16/2 for all. 18/2 is the usual school pick; keep 16/2 for long or heavy runs (see 4e) |
| U1H (new) | Long or heavy speaker line | 16 AWG 2C (or 14/2) | 2 | Picked by the voltage-drop check |
| U5 (new) | Analog station to NQ-E7030 (speaker plus call switch) | 22 AWG shielded, West Penn 357 or Belden 8724 per Bogen | 3 or 4 (S, S, A; shield/drain as G) | Bogen's own E7030 sheet names these |
| U2 | Digital call switch CAN bus | Cat5e / Cat6 | 4 pairs | As now |
| U3 | Dry contact (LENS to announcer, I/O inputs) | 18 or 22 AWG 2C | 2 | As now |
| U4 | Line-level page audio (8301 to amp, DNA-510 to PCM) | 22 AWG 1P shielded | 2 + drain | Add "shielded" |
| A1 | PoE IP speaker, Algo, Nyquist devices, phones | Cat6 | 4 pairs | As now |
| (in rack) | PCM CPU to TPU, TPU 70 V back to PCM | 18 AWG 2C | 2 | Short patch, no field tag |

### 4e. Voltage-drop rule for a 70 V line (my arithmetic, not a maker table)

Load impedance Z = 70² ÷ tap watts. Allow 0.5 dB loss, which means wire loop resistance up to about 6 % of Z. Copper per 1000 ft of one conductor: 18 AWG 6.4 Ω, 16 AWG 4.0 Ω, 14 AWG 2.5 Ω, 12 AWG 1.6 Ω.

| Zone load at 70 V | 18 AWG max run | 16 AWG | 14 AWG | 12 AWG |
|---|---|---|---|---|
| 25 W | 900 ft | 1,450 ft | 2,300 ft | 3,600 ft |
| 50 W | 450 ft | 720 ft | 1,150 ft | 1,800 ft |
| 100 W | 225 ft | 360 ft | 575 ft | 900 ft |

At 25 V the same watts allow about one-eighth of these lengths. The checker can say: "Zone 3 has 96 W on 400 ft of 18/2. Use 16/2 or split the zone."

### 4f. Schedules

**Zone schedule (new).** One row per zone.

| Zone | Name | Fed by (amp, output) | Switched by (PCM ZPM n Zone A / 8373 CH1 / E7030 station) | Line voltage | Speakers | Tap watts total | Amp watts | Spare % | Cable | Longest run |
|---|---|---|---|---|---|---|---|---|---|---|

**Amplifier schedule (new).** Amp tag, model, watts, output (70 V or 25 V), zones it feeds, total tap watts, spare (keep 20 % or more), input source (PCM PA OUT, 8301, NQ-P0100), power circuit.

**AV and Paging Schedule (exists).** Add a Zone column and a Line column (U1, U1H, U5, A1), and make the tap read "4 W @ 70 V".

### 4g. Head-end wall layout (from this wall)

Left to right on a 4 × 8 ft plywood backboard with wire duct top and bottom, matching how EDC hung the lab:

1. Telephone demarc / 66 block (LENS-2 cabinet side).
2. PCM2000 stack, three 1-1/2 in modules side by side (TIM, CPU, ZPM; more ZPMs to the right), about 60 in to center. PCMPS2 brick below.
3. Terminal strip to the right of the PCM for zone break-out, one 4-screw block per zone (A+, A−, B+, B−, ...).
4. Viking DNA-510 under the PCM; VAR-1 under that.
5. Sapling master clock above the PCM, antenna up.
6. TPU amps side by side on their wall brackets, each with a 12-screw strip to its left for TEL in and 70 V out. Keep a 1U gap or 6 in above each for heat.
7. Shelf for Algo 8301 and 8373, PoE switch nearby.
8. 120 VAC: one duplex outlet per amp plus one for the PCM brick, DNA-510 and clock; all on the UPS.

Rack version (V10 style): 2U shelf with the PCM on a Bogen rack panel, TPUs on RPK82 kits, Nyquist E7030s 1U each (each needs its own IEC outlet), NQ-P0100 and E7010 on a shelf, PoE switch, patch panel, power strip at the bottom.

### 4h. Riser

One page per building. Left column: head end (phone system or Nyquist server, PCM or 8373, amps). Lines out to each floor box, one line per zone, tagged U1-zone. On each floor, a bubble per zone with "Zone 3, 12 speakers, 48 W @ 70 V". IP speakers draw as Cat6 lines to the IDF switch instead. LENS draws as one contact line (U3) into the DNA-510 or E7010 and one audio line (U4) into the PCM override.

### 4i. Typical V11: Algo 8301 into a Bogen PCM2000 (proposed)

Sources: Algo 8301 sheet; CyberData app note 930671D (new PCMTIM page port pinout); Bogen "PCM2000, Three Zones, TPU Amplifier" drawing.

| # | From part | Terminal | To part | Terminal | Cable | Note |
|---|---|---|---|---|---|---|
| 1 | PoE switch | Port n | Algo 8301 | RJ45 | A1 Cat6 | 802.3af Class 0 |
| 2 | Algo 8301 | LINE OUT + | PCMTIM | PAGE PORT jack pin 3 (T) | U4, or one Cat6 pair to an RJ plug | Dry audio |
| 3 | Algo 8301 | LINE OUT − | PCMTIM | PAGE PORT jack pin 4 (R) | same | |
| 4 | Algo 8301 | RELAY OUT (N.O.) | PCMTIM | PAGE PORT jack pin 2 | same cable, second pair | Contact start |
| 5 | Algo 8301 | RELAY OUT (COM) | PCMTIM | PAGE PORT jack pin 5 | same | Set TIM: CC, P/P on page port |
| 6 | PCMCPU | OUT PA | TPU | TEL T | 18/2 in rack | |
| 7 | PCMCPU | RT PA (out) | TPU | TEL R | same | |
| 8 | TPU | 70 V | PCMCPU | IN PA | 18/2 in rack | |
| 9 | TPU | COM | PCMCPU | RT PA (in) | same | COM–GND clip stays on |
| 10 | PCMZPM | + ZONE A / − ZONE A | Zone A strip | + / − | U1 | Switch on HI PWR. Repeat for B, C |
| 11 | PCMPS2 | barrel | PCMCPU | 12 VDC jack | cord | |
| 12 | TPU | line cord | Outlet | 120 VAC | cord | |

Choices the drawing must offer:

- **VOX start**: drop rows 4–5, set TIM to VX.
- **Zone pick**: the PCM wants a DTMF zone code after it seizes. Either the 8301 sends a fixed code (page-all) or the caller dials it. Confirm the 8301 setting on the first job.
- **Emergency all-call**: rows 2–3 to the TIM OVER RIDE jack instead (pins as on the page port). Use this for LENS IP.
- **No PCM, one zone**: 8301 LINE OUT straight to TPU TEL T/R; RELAY OUT to the TPU's mute or not used.

### 4j. Typical V12: Algo 8373 zones on one TPU (proposed)

| # | From | Terminal | To | Terminal | Cable |
|---|---|---|---|---|---|
| 1 | PoE switch | Port n | Algo 8373 | RJ45 | A1 |
| 2 | Algo 8373 | LINE OUT + / − / SHLD | TPU | TEL T / R / GND | U4 |
| 3 | TPU | 70 V / COM | Algo 8373 | AMP IN + / − | 18/2 |
| 4 | Algo 8373 | CH 1 + / − | Zone 1 strip | + / − | U1 |
| 5 | Algo 8373 | CH 2 + / − | Zone 2 strip | + / − | U1 |
| 6 | Algo 8373 | CH 3 + / − | Zone 3 strip | + / − | U1 |
| 7 | Algo 8373 | RELAY OUT | TPU | music mute or standby | 22/2, optional |

Limit: 500 W total at 70 V per 8373.

### 4k. Typical: 70 V speaker zone (update V1/V2 to show a zone)

| # | From | Terminal | To | Terminal | Cable | Note |
|---|---|---|---|---|---|---|
| 1 | Zone output (PCMZPM ZONE A, 8373 CH 1, or TPU 70 V) | + | Speaker 1 | Tap lead, e.g. Yellow (4 W @ 70 V) | U1 | |
| 2 | same | − | Speaker 1 | Black (COM) | U1 | |
| 3 | Speaker 1 | Tap lead | Speaker 2 | Tap lead | U1 | Loop in and out on the speaker's screws or a wire nut |
| 4 | Speaker 1 | Black | Speaker 2 | Black | U1 | |
| 5 | ... last speaker | | — | | | No end-of-line device on paging |

Rules for the checker: every speaker on the zone uses the same line voltage; sum of taps ≤ 80 % of the amp; no 25 V-only lead (Orange, Red, Brown) on a 70 V zone; no 70 V-only lead (White, Grey, Violet) on a 25 V zone.

### 4l. Typical: Nyquist analog station (new, for E7030 schools)

| # | From | Terminal | To | Terminal | Cable |
|---|---|---|---|---|---|
| 1 | NQ-E7030 port n | S | 25 V speaker | Tap lead (e.g. Orange 1 W @ 25 V) | U5 |
| 2 | NQ-E7030 port n | S | 25 V speaker | Black COM | U5 |
| 3 | NQ-E7030 port n | A | Call switch | Contact | U5 |
| 4 | NQ-E7030 port n | G | Call switch | Contact / shield | U5 drain |
| 5 | NQ-E7030 | IEC inlet | Outlet | 120 VAC | cord |
| 6 | NQ-E7030 | RJ45 | Switch | Port | A1 |

Station schedule: bridge number, port 1–24, room, speaker tap, call switch yes/no, watts. Limits: 40 W per port, 120 W per bridge.

### 4m. Typical: LENS-2 into the PCM2000 (new)

| # | From | Terminal | To | Terminal | Cable | Status |
|---|---|---|---|---|---|---|
| 1 | LENS-2 board (via 66 block "510 Trigger") | relay | DNA-510 | 6–7 TRIGGER INPUT | U3 | Seen |
| 2 | DNA-510 | 3 (+), 2 (−) AUDIO OUT 2 | PCMTIM | OVER RIDE jack, audio pins | U4 | Inferred |
| 3 | DNA-510 | 8 N.O. / 9 COM | PCMTIM | OVER RIDE jack, contact pins (or PCMCPU EM/SC–GND) | U3 | Inferred |
| 4 | DNA-510 | 4–5 LINE INPUT | Phone system | analog port | Cat6 pair | Manual |
| 5 | DNA-510 | power | 13.8 VAC adapter | — | cord | Manual; put on the UPS |
| 6 | DNA-510 | 11 EARTH GND | Ground bar | — | 14 AWG green | Optional |

## 5. Open questions

1. On the PCM2000 CPU, does Amp 2 land on the low-power or high-power music screws? My best guess is high-power music, and the photo angle makes it look one screw off.
2. Where does the Viking announcer's audio go? I think it goes into the PCM's override jack so the lockdown message reaches every zone at once.
3. Does EDC set up the Algo 8301 to page all zones at once, or does the caller dial a zone? I'd guess page-all for LENS and a dialed zone for normal pages.
4. On a typical school job, what speaker cable does EDC pull: 18/2 or 16/2? I'd guess 18/2 for most runs and 16/2 for long hallways and horns. Plot uses 16/2 for all of them now.
5. Is the Sapling clock's relay wired into the PCM's shift-change bell input, or does it only drive wireless clocks? I'd guess it only runs the clocks, and that Nyquist or the Algo runs the bells on new jobs.

## Sources

- Bogen PCM2000 sheet (PCM-ZPM.pdf, cdn.shopify.com) and Bogen drawings "PCM2000, Three Zones, TPU Amplifier", "PCMZPM TPU and M-Class" (bogen.com/sites/default/files/2021-04/).
- CyberData 930671D, SIP paging adapter to Bogen PCM2000 (files.cyberdata.net).
- Bogen NQ-E7030 spec sheet (bogen.com/sites/default/files/2024-08/).
- Bogen NQ-E7010 and NQ-P0100 product pages and spec sheets (bogen.com).
- Viking DNA-510 product manual (ipphone-warehouse.com/content/pdf/viking/).
- Algo 8373 user guide (docs.algosolutions.com), 8301 product sheet (algosolutions.com), 8180 product sheet (noctel.com/assets/files/Algo_8180_PS.pdf).
- TPU-B series: Full Compass and reseller summaries (Bogen's own manual link is dead); terminal names (TEL T/R, 70 V, COM, GND) are as already in Plot's V10.
- Downloaded copies: `lens/docs/`.
