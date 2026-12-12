# Cable codes

One table of cable codes for every system Plot draws. A new job is seeded from it (`src/document/cable-types.ts`); the typicals' default cables and the codes printed on their wiring use it. A saved `.plt` keeps the list it was saved with.

Isaiah's rules (2026-10-01 and 2026-10-02): CAT6 is always A1. REX cable has four conductors (Red, Black, Green, White). Lock cable has two. Door contact has two. Card reader has six (Wiegand) or four (RS-485 / OSDP). Each cable variant a job can mix (CAT6 and CAT6A) has its own code.

## The table

A cable with no part number prints its gauge and conductors in the part number column ("18/4", "22/2 twisted pair, shielded", "CAT 6A"), never a blank (Isaiah, 2026-10-02).

Every row is plenum, indoor unless it says otherwise (the L and LW composites are riser).

| Code | Cable | Conductors and gauge | System(s) | Source |
|---|---|---|---|---|
| A1 | Ethernet, Data (CAT 6) | 23AWG, 4 pair | Every IP device: cameras, readers' controllers, speakers, APs, intercoms, sensors | Schneider (SE-011; Galaxy, 550 Madison and Columbia use A1 for CAT 6A) |
| A4 | Ethernet, Data (CAT 6A) | 23AWG, 4 pair | Any device a job puts on CAT 6A (Wi-Fi APs, for example) | New |
| A7 | Ethernet, Data (CAT 6), outdoor and direct burial | 23AWG, 4 pair, gel-filled | Pole and parking-lot cameras (N12, Q3) | New (2026-10-02) |
| A8 | Ethernet, Data (CAT 6), outdoor, extended reach | 22AWG, 4 pair, solid, gel-filled (Paige 258320804 GameChanger) | A pole camera 295 to 656 ft out, with no pole switch | EDC Hillsdale calculator (2026-11-24) |
| A12 | Ethernet, Data (CAT 6E) | 23AWG, 4 pair, solid, 550 MHz, CMP (Southwire Category 6E CMP-LP, SPEC 13146; I99997-1A blue 1000 ft reel) | Cameras an engineer runs on "CAT6E" (Fox Lane HS E9.02); still CAT 6 to the channel: 295 ft, CAT 6 jacks and panels | New (2026-12-02, KAL-612 fixes 140) |
| C1 | Low voltage power, discrete wiring | 18AWG, 6 conductors | Access control, general | Schneider (SE-011) |
| D1 | Low voltage power, discrete wiring | 18AWG, 4 conductors | Door outputs (D2, D5, B4, G5, T1 alarm), general | Schneider (SE-011) |
| D2 | Low voltage power, discrete wiring | 22AWG, 8 conductors | General | Schneider (SE-011) |
| D3 | Alarm bus (keypad, expander), shielded | 18AWG, 4 conductors, shielded | Intrusion alarm (M6 keypad; Verkada BK22 keypad, BE32 expander, BZ32 siren strobe on RS-485, Types I1 to I3, I5) | New |
| D4 | Alarm detector (power and zone) | 22AWG, 4 conductors | Intrusion alarm (M6 motion, glass break; Verkada BR11 motion, Type I4) | New (2026-10-02) |
| E1 | Low voltage power, discrete wiring | 22AWG, 2 conductors | Door relays, dry outputs (T1 valid), general | Schneider (SE-011) |
| E2 | Low voltage power, discrete wiring | 18AWG, 2 conductors | General, fire alarm interface (T1 FACP) | Schneider (SE-011) |
| F1 | Low voltage power (intercom, devices) | 16AWG, 2 conductors | Intercom power, device power | Schneider (550 Madison F1) |
| G1 | RS-485/422 data, audio | 22AWG, 1 pair | Panel and bus wiring | Schneider (SE-011) |
| G4 | Card reader (OSDP) | 22AWG 1 pair + 18AWG 2 conductors | Access control (SE-011's second reader row) | Schneider (SE-011) |
| J1 | Coax, RG6/U | 18AWG center, RG6 | Cellular repeater, DAS (75 Ω kits) | Schneider (550 Madison J1, CCTV) |
| J2 | Coax, 1/2 in plenum (heliax), 50 Ω | N connectors | Cellular booster indoor runs (M7, WilsonPro) | New (2026-10-02) |
| J3 | Coax, Wilson-400 outdoor, 50 Ω | WilsonPro 952301 (1000 ft spool), N connectors | Cellular booster donor runs, roof antenna to surge to amplifier (M7, WilsonPro) | New (2026-11-17, Black Horse Pike gap 16) |
| K2 | HDMI video, active optical (AOC) | HDMI plugs both ends, fixed length | AV: display or projector run from the source or switcher (job 108 Riverdale board room) | New (2026-11-15) |
| K3 | HDBaseT extender run | 23AWG, 4 pair (CAT 6), shielded | AV: HDBaseT transmitter to receiver, 100 m most | New (2026-11-15) |
| L | Composite door cable ("banana"): L1, L2, L3, L4. Prysmian CAROL 4ERS1S, riser; 4EPL1S plenum as the alternative | 12 conductors | Card reader door, RS-485 reader | Schneider (SE-011), lock row fixed |
| LW | Composite door cable ("banana"): L5, L2, L3, L4. Prysmian CAROL 4ERS1S, riser; 4EPL1S plenum as the alternative | 14 conductors | Card reader door, Wiegand reader | New |
| L1 | Card reader (OSDP, RS-485). Remee 725936 | 22AWG 1 pair + 18AWG 2 conductors (4) | Access control | Schneider (SE-011) |
| L2 | Request to exit | 22AWG, 4 conductors | Access control | Schneider (SE-011) |
| L3 | Door contact | 22AWG, 2 conductors | Access control; intrusion door contacts (GRI 4460A, Type I6) | Schneider (SE-011) |
| L4 | Door lock | 18AWG, 2 conductors | Access control | Schneider (SE-011 had 4 conductors; Galaxy draws 2) |
| L5 | Card reader (Wiegand) | 22AWG, 3 pair (6) | Access control | New code; cable is Schneider's L1 on 550 Madison and Columbia |
| L6 | Wireless lock PIM. One composite cable per hub run, no part number: prints "18/2 + 22/2 twisted pair, shielded". The pair goes to the hub's RS-485, the 18/2 to its power | 18AWG 2 conductors + 22AWG 1 pair, shielded (4) | Wireless lock PIM (C2) | New (2026-10-02; L1 stays the card reader's cable) |
| N1 | Fiber optic backbone, OM3 multimode, armored. The default uplink between buildings or past 300 ft (Isaiah, 2026-10-02) | 6 strand, indoor / outdoor | Building to building, riser | Schneider (550 Madison N1, 12 strand) |
| N2 | Fiber optic backbone, single mode | 6 strand, indoor / outdoor | Building to building, riser | Schneider (550 Madison N2, 12 strand) |
| N3 | Fiber optic backbone, single mode OS2, armored, LC | 12 strand, plenum, indoor | Riser and closet to closet backbones in a building | New (2026-11-17, Trenton McKnight job 172 gap 3: EDC's scope and BOM buy 12-strand OS2 armored plenum) |
| S1 | LENS strobe home run | 18AWG, 2 conductors | LENS (X5, X6, X11): one home run per strobe to the nearest LENS supply, never daisy-chained | New (2026-10-02, lens-design.md 4) |
| S2 | LENS lockdown station (contact and LED), 2-button box, supervision pair | 22AWG, 4 conductors | LENS (X2, X3, X9, X10) | New (2026-10-02) |
| S3 | LENS 4-button box, remote status and reset station | 22AWG, 6 conductors | LENS (X4) | New (2026-10-02) |
| S4 | LENS-2 board to its 66 block (factory, in the cabinet) | 24AWG, 25 pair, CAT 3 | LENS-2 | New (2026-10-02) |
| U1 | Speaker line, 25 V / 70 V | 18AWG, 2 conductors (16AWG until 2026-10-02) | Paging | New (Plot AV); 18/2 per Bogen's wire loss chart (paging-design.md 2a) |
| U1H | Speaker line, 25 V / 70 V, long or heavy run | 16AWG, 2 conductors | Paging, where the chart says 18/2 is too long | New (2026-10-02) |
| U2 | Call switch CAN bus | 23AWG, 4 pair (CAT 6) | Paging | New (Plot AV) |
| U3 | Alert contact pair (dry contact) | 18AWG, 2 conductors | Paging, sirens | New (Plot AV) |
| U4 | Page audio, line level (tip, ring), shielded | 22AWG, 1 pair, shielded | Paging, LENS PA tie-in (X12, V12, V13, V16) | New (Plot AV); shield added 2026-10-02 |
| U5 | Classroom station (speaker and call switch) | 22AWG, 2 pair, 1 pair shielded (West Penn 25357B) | Paging (V14, NQ-E7030) | New (2026-10-02) |
| U6 | Loudspeaker line, low impedance (8 Ω) | 12AWG, 2 conductors | Sound systems: hung or wall loudspeakers on their own amplifier channel (V28) | New (2026-11-13, job 39 City of Elizabeth gym) |
| U7 | Microphone line, balanced (XLR) | 22AWG, 1 pair, shielded | Sound systems: wall mic input plate to the mixer (V29) | New (2026-11-13) |
| U8 | Volume controller lead, from its own speaker's I/O block (on demand: a job takes it when a Typical uses it) | 23AWG, 4 pair (CAT 6) | Paging: AXIS C8310 under its C1710 (V42), a few feet down the wall, no home run | New (2026-12-08, fix 180) |
| Y1 | Clock 2-wire run (power and time) | 18AWG, 2 conductors, stranded | Clocks (Z7) | New (2026-10-02) |
| Y2 | Clock 2-wire run, long | 14AWG, 2 conductors, stranded | Clocks | New (2026-10-02) |

## How the letters work

Schneider gives each kind of cable a letter and each variant a number: A data, B and G data buses, C to F power and discrete wiring, H and J coax, K video pair, L door cables, N fiber. A composite door cable is a bare letter (L on SE-011; L, M, N, O, P on Galaxy). New codes take the right letter and the next number no Schneider set uses for something else. A4 skips A2 and A3, which are CAT 5e 25-pair on 550 Madison.

## Every code in the four Schneider sets

- **SE-011 (Rock Center)**: A1 CAT 6; C1 18/6; D1 18/4; D2 22/8; E1 22/2; E2 18/2; G1 22/1P RS-485; G4 22/1P + 18/2 OSDP reader; L composite; L1 22/1P + 18/2 OSDP reader; L2 22/4 REX; L3 22/2 contact; L4 18/4 lock. Guest-room data set: A1 only.
- **550 Madison**: A1 CAT 6A; A2 and A3 CAT 5e 25-pair (riser, plenum); B1 24/2P LON; B3 22/1P Infinet; C1 18/6 access reader; D1 18/4 audio; E1 18/2 audio; F1 16/2 power; G1 22/1P, G4 22/2P, G7 18/2P RS-485; H1 RG59 indoor; H4 RG59 outdoor; J1 RG6; K1 22/1P twisted-pair video; L1 22/3P reader; L2 22/4 REX; L3 22/2 contact; L4 18/4 lock or spare (the turnstile's valid outputs, which Plot's T1 tags E1); a turnstile FACP pair written "2C#18AWG", no code (Plot's T1: E2); N1 12-strand multimode fiber; N2 12-strand single-mode fiber.
- **Columbia Site O**: A1 CAT 6A; C1 18/6 access reader; D1 18/4; E1 18/2; G4 22/2P RS-485; L1 22/3P reader; L2 22/4 REX; L3 22/2 contact; L4 18/4 lock.
- **Galaxy (310 Hudson)**: A1 CAT 6A; B1 18/6 security and sound; D1 18/4 audio; E1 22/2 audio; F1 18/2 power; G1 22/1P RS-485; L1 22/2P OSDP reader (Windy City 415110-OSDP); L2 22/2 REX; L3 22/2 contact; L4 16/2 lock under 250 ft, 14/2 over; composites L, M, N, O, P per door type.

Schneider has no separate CAT 6A code: on Galaxy, 550 Madison and Columbia, A1 is CAT 6A because the whole job was. Under Isaiah's rule A1 stays CAT 6, so CAT 6A needs A4.

## Old jobs

A `.plt` saved before this table keeps its own cable list, so it opens unchanged and its L4 row still says 4 conductors until someone edits it. Copying a library typical into an old job adds any code it is missing (A2 brings LW and L5).

## Open choices

1. CAT 6A takes A4, the first A number no Schneider set uses; I recommend A4 over A6, which reads too much like "CAT 6".
2. The Wiegand door composite is LW; I recommend keeping it, because Schneider's other single letters (M, N, O, P) already mean other things on Galaxy or 550 Madison.
3. The lock cable is 18 gauge, as SE-011 had it; I recommend 18 gauge, with 16 gauge (Galaxy) chosen per job for long runs.
4. Answered (Isaiah, 2026-10-02): the composite L and LW rows are Prysmian CAROL 4ERS1S (riser) by default, with 4EPL1S (plenum) as the alternative. Both rows print as riser.
5. Fiber rows say 6 strand; I recommend leaving the strand count editable per job, since Schneider used 12.
6. Cellular jobs also run 1/2 inch heliax or 400-series coax: added as J2 with M7 (2026-10-02). The outdoor donor runs take J3, Wilson-400 (952301), since EDC buys outdoor and plenum coax apart (2026-11-17). J1 (RG6) is 75 Ω and stays for 75 Ω kits only.
7. U2, the call-switch bus, is CAT 6, not Cat5e (Isaiah, 2026-10-02).
8. Old jobs keep their 4-conductor L4 row; I recommend leaving saved jobs alone rather than rewriting them on open.
9. LENS takes the letter S, which no Schneider set uses (2026-10-02): S1 strobe home run 18/2, S2 22/4, S3 22/6, S4 the LENS-2 25-pair. A LENS relay's dry contact stays E1 (22/2) and the ATS integrator contact E2 (18/2); IP lockdown buttons are A1.
10. Paging (2026-10-02): U1 is 18/2 by default, U1H 16/2 for the long or heavy runs Bogen's chart names; U4 is shielded; U5 is the E7030 station cable. A saved job keeps its own U1 row.
11. Clock wire takes Y (2026-10-02): W and Z read as typical families (Wi-Fi, clocks). Y1 18/2, Y2 14/2.
12. Outdoor and direct-burial CAT 6 for poles is A7 (added 2026-10-02 with the pole typicals N12 and Q3; its installation reads "Outdoor, Direct Burial").
13. Extended-reach outdoor CAT 6 is A8 (added 2026-11-24): EDC's Hillsdale calculator buys Paige GameChanger 258320804 for pole cameras up to about 650 ft from one switch. Paige rates it 2.5 Gbps and 100 W PoE to 656 ft (200 m), so Plot's long-run check gives A8 656 ft, not 295. A new job does not seed A8: it joins a job's Cable Types the first time a Device or a Typical is set to it (`device set --cable A8`, `typical edit --default-cable A8`).
14. Enhanced CAT 6 ("CAT6E") is A12 (added 2026-12-02): Fox Lane HS (blind test set 8 job 01) runs its cameras on CAT6E and the agent had only A1. A12 is the next A number no Schneider set and no Plot code uses (A2 and A3 stay skipped, A5 and A6 read like CAT 5 and CAT 6). A new job does not seed it: it joins the job the first time a Device or Typical is set to it. Southwire Category 6E CMP-LP (SPEC 13146): 23 AWG solid, 4 pair, tested to 550 MHz, UL 444 CMP.
