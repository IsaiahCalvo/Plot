# School clock systems: how they work and what Plot should draw

> Copied into the repo 2026-10-02 from the research scratchpad, scrubbed of customer names, people outside EDC, prices and IP addresses. Photo and crop paths (`lens/...`) name the research folder, which is not in the repo. Plot's built defaults: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

Researched 2026-10-02. Read only: no repo changes. Sources are listed at the end, numbered [S1] and so on.
Confidence marks: **High** (maker spec sheet or a photo), **Med** (maker marketing, a trade guide, or one EDC drawing), **Low** (common practice or my inference; ask Isaiah).

## 0. What EDC has, and what Plot has today

- **Demo wall (photo 47).** A Sapling master clock: red LED time, a two-line blue LCD reading "The Sapling Company / Sch: 1", and a 2 x 8 keypad. The keypad and the two-line LCD only come on the **SMA 3000 series**; the SMA 2000 has the LED only [S2][S3]. "Sch: 1" is a bell schedule number, so this unit has the optional programmable relays. A whip antenna on top means the 900 MHz wireless transmitter option. Two cables (white and black) leave the wiring cover; their far ends are hidden. **High** for SMA 3000 with transmitter; **Med** that the relays are wired to anything.
- **ClickUp (read only).** One EDC preliminary layout, "wireless clocks" for a district's new sixth-grade annex (March 2026). It shows **32 Sapling 16 in clocks**, one in every classroom, office and support room, plus **one "controller" (master clock)** in the IT area of the mechanical room. The red note reads "Bell/Clock controller equipment to be housed in IT area". No repeaters, no cable runs drawn. Clocks are orange circles with a plus sign, tag "GEN"; the controller is a box tag "ENCL". **High** for this one job. A second intake task (phones and other, another district) mentions Sapling. The ClickUp daily limit (300 calls) ran out during this research, about four hours before it resets. So I could not search further for brands, the wireless versus IP split, or other quantities. Search "clock", "Sapling", "Primex" and "American Time" again after the reset.
- **EDC job list (repo).** Clocks and bells are about 1 % of job titles: "Sapling bell controller, Bogen speaker-clocks" (`docs/reference/edc-project-types.md`). The big high school paging job had 211 Bogen NQ-S1810WBC IP speaker-clocks. EDC's website lists Sapling and American Time as partners.
- **Plot today.** `docs/reference/products/sapling.md` and `american-time.md` are thin placeholders. `ada-and-heights.md` lists the clock height as a gap. There are no clock symbols, typicals or checker rules. `src/document/closet-homes.ts` sends anything named "clock" to the paging closet. The only clock-shaped art is the Bogen NQ-S1810WBC speaker-clock stencil. `src/document/panel-layout/budget.ts` has a power budget for access control that a PoE budget could copy.

## 1. How a school clock system works (plain English)

Every clock in the building must show the same time, to the second, because the bells ring on that time. So one box, the **master clock**, gets the true time and passes it to every clock on the wall. The clocks on the wall are called **secondary clocks**.

**Where the master gets the time.** It asks a time server on the internet over the school network. That is called NTP; the master needs one Cat6 patch cable to a network switch and outbound UDP port 123 open. The Sapling master has ten time servers built in, and it can also take an in-house server or an optional GPS antenna on the roof [S2][S3]. It keeps time on its own battery for ten years if the network goes down. It changes the clocks for Daylight Saving Time by itself. **High**.

**How the time gets to the clocks.** There are four kinds of system:

| Kind | How the time travels | Cable to each clock | How the clock is powered | Who makes it |
|---|---|---|---|---|
| **Wireless (radio)** | The master's transmitter sends a radio signal. Sapling uses 915–928 MHz frequency hopping, no FCC license. Every Sapling clock also re-sends the signal to its neighbors, so the clocks form a mesh [S1][S4]. Primex uses 72 MHz, which goes through walls better but needs an FCC license [S10] | **None** | Two D-cell batteries (about 5 years), or 24 VAC / 120 VAC for clocks that must update every minute and for digital clocks [S4] | Sapling SAL (analog), SBL (digital); Primex XR / OneVue Sync; American Time SiteSync IQ; Lathem |
| **IP / PoE** | Each clock is a network device and asks the time server itself | **One Cat6 drop** to a PoE switch | PoE from the switch, 802.3af | Sapling SAP (analog), SBP (digital); American Time; Primex; Bogen and Valcom speaker-clocks |
| **Wired 2-wire digital** | The master sends time data to a **converter box**, which puts power and data on the same pair | One stranded pair, daisy-chained from clock to clock | The same pair, ±24 VDC from the converter box | Sapling SAM (analog), SBD (digital) |
| **Wired sync (old)** | A separate correction wire nudges the clocks once an hour (59-minute or 58-minute correction), or an old minute-impulse circuit steps them | Three wires: 24 VAC hot, common, and a correction wire | The same 24 VAC (or 120 VAC) circuit | Old Simplex, Edwards, Rauland, Dukane, National Time systems. Sapling clocks and masters can read these protocols, so they are used to replace a dead master on old wire [S2][S6] |

