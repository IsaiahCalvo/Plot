# Paging and intercom: how school systems work, and what Plot should draw by default

> Copied into the repo 2026-10-02 from the research scratchpad, scrubbed of customer names, people outside EDC, prices and IP addresses. Photo and crop paths (`lens/...`) name the research folder, which is not in the repo. Plot's built defaults: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

Research for Plot, 2026-10-02. Builds on `DEEP-PAGING.md` (EDC demo wall) and the repo files `docs/reference/products/bogen.md`, `algo.md`, `valcom.md`, `lens.md`, `docs/spec/v2/cable-codes.md`, and `src/document/typical-gen/presets/av-*.ts`.

How sure each answer is:

- **High**: a maker's manual or spec sheet says it, or EDC's own quotes show it.
- **Medium**: common trade practice, or two sources agree, but no EDC proof.
- **Low**: my best guess. Isaiah or a field tech should confirm.

## 0. What EDC really sells (ClickUp evidence)

ClickUp hit its daily 300-call limit after one search (resets about 4 h after 17:30 UTC). The one search did return attachment links that download without a login, so I read six EDC paging files from the Sales Engineering space. No customer names, people or prices are copied here.

What they show (**High** for EDC practice):

1. EDC prices paging with a Bogen "Nyquist Calc" spreadsheet. It has two tabs: **C4000** (commercial) and **E7000** (education). Every filled-in quote I opened, including three school buildings, used the **C4000** tab, not E7000.
2. The usual job is a **head-end replacement for a customer with an existing system**. There is a line item with exactly that name. EDC keeps the old speaker wire and speakers and swaps the rack.
3. A typical C4000 head end on those quotes:
   - NQ-SYSCTRL Nyquist system controller (1)
   - C4000 software bundle B1 (3 zones) or B2 (9 zones)
   - NQ-E7010 I/O controller (1): contact inputs and relay outputs
   - NQ-T1100 admin phone (1)
   - NQ-P0100 4-channel matrix mixer preamp (1)
   - Nyquist amps: NQ-A4060-G2 (×2 or ×3) or NQ-A4120-G2 (×1 or ×2)
   - Bogen DDU250 desk paging mic (1)
   - Grandstream HT813 ATA (FXS + FXO) to tie in the phone system
   - TL-SG1016PE 16-port switch with 8 PoE ports
   - EDC rack shelf (up to 4 devices each), 10U wall cabinet MA-EWR-10-17SD, 1500 VA UPS with a wall shelf
   - Sapling wall-mount bell controller (on the school quotes)
   - Optional: NQ-C4000API "Routines API" license. This is most likely how LENS IP fires Nyquist routines over the network.
4. Quote labor lines say "CAT6 Cable Run", not speaker cable. EDC prices new Cat6 drops one at a time and **reuses** speaker wire.
5. A 2026 EDC paging design sheet (a warehouse, not a school) shows the method plainly. Notes on the plan say "EDC to tone zone wires, label and confirm reusability and wattage load". New areas get "new speaker cabling" and 70 V horns. Each zone is written as "N horns, estimated W" and lands on one amp channel ("To CH1 on A4300-G2 (1)"), with the amps run bridged.
6. The E7000 tab lists NQ-E7030 analog station bridges and CA15C analog call switches. Those parts are on the price list, but none of the quotes I opened used them.

What I could not see: task descriptions, comments, and which gauge of speaker cable EDC quotes. ClickUp was locked. **Rerun after the reset**: open the tasks named in the search for paging jobs (several "(Paging)" school tasks and a "PA Headend Replacement" task) and read their scope text and bill of materials.

## 1. Paging and intercom, in plain English

**Paging** is one-way. One person talks and many rooms listen: an office announcement, a bell tone, a lockdown message, music. It is built from a source (phone, mic, bell timer, LENS), a controller that picks the zones, amplifiers, and speakers. (**High**)

**Intercom** is two-way. The office talks to one room, and the teacher answers without touching anything. The ceiling speaker works as the microphone ("talkback"). In old analog systems the speaker is half-duplex: only one side talks at a time. The office presses to talk and lets go to listen. (**High**: Bogen NQ-E7030 sheet: "half-duplex mode, using the speaker as the talkback pickup".)

