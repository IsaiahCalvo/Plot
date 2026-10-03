# Typicals: decisions

Agreed with Isaiah on 2026-09-30, from `docs/reference/schneider/study/typicals.md`.

1. One EDC library of Typicals; each job copies the ones it uses. A job's edits stay in the job until he saves them back.
2. Keep Schneider's family letters per kind (A doors with readers, C wireless locks, N interior domes, ...). Plot gives the next free number in a family.
3. **No picture typicals.** Typicals are generated, not drawn and not cropped from old PDFs:
   - Elevations: each Block carries a mounting height (and a reference: finished floor, door frame, ceiling). Plot draws the door or wall and places each part at its height with dimensions.
   - Wiring diagrams: each Block carries named terminals. A Typical says which terminals connect and with which Cable Type. Plot lays out the boxes and draws the cable lines between terminals, labeled with the cable code. Model to copy: WireViz (GPL, behaviour only); layout: dagre (MIT) or ELK.
4. The cable fills in from the Typical, with an override that is easy to spot.
5. Each Block carries a default Typical (and so a default cable).
6. A door is one Device on the plan; its Typical lists reader, contact, REX and lock. The parts show on the door typical and the door schedule.
7. Detail sheets show only the Typicals used in the set, plus pinned ones. Plot lays them out and adds sheets as needed.
8. The split bubble (name on top, cable bottom-left, typical bottom-right) replaces the plain tag once any Device has a Typical or Cable. Either half can be unknown or not applicable, and the bubble must show that cleanly (see the open questions round).
9. Typical floors: one plan stands for a group of floors (YY in tags, schedules list real Devices per floor). Needs its own grilling round before build.
10. A Typical may point at another firm's drawing (sheet and detail number) instead of its own drawing, for cases like Rock Center's architect box layouts.
11. Device typicals first. Terminations and panel wiring belong with wall fields and panels.

## Follow-up round (2026-09-30)

- **Interim picture typicals are allowed.** Until generation is good enough, a Typical may use a crop of the matching Schneider detail as its drawing. Plot still numbers, lists, links and lays it out. Generation work runs in parallel and is always compared against the Schneider pages.
- **Unknown or none in the split bubble:** `TBD` = not decided yet, `--` = none (e.g. wireless, no cable), blank = not used on this job. Issue warns about every `TBD` before a set goes out.
- **Mounting heights:** each Block carries a default height and its reference (finished floor, top of door frame, ceiling), in the company library. A job can override one, and every typical on the job redraws.
- **No collisions, ADA kept:** when a height change makes two parts overlap (reader moved to 44" into an intercom at 44"), Plot moves the other part by rules, never outside ADA reach and protrusion limits, and says what it moved. If no legal spot exists, it flags the conflict instead of guessing.
- **Terminals** are typed once per product in the Block library from install sheets. The library starts with Schneider's common parts **and** the lines EDC sells (Verkada, i-PRO, Brivo, Bogen and the rest), researched now, not at the last minute.
- **Generated wiring must look like Schneider's:** square routing, no line crossing a door or a device, lines kept apart, series and parallel drawn correctly, end-of-line and other resistors placed where the product calls for them.
- **Cable label rule** lives on the Typical (Schneider: `CR-D-xx-yy`, xx floor, yy device number); schedules fill the real label per Device.
- **Prove it first:** one door typical (A1: single door, reader, contact, REX, strike) and one camera typical built end to end and compared with Rock Center's pages before the rest of the library.

## Library scope round (2026-10-01)

- Generated typicals print on the detail sheets (screen and PDF), not a placeholder.
- A Device whose kind has no typical form yet shows `TBD` in the bubble, and its detail column is a titled placeholder ("Typical to be issued") so the set still issues.
- Device boxes grow and shrink with their terminal count; the wiring column reflows so no box, label or wire collides with its neighbour.
- Combined and separate hardware are both first-class: an electrified lock with built-in REX, or a maglock with a separate REX motion sensor, push button, strike, exit device (crash bar), glass-break, turnstile.
- Door contexts: single, double, glass sliding, cage/gate, overhead/garage door.
- Camera typicals: interior and exterior; recessed, surface, pendant, wall, pole, corner, elevator; dome, bullet, mini, fisheye, multi-sensor, dual-lens.
- AV typicals next: Bogen ceiling and wall speakers, horns, sirens, strobes, paging amplifiers (25/70 V taps).
- Not a phone feature: typicals are built at a desk with a mouse; phone layouts get no further work here.
- Spelling: American English everywhere in the UI ("color", not "colour").

## Fidelity rule (2026-10-01)

A Plot typical is one-to-one with Schneider's. The only allowed differences: the device itself (Verkada, i-PRO, Hanwha, Axis... in place of Schneider's), crisp vector art in place of his raster crops, and text formatting Isaiah approves (e.g. line breaks). Everything else — layout, wall and ceiling construction, how the ceiling dies into the wall, wiring, junction boxes, splices, callouts, notes — matches Schneider. No "justified" differences without Isaiah's sign-off.
- Every wire goes through the junction box as Schneider draws it, so terminations can be tested there.
- A DPDT push button: one pole breaks lock power, the other sends a REX.
- Every typical is checked by an independent auditor (a model that did not build it), region by region, until it finds no unapproved difference.

## Rulings for the audits (2026-10-01)