**Which kind EDC most likely installs.** Wireless Sapling first, then IP clocks that ride on Bogen paging jobs.
- Wireless Sapling: the demo wall has a Sapling master with a transmitter, and EDC's one clock layout is 32 Sapling clocks with no cable. Wireless needs no new wire in an old school, which fits EDC's renovation work. **Med-High**.
- IP speaker-clocks: on big Nyquist paging jobs the clock is part of the speaker (NQ-S1810WBC), so the clock comes with the paging drop. **High** for that job.
- Plain PoE clocks (Sapling SAP or American Time) are likely on new buildings that already pull Cat6 everywhere. **Low**: there is no EDC evidence yet.
- 2-wire and sync wire: only when EDC reuses old clock wire in an existing building. **Low**.

## 2. Default parts and cable for each connection

### 2a. Chosen default system: Sapling wireless, 900 MHz

| Part | Default model | Size and weight | Power | Cable | Confidence |
|---|---|---|---|---|---|
| Master clock | **Sapling SMA 3000, wall mount, 900 MHz transmitter, 4 relays**: `SMA-3S0-1004-1` | 17.5 W x 11.0 H x 1.75 D in, 6.5 lb; whip antenna on top | 120 VAC, 0.2 A, 20 W; 6 ft cord to a **dedicated duplex outlet on the UPS** next to it | **Cat6 patch** to a network switch port (NTP; also the web page used to set the bell schedule). Relays: see 2d | High (spec sheet) [S3]; the 4-relay choice is Med (the demo unit has a schedule) |
| Rack-mount master (option) | `SMA-3R0-1004-1` | 1 RU wide case | Same | Same, plus the **remote antenna on a 25 ft cable**, which must leave the metal rack | High [S2][S3] |
| GPS antenna (option, rarely) | Sapling bullet antenna on 3/4 in conduit | 3 in across | From the master | 75 ft cable included; 25 to 300 ft options | High [S2] |
| Wireless repeater (only when needed) | Sapling Wireless Repeater `SMA-1SR-0000-1` | 11 x 8 x 1.7 in, 7 in antenna | 120 VAC outlet | None (radio in, radio out); RS-485 optional | High [S5] |
| Network repeater (separate building on the same network) | Sapling Network Repeater | 11 x 8 x 1.7 in, 7 in antenna | 120 VAC outlet | **Cat6 drop** (gets the time from the master over the LAN) | High [S1] |
| Classroom clock | **Sapling SAL 16 in round, battery**: `SAL-4BS-16R-0` (black SlimLine ABS) | 16 in dial | 2 D cells, about 5 years | **None** | High for the part [S4]; Med for 16 in (EDC's layout uses 16 in; 12 in `SAL-4BS-12R-0` is the cheaper common choice) |
| Corridor clock, two-sided | Two SAL 12 in clocks plus double mount housing `SAH-1BD-12R-0` | Hangs from the wall or ceiling on a pole, about 20 in tall | Batteries | None | High [S4] |
| Gym and cafeteria clock | SAL 16 in plus wire guard `SAG-1200` | Guard 22.4 W x 19.4 H x 4.8 D in, 6-gauge steel rods | Batteries | None | High [S7] |
| Digital clock (gym scoreboard wall, office, cafeteria) | Sapling SBL 3100, 4 in red, 4 digits: `SBL-31S-404-1R` | Bezel 6.75 x 13.31 in; seen from 150 ft | **120 VAC** (no battery model) | **A 120 VAC outlet or a box with a 120 V feed behind the clock** (electrician's work) | High [S8] |

Notes:
- Sapling battery clocks only listen every 2 hours (or 4 in economy mode). Powered clocks listen every minute [S1][S4]. Each clock also re-sends the signal, so clocks fill gaps between the master and far rooms.
- The master needs a **free switch port, a static IP address or DHCP reservation, and outbound UDP 123** to reach its time servers [S2]. Put those on the network sheet.
- The bill of materials should add **two spare D cells per clock** only if the job asks for it. Low.

### 2b. IP / PoE clocks (new buildings, or when the owner asks for "network clocks")

| Part | Default model | PoE draw | Cable | Confidence |
|---|---|---|---|---|
| Analog IP clock | **Sapling SAP 12 in**: `SAP-4BS-12R-0` | 802.3af **Class 1**: 70 mA at 48 V, about 3.4 W. Budget 4 W at the switch | **One Cat6 drop** from the IDF PoE switch to a single-gang box (or ring) behind the clock, RJ45 jack or a patch cord through the back | High [S9] |
| Digital IP clock, 2.5 in digits | Sapling SBP 3100, 2.5 in | 125 mA at 48 V, about 6 W. Budget 7 W (Class 2) | One Cat6 drop | High [S11] |
| Digital IP clock, 4 in digits | Sapling SBP 3100, 4 in | 175 mA at 48 V, about 8.4 W. Budget 15.4 W (Class 3) | One Cat6 drop | High [S11] |
| Two-sided IP clock | Two clocks on a double mount | Two loads | **Two Cat6 drops**, one per face (American Time says "connect both cables") | High [S12] |
| Bogen speaker-clock | NQ-S1810WBC | Uses the Nyquist PoE+ budget (see the paging notes) | One Cat6 drop, already on the paging sheet | High |

The time comes from the school's NTP server or from the Sapling master acting as an NTP server (the SNTP server upgrade `SMA-000-SERV-0`) [S2]. A pure IP job does not need a master clock unless the owner wants relays for bells. Med.

### 2c. Wired clocks (reuse old wire only)

| System | Head end | Cable | Rules | Confidence |
|---|---|---|---|---|
| Sapling 2-wire digital | SMA master, RS-485 out to a **Converter Box `SCB-100-000-1A`** (11 x 7 x 3.5 in, 2 RU, 120 VAC outlet) | Stranded pair, daisy chain; the maker says "manufacturer's recommended stranded single conductors or twisted pair". Default **18 AWG 2-conductor** for short runs, **14 AWG** for long ones. Plenum where required [S6] | Up to **3 runs per converter box, 5.5 A total at ±24 VDC**. Analog and digital clocks can share a run. Only 24 V clocks (SAM ...-4, SBD) [S6][S13] | High for box limits; Med for the gauge (Sapling sizes it with its calculator spreadsheet) |
| 24 VAC sync wire (59-minute correction) | Master clock "clock circuit" output plus a 24 VAC transformer | Three conductors: 24 VAC hot, common, correction. Default 18 AWG | Voltage drop sets the length. National Time's guide allows 6 V of drop on 24 VAC (clocks run down to 18 V). Example: 20 analog clocks at 25 mA each reach 1,420 ft of 18 AWG or 2,268 ft of 16 AWG. One transformer gives 3.12 A. A two-sided clock counts as 2 clocks [S14] | Med |
| Old minute-impulse or 120 V sync | Replace; do not design new | — | Plot should draw it only as "existing, reused" | Low |

### 2d. How the clock ties into bells and paging

The bell is the tone the paging speakers play at class change. Something has to know the schedule and start that tone. There are three setups:

| Setup | What runs the bell schedule | Wire between clock and paging | When to use | Confidence |
|---|---|---|---|---|
| **Master clock relay to an old Bogen PCM2000** | The Sapling SMA 3000 schedule (up to 800 events, 255 schedule changes; relays rated 115 VAC 8 A) [S3] | One relay zone (dry contact) to the PCMCPU **EM/SC** (emergency / shift-change) trigger input. **One 2-conductor 18 AWG** (or 22 AWG) cable in the head-end rack. The PCM then plays its built-in tone to the zones [S15] | Old analog paging with a PCM2000 that stays | Med (the demo wall shows two cables leaving the master's wiring cover; far ends hidden) |
| **Master clock relay to an IP paging input** | The Sapling schedule | Relay to a Bogen **NQ-E7010** dry-contact input, or an **Algo 8301** relay input. One 2-conductor 18 AWG | Nyquist or Algo paging where the owner wants the clock to stay the bell master | Med |
| **Paging runs the bells; clock only shows time** | Nyquist (or InformaCast) bell schedule on its own server, synced to NTP | **None**. Both get time from the same NTP server, so the clocks and the bells agree | **Default for new Nyquist or IP paging jobs** | Med-High (Nyquist has built-in bell schedules; the PCM2000 itself also offers "daily master clock synchronization" and 8 timed events) |

Other relay uses: the SMA's spare relays can also switch lights or a separate 24 V bell circuit. The Sapling SBL 3300 and SBD 3300 digital clocks also have two relays each (24 VAC 1 A) [S1].

**Default chosen.** On a job with Nyquist or Algo paging, draw no relay cable and note "Bells run from the paging schedule; clocks and paging share the school's NTP server." On a job that keeps a PCM2000, draw relay zone 1 to the PCMCPU EM/SC input with one 18/2 cable and label it "Class change tone".

## 3. Mounting heights, wire guards and placement

No code sets a clock height. What exists:
- **ADA 307.2 (protruding objects).** Anything mounted between 27 in and 80 in above the floor in a walkway may stick out no more than 4 in. A flat wall clock is under 4 in deep, so it passes at any height. A **two-sided clock on a pole** sticks out about 7 in, so its **lowest edge must be at least 80 in (6 ft 8 in)** above the floor. High.
- **Owner standards.** One university standard says "eight feet high from lower clock rim, maximum 10 ft to center" in classrooms; one clock per room up to 100 seats, two in larger rooms; classroom clocks visible to both the teacher and the class (side wall typical); other rooms "above or near the entrance door" [S16]. American Time says hang the clock higher than the tallest normal thing that blocks it (students, cabinets, boards) [S17]. Med.

**Plot defaults (ask Isaiah to confirm, Low-Med):**

| Room | Clock | Height (to the center of the clock) | Guard | Where on the wall |
|---|---|---|---|---|
| Classroom, office, library, nurse, small rooms | One 16 in analog (12 in in small offices) | **8 ft 0 in** AFF, or centered 12 in above the door head when the door wall is used | No | On the wall the class faces or a side wall, where the teacher and students both see it. Not over the whiteboard projector screen. Keep clear of the speaker, the thermostat and the door swing |
| Corridor | Two-sided clock on a wall or ceiling pole, at turns and main intersections; one per long corridor run | Lowest edge **at least 7 ft 0 in** (code minimum 6 ft 8 in) | No | Where both directions of the corridor can read it |
| Gym, multipurpose room | One 16 in analog per main wall the players and bleachers face; often two (each end) | **10 ft 0 in** AFF, above the padding and the scoreboard line | **Yes, wire guard on every gym clock** (Sapling `SAG-1200` for analog, `SDG-2017` for digital) [S7]. A multipurpose room only if it sees ball play: EDC's Dover annex buys none there | Not behind a basketball hoop |
| Cafeteria, auditorium, large rooms over 100 seats | Two clocks, or one 4 in digital | 9 ft 0 in AFF | Cafeteria: guard if the owner asks | Each side, or the back wall facing the stage |
| Locker rooms, pool | Clock with guard; pool needs a sealed clock | 9 ft 0 in AFF | Yes | Low |
| Master clock | SMA wall unit | Top of the case about 6 ft AFF so the keypad is at eye level; within 6 ft of its outlet | — | Head-end room (MDF or main office). Antenna up and **outside any metal rack or cabinet**. For wireless, as central in the building as the IT room allows [S18] |
| Wireless repeater | 11 x 8 in box | High on a wall, 8 ft or more, at the far side of the building from the master or in a separate wing | — | Near a 120 V outlet |

EDC's one real layout put a clock in **every classroom and every office or support room**, none in corridors or toilets. Use that as the default room rule: one clock per classroom, office and support room; none in toilets, closets, janitor or mechanical rooms. Med.

## 4. What Plot should generate

### 4a. Symbols (floor plan)

No maker publishes clock CAD symbols (`docs/reference/products/edc-stencil-coverage.md`). Draw them, sized like the other plan symbols. Low (my design; compare with Rayon and EDC's markup).

| Device | Symbol | Tag |
|---|---|---|
| Analog clock (wireless) | Circle with two hands (12 and 3 o'clock); a small radio arc at the top right | `CW` |
| Analog clock (IP / PoE) | Same circle, a small filled triangle (data drop) at the wall side | `CP` |
| Analog clock (wired) | Same circle, no mark | `CL` |
| Digital clock | Rounded rectangle with "88:88" | `DW`, `DP`, `DL` |
| Two-sided clock | Two half circles back to back on a short stem (shows the pole) | add `-2` (e.g. `CW-2`) |
| Wire guard | Square drawn around the clock symbol with cross-hatch corners | add `G` (e.g. `CWG`) |
| Master clock | Rectangle with a clock face and an antenna mast | `MC` |
| Wireless repeater | Rectangle with an antenna mast and two radio arcs | `RPT` |
| Converter box (2-wire) | Rectangle "CB" | `CB` |
| Speaker-clock | Keep the existing Bogen NQ-S1810WBC symbol | `SPC` |

Each clock symbol carries a height callout (e.g. `8'-0" AFF`) when it differs from the sheet note.

### 4b. Riser (one per job)

From left to right:
1. Internet / district NTP server → MDF network switch (by others).
2. Switch → **master clock `MC`** by **Cat6** patch. Note: "Static IP, UDP 123 out."
3. 120 VAC UPS outlet → `MC` (and → each `RPT`, `CB`).
4. `MC` antenna → radio link (dashed zigzag line) → **"Wireless clocks: 1st floor 18, 2nd floor 14"** boxes with counts per floor or wing → `RPT` → far wing box with its count.
5. `MC` relay zone 1 → **18/2** → PCMCPU EM/SC ("class change tone"), or the note "Bells by paging schedule" when there is no relay.
6. IP clocks: IDF PoE switch → Cat6 → "IP clocks: 12" box per IDF, with the PoE watts per IDF.
7. 2-wire: `MC` RS-485 → `CB` → up to 3 runs, each with its clock count and load in amps.

### 4c. Clock schedule (table on the sheet, and an Excel tab like the Patching Schedule)

Columns: Tag · Room number and name · Type (wireless / IP / wired) · Model · Size · Faces (1 or 2) · Mounting (wall / pole / flush) · Height AFF · Guard (Y/N) · Power (battery / 120 VAC / PoE W) · Cable (none / Cat6 x1 / Cat6 x2 / 18/2) · Feeds from (MC, RPT, switch and port, CB run) · Notes.
Totals row by model, for the bill of materials: clocks by size, double mounts, guards, repeaters, converter boxes, Cat6 drops, PoE watts per switch.

### 4d. Wiring typicals

1. **Master clock head end.** SMA 3000 on the wall in the MDF: 120 VAC UPS outlet below it, Cat6 to the switch, antenna up and clear of the rack, relay zone 1 terminals to the PCMCPU EM/SC with 18/2 (or a note "no relay"). Show the wall-mount footprint 17.5 x 11 in.
2. **Wireless clock.** Elevation: clock on the wall, center at 8'-0" AFF, two D cells, "no cable". Gym version with the `SAG-1200` guard and 10'-0".
3. **Two-sided corridor clock.** Pole mount, lowest edge 7'-0" AFF (6'-8" code minimum), ADA protrusion note.
4. **IP clock.** Single-gang box (low-voltage ring) at the clock height, Cat6 from the IDF, patch cord to the clock, "802.3af Class 1, 4 W". Two-sided: two drops.
5. **Wireless repeater.** 120 VAC outlet, wall at 8'+, antenna up.
6. **2-wire run.** Converter box with 3 runs, daisy chain, 18/2 or 14/2, "5.5 A total", end-of-run clock marked.

### 4e. Checker rules

| Rule | What it checks | Level | Confidence |
|---|---|---|---|
| Room has a clock | Every classroom, office, library, gym, cafeteria and nurse room has at least one clock; large rooms over about 100 seats and gyms have two | Warn | Med |
| Gym clock has a guard | Any clock in a room named gym, locker or field house needs `G`. In a multipurpose room it is a note: ask if the room sees ball play. EDC's Dover annex layout (job 175) hangs two plain 16 in clocks in its multipurpose room | Error (gym); note (multipurpose) | High for gyms (maker sells guards for this; universal practice) |
| Pole clock height | Two-sided or flag-mounted clock: lowest edge at least 80 in AFF | Error | High (ADA 307.2) |
| One master per system | Exactly one `MC` per clock system; it has a Cat6 port and a 120 VAC outlet | Error | High |
| Antenna not in a cabinet | A rack-mount master or one inside an enclosure needs the remote antenna | Warn | High [S2] |
| Wireless reach | Each wireless clock is within the reach distance of the master, a repeater, or another powered or battery clock that itself reaches the master (walk the mesh). Default reach **150 ft indoors** through ordinary walls; a separate building always needs a repeater or network repeater. The message says to confirm with a site survey | Warn | Low (Sapling publishes only 1000 m in open space for the 1 W repeater; there is no indoor figure [S5]) |
| PoE budget | Sum of the class figures of all PoE clocks (and speakers, phones, cameras) on a switch does not pass the switch's PoE budget; use the class figure (4 W Class 1, 7 W Class 2, 15.4 W Class 3), not the typical draw | Error | High (802.3af) |
| Two drops for two faces | A two-sided IP clock has two Cat6 drops | Error | High [S12] |
| Converter box load | Each 2-wire run's clocks add up to at most 5.5 A per box across at most 3 runs; voltage at the last clock stays above 18 V | Error | High for the box; Med for the drop rule |
| Powered clock has power | A digital wireless clock or a 120 V analog clock has a 120 VAC feed shown | Error | High |
| Relay rating | A relay load is dry contact or at most 115 VAC 8 A | Error | High [S3] |
| Bell source is clear | The riser shows either a relay to paging or the note "bells by paging schedule" | Warn | Med |
| Same brand | Clocks and master are one maker (Sapling wireless clocks only hear Sapling masters; Primex 72 MHz only Primex) | Error | High |

## 5. Other makers in one line each

- **Primex (OneVue Sync).** 72 MHz radio from one transmitter (1 W internal antenna for one building; 5 W or 30 W with a roof antenna on 100 ft of cable for a campus). Needs an **FCC license** filed before install, and a site survey to place the transmitter. 120 V outlet at the transmitter, which has 8 hours of battery backup. Battery analog clocks sync six times a day. Also PoE clocks (802.3af, about 1 W) and Wi-Fi clocks [S10][S19]. High.
- **American Time.** SiteSync IQ wireless controller and remote transmitter (up to 6 wireless signal circuits), PoE clocks on a 4 in square or gang box with keyhole screws, recessed flush PoE digital clocks [S12][S20]. Med.
- **Lathem.** AirTime / RC series wireless GPS clocks with one transceiver for a building or campus [S21]. Low; not seen at EDC.
- **Bogen.** Nyquist speaker-clocks (EDC uses these) and its own master clocks (BCMA series) [S15]. Med.

## 6. Open questions for Isaiah

1. Default clock size: EDC's layout used 16 in everywhere. Is 12 in more usual in classrooms? (Recommended: keep 16 in, since that is what EDC drew.)
2. Does the demo-wall master clock drive the PCM2000 bells through a relay, or only the wireless clocks? (Recommended guess: only the clocks; Nyquist runs bells on new jobs.)
3. Classroom clock height and wall: 8 ft to center, on the wall the class faces? (Recommended: yes.)
4. Does EDC put two-sided clocks in corridors, or no corridor clocks as in the annex layout? (Recommended: none by default, add on request.)
5. Does EDC ever do a wireless site survey with Sapling before placing repeaters? (Recommended: the checker warns past 150 ft and the note says "site survey by Sapling rep".)

## Sources

- [S1] Sapling Wireless Clock System A&E specification V2.1 (Section 27 53 13), https://sapling-inc.com/wp-content/uploads/Sapling-Wireless-Clock-System-AE-Specifications-V2.1.pdf
- [S2] Sapling SMA 2000 spec sheet V8.6 and installation manual (ManualsLib), https://sapling-inc.com/wp-content/uploads/Sapling-SMA-2000-Series-Master-Clock-V8.6.pdf , https://www.manualslib.com/manual/1424884/Sapling-Sma-2000-Series.html
- [S3] Sapling SMA 3000 spec sheet V7.7, https://sapling-inc.com/wp-content/uploads/Sapling-SMA-3000-Series-Master-Clock-V7.7.pdf
- [S4] Sapling SAL wireless round clock spec V5.2, https://sapling-inc.com/wp-content/uploads/Sapling-SAL-Series-Wireless-900MHz-Round-Clock-Specifications-V5.2.pdf
- [S5] Sapling Wireless Repeater spec V4.2, https://sapling-inc.com/wp-content/uploads/Sapling-Wireless-Repeater-Specifications-V4.2.pdf
- [S6] Sapling 2-Wire and Sync-Wire A&E specifications V2.1, https://sapling-inc.com/wp-content/uploads/Sapling-2-Wire-Clock-System-AE-Specifications-V2.1.pdf , https://sapling-inc.com/wp-content/uploads/Sapling-Sync-Wire-Clock-System-AE-Specifications-V2.1.pdf
- [S7] Sapling Wire Guard spec V6.6, https://sapling-inc.com/wp-content/uploads/Sapling-Wire-Guard-Specifications-V6.6.pdf
- [S8] Sapling SBL 3000 wireless digital clock spec V4.9, https://sapling-inc.com/wp-content/uploads/Sapling-SBL-3000-Series-Digital-Wireless-Clock-V4.9.pdf
- [S9] Sapling SAP IP round clock spec V6.0, https://sapling-inc.com/wp-content/uploads/Sapling-SAP-Series-IP-Round-Clock-Specifications-V6.0.pdf
- [S10] Primex XR Time Synchronization System CSI spec (2014), https://www.sigidwiki.com/images/c/cd/XR_Time_Synchronization_System%2C_Product_Specifications.pdf ; Primex 72 MHz, https://primexinc.com/en/72mhz-technology
- [S11] Sapling SBP 3000 IP digital clock spec V2.0, https://sapling-inc.com/wp-content/uploads/Sapling-SBP-3000-Series-Digital-IP-Clock-V2.0.pdf
- [S12] American Time INST-3189 PoE double-face digital clock, https://www.american-time.com/wp-content/uploads/2021/02/INST-3189.pdf
- [S13] Sapling Converter Box spec V2.4 and SAM wired clock spec V4.5, https://sapling-inc.com/wp-content/uploads/Sapling-Converter-Box-Specifications-V2.4.pdf , https://sapling-inc.com/wp-content/uploads/Sapling-SAM-Series-Wired-Round-Clock-Specifications-V4.5.pdf
- [S14] National Time clock circuit wire sizing guide, https://www.natsco.net/wp-content/uploads/2026/04/635-Clock-Circuit-Wire-Sizing-Guide.pdf
- [S15] Bogen PCMCPU (PCM2000) features, https://www.fullcompass.com/prod/022972-bogen-pcmcpu-central-processing-unit-for-pcm2000-zone-paging-system ; repo `DEEP-PAGING.md` section 2e; Bogen master clocks, https://bogen.com/product/master-clocks/master-clock-series-bcma3000
- [S16] Western Washington University Division 27 clocks standard, https://fdo.wwu.edu/division-27-clocks
- [S17] American Time, "How high should I hang my wall clock", https://blog.american-time.com/how-high-should-i-hang-my-wall-clock
- [S18] Sapling SAL installation manual (ManualsLib), https://www.manualslib.com/manual/2375945/Sapling-Sal-Series.html
- [S19] Primex Sync PoE spec (Class 0, 1 W nominal, 2 W peak), https://primexinc.com/cdn/shop/files/PoE_Primex_Sync_Slim_Metal_Series_Analog.pdf
- [S20] American Time SiteSync IQ wireless remote transmitter, https://sweets.construction.com/manufacturer/american-time-nst152709/products/sitesync-iq-wireless-remote-transmitter-nst524159-p
- [S21] Lathem wireless clock system, https://www.facilitiesnet.com/buildingproducts/details/Wireless-Wall-Clock-System--3834
- ADA 2010 Standards 307.2 (protruding objects), https://www.access-board.gov/ada/#ada-307
- EDC evidence: demo-wall photo `lens/crops-paging/47_sapling.jpg`; ClickUp preliminary wireless clock layout (Sales Engineering list, March 2026; downloaded and viewed, not stored).