**Call-in switch.** This is a button in the classroom, usually by the door. The teacher presses it to call the office, and the call shows up on the admin console or admin phone. Bogen call-in switches have three levels: normal, urgent and emergency. (**High**: Bogen C4000 feature list, "3 Call Priorities for Call Switch (Normal, Urgent, Emergency)"; MCTWA sheet.)

**Admin console.** This is the office station that answers call-ins, makes zone pages and all-calls, and runs bells. Old systems had a master console (Bogen MCP35A, Rauland Telecenter console). Nyquist uses an admin phone (NQ-T1100) or a web page. (**High**)

**Zones.** A zone is a group of speakers that pages together: one hallway, a wing, the gym, outdoors. **All-call** pages every zone at once. **Emergency all-call** is the top priority: it cuts off every other page, intercom call and music. (**High**: PCM2000 sheet, "Emergency all-facility page override"; Nyquist feature lists, "Emergency All Call Paging".)

**Bells and tones.** A schedule plays a tone to chosen zones at class change. The source is the paging system's own scheduler (Nyquist, PCM2000 "shift change"), or a Sapling or American Time master clock that closes a relay. (**High**)

**Background music (BGM).** Music plays in zones that nobody is paging, and a page mutes it. Schools rarely use it. (**Medium**)

### 1a. The four system types EDC is likely to install