- Terminals: every terminal is a plain open circle; filled dots only at splices (Isaiah approved, terminal-editor round). Approved difference from Schneider's slashed reader terminals.
- A Schneider reproduction keeps Schneider's own device, size, heights and door: A1 reproduces SE-011 exactly (10-terminal reader block, +24 VDC, lock and hinge at 42", 3'-6" x 8'-0" door, 3" frame face). The OSDP 4-wire reader, the 3'-0" x 7'-0" door and other EDC choices live in EDC library typicals (A1-OSDP and the like), which copy the reproduction with only the device swapped.
- Revision clouds and deltas from a Schneider job are not carried into library typicals.
- Every push button that releases a door breaks lock power on one pole; a DPDT button also sends REX on the other (applies to D5 and every other door with a button).
- AV typicals use the family letter V, and cable codes that appear in no Schneider legend.
- Galaxy's card reader (B3, D2) is right as Schneider drew it (Isaiah, who worked that job, 2026-10-02). It is an HID reader that can run Wiegand or OSDP, and it was wired for OSDP (RS-485) on four conductors. Its reader cable is L1, the four-conductor RS-485 code, not L5 (Wiegand). This closes the "8-pin Wiegand reader on four conductors" flag below.
- Cable codes: one table for every system, `docs/spec/v2/cable-codes.md` (2026-10-02). L1 is the four-conductor RS-485 reader cable, L5 the six-conductor Wiegand one (A2 tags L5, composite LW); L4 lock is two conductors; CAT 6A is A4.
- G1 strike gets a home run (Isaiah, 2026-10-01). Schneider's G1 sheet (SE-011 SEC-L07) omits it: the strike's Red/Black leads loop to an open peak and nothing powers it. Approved difference: Plot draws A1's lock cable (SEC-L01) in the free column over the strike, L4, LU-D-xx-yy, "To Lock Power Supply", with L4 tags at the junction box top and the breakout and Red/Black to the strike's two terminals. The elevation is unchanged; the strike was already on the junction box conduit.

Isaiah's door cabling rules (2026-10-01). He is EDC's field expert; these override copying Schneider. Details and renders: `docs/ui/build-v3/typical-gen/audit/doors-cabling-rules.md`.

- REX cable has four conductors: Red, Black, Green, White. Green/White carry the REX signal. Red/Black carry power from the panel to a REX that needs it (DS160 motion sensor: A5, B4, G1). Where the REX needs no power (a lock's or exit device's built-in switch, a push button: A1, A1W, A1-OSDP, B3, D2, D5), Red/Black are spare, cut and capped in the junction box. Approved difference: Galaxy B3 and D2 draw a two-conductor REX on Red/Black; Plot draws four, the REX pair on White/Green. D5 already had four but drew only two in the box; it now shows the cut Red/Black.
- Spare conductors: SE-011's way (A1 L2) on SE-011 and EDC typicals: they break out under the cable tag and stop short, with their colour words. On Galaxy typicals (B3, D2) Plot adds Galaxy's own word "Spare" under the cut ends (Galaxy Core and Shell pages 124 and 132).
- Lock cable: two conductors most of the time. Door contact cable: two conductors most of the time. Card reader cable: six conductors at times (Wiegand), four if RS-485 (OSDP). Schneider's own six-conductor reader stays where it has six. Galaxy's reader (B3, D2) on four conductors (Black, Red, White, Green, no LED leads) was flagged here; resolved 2026-10-02: it is an HID reader wired for OSDP (see Rulings for the audits).
- Lock home run: chosen per typical, per lock cable, "To Access Control Panel" or "To Lock Power Supply"; the words over the cable's label box follow. Verkada puts the access board and the lock power in one unit, so a Verkada lock goes to the access control panel. AMAG, Lenel and Genetec on Mercury or AMAG boards keep the access board and the power supply separate (EDC uses Altronix), so the lock goes to the lock power supply. Default: what each typical showed (every door's lock cable: To Lock Power Supply).
- B4 push button colours: Plot keeps the button's NO pole on L2 Green/White. SE-011 splices it onto L2 "Red / Black", and its own sensor end lands that Red on 12-30 V (+) and Black on (-), so pressing the button would join + to -. Under the four-conductor rule Red/Black are the sensor's power, Green/White the REX pair. Crop: `audit/doors-cabling-rules/b4-colors.png`.
- DS160 DIP note: one plain line under the DIP switch picture on every DS160 typical. B4 (relay 2 breaks maglock power): 1, 2, 3, 5, 6, 7 ON, a 4-second hold with timer restart. G1: 1, 3, 7 ON, as Schneider. Settings checked against Bosch's DS160/DS161 guide F01U252567-01 §4.1-4.5.
- Approved formatting difference: the pneumatic push button's name is two lines, "Pneumatic Push Button" / "(Form Z Contact)" (B4, D5 and every form Z button). SE-011 breaks it over three.

Cable-code fixes (2026-10-02, after `audit/doors-v10-final-2.md`; renders and crops in `audit/doors-cable-fixes.md`). Each cable draws every conductor its code has, and every code is a row of `cable-codes.md`.

- B3 lower REX cable (box to the inactive leaf's hinge): rule-driven difference from Galaxy p. 127, which draws it on two conductors (Red/Black). Plot draws four, as the upper L2: White/Green on the hinge pins at Galaxy's x, Red/Black rising from the regroup and cut in the box, with Galaxy's word "Spare" over them.
- G5 operator output (D1, 18/4): Red/Black on Open Input and Common, White/Green spare, stopping short under the tag, SE-011's way. EDC preset, so no source to differ from.
- T1 codes, rule-driven differences from 550 Madison p. 76: the valid outputs TS-PEDX-IN-VALID and TS-PEDX-OUT-VALID are dry relay outputs, so they take E1 (22/2, door relays) in place of Madison's L4, which is now only the lock cable. Madison's "2C#18AWG" FACP pair is E2 (18/2), already in the table, so no new row. D1 (TS-PED1-IN-Alarm, 18/4) keeps Madison's code and now shows White/Green spare. Label boxes, words and the shared-return splice are unchanged.
- Lock power supply (2026-10-02): door typicals never draw the lock power supply or the access control panel. The lock cable ends in a label, "To power supply" (AMAG, Mercury, Lenel, Genetec with Altronix) or "To access control panel" (Verkada). Power supply cabinets appear only on wall layouts and risers.
- Wall access points (2026-10-02): mount at 10 ft by default (Meraki says 10 to 15 ft; Isaiah said use the maker's guidance). You can change it per job.
- Maglock position (2026-10-02): maglocks sit on the header by default; a typical can move one to latch height when the job needs it.
- Composite door cable (2026-10-02): Prysmian CAROL "banana" cable, 4ERS1S riser by default, 4EPL1S plenum as the alternative. See `docs/reference/edc-standard-parts.md`.
- Pole cameras (2026-10-02): poles get an Altronix NetWaySP4BTWPX outdoor PoE switch with the PMK2 pole kit, fed by fiber. PhyBridge (EC10, CLEER24) is for reusing coax only.

Isaiah's answers to the audit's open questions (2026-10-02, relayed by the coordinating session):

- CD43 to CD63-E share one stencil, `dome-cd43`, without the CD63's vertical lens-bracket lines. This undoes the round-3 split of `dome-cd63`.
- Verkada panel layouts keep the termination table (panel-layouts question 5 stands as built).
- Typical floors (one plan for a group of floors, YY in tags) wait for a later grilling round.

Isaiah's answers, round 1 (2026-10-02). What changed: `docs/ui/build-v4/ANSWERS-ROUND-1.md`.

- 2026-10-02: A door with no access control panel on its floor is not flagged; doors often home-run to a panel on another floor.
- 2026-10-02: The camera schedule prints no IP column (EDC never assigns IPs); the Patching Schedule keeps the IP field.
- 2026-10-02: A second cable of one code gets no "-2" tag; the Device's tag shows the count, Schneider's way: "(2)A1", or "L,A1" for two codes.
- 2026-10-02: Site and address are typed once and shared by every Sheet, and any Sheet can keep its own (one set, several schools); Systems stays shared.
- 2026-10-02: The nurse call / call-switch bus cable (U2) is CAT 6, not Cat5e.
- 2026-10-02: A Device's Location fills from the room (Zone) it sits in; typed text wins when present.
- 2026-10-02: A cable with no part number prints its gauge and conductors ("18/4", "22/2 shielded"); the PIM data cable is any shielded twisted pair, "22/2 twisted pair, shielded" (G2), no part number.
- 2026-10-02: Agents edit jobs headless through `plot`; no app needs to be open, and an open job shows each change live.
- 2026-10-02: N13 draws no NEMA pole box round the Altronix NetWaySP4BTWPX, which is its own outdoor box; the surge protector stays inside it.
- 2026-10-02: The lock cable label stays "To Lock Power Supply".
- 2026-10-02: Plan symbols print in color by default (EDC draws on colored aerials); black symbols are an option, off by default, for black-and-white plans.
- 2026-10-02: An IDF's uplink defaults to one CAT6 to the school's existing switch; fiber only when EDC installs or replaces the backbone.

Isaiah's answers, round 2 (2026-10-02). What changed: `docs/ui/build-v4/ANSWERS-ROUND-2.md`.

- 2026-10-02: One paper size for the whole set, Arch D by default; 11 x 17 is a set-wide pick and each Sheet shrinks to fit (never per sheet type).
- 2026-10-02: A latch-retraction exit device's own supply (Von Duprin PS914) is a per-door choice, on by default as Schneider draws it; Off puts its load on the main lock supply.
- 2026-10-02: A riser Sheet holds all of a building's floors up to eight; past that, or when they do not fit, the floors split as evenly as they can (7: one Sheet, else 4 and 3), never one floor alone.
- 2026-10-02: A room's area never prints.
- 2026-10-02: A match line draws its partner on the Sheet it points to, pointing back, when both Sheets show the same plan.
- 2026-10-02: Accepted as recommended: white-filled bubbles, a dragged tag stays put, Devices rotate with a Rotation field, a cable with no far end only warns, the newest Drawing List column gets a cloud, no blank revision columns, the Legend keeps its Typicals table, the Revision Log keeps "Reflects Changes Up To", each check print replaces the last, one riser look (SE-011), a camera's Ceiling Type stays blank until typed, and a speaker line lands on a numbered amplifier zone once amplifiers have zones.
- 2026-10-02: Non-Verkada lock power defaults to the Altronix AL600ULACM; the Trove2M2 (Mercury) and LifeSafety Power FPO are the alternates.
- 2026-10-02: Verkada controllers by doors per closet: 1, AC12; 2 to 4, AC43; 5 to 8, two AC43s; 9 to 16, AC62; each TD53 intercom door is its own controller (an AC12).
- 2026-10-02: An IDF's wall rack defaults to a 12U Middle Atlantic EWR, closed and lockable; 6U, 18U and an existing rack by others are the options; it fills fiber box, cable manager, patch panel and switch pairs, then UPS.
- 2026-10-02: An IDF's uplink is one CAT6 to the existing switch, port by owner IT, inside one building; between buildings or past 300 ft it is 6-strand OM3 armored multimode fiber (N1).
- 2026-10-02: The wireless lock hub (PIM) takes one cable, not two: L1, an 18/2 for power and a 22/2 shielded twisted pair for data in one jacket, no part number ("18/2 + 22/2 twisted pair, shielded"); the G2 and E2 split is undone.
- 2026-10-02: In the parts list, a cable with no part number leaves the maker blank, not "Any".
- 2026-10-02: Card readers keep L1 (22/1P + 18/2, Remee 725936). The wireless lock hub (PIM) gets its own code, L6: one "18/2 + 22/2 twisted pair, shielded" cable per hub run, no part number, the pair to the hub's RS-485 and the 18/2 to its power.
- 2026-10-02: A TD53 intercom door needs no AC12: the TD53 is the door's own controller (EDC's ClickUp jobs, so the door is not licensed twice), and it takes no AC43 or AC62 port.
- 2026-10-02: Every page of a set prints on one paper, the Project panel's Paper pick. The Issue dialog shows that paper and has no pick of its own; `plot job issue --paper` changes the set-wide pick.
- 2026-10-02: A9 wires the TD53 as the door's own controller (TD53 install guide p.20, "Connect as an access controller"). A1 is its PoE home run. The door contact goes on IN 1 (L3) and the REX motion sensor's relay on IN 2 (L2), each with GND. Relay 1 NO and COM trigger a lock power supply's input on E1, because the TD53's relays are dry (30 VDC, 1 A). The strike runs on the supply's output on L4, fail secure on NO and COM. E2 powers the sensor from the supply's AUX output. No RS-485 goes to a panel. The circuit checker still flags the relay as an exposed release on the unsecured side; A9 keeps it as a written exception, because this is Verkada's own wiring.


School systems: LENS lockdown, paging, clocks (2026-10-02). Isaiah did not rule on these; each default below is the research's own default (`docs/reference/lens-design.md`, `paging-design.md`, `clock-design.md`), recorded as a ruling until he changes it. What was built: `docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md`.

- 2026-10-02: LENS typicals are a new kind, family X, section X ("LENS Lockdown Details"): X1 IP lockdown button, X2 wired Stopper on an IP-1522LR, X3 2-button box, X4 4-button box, X5 strobe on a head-end relay, X6 strobe on the expansion, X7 backup dialer, X8 ATS integrator, X9 power supervision, X10 Stopper on LENS-2, X11 strobe on LENS-2, X12 PA tie-in. These are the research's T1 to T12 in order; T is taken by the turnstile, and no Schneider set uses X.
- 2026-10-02: Clock typicals are a new kind, family Z, section Z ("Clock System Details"): Z1 master head end, Z2 classroom clock, Z3 gym clock with guard, Z4 two-sided corridor clock, Z5 IP clock, Z6 repeater, Z7 2-wire run, Z8 bell tie-in to a PCM2000.
- 2026-10-02: Paging adds V11 Nyquist amp zone, V12 Algo 8301 into a PCM2000, V13 Algo 8373 three zones, V14 E7030 classroom station, V15 LENS into Nyquist (NQ-E7010), V16 LENS-2 into a PCM2000, V17 Nyquist C4000 head end.
- 2026-10-02: New jobs default to LENS IP: the LENS IP Block is the head end, and the field Blocks carry X1 (LDB), X2 (LDS), X3 and X4 (BB), X5 (ST-I) and X6 (ST-E). A LENS-2 job uses the LENS-2 Block.
- 2026-10-02: LENS tags are EDC's: LDB, ST-E, ST-I, EXP, ATS, LENS, plus BB (button box) and RSS (remote status and reset station, the demo wall's "Drac" pairs; the word "Drac" never shows in the app). A wired Stopper is LDS, not LDB, so the PoE and the wired buttons never share one tag series; each tag carries its floor (ST-E-1-01), Plot's scheme.
- 2026-10-02: LENS cable codes take S: S1 strobe home run 18/2, S2 22/4, S3 22/6, S4 the LENS-2 25-pair. Dry contacts stay E1 (22/2), the ATS integrator contact E2 (18/2), IP buttons A1.
- 2026-10-02: Strobes are Tomar RECT-37 blue (RECT-16 for small halls), one 18/2 home run each, never daisy-chained, never clear. RECT-37 0.79 A and RECT-16 0.76 A are Tomar's figures (see the systems fixes rulings below).
- 2026-10-02: Estimates the checker states in its words: LENS-2 board 0.25 A; Stopper LED 0.03 A; TL-SG1016PE PoE budget 110 W; NQ-A4300-G2 600 W per channel; Sapling SAM 2-wire clock 0.05 A; wireless clock reach 150 ft indoors.
- 2026-10-02: LENS supplies count strobes at their running current and stay at 80% or less: the LENS IP head end's AL400ULXB2 (4 A) carries its I/O modules and dialer (0.97 A) plus two RECT-37 (corrected in the systems fixes below); more strobes go on a LENS expansion (AL1012ULXB 10 A, ACM8 2.5 A per output). A strobe lands on the supply its Panel field names, else on the first with room (shown "auto" in the LENS schedule).
- 2026-10-02: Battery: 4 hours standby plus 15 minutes of strobes, 80% usable, 9 Ah default. LENS is not a listed ECS, so not NFPA's 24 hours; the sheets say so.
- 2026-10-02: LENS field wiring is not supervised (no end-of-line resistors); the checker notes it. Power supervision is the X9 AC-fail and battery-fail inputs.
- 2026-10-02: Evacuate and Shelter in Place land on a third IP-1522LR, "Evacuate and Shelter" (X4). Every LENS job needs a police path; LENS IP has the InformaCast call and the dialer, LENS-2 the dialer only (a warning).
- 2026-10-02: Paging default: a Nyquist C4000 head end (V17) on the school's existing 70 V wire; new speakers take V11. U1 is now 18/2 by default; U1H (16/2) where Bogen's wire loss chart says 18/2 is too long; U4 is shielded; U5 is the E7030 station cable (22 AWG, one shielded pair and one plain, West Penn 25357B). Old jobs keep their saved U1 row.
- 2026-10-02: Paging zones are typed on the Devices: a speaker's Zone ("3 Halls"), an amplifier's Zone the zones its channels feed in order ("1, 2"). One bridged channel per 70 V zone at 80% or less. The phone page code is All Call. LENS lands on an emergency all-call input (V15, V16, V12 on OVERRIDE, or V17's NQ-E7010); the checker fails a job with LENS and paging and no such tie-in.
- 2026-10-02: Clock default: Sapling SMA 3000 master (SMA-3S0-1004-1) with the 900 MHz transmitter, SAL 16 in battery clocks; PoE clocks (SAP, Class 1, 4 W) and the 2-wire converter (SCB-100-000-1A, 3 runs, 5.5 A) are the options. Clock wire takes Y: Y1 18/2, Y2 14/2.
- 2026-10-02: Clock tags: CW, CP, CL, DW; -2 for two-sided (CW-2, CP-2); G for guarded (CWG); MC master, RPT repeater, CB converter box.
- 2026-10-02: Clock heights: classroom 8'-0" to center, gym 10'-0" with a SAG-1200 guard, a two-sided pole clock's lowest edge 7'-0" (ADA 307.2 needs 6'-8"), the master's top 6'-0".
- 2026-10-02: Bells: Nyquist runs the bell schedule; clocks and paging share the school's NTP server, and no relay cable is drawn. A PCM2000 that stays gets one 18/2 (U3) from master relay zone 1 to its EM/SC input (Z8).

Systems fixes (2026-10-02, second pass). The first LENS build guessed two numbers that gave nonsense: a LENS IP head end that held about one strobe, and a battery warning on every LENS IP job. Each ruling below rests on a maker's document, listed with its link in `docs/reference/lens-design.md` section 8.

- 2026-10-02: A RECT-37 counts 0.79 A on its supply. EDC's RECT-37 is a Tomar R37 LED lamp in the RECT-37 housing (Tomar: the housing takes "TOMAR's R37 series of LED lamps"). Tomar's R37 single-color warning light draws 0.79 A flashing (50% duty) and 1.53 A at most, at 12.8 VDC. LENS strobes run their flash pattern, so supply, fuse and battery math use 0.79 A; 1.53 A is kept as the part's peak. No longer an estimate.
- 2026-10-02: A RECT-16 counts 0.76 A, Tomar's steady-burn figure at 12 VDC (0.41 A at 24 VDC). Tomar gives no flashing figure, so Plot uses the steady one.
- 2026-10-02: The InformaCast Fusion server is off the 12 V supply. It is a small PC (Singlewire IPTA-IFS) with its own AC-DC adapter and a non-PoE LAN port, plugged into the 1500 VA UPS. It no longer counts on the AL400ULXB2 or its battery; the riser's power box lists it on the UPS. The ~1 A estimate is gone.
- 2026-10-02: The 12 V supply and battery count only what the Altronix feeds: the IP-1522LR modules (233 mA max each, AtlasIED data sheet; the cabinet feeds them 12 V beside PoE so they stay up on battery) and the K-202-DVA (500 mA, the only figure Viking gives: its adapter rating). The DNA-510 (own 13.8 VAC adapter) and the ATS integrator (own 9 VDC adapter) never count. The LENS IP head end's fixed load is 0.97 A (1.2 A with a third I/O module for Evacuate and Shelter).
- 2026-10-02: Strobes per supply at 80%: the LENS IP head end takes two RECT-37 (2.5 A of 4 A, 64%); a third makes 83% and warns. The LENS expansion (AL1012ULXB) takes ten (7.9 A of 10 A), three per ACM8 output (2.5 A). A LENS-2 takes nine, six per 5 A circuit fuse. The default LENS IP job (head end, 3 buttons, 6 strobes) lands two strobes on the head end and four on the expansion; without the expansion the head end carries 5.7 A (143%) and fails. X5 and X6 notes and the X11 note say these counts.
- 2026-10-02: Battery on the default LENS IP job: (0.97 A x 4 h + 2.5 A x 0.25 h) / 0.8 = 5.6 Ah, inside the 9 Ah battery, so no battery warning. The warning shows only when a supply really runs past it.
- 2026-10-02: Still estimates, no maker figure found: the STI Stopper LED (0.03 A; STI lists only "12-24 VAC/VDC LED"), the LENS-2 board (0.25 A). The K-202-DVA stays at its 500 mA adapter rating, an upper bound.
- 2026-10-02: EDC's 2026 design landed six RECT-37 on the head end. At Tomar's 0.79 A that is 4.7 A of strobes on a 4 A supply, so Plot keeps its 80% rule and moves the rest to the expansion.
- 2026-10-02: Head-end details draw the cabinet from the front, door removed, with its boards: X7 to X9 show the whole LENS IP cabinet as the demo wall has it (AL400ULXB2 and D-1384, Fusion server and two IP-1522LR, K-202-DVA, 9 Ah battery), the detail's own parts bold and the rest thin; X8's integrator sits beside the cabinet. V17 shows the 10U cabinet rack space by rack space with the UPS on its wall shelf under it. Z3 draws the SAG-1200 guard over the gym clock.


Decisions audit 2 rulings (2026-10-02). The coordinator's answers to what `docs/ui/build-v4/DECISIONS-AUDIT-2.md` left open or saw while rendering. Tests: `test/decisions-audit-2-rulings.test.ts`.

- 2026-10-02: Wall AP height per job. The job's mounting heights (`plot heights` and the desk's Mounting heights list) have a "wall access point" row, 10 ft (120 in) by default, measured to the AP's top edge, which is what W2 and W4 dimension. A job height moves the AP in W2 and W4; a ceiling AP (W1, W3) stays put.
- 2026-10-02: Pole cameras. The Altronix NetWaySP4BTWPX goes on a pole fed by fiber, or by more than 295 ft of copper (N13). A short copper pole (N12, Q3, S1) keeps outdoor CAT6 into a NEMA box with a surge protector; its notes say so. This replaces the "fed by fiber" wording of the pole line above and the 328 ft figure the pole notes printed.
- 2026-10-02: LENS on the wall layouts. The wall layout draws the real LENS IP cabinet (the one X7 to X9 draw, 24 x 30 x 8 in), or the LENS-2 cabinet on a LENS-2 job, in one closet: the one its head end is homed to, else the one with the most LENS Devices. When the strobes pass what the head end holds at 80%, LENS expansions (EXP, AL1012ULXB and ACM8 in a BC400) hang beside it, as many as the power rules need (an EXP on the plan is used first). No closet gets a second LENS enclosure, and no box says "size to be confirmed".
- 2026-10-02: Riser. Strobe (S) and speaker (U) runs never land in the patch panel and are never "Patch Cords". In the closet box they leave the feed before the patch panel and land on the LENS cabinet (or say "To LENS IP (MDF)" when the cabinet is in another closet) and on the paging amplifier. The patch cords take the closet's data code. Two notes that meet at the riser's top or bottom edge print on one line each ("To 5th Floor (See C03)"), so they never overlap.
- 2026-10-02: X7's 12 VDC barrel cord runs down onto the fuse block's V4+ terminal.
- 2026-10-02: Plot is a desktop app, not a phone app (Isaiah). Each slice is checked in a desktop window 1440 px wide; phone width only must not break.
- 2026-10-02: Words. Notes copied from a Schneider typical keep Schneider's wording (the fidelity rule). Every word the app shows (labels, hints, checker messages) follows `docs/ui/writing-rules.md`.

Typicals that had no drawing (2026-10-03, `docs/ui/build-v4/TYPICALS-GAPS.md`). Tests: `test/typicals-gaps.test.ts`.

- 2026-10-03: C1 is the Schlage AD-400 wireless lock alone at the door (reader, REX and door position switch in the lock, four AA batteries, 6 VDC), linked by radio to its gateway, M4. C2 stays the same lock with its PIM drawn in. The Schlage NDE is not used for C1: it talks to an ENGAGE gateway, not a PIM400-485.
- 2026-10-03: M4 is the Schlage PIM400-485 on the wall near the panel, at 7'-0" to its center, one L6 to the panel's reader port (C2's run, label PIM-xx-yy). Its reach is Schlage's 200 ft through normal walls; a typed reach still wins.
- 2026-10-03: A Device whose Typical draws no cable and takes none (a battery wireless lock) has no label and no panel termination to give, so Issue does not ask for them. A lock is in the door's prep and rack gear is in its cabinet: either counts as its back box, as does a part whose role is enclosure.
- 2026-10-03: Point-to-point radios (M8, M9) are drawn as a building section: the radio on a roof mast (by others), an Ubiquiti ETH-SP-G2 where the cable enters the building, grounded on #10 AWG to the telecom ground bar with the mast bonded to it, outdoor CAT6 (A7) to the PoE adapter on the IDF backboard, label PTP-yy-zz. M9's AF60-LR runs only on the 48 VDC adapter in its box (passive PoE, 18 W). M8 names no radio or injector.
- 2026-10-03: The AMP Block's default Typical is V18: V17's NQ-A4060-G2 on its own in a 10U wall cabinet, CAT6 (A1) to the paging switch (label AMP-yy-zz), CH 1 and CH 2 bridged on two existing 70 V zones (U1, Type V11), line cord to a UPS.

Spec facts across the library (2026-10-03). A job using every library Typical issues with no spec-fact warning. Tests: `test/spec-facts-library.test.ts`.

- 2026-10-03: Voltage reads whole words only. The old check read "Evacuate" on X4's button box as "VAC". It also reads where a cable goes: V7 and V8 home "To PoE Switch", V4 "To 120 VAC Circuit", X7's "12 VDC Barrel Cord". "Battery" counts as a voltage for a battery device.
- 2026-10-03: A data outlet (J1 to J3) and a dry-contact button box (X3, X4, wetted from the I/O module's Vout) take no power, so Issue does not ask for their voltage. A button with an LED (X2, X10) still needs one.
- 2026-10-03: Voltages added from maker data, none drawn: A2's Wiegand reader takes +12 VDC (HID Signo "+VDC", component-primer.md). V15's NQ-E7010 runs on PoE (paging-demo-wall.md: "PoE 802.3af or 48 VDC"). The DNA-510 on V16 and X12 runs on its own 13.8 VAC adapter (paging-demo-wall.md). Z8's master clock plugs into 120 VAC (clock-design.md 2, as on Z1).
- 2026-10-03: Voltages added that show on the sheet: M7's amplifier adapter goes "To 120 VAC UPS Receptacle" (Wilson: AC power adapter). Z4's key list names its two clocks battery clocks, like Z2 and Z3.
- 2026-10-03: A field cable that lands on the head end the detail draws is its panel termination: a 70 V speaker on its amplifier zone (V11), a station on the NQ-E7030 (V14), a tie-in on the I/O module, PCMTIM or PCMCPU (V15, V16, Z8), a LENS button or strobe on the cabinet's terminal strip that runs on to the I/O module, fuse block or ACM8 (X2 to X6), a LENS-2 device on its 66 block (X10, X11), a 2-wire clock on its converter (Z7). Another of the same device (V11's next speakers) is not where the line ends.
- 2026-10-03: A Device that takes no field cable has no label, panel termination or back box to give: battery wireless clocks (Z2 to Z4), the repeater on its line cord (Z6), and the LENS IP cabinet details whose wires stay in the cabinet (X7, X9). A cord or a wire inside a cabinet is not a field cable.

Decisions audit 3 rulings (2026-10-03). The coordinator's answers to what `docs/ui/build-v4/DECISIONS-AUDIT-3.md` left open or saw while rendering. Tests: `test/decisions-audit-3-rulings.test.ts`.

- 2026-10-03: LENS power has one expansion count (C6). `lensPlan` in `systems/lens-power.ts` adds the LENS expansions the power rules need (EXP-f-01 on the head end's floor, numbered after any EXP on the plan), and the checker, the LENS schedule, the riser and the wall layout all read it. Strobes past the head end land on that EXP in the schedule ("EXP-1-01 (auto)", with a row for the EXP) and on the riser. When Plot adds the EXP, the checker says so as a note ("Plot adds EXP-1-01 beside LENS-1-01 for 7 strobes ..."), not a must-fix. A must-fix stays when the user forbids expansions ("No EXP" in the head end's Model) or when one output is overloaded by strobes pinned to it by Panel, which no added EXP can take.
- 2026-10-03: Wireless lock doors (C1). A C1 lock takes no door port: it lands by radio on its gateway (M4, the nearest PIM400-485 on its plan, or the one its Panel field names), and the gateway takes one RS-485 reader port on the panel. Each lock counts as a door address on that panel. On Mercury and i-PRO the PIM lands on the reader port's TR-/TR+ with VO and GND, and wired doors plus wireless locks stay within the LP1502's 64; on AMAG it lands on TX-/TX+, 12V and 0V. A PIM serves 16 locks. A lock with no gateway says "No gateway". Sources: Schlage PIM400-485 data sheet 104447 (16 locks a PIM); Mercury LP1502 data sheet (8 PIMs on one RS-485 port, 64 wireless locks and 64 doors a controller); Verkada "Schlage AD Series Wireless Lock Setup" (help.verkada.com).
- 2026-10-03: Verkada and wireless locks. The coordinator's ruling said no Verkada controller takes a PIM400. Verkada's own setup page says the AC12 (Reader 1), AC41 (AUX cassette) and AC42 (Door 1) do, up to 4 PIMs a controller, and that "The AC62 does not support Wireless locks"; Plot's C2 is drawn to that page. Plot follows the maker: a PIM on an AC62 or AC43 raises a plain message ("No wireless locks on the AC62: ... Land the PIM on a Verkada AC12 (Reader 1) or AC42 (Door 1), or use a lock Verkada supports there."), and an AC12 or AC42 takes it with no message. Flagged for the coordinator to confirm.
- 2026-10-03: Words. Plot's own notes say what happens in active voice: "free egress is kept" is now "people can always leave from the inside" (A5 to A8 strikes and locks) or "the inside lever always lets people out" (C1, C2). Also C1 "Pull no cable to the door", V10 "it grounds the 70 V line", Z8 "the detail draws no relay cable", M6 "after you finish the wiring", M8 "This detail names no radio". Schneider-copied notes keep Schneider's wording ("shall be mounted", the Galaxy and 550 Madison pages). Review renders and `review/manifest.json` redone.
- 2026-10-03: AGENTS.md. Desktop 1440 px is the check for every slice; phone width only must not break (no sideways page scroll). This branch's AGENTS.md already says so; `main` still has the old "desktop and a phone-width viewport" lines until this branch merges.
- 2026-10-03: The wall layout draws the paging head end and the master clock: a PA Device (V17) hangs as its 10U wall cabinet (Middle Atlantic MA-EWR-10-17SD, on the UPS) and an MC Device (Z1) as the Sapling SMA-3S0-1004-1, in the closet each is homed to.
- 2026-10-03: The cable schedule names where a strobe run lands: To is the LENS cabinet (LENS-1-01 or EXP-1-01) and Terminations the output ("Strobe output 1 (IP-1522LR relay, D-1384 fuse)", "ACM8 output 2", or a LENS-2's strobe circuit A or B), from the same LENS plan.
- 2026-10-03: The riser names a gateway as a gateway: "To Schlage PIM400-485 Gateways (Typ. of 1):", not "To Wireless Locks".
- 2026-10-03: W2 and W4's junction box callout reads "4" Junction Box / For / Access Point"; the lift of SE-011 K2A had stopped at "For".

First-use rulings (2026-10-03). The coordinator's answers to the first-use friction and the items `docs/ui/build-v4/BUGHUNT-4.md` left. Tests: `test/first-use.test.ts`, `test/first-use-print.test.ts`.

- 2026-10-03: Land all. The Links pane and each closet's card show "Land all 5 cables on SW-1-01" when data cables homed to that closet have no far end. One click lands each on its own free port of the closet's switch (1 up, skipping used ports, within its port count), in tag order, as one undo step. The switch is the closet's switch equipment, else a Switch Device homed there (made a switch with ports, not a panel). A closet with neither gets a new switch, "SW-MDF", by others when its Inside words say "SW (By Others)"; the button says so ("Land 5 cables on a new SW-MDF"). Door cables are not data cables and still land on the ACP by rule (`land-all.ts`).
- 2026-10-03: A camera or access point placed after its closet has a switch lands on the next free port by itself. Nothing lands by itself on a closet with no switch.
- 2026-10-03: Verkada cameras lead the Blocks panel: CD43, CD53, CD63, CM42, CB53-E, CB63-E, CH53-E, CH63-E, CY53-E, CY63-E, CP63-E, CF83-E, then the stock C. Each takes its own library Typical (`typicals-builtin-cameras.ts`): CD43 N1, CD53 N14, CD63 N15, CM42 N7, CB53-E Q1, CB63-E Q4, CH53-E R1, CH63-E R5, CY53-E R2, CY63-E R6, CP63-E S2 (wall arm), CF83-E P1, with Verkada's maker and part number in the key and an A1 cable labeled C-yy-zz. The new five (N14, N15, Q4, R5, R6) are their sibling's detail with the camera swapped; sizes, power and lens angles come from each Verkada datasheet (docs.verkada.com, read 2026-10-03), and each draws with its sibling's art (same housing). A job from before gets the Blocks and their defaults when it opens. The stock C Block keeps Schneider's Axis N1.
- 2026-10-03: A closet's tag on the plan. "Show on plan" in a closet's card puts a boxed Text box, "MDF (120)", in the middle of the open plan; he drags it into the room. It follows the closet's name and room, goes when the closet is deleted, and a second click moves it to the plan open now. The room field's placeholder says "Room no., like 120".
- 2026-10-03: New Project asks once for Systems (the Systems Description, set on every Sheet) and Job number (optional; it prints only when typed, decision 7).
- 2026-10-03: Words. "Section O" and "Section C" read "details on the O Sheets" and "on the C Sheets". The closet's Inside field keeps the riser's words ("PP (C6), SW (By Others)", Schneider's) and says under it "The riser shows: Patch panel on C6 cable; Switch by others." "Interim picture from SE-011 Rev2 p.95" reads "A picture copied from SE-011 Rev 2, page 95 until Plot draws this one." The cable box's placeholder is "Like A1, or L, D1"; its tooltip says what (2)E1, -- and TBD mean. "From Block: blank" reads "Same as the Block (none)". "Reference to SEC-N series drawings for mounting type." stays on Schneider's N1 (it prints on the SE-011 copy, the fidelity rule); Plot's own Verkada camera Typicals say "The N details show each way to mount the camera."
- 2026-10-03: Door contacts, REX and motion on a reader door are part of the door's Typical. With no cable or Typical of their own, their plan bubble says "See CR-1-03" (the reader that carries the door's cables) instead of "-- / --", and the riser leaves them off, so no "Cable not set". A door part is on a reader door when it groups with a reader (or intercom) whose Typical is a door's, by the Door Schedule's grouping, or a motion sits within 1 in of one. A door contact or REX on no reader door, with no cable, gets an Issue warning: "DC-1-01 has no cable: it is on no reader door. Move it by its door's reader, or give it a cable."
- 2026-10-03: Gear in a closet is named by the closet and its room, "MDF (120)", everywhere: H01's panel location, G01's closet titles and enclosure schedule, and the schedules' Location for an ACP or switch. The closet is the one G01 draws the gear in.
- 2026-10-03: Riser: the right feed's count never crosses its own trunk. It sits over the feed when it fits before the trunk or the trunk runs only down; under the feed when the trunk runs only up; else it breaks at its commas into lines that fit.
- 2026-10-03: Legend: a Typical whose title is its kind's stock word ("Detail", "Layout and Wiring") lists by its subtitle alone, "Interior Fixed Mini-Dome". The Part No. column widens to its longest part number, so "24130091000" never wraps; Applications gives the room.
- 2026-10-03: G Sheets: each drawing's key numbers from 1 with no gap (G02 read 1, 3, 4: the set-wide count gave the wall layout's items the rack's numbers).
- 2026-10-03: The switch Land all makes ("SW-MDF") names the rack switch G02 draws in that closet, so G02 and the Patching Schedule name one switch the same way. H02's panel line reads "Typical for: ACP-1-01 in MDF (120)", not "ACP-1-01 (MDF (120))".