| # | Type | What it is | When EDC uses it | How sure |
|---|---|---|---|---|
| 1 | **Nyquist head-end swap on existing 70 V wire** | A new Nyquist controller and Nyquist amps (NQ-A4060-G2, A4120-G2, A4300-G2) drive the old 70 V speaker zones. One amp channel feeds one zone. The phone system pages over SIP or through an ATA | Most quotes. Old Bogen, Valcom or Dukane amplifier paging that still has good speaker wire | **High** (EDC quotes) |
| 2 | **Nyquist E7000 with analog station bridges** | NQ-E7030 bridges take over an old two-way intercom: 24 classroom stations per bridge, each a 25 V speaker plus a call-in switch, on the old wire | Schools that already have classroom intercom (Bogen Multicom 2000 or Quantum, Rauland, Telecor) and want to keep talkback and call-in without new cable | **Medium** (Bogen sheet; on EDC's price list, not seen on a quote) |
| 3 | **Nyquist IP speakers on Cat6** | Every speaker is a PoE network device (NQ-S1810CT-T1 ceiling, NQ-S1810WT-G3 wall) with its own amp and talkback mic. A digital call switch (NQ-E7020-G2) hangs off the speaker on a short CAN cable | New buildings, big renovations, or areas with no usable wire. Also single added rooms on a Nyquist site | **High** (Bogen; on EDC's price list) |
| 4 | **Algo SIP endpoints, on the phone system or InformaCast** | Algo boxes register as phone extensions or join multicast. The 8301 or 8373 feeds an old amplifier, the 8180 or 8186 is a loud ringer or horn, and the 8128 is a strobe | Customer keeps the old amp but moved to VoIP phones. LENS IP needs to reach old paging. Single horns, strobes, or outdoor ringers | **High** (Algo docs; on the EDC demo wall) |

Systems EDC will **meet** but should not design by default:

- **Legacy Bogen analog**: PCM2000 zone controller with TPU amps (one-way). Multicom 2000 or Quantum (two-way classroom intercom with an MCP35A console). EDC services these, adds a zone or speaker, and replaces them with type 1 or 2. (**High**: on the demo wall.)
- **Valcom**: often "self-amplified" one-way speakers. Each speaker gets a 4-conductor run: one audio pair plus one -24 VDC power pair. Valcom talkback speakers need only one twisted pair, under 800 ft. Newer Valcom IP speakers are PoE. If Plot meets self-amplified Valcom, do not put it on a 70 V zone. (**High**: Valcom one-way design guide.)
- **Rauland Telecenter (U, ICT)** and **Telecor (XL, eSeries)**: school intercom systems sold through their own dealers. EDC meets these only to replace them, which is type 2 or 3. (**Medium**)

How to choose (**Medium**):

1. Good speaker wire, no classroom talkback needed: type 1.
2. Classroom talkback and call-in on old 3- or 4-wire stations: type 2, or a mix of types 1 and 2.
3. New construction, a gut renovation, or dead wire: type 3.
4. Only the phone system or LENS IP must reach an amplifier that already exists: type 4.

## 2. Cables

### 2a. 70 V and 25 V speaker line (one-way speakers, horns)

Bogen's own System Design Guide has a wire loss chart for 70 V systems. It assumes 10% of the power is lost in the wire, which is about 0.5 dB. Max run in feet, counted from the amp to the last speaker, by the total watts on that run (**High**):

| AWG | 5 W | 10 W | 15 W | 30 W | 50 W | 100 W | 200 W |
|---|---|---|---|---|---|---|---|
| 16 | 10,000 | 7,000 | 4,600 | 2,300 | 1,400 | 700 | 350 |
| 18 | 9,000 | 4,500 | 2,800 | 1,400 | 830 | 415 | 205 |
| 20 | 5,500 | 2,700 | 1,800 | 900 | 540 | 270 | 135 |
| 22 | 3,400 | 1,700 | 1,100 | 550 | 330 | 115 | 60 |
| 24 | 2,100 | 1,000 | 700 | 350 | 210 | 105 | 50 |

Bogen: "try to keep the system power lost in the wires to 10% or less ... less power at the speaker is the only negative effect". This chart **replaces** the stricter table in `DEEP-PAGING.md` §4e. That table used about 6% of the load impedance, which is closer to 0.25 dB.

For 25 V lines, the same watts draw 2.8 times the current, so the allowed length is about 1/8 of the 70 V figure. (**High**, physics: (70/25)² ≈ 7.8.)

What this means for a school: a classroom zone of 10 speakers on a 1 W tap is 10 W, so 18 AWG reaches 4,500 ft. A 30 W hallway zone reaches 1,400 ft on 18 AWG. Only big horn zones (gym, outdoor, 100 W and up) need 16 AWG or larger.

**Default: U1 = 18 AWG 2-conductor, plenum (CMP), unshielded.** Plot moves a run to **16 AWG** (new code U1H) only when the chart says 18 AWG is too long. Above 16 AWG, the checker says to split the zone, not to use 14 or 12. (**Medium-High**: Bogen chart plus trade practice. Bogen does not name a default gauge. EDC's own gauge is not proven, see §0.)

Today Plot uses 16 AWG for all speaker lines (`cable-types.ts` U1). That is safe but costs more and is harder to land on speaker leads. Keep 16/2 as the upgrade code.

### 2b. Classroom intercom station (25 V speaker plus call-in switch)

- Bogen NQ-E7030 sheet: Cat5 or better works, but "it is not advisable to use category wiring for two-way intercom stations" where there is interference. Bogen recommends **West Penn #357, Belden #8724, or equivalent**. (**High**)
- West Penn 357 is **22 AWG, 4 conductors: one shielded pair plus one unshielded pair**, stranded, with a drain wire. The plenum version is West Penn 25357B. (**High**: distributor listings.)
- Why that shape: the shielded pair carries the speaker, which is also the talkback microphone, so it must be quiet. The unshielded pair carries the call switch contact. The Bogen System Design Guide says a shield "is particularly useful when speakers are to be used as microphones in talk back applications". The Bogen CA19 call switch: red to the station annunciator, black to station ground, and "the shield must not be grounded at any point other than the system head-end". (**High**)
- Old Multicom systems used 3 wires (speaker pair plus an annunciator lead). Bogen's MCTWA adapter cut that to 2 wires. Expect to find 2, 3 or 4 conductors in the field. (**High**: MCTWA sheet.)

**Default: new code U5 = 22 AWG 2-pair, 1 pair shielded (West Penn 25357B plenum or equal).** S+S on the shielded pair. A+G on the second pair. The drain wire lands at the head end only. (**High**)

### 2c. Other paging cables

| Code | Use | Default cable | Source and confidence |
|---|---|---|---|
| A1 | IP speakers (Nyquist, Algo, Valcom IP), Nyquist amps, controllers, admin phone, ATA | Cat6, 23 AWG, 4 pairs, plenum, one home run per device to an IDF PoE switch, 328 ft (100 m) channel limit | Nyquist NQ-S1810CT-T1 is PoE 802.3af Class 3. Algo 8180, 8186, 8128 and 8301 are Class 0 (15.4 W budget). EDC quotes "CAT6 Cable Run" per drop. **High** |
| U2 | Nyquist digital call switch to IP speaker (CAN bus: 5V, CH, CL, G) | Cat5e or Cat6. CH and CL on one twisted pair. Last switch has its termination switch ON | Bogen NQ-E7020 manual. **High**. Fine to fold into A1 if EDC pulls only Cat6 |
| U3 | Dry contact: LENS relay to E7010 input, Algo relay input, bell clock relay, call button | 18 AWG 2-conductor (22 AWG is fine under 500 ft) | Low current, any gauge works. **Medium** |
| U4 | Line-level audio: preamp or ATA to amp, Algo 8301 line out, DNA-510 to PCM override | 22 AWG 1 pair **shielded** with drain (Belden 8451 type) | Bogen guide: balanced audio uses 2-conductor shielded cable, with the shield grounded at one end. **High** |
| U5 | Two-way classroom station (§2b) | 22 AWG 2 pair, 1 pair shielded (West Penn 357 / 25357B) | Bogen NQ-E7030. **High** |
| U1 / U1H | 70 V or 25 V speaker line | 18/2 by default, 16/2 when the chart says so | §2a |
| (rack) | Amp to controller, short patches | 18/2 or factory cords, no field tag | **Medium** |

Do not put 70 V speaker lines in the same cable or sheath as phone or data pairs. Bogen warns about crosstalk. (**High**)

## 3. How LENS ties into paging

LENS has to make every speaker play the lockdown message at once, ahead of anything else. It can reach paging in four ways, from oldest to newest:

| Path | How | Typical | Confidence |
|---|---|---|---|
| **LENS-2 to legacy analog (PCM2000)** | A LENS relay triggers a Viking DNA-510. The DNA-510 audio out goes into the PCM2000 **OVERRIDE** input, which is an "all-zone override page". Its trigger relay can also close the PCM **EM/SC** input | DEEP-PAGING §4m | **Medium**: the trigger was seen on the demo wall; the override is inferred from the PCM2000 sheet |
| **LENS to Nyquist by contact** | A LENS relay contact goes to an **NQ-E7010 input**. A Nyquist routine plays the stored lockdown message as an **emergency all-call** | New: "LENS into Nyquist E7010" | **Medium-High**: the E7010 is on every EDC Nyquist quote, and the E7010 inputs are documented to start routines |
| **LENS IP to Nyquist over the network** | The NQ-C4000API "Routines API" license lets a third-party server start Nyquist routines. EDC lists it as an option | No wiring; show it as a dashed network line on the riser | **Low-Medium**: inferred from the license name on EDC's quote |
| **LENS IP to Algo or InformaCast** | The InformaCast server sends SIP or multicast to Algo 8180, 8186 and 8128 endpoints. An **Algo 8301 per amplifier** puts the message on old analog amps. Algo: multicast "can stream audio to individual amplifiers or ... all call page zone"; "one paging adapter is bridged to each amplifier" | DEEP-PAGING V11, V12 | **High** for the Algo behavior |

**Priority rule (High):** the LENS message is always an **emergency all-call**. On a PCM2000 it goes in by OVERRIDE, not the normal page port. On Nyquist it is an emergency-priority routine. With Algo, use the emergency multicast group (top priority). An emergency page cuts in on normal pages, intercom and bells.

**Phone page, all-call or by zone (Medium):**

- **Default: the phone system's page code is all-call.** A plain PBX page port or ATA FXS has no zone choice. Bogen's guide notes that "not all paging ports will produce DTMF tones", which zone paging needs. A page from a phone plays everywhere unless set up otherwise.
- **Zone paging from a phone** needs a zone controller that takes digits. A PCM2000 caller dials the zone after it answers. On Nyquist each zone is its own SIP extension. With Algo, each multicast zone is a separate extension or page group.
- Plot should draw the phone tie-in as one line ("phone system page, all-call") and list zone codes in the zone schedule only when the job has zone paging.

## 4. Default parts

### 4a. New school paging job (type 1 or 3, Nyquist C4000; matches EDC's own quotes)

Head end (10U wall cabinet in the MDF), **High** from EDC quotes:

| Qty rule | Part | Note |
|---|---|---|
| 1 | NQ-SYSCTRL Nyquist system controller | |
| 1 | NQ-C4000-B1 (≤3 zones) or B2 (≤9 zones); B3 ≤24 | Picked from the zone count |
| 1 | NQ-E7010 I/O controller | LENS input, bell or strobe outputs |
| 1 | NQ-T1100 admin phone | Office |
| 1 | NQ-P0100 matrix mixer preamp | Mic and music inputs |
| 1 | Bogen DDU250 desk mic | Office |
| per zones | NQ-A4060-G2 (2 × 120 W at 70 V, bridged) or NQ-A4120-G2 (2 × 240 W at 70 V) | One bridged channel per 70 V zone. In 4-channel mode it is 25 V or 4 Ω only |
| 1 | Grandstream HT813 ATA | Phone system tie-in (FXO/FXS) when not SIP |
| 1 | TL-SG1016PE (8 PoE) | Head-end switch |
| 1 per 4 devices | EDC rack shelf | |
| 1 | MA-EWR-10-17SD 10U wall cabinet | |
| 1 + shelf | 1500 VA UPS, wall shelf | |
| 1 (schools) | Sapling wall-mount bell controller | Bells |

Field devices: **Nyquist type 3** uses NQ-S1810CT-T1 in the classroom ceiling (RE84 back box, TB8 bridge), NQ-S1810WT-G3 on the wall, and NQ-E7020-G2 at the door, with A1 Cat6 to the IDF. **Analog type 1** uses Bogen S86T725PG8WBR ceiling speakers (1 W @ 70 V in classrooms, 2 W in halls), WBS8T725 wall baffles, SPT15A or BDT30A horns for gyms and outdoors, and AT35A volume controls. (**Medium**: these are Plot's current V-family parts; tap picks follow Bogen's chart, 1 W for low noise and 4 W for medium noise.)

### 4b. Add-on to an existing Bogen system

| Situation | Default parts | Confidence |
|---|---|---|
| Add speakers to an existing 70 V zone | Same model as the zone (S86T725PG8WBR ceiling or WBS8T725 wall), same tap voltage, 18/2 U1 landed in parallel at the nearest speaker. The checker re-adds the zone watts against the amp | **High** |
| Add a zone to a PCM2000 | One PCMZPM (3 zones) on the existing CPU. The zone's speakers ride the existing TPU if watts allow; otherwise add a TPU-100B (or TPU60B / TPU35B by load) | **High** (PCM2000 sheet: 3 zones per module, 9 per CPU, total up to 250 W) |
| VoIP phones replaced the PBX page port | Algo 8301 per amplifier (line out to amp or PCM page port, relay to contact start) | **High** |
| One amp, 3 zones, no zone controller | Algo 8373 (switches up to 500 W at 70 V) | **High** |
| LENS must reach the old system | LENS-2: DNA-510 into PCM OVERRIDE. LENS IP: Algo 8301 into the same OVERRIDE input | **Medium** |
| Add a classroom intercom station on Multicom / Quantum | 25 V speaker on its 25 V tap plus a CA15C call switch, on U5. If the head end is past repair, quote NQ-E7030 bridges (24 stations, 120 W each, ≤40 W per port, all at 25 V) | **Medium** |
| One room or area on a Nyquist site | IP speaker on A1, or NQ-GA10P plus an analog speaker | **High** |

## 5. What Plot should generate

### 5a. Riser (one page per building)

- **Left: the head end.** Show the phone system (by others), ATA, Nyquist controller or PCM2000, preamp, amps with channel numbers, E7010, switch, UPS and bell controller in the MDF cabinet. LENS sits beside it.
- **Lines out.** Draw one line per 70 V zone, tagged `U1-Z3` (or U1H). Each zone ends in a bubble that reads: "Zone 3 Halls, 12 speakers, 24 W @ 70 V, Amp 1 Ch 2". Draw E7030 stations as one bundled U5 line per floor with a station count. Draw IP speakers as A1 lines to the IDF switch with a count. Draw call switches as U2 off their speaker.
- **LENS.** One U3 contact line into the E7010 (or DNA-510), and for analog, one U4 audio line into the OVERRIDE input. Label the line "Emergency all-call".
- **Phone.** One line from the phone system to the ATA or controller, labeled "Page code: all-call" by default.

### 5b. Zone schedule (new)

| Zone # | Name | Type (paging / intercom / all-call member) | Fed by (amp, channel) | Line V | Speakers | Tap W total | Channel W | Load % | Cable | Longest run ft | Max allowed ft | Page code |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

The defaults name the zones the way schools do: "All Call", "Classrooms Wing A", "Halls", "Gym", "Cafeteria", "Outdoor", "Offices". Every zone is in All Call unless someone turns it off.

### 5c. Amplifier schedule (new)

Amp tag, model, mode (bridged 70 V / 4-channel 25 V), channel, watts per channel, zone, total tap W, load % (target ≤ 80%), input (Nyquist network / P0100 out / 8301), power circuit and UPS.

### 5d. Station schedule (E7030 sites)

Bridge #, port 1–24, room, 25 V tap, call switch (yes or no, analog or digital), W. Bridge total ≤ 120 W, port ≤ 40 W.

### 5e. Wiring typicals (terminal to terminal)

Keep V1–V10. Add these:

| Typical | Rows (from → to, cable) | Source |
|---|---|---|
| **V11 Nyquist amp zone** | NQ-A40x0-G2 CH n (bridged + / −) → zone strip + / − (U1). Strip → speaker tap lead (e.g. Blue 1 W @ 70 V) and Black COM, looped speaker to speaker. No end-of-line device | Bogen amp sheet; T725 tap table |
| **V12 Algo 8301 into PCM2000 / TPU** | As DEEP-PAGING §4i | CyberData 930671D, Bogen drawing |
| **V13 Algo 8373 three zones** | As DEEP-PAGING §4j | Algo 8373 guide |
| **V14 E7030 station** | E7030 port n S, S → 25 V speaker tap and COM (U5 shielded pair). A, G → call switch (U5 second pair). Drain at the bridge only | Bogen E7030 sheet, CA19 manual |
| **V15 LENS to Nyquist** | LENS relay NO / C → E7010 input n / G (U3). E7010 output n → strobe relay (U3) | E7010 sheet |
| **V16 LENS-2 to PCM2000** | As DEEP-PAGING §4m | Viking DNA-510, PCM2000 |
| **V17 Nyquist head end** | Controller, P0100, amps, E7010, ATA, switch, UPS in the 10U cabinet; Cat6 patches; P0100 line out → amp in (U4) | EDC quotes |

### 5f. Checker rules

1. **Amp load.** Sum of taps on a channel ≤ 80% of the channel's rated watts. Warn above 80%, error above 100%. Message: "Amp 1 Ch 2 carries 104 W of speakers on a 120 W channel. Move some speakers or use a bigger amp." (**High**: trade rule of 20% headroom.)
2. **Wire loss.** Look up the zone's watts and longest run in the Bogen chart (§2a). Fail when the run is longer than the chart allows for the gauge. Message: "Zone 3 has 96 W on 600 ft of 18/2. Use 16/2 or split the zone." 25 V lines use the chart length ÷ 8. (**High**)
3. **One line voltage per zone.** No 25 V-only lead (Orange, Red, Brown) on a 70 V zone. No 70 V-only lead (White, Grey, Violet) on a 25 V zone. NQ-A in 4-channel mode cannot feed 70 V. (**High**)
4. **E7030 limits.** A port is ≤ 40 W; a bridge is ≤ 120 W; there are ≤ 24 stations per bridge; everything is 25 V. (**High**)
5. **8373 limit.** The total through it is ≤ 500 W at 70 V. (**High**)
6. **Priority.** Every LENS or emergency source must land on an emergency input (PCM OVERRIDE, E7010 routine flagged emergency, emergency multicast group). Error if LENS lands on a normal page input. (**Medium**)
7. **All-call coverage.** Every speaker belongs to a zone, and every zone is in All Call. Warn when a zone is left out. (**Medium**)
8. **Talkback cable.** A two-way station on unshielded cable gets a warning, not an error, because Bogen allows Cat5. (**High**)
9. **CAN bus.** The last E7020 on a bus has termination ON. (**High**)
10. **PoE.** Total Class 3 speakers (13 W budget each) on a switch fit its PoE budget. (**Medium**)

## 6. Open questions for Isaiah (one line each, with my pick)

1. EDC pulls 18/2 for normal speaker runs and 16/2 only for long or heavy runs. I'll set that unless you say EDC always pulls 16/2.
2. Plot will treat the phone page code as all-call, and zones are picked only on the Nyquist phone or a dialed code.
3. LENS reaches Nyquist through an E7010 contact input by default, with the API as an option. I'll draw it that way unless EDC wires it differently.
4. School jobs use the C4000 tab, as on every quote I opened. I'll default to C4000 and offer E7000 only when classroom call-in is wanted.

## Sources

- Bogen System Design Guide (wire loss chart, talkback shield, phone page ports): https://www.bogen.com/sites/default/files/2021-02/SysDsgn.pdf
- Bogen NQ-E7030 spec sheet: https://bogen.com/sites/default/files/2024-08/NQ-E7030%20Spec%20Sheet.pdf
- Bogen MCTWA spec sheet: https://www.bogen.com/sites/default/files/2021-01/mctwa_specsheet.pdf
- Bogen CA19 call switch manual: https://www.bogen.com/sites/default/files/2021-01/ca19-call-in-switch_manual.pdf
- Bogen C4000 feature list: https://www.bogen.com/sites/default/files/wp-content/uploads/bogen-ip/C4000-Series-Feature-List-740-00113A_NYQUIST.pdf
- NQ-A4060-G2 / A4120-G2 / A4300-G2 spec sheet: https://www.bogen.com/sites/default/files/2025-12/740-00153C%20NQ-A4060-G2_A4120-G2_A4300-G2%20Spec%20Sheet.pdf; resellers: https://www.thetelecomspot.com/products/bogen-nq-a4060-g2-nyquist-ip-paging-system-amplifier-70v-2ch-x-120w-25v-4ch-x-60w-2ru-ip-power, https://www.fullcompass.com/prod/620302-bogen-nq-a4120-g2-nyquist-ip-paging-system-amplifier-70v-2ch-x-240w
- West Penn 357 / 25357B: https://www.showmecables.com/4-conductor-22-awg-stranded-2-shielded-2-unshielded-pvc-west-penn-part-357, https://nassaunationalcable.com/products/west-penn-25357b-22-awg-2c-shielded-22-awg-2c-unshielded-7x30-stranded-bc-plenum-cmp-intercom-audio-cable
- Algo 8301 and 8373: https://www.algosolutions.com/resources/product-sheets/8373, https://algo.tt5.studiothink.com/resources/product-resources/algo-8373-vs-8301
- Valcom one-way paging design: https://www.manualslib.com/manual/538935/Valcom-One-Way-Paging-System.html
- Educational intercom spec section 27 51 23 (all-call amp sized on summed taps, ≥22 AWG, shielded speaker-mic leads): https://www.umaryland.edu/media/umb/af/dc/documents/division-27/275123-Educational-Intercomm-and-Prog-Syst2.pdf
- Rauland Telecenter school example (25 V speaker plus call switch on one Cat5): https://www.palmbeachschools.org/cms/lib/FL50010848/Centricity/Domain/419/27 51 23 Intercom Systems Existing Schools.pdf
- InformaCast SIP and multicast: https://www.singlewire.com/wp-content/uploads/InformaCast_TechnicalTrainingwithInfographics.pdf
- PCM2000, DNA-510, Algo 8180, CyberData 930671D: local copies in `lens/docs/` (see DEEP-PAGING sources).
- EDC ClickUp (Sales Engineering): six paging attachments (Nyquist Calc workbooks for school and commercial head-end replacements, one PA design sheet), read 2026-10-02. Not quoted for names or prices.
