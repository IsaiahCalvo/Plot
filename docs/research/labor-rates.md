# Labor rates (blind test set 2, KAL-612 fixes 31)

Plot's labor estimate (`plot labor show`, `plot labor export`) counts hours at EDC's own calculator rates. Every rate is
one row of `src/document/labor/rates.ts`, and `plot labor rates` lists them with the cell below. A company changes any
rate in `plot-labor-rates.json` in the jobs root. Nothing prints on a drawing Sheet.

Labor is Plot Nightly only (owner, 2026-11-23; `docs/suite/plot-nightly.md`). Three layers count: the calculator's
number below, the company table (`plot-labor-rates.json`), then the job's own change (`labor` in the `.plt`, typed in
the Labor card or `plot labor set`). Each job picks which calculators apply (`plot labor calculators`, or the Labor
card's Calculators menu); until it does, Plot turns on the ones its Devices use and the ones its Systems name. An
intercom door counts under the Intercom tool (the CMS quote tool's Labor Calculator, the same rows as AC), every row of
it, whether or not the job has a panel. `plot labor export` with no `--out` writes beside the job's PLT. "By Device"
names a tag two Buildings share with its Building ("Washington High School/IC-1-01").

Why: in blind test set 2, job 02 (OneKey) lost 5 points and job 04 (Drinq Linq) lost 15 because Plot gave no labor
(`/mnt/project-files/blind-test-2/round-1-summary.md`, gap 1).

The files, read with openpyxl (formulas and saved values):

| Short name | File (in `edc-design/`) |
| --- | --- |
| AC | 02 OneKey: `onekey_llc_V1.4wCORP_EDC Access Control Labor Calculator 070125.xlsx`, sheet LaborCalc |
| Intercom | 01 Beaufort: `2_intercom_CMS_Access_Control_Quote_Tool_06.15.2026(B_1).xlsm`, sheet Labor Calculator (the same rows as AC) |
| i-PRO | 04 Drinq Linq: `drinq_linq__reduced_ULINE_i-Pro Sourcewell Video Surveillance Calculator 3.4 (04.10.2026).xlsm`, sheets CORP PRICE and Labor Calculator |
| Verkada | 03 Lehmann: `!- Final- Lehmann School - Ladacin Networks - Verkada Calc 3.7 (8-27-2025) - 09.30.2025.xlsm`, sheet Labor Calculator |
| Nyquist | 05 Eastern Regional: `eastern_RHS_Nyquist Calc Update March 2025.xlsx`, sheet C4000; the head end replacement, maintenance and warehouse lines from blind test 3 job 03 Simon & Schuster, EDC's January 2026 update, sheet C4000 |
| LENS | 05 Eastern Regional: `Eastern Regional High School_LENS Quote Tool PAGING 1.6.xlsm`, sheet LENS Paging Calculator |
| AC V2.1.3 | Set 2 job 09 OWNCS doors: `OWNCS - Access Control Calculator - Option A.xlsm`, sheets Labor Calculator and Labor Database (V2.1.3, 09/16/2026) |
| OWNCS paging | Set 2 job 08 OWNCS: `OWNCS - Nyquist Calculator - Option A.xlsm`, which is EDC's LENS Quote Tool PAGING 1.6, sheet LENS Paging Calculator |

## Access control (AC, LaborCalc)

Each door is one column of the calculator, summed `Doors x (rows 3 to 7 + row 11)` for the door (B14) and
`Doors x (rows 8 to 10)` for wiring (B15).

| Row | Choice: hours | Plot reads it from |
| --- | --- | --- |
| C3 Installation type | NEW 1, EXISTING 0 | New door with nothing kept: NEW. A Replace door, or one that keeps a part or all its cable: EXISTING |
| C4 Reader status | KEEP 0.5, NEW 1.25, UPGRADE 0.75 | Kept reader: KEEP. Replace: UPGRADE (EDC's OneKey choice for a Hartmann swap). Else NEW |
| C5 Reader type | MULLION 0.25, KEYPAD 0.25, INTERCOM 2, OTHER 2.5 | An intercom door: INTERCOM. Any other reader: 0.25 (EDC chose MULLION for OneKey's AD34s) |
| C6 Door category | MARKED EXIT 0.75, INTERIOR 0.25, EXTERIOR 0.5, MONITOR ONLY 0.25 | No reader: MONITOR ONLY. "exterior", "outside" or "outdoor" in the Location, Door, Description or Typical title, or an outdoor Typical: EXTERIOR. Else INTERIOR |
| C7 Locking mechanism | Recessed strike 3, rim strike 2, maglock 2.5, electrified exit device 5, mortise 2, electrified handle 2, wireless 0.75 | The Typical's lock part, or the lock typed with `--lockModel` (bought, so counted, even where the Typical draws it by others). A kept lock, or one by others, adds none |
| C8 Wiring | NEW WIRING 2, REUSE 0 | Any new cable run on the door |
| C9 Distance to panel | under 25 ft 0, under 100 ft 0.5, under 300 ft 1, 300 ft and up 2 | The longest new run's length on the Cable Schedule |
| C10 Environment | Easy 0, Difficult 1 | Not known: counted as Easy, and the estimate says so |
| C11 Trim, exit device, conduit | 1, 3, 0.5, 1 by column (01's copy: 2, 3, 0.5, 1) | Not known: none, and the estimate says so |

Head end (B37 = C23:C32, B38 = C30 + C33 + C34):

| Cell | Hours | Plot reads it from |
| --- | --- | --- |
| C23 | NEW system 0.15 a door, EXISTING 0.25 a door | NEW when the job has a new controller (OneKey's Hartmann swap is NEW; Beaufort, adding to Verkada, is EXISTING) |
| C25 | 1.75 a closet | Closets that hold a controller, and closets an intercom door that is its own controller homes to (Beaufort: C25 = 1 a school, no Trove) |
| C26, C27, C29 | Verkada AC12 1, AC42 1.5, AC62 3.75 | The closet's controllers |
| C26 to C29 (i-Pro) | Mercury 1501/1502 alone 1.5, with 1 sub 3, up to 3 subs 4.5, up to 7 subs 6.5 | LP15xx boards and their MR sub boards in the closet |
| C26 (i-Pro) | 1.5, the 2-door row | Each AXIS A1210 or Sy-A1210G, at its door or in a closet (`ac.board.axis`, fixes 179): no calculator names it, and its system is not Verkada. Its doors' set-up and project management take B45 and B46's i-Pro hours, worded Genetec or Axis |
| C34 | 1.5 a CAT 6 run to a controller, at the wiring rate (B43 = B38 x B18) | Each new controller's own data runs |
| C35, B47 | 6 hours a half day of training, $900 | One, when the system is new (Beaufort, adding to a system, sold none) |
| B45 | Verkada: $112.50 a door, $75 a monitor-only door, $375 a job. i-Pro: $300, $100, $1,200 | Verkada: dollars only, as the calculator has them. i-Pro (Mercury, Lenel, AMAG, iSTAR, VertX): the same dollars as hours at B40's $250, 1.2 h, 0.4 h and 4.8 h (fixes 134) |
| B46 | Verkada $40 a door, i-Pro $50 | Verkada dollars only; i-Pro 0.2 h a door at B40 (fixes 134) |

Crews (fixes 37): door $300 (B17), wiring $180 (B18), head end $250 (B40), from V2.1.3's Labor Database (RATE.DOOR_TECH,
RATE.WIRING, RATE.HEADEND). Beaufort's quote tool (06/15/2026) has the same. OneKey's V1.4 (07/01/25) had $175, $150 and
$150. Training stays $900 a half day (B47, 6 hours at C35), so it has its own $150 crew.

### V2.1.3 rows (fixes 37, blind test 2 job 09)

The hours above are the same in V2.1.3. It adds these, each one row of `rates.ts`:

| Cell | Hours | Plot reads it from |
| --- | --- | --- |
| B6 MARKED EXIT DOOR (DOOR_CAT.MARKED_EXIT) | 0.75 a door | A door whose Typical has an exit device (EDC's OWNCS door types 1 and 2: all five marked exits carry electrified exit devices), or "marked exit", "exit door" or "egress" in its words. Before exterior |
| C7 Electrified Handle (LOCK.EL_HANDLE) | 2 a door | A lock part that reads lever, handle, cylindrical or ND80 and not mortise (OWNCS types 3 and 4: ND80EU levers) |
| J14 = ... + M25 x LOCK.EL_EXIT | 5 a leaf | Each exit device past the first on a door Typical whose lock EDC buys (a pair's second leaf; OWNCS M25 = 3) |
| M26, M27 | 5.5 field (door crew), 8 set-up (head-end crew) | A reader whose Location, Door or Description says elevator. It is no door: J2 leaves it out (OWNCS: 9 doors, 10 readers) |
| C27 HEADEND.TROVE_4DOOR, Verkada | 1.5 | Verkada AC43, the 4-door controller after the AC42 |
| C31 HEADEND.IO_BOARD | 2 a board | Mercury MR16IN and MR16OUT, no longer counted as sub reader boards (OWNCS B31 = 1, the elevator's MR16OUT). AMAG's M2150-ELEV elevator controller takes one a cab it serves, its floor relay boards (fixes 103) |
| C33 WIRING.SHIELDED | 2 a run | A closet of Mercury sub boards with no host of its own: one RS-485 trunk to the host's closet (OWNCS B33 = 1, IDF 312) |
| C27 to C29, i-Pro | 3, 4.5, 6.5 | Such a closet is its own enclosure, at the tier its sub count reaches (OWNCS: B27 for MDF's MP1502 with one MR52, B28 for IDF 312's three) |
| C34 WIRING.CAT6_CTRL ("Cat6A field runs for intercom") | 1.5 a run | Each new data run of a desk or master station |
| M28, M29 | 2 mount, 2 set-up and test (head-end crew) | Once a job with a desk or master station (OWNCS: IX-MV7-W in Main Office 102). Each station past a master and one door station adds 1 h (`ac.intercom.station`, fixes 134) |

A Mercury panel hangs as one enclosure, so its boards (MP1502 or LP1502 host, MR52, MR16) are read from the panel list;
before fixes 37 a Mercury job counted no controller, closet or set-up hours. Wireless locks (fixes 46, blind test 3 job 02, from EDC's
East Rockaway HS-MS calculator): each gateway (PIM or GWE) takes C30's 2.5 h twice, once at the head-end crew's rate
(B37) and once at the wiring crew's (B38), as the calculator sums it, plus one C33 shielded run (2 h); it is not a door,
so it takes no door, side, reader or wiring rows. Each wireless lock is a new interior door (C3, C6), with C7's
wireless lock and C32's 0.33 h at the head end, and no reader rows. East Rockaway: 46 doors, 15 gateways.

Proof, job 09 rebuilt from its plot-result PLT: 47.65 h, $8,906 before; 55.4 h, $14,220 after (two AC43 at 1.5 h, two
marked exits, the desk station's mount and set-up, V2.1.3 crews). EDC's 161 h is for 9 doors with EDC-bought locks,
an elevator and a Mercury head end; Plot's run drew 6 doors with locks by others, so the rest is the design (gaps 1, 6).

## Cameras

i-PRO, CORP PRICE (the sheet EDC priced Drinq Linq with, 89 hours, $13,350 at $150 an hour, E2):

| Cell | Task | Hours |
| --- | --- | --- |
| C3 | Indoor camera, mount and focus | 1 |
| C4 | Outdoor camera, mount and focus | 2 |
| C5 | Indoor cable run | 2 |
| C6 | NVR, rack and mount | 2 |
| C6 (Plot's `ipro.headend`) | A KVM switch, rack LCD console or VMS workstation, at the same rack and mount row (fixes 98, owner's call) | 2 |
| C7 | Configure VMS (one a job) | 8 |
| C8 | Network switch, rack, mount and configure | 5 |

A camera is indoor or outdoor as the Camera Schedule's In/Out prints it (its Location, then its Typical), not as its
model is rated: Drinq Linq's CORP PRICE counts 16 indoor cameras though most are outdoor-rated.

A reader door whose own Typical draws a new intercom door station (A49's 2N IP Verso, A41's IX-DV) takes Reader Type INTERCOM (2 h) and the station's CAT 6A run (C34), as Norwood's Door Type 1 prices a reader door with an intercom (fixes 103). On a Lenel or AMAG job the Mercury rows keep their hours and read by the panel family: "Controller, Lenel, up to 8 doors", "System set-up, AMAG".

A cable run counts only when EDC pulls it: a run whose Cable Type is marked by others (`cable edit <job> A1 --by others`) takes no run hours, camera, controller or station (fixes 98, Galaxy L345: 90 camera runs, 180 h, dropped).

Verkada, Labor Calculator (column N is set-up hours at I17:I19 $225; column O is cabling hours at I20 $160):
indoor camera O6 2 and N6 0.15; outdoor O7 4 and N7 0.15; CAT 6 run O8 2.9; switch N9 4.9; wireless radio N10 2 and
O10 6 (the i-PRO Labor Calculator's N18 and O18 are the same); training half day N13 4, one a job (C13).

Project management and the cabling minimum (fixes 38, blind test 2 jobs 04 and 06). Each camera calculator's Parts
Calculator bills five labor lines from its Labor Calculator: cabling (C16), installation (C17), configuration (C18),
project management (C19) and training (C20). On Verkada 3.7 a camera's data work prices at D7 = MROUND($225 x 0.15 h,
$5) = $35, split 60 % configuration (I7) and 40 % project management (J7); a switch's at D9 = MROUND($225 x 4.9 h, $5)
= $1,105, split 90 % installation (H9) and 10 % project management (J9). So Plot's `vk.setup` is 0.09 h a camera,
`vk.switch` 4.41 h, and `vk.pm.camera` $14 and `vk.pm.switch` $110.50 (at least `vk.pm.min`, $50, C19 = MAX(J14, E19)).
Hillsdale: 12 cameras and a switch give EDC's $278.50. Cabling is C16 = MAX(G14, E16), E16 $2,800 at 5 cameras or more,
else $1,400: Plot tops up the cameras' mount and run dollars to it (`vk.cabling.min`, `vk.cabling.min.small`).

The pole site (fixes 45, blind test 3 job 01, Carteret Chrome Park: `chrome_park_rev3.0_Verkada Calculator 3.7
(8-27-2025).xlsm`, Parts Calculator). EDC types three dollar lines under the labor block: J61 "EDC Lift Rental, 30'
Bucket Truck 2 Week Rental" $3,499 (one), J62 "Prof Services - Gridless Install Labor (2 Man 1 Day)" $2,800 each (two,
one a Gridless kit) and J63 "Prof Services - Pole Enclosure Install Labor" $2,800 (one). Plot bills `vk.lift` once a job
that hangs a Verkada camera on a pole (a pole Typical, or a Location naming a pole), `vk.gridless` a Gridless Device
(GS2, GSO or the maker's name) and `vk.pole.enclosure` a closet of kind pole. Carteret's one enclosure is the IDF at the
main panel, an outdoor closet in Plot, so Plot bills it no J63 line: owner's call (rule-evidence-audit.md, fixes 45).

i-PRO 3.4: Plot prices the hours from CORP PRICE, as EDC did on Drinq Linq. EDC left that job's Labor Calculator at 0,
so its floors stood and the Parts Calculator billed them: J59 "Prof Services - Cabling Parts & Labor" $1,400 (C24, E24)
and J62 "Project Management" $50 (C27, E27). Plot bills both once a job (`ipro.cabling.min`, `ipro.pm.min`), since fixes 140 as hours at the same dollars: 8 h of the cabling crew ($175) and 0.2 h of the head-end tech ($250). Owner's
call: whether EDC means these on top of CORP PRICE (rule-evidence-audit.md, fixes 38).

### Other makers, mounts, lifts, conduit and crew-days (fixes 90, blind test set 6)

- Axis, Hanwha and generic cameras take CORP PRICE's rows under their own calculator, `video` ("Video Calculator,
  other makers"): they record to a recorder or VMS, as i-PRO's do.
- A pendant camera (pendant mount or cap, drop pipe, light grid) and a pole camera have their own rows, `ipro.pendant`
  and `ipro.pole`, at the outdoor 2 h. Verkada prices both on its outdoor row (O7).
- In a job or Building named a garage or parking deck, an outdoor-rated camera outside an enclosed room counts outdoor.
- VMS set-up (`ipro.vms`) is one 8 h for each 32 cameras or part.
- Cameras 16 ft up or more, or on a pole, rent a lift at the Copper Calculator's tiers (C22:D22): `cam.lift.day` $600 to
  10 cameras, `cam.lift.week` $950 to 50, `cam.lift.month` $1,800 to 150, `cam.lift.months` $3,000. Verkada keeps `vk.lift`.
- New conduit counts by size and feet, under the `cabling` calculator: `cabling.conduit.075`, `.1`, `.125`, `.15` and
  `.2` at NECA's rigid steel units, 0.06 to 0.11 h a foot (Champion Fiberglass's NECA Labor Units sheet). A job with the
  GC's hand-holes, and existing conduit, count none. Past 2 in. (fixes 159): `.25`, `.3`, `.35` and `.4` at the same
  NECA units, 0.15, 0.20, 0.25 and 0.30 h a foot; a size past 4 in. is listed under No rate.
- `labor show` and the export give `manDays` (hours over 8, rounded, as the Copper and Fiber calculators' "Approx Man
  Days") and `crewDays` (a crew of two).

Proof, the four set 6 jobs from their plot-result PLTs: Battery Parking Garage 757 h to 1,255.5 h (78.5 crew-days);
Galaxy C2 and C1 361.3 h to 526.4 h; Galaxy levels 3 to 5 786.25 h to 1,070.55 h; 550 Madison 651.2 h to 949.05 h.
Owner's calls: rule-evidence-audit.md, fixes 90.

### Lenel, AMAG, big panels, elevator cabs and turnstiles (fixes 93, blind test set 6 round 2)

- Lenel's LNL boards are Mercury boards: LNL-X controllers on the Mercury controller rows, LNL-1320 and LNL-1300 as sub
  boards, LNL-1100 and LNL-1200 on the I/O row (C31), and Mercury set-up and project management (B45, B46).
- A closet past the 16-door Trove (more than one enclosure), or an AMAG closet, prices each enclosure at the Trove row
  its doors fill (B26 to B29: 2, 4, 8, 16 doors), a second Trove past 16. AMAG has no EDC row: owner's call.
- Conduit sizes read as written: 3/4", 3/4 in., 1-1/4", 1 1/4".
- A G1 cab takes the elevator rows (M26, M27); its interface panel is the elevator contractor's, not a door part.
- A T1 turnstile lane is one door with two readers: the reader rows (C4, C5) twice. No EDC row for turnstiles: owner's call.

Proof, from the round 2 PLTs: Battery Parking Garage 916.2 h to 1,211.4 h (the 3/4" conduit, 4,919 ft); Galaxy C2 and C1
537.4 h to 565.9 h, plus $18,000 Mercury set-up and $2,800 project management; Galaxy levels 3 to 5 1,027.1 h to
1,092.6 h; 550 Madison 918.8 h to 961.1 h (3 cabs, 5 lanes, IDF 1's two enclosures).

## Paging

Nyquist, C4000 (dollars, with the hours the line's own words give): E51/F51 "1 Hour Config/1 Hour Install: Analog
SB/Matrix Mixer/IO Cont/Amps - Per Device", $450, so 2 hours at $225; E50/F50 system controller, "One and a half days",
$2,700, 12 hours; E54/F54 training, "Half Day Per Location", $900, 4 hours, one a controller (B50 and B54 are both 2);
E48/F48 "CAT6 Cable Run" $465, the Verkada calculator's 2.9 hours at $160 (its E8 is MROUND(160 x 2.9, 5) = 465).

A job with a Nyquist head end or Nyquist device counts each Nyquist device at E51: "Analog SB" is the analog station
bridge, then matrix mixers, I/O controllers and amps, and E56 says "additional speakers not Included". An amplifier is
one of those devices, never a system controller: only the PA head end takes E50 and E54.

The head end's own matrix mixer (NQ-P0100), I/O controller (NQ-E7010) and phone are devices on E51 too, from the
Bill of Materials, since they are parts of the head end and not Devices on the plan (fixes 47). EDC's January 2026
calculator for Simon & Schuster (blind test 3 job 03, sheet C4000) counts 7 at row 50, "Analog SB/Matrix Mixer/IO
Cont/Amps - Per Device": four amplifiers, the mixer, the I/O controller and one more, likely the phone.

That calculator adds three fixed-price lines, which Plot bills as dollars with no hours:
- `nq.replace`, E51/F51 "EDC Nyquist HE Replacement for customer with existing system", $7,000 a head end. Plot bills it
  when paging on the job is existing, removed, replaced or relocated, or the PA head end sits in the owner's rack
  (`closet wall --rack existing`), as at Simon & Schuster (MDF "existing rack").
- `nq.maintenance`, E52/F52 "EDC Maintenance", $1,800 a head end, with a replacement only (S&S is the one job that has it).
- `nq.logistics`, C64:F64 LABORMISCCWH "Labor for Commercial Warehouse Operational Logistics", $5,600 once a job, when a
  paging device's Location reads warehouse, distribution center, loading dock or high bay.

An analog speaker (no CAT 6 run, no NQ- model) in a Nyquist job takes the LENS speaker rows below by mount, not E51
(fixes 37). EDC priced OWNCS's 85 analog speakers in its LENS Quote Tool PAGING 1.6 (rows 133 to 138, "parts only"),
with all labor on row 130 (LENSINSTALL8, 20.32 days at $1,800). The rows count under the LENS calculator when it is on,
else under the Nyquist calculator, so turning on either one gives the speakers hours. The LENS tool buys speaker wire as
parts only (LENSCC5, "Wiring Parts for Paging speakers/horns"), so a speaker wire run, an amplifier's zone run too, is
in the speakers' hours and the estimate says so, never under No rate. OWNCS, rebuilt from its plot-result PLT: 181.6 h
before, 116.3 h after (68 ceiling and 4 horn speakers at LENS rates, 4 amps and the phone at E51, the controller,
training and 4 CAT 6 runs); EDC's row 130 is 162.6 h with Option A cabling, 88 speakers and the backup path.
Owner's call: OWNCS prices its install day at $1,800 ($225 an hour), where the LENS crew in `rates.ts` is $300 (F107's
$2,400 day). Plot keeps $300; change it with `plot-labor-rates.json`.

LENS paging, LENS Paging Calculator: column P holds each speaker's hours, P92 ceiling 1, P93 wall 1.333, P94 and P95
outdoor horn 2.667, P97 and P98 angled wall 1.333, P99 to P101 ceiling and 2x2 1. E107 rounds their sum up to whole
8-hour days, F107 $2,400 a day. LENS strobes and the head end are priced a unit with no hours, so they have no rate.

ATS signboards, their integrator, wireless clocks and clock repeaters (fixes 61, blind test set 4 job 04): no EDC
calculator gives them hours, and Brigantine listed 122 clocks, 13 signs, 2 integrators and a repeater under No rate. Each takes a row of
the LENS Quote Tool PAGING 1.6 Database (Parts_Table, OWNCS Nyquist calculator, Option A): `lens.sign` and `lens.clock`
$250 a unit (row 94, LENSINSTALL1, $25 field and $225 cabling, "Drop Ceiling/Sheet Rock Wall (per item)"), and
`lens.integrator` $100 for the one beside the LENS cabinet (row 97, LENSINSTALL4, "Installation as assembly, install
within 20'"). Only an ATS on X8 (or the job's copy) buys the integrator; X15, or a sign on no Typical, is the sign alone.
The tool's own signboard row, LENSSIGN2, carries no install, and no EDC clock calculator exists, so this is an owner's
call (rule-evidence-audit.md, fixes 61). The rows count under the LENS calculator. A master clock and a converter box
take no rate.

Fixes 127 (blind test 8 job 01): `lens.clock` is now 5/6 hour of the LENS crew, the same $250 at F107's $300 an hour,
so `labor set --rate lens.clock --hours` works. A wall volume control (Bogen AT10A or AT35A) takes `lens.volume`, 1 hour
of the LENS crew (the tool's hour for one device on the speaker line, P92), and a new amplifier on an analog job takes
`nq.amp`, 2 hours (Nyquist calculator E51:F51, 1 hour set-up and 1 hour install an amp). The owner's head end kept takes
no controller hours. All three are owner's calls (rule-evidence-audit.md, fixes 127).

## Intrusion, lock-only doors and owner-furnished work (fixes 113, blind test set 7)

- Intrusion (system Intrusion, `ac.alarm.*`, under the access calculator): EDC prices an alarm on its access LaborCalc.
  Each motion sensor or contact is a "Door Type 4 (DPI ONLY)" point: 0.25 h (MONITOR ONLY), new wiring 2 h and its
  distance (0.5, 1 or 2 h), or 0.33 h at the head end when wireless. Each expander or hub 2.5 h (HEADEND.PIMS_GWE), each
  RS-485 bus run to an expander, keypad or siren 2 h (WIRING.SHIELDED), a keypad the reader rows (new, keypad), the panel
  1.75 h (the closet row) and its CAT 6 1.5 h, set-up 0.3 h of the head-end tech a sensor (CONFIG.PER_DPI, $75 at $250; fixes 140, it was dollars only). Sources: Mountainside's and
  Clifton's alarm LaborCalcs, South River ES V1.3 (H1 to H11), OWNCS V2.1.3 Labor Database.
- A door with a lock and no reader (A46), or an old door kept whole on a new board, takes its side and counts as a door;
  MONITOR ONLY is for a sensor alone. A lock-only door on a contact Block beside a reader door is its own door.
- A lock part named only "Electric Lock" reads its Typical row, so a strike there is a strike.
- A camera Typical that draws its mounts is a pendant only on a pipe view; "pendant" on a wall arm or corner bracket is
  the maker's word for the dome. Every camera run stays on CORP PRICE's one cabling row, now worded "Camera cable run,
  indoor or outdoor", as EDC put Drinq Linq's outdoor runs there too.
- No VMS set-up when every recorder is by others or owner-furnished.
- An owner-furnished Device takes install hours only: no set-up lines for it (access, elevator, intercom, VMS, Verkada
  camera, alarm). Project management, the head end and training stay. Job 02's spec: "programming ... is by others".
- Conduit past 2 in. still has no rate: a merged test pins it. NECA's GRC units for it are in rule-evidence-audit.md.

## Your own lines, demolition, kept sensors and training (fixes 144, blind test set 9)

- `labor line` adds a line no Device stands for (a rack move, a trench, a lift): hours at a crew's rate (the cabling
  crew's unless named) or flat dollars, times a quantity. It prints and exports with the other lines.
- Demolition (`demo.device` 0.5 h, `demo.headend` 1 h, cabling crew) counts each Device on the Demolition List that no
  calculator row prices; a replaced reader or keypad (C4 UPGRADE) and a takeover controller (C23 EXISTING) already take
  the old one off. No EDC calculator has a removal row; the hours are an owner's call (rule-evidence-audit.md, fixes 144).
- A kept alarm sensor on a new panel takes `ac.alarm.keep` (0.25 h: the DPI ONLY column set EXISTING, MONITOR ONLY,
  REUSE WIRING, as Mt. Holly Brainerd's LaborCalc B3 and B8 price kept doors) and its point's set-up; new wiring only
  for a new cable.
- An alarm job with no access set-up or training takes the base set-up once (`ac.alarm.setup.job`, CONFIG.BASE $375 as
  1.5 h) and one training half day a site (`ac.alarm.training`, C35). `labor set --training` sets the half days for
  every system that trains.

## Bus legs inside a closet (fixes 154, blind test set 9 round 3)

- A Bosch B208 or B299 that Plot adds in the panel's closet, or that chains on from a module before it in one closet,
  takes no bus run hours (`ac.alarm.bus`). Each comes with its SDI2 interconnect cable, and modules join in series
  (B208 installation manual 3.3, "Interconnect cable (P/N: F01U079745) (included)"; B299 installation guide 3.3). The
  access calculator counts shielded runs the same way: one trunk for a closet of sub boards with no host (OWNCS B33 = 1,
  IDF 312), none beside the host. The first module in another closet keeps its 2 h run, and a keypad its run out on the
  plan. The Cable Schedule still lists every leg. Begich (job 03) went from 17 bus runs to 5 (532 h to 508 h); Baxter
  (job 02) from 12 to 3 (880 h to 862 h).
- A DSC HSM2108 keeps its Corbus leg: it has no such cable (terminals only), and test/kal612-fixes-128 pins it.
- Checked and left, each right by its source: the sensor rows (V1.3 H6, H8, H9 and OneKey C9 add new wiring and distance
  as a door column does), the 2.5 h expander row, set-up a sensor (CONFIG.PER_DPI), the Nyquist device and run rows
  (head-end amps' runs are counted as OWNCS counted them), clock hanging, and demolition (an owner's call, fixes 144).
  Baxter's kept sensors take new wiring because the job draws them new cable (`--keep device`, not their wire): an input
  call. The rest of the gap to the scorers' sense is design and inputs, not a double count.

## No rate

Anything else EDC installs (a ground bar, a sleeve, speaker wire runs, a door operator) is listed
under `noRate` with its count and Devices, never given hours. A door operator or vestibule sequencer on a door Typical, when the job furnishes it, is
listed there too, by its doors (fixes 165); it is never priced as the door's lock.

## Fixes 165 (blind test set 10)

- M28 and M29 (intercom mount, set-up) count once a site when the riser's sites are separate: EDC runs one calculator a
  school (Beaufort's WHS and CMS). Anchorage's three schools: 2 h and 2 h each, 12 h where Plot had 8.
- `lens.keep`, 0.25 h of the LENS crew, for each kept speaker whose zone a new amplifier lists: an owner's call from the
  access calculator's kept-point row (rule-evidence-audit.md, fixes 165). Ravenwood ES: 44 speakers and horns, 11 h.
- A Demolition List row typed in a room with no head-end words takes `demo.device`: Ravenwood's 36 phones, 18 h, not 36.
- An add alternate that moves a controller up a tier prints the step between the tiers on one line.

## Fix 176 (blind test set 11): copper drops, WAPs, tray, owner Nyquist devices

- EDC Copper Calculator (Trenton McKnight, 6-11-2026), calculator `cabling`: set-up 4 h a job (C157); a wallplate's
  drop by its new data cables, 16/15, 16/12, 16/9 or 16/6 h for 1 to 4 cables (C158); the run factors F9 (average run
  past 120, 160, 200 ft: 0.05, 0.15, 0.25) and D8's warehouse 0.5; testing ROUNDUP(jacks / 7.5) h (D9, C160); 2 h a new
  rack the drops land in (A9); 0.6 h a ladder rack (B9); a third of an hour a foot of tray (C161); the total rounded up.
- `cabling.wap`, 0.56 h a WAP, and `cabling.backbone.copper`, 16/15 h each 4 pairs times the riser factor: owner's
  calls (rule-evidence-audit.md, fix 176).
- `nq.device.install`, 1 h at the Nyquist cabling crew, for an owner-furnished Nyquist device.
- `nq.volume`, 0.25 h at the Nyquist cabling crew, for a network volume controller under its own speaker (AXIS C8310 on
  V42): an owner's call (rule-evidence-audit.md, fix 180). An Axis PoE paging device takes `nq.device` or
  `nq.device.install` and `nq.run` on any job (fix 180).
- Proof on the blind test jobs: job 01 271.7 h to 369.7 h (99 cables on 55 wallplates, 83 h of drops and testing);
  job 03's 66 outlets and 15 WAPs off No rate (105 cables, 245 ft of tray, B1 riser); job 04 11 h more for 11 exterior
  cameras (indoor 15, outdoor 17 became indoor 4, outdoor 28); job 02 570 devices at $160, not $225.

## Fix 183 (blind test set 11 round 3)

- `cabling.panel`, 0.5 h of the cabling crew for each patch panel or cable manager the job buys in a closet its data
  drops land in: the Fiber Calculator's rack mount enclosure row (C101), since the Copper Calculator buys both with no
  hours row. An owner's call (rule-evidence-audit.md, fix 183). Job 01 (NCC): 6 patch panels and 3 cable managers, 4.5 h.
- A door's side reads its Typical first: A64 and A65 (an AXIS A1210 over an outside door) are EXTERIOR whatever the
  Location says. Job 01: 5 doors exterior, where 4 read interior from "Exit".
- On calculator `video`, the i-PRO camera rows' source reads "EDC Video Surveillance Calculator 3.4 (Drinq Linq)", with
  the same hours and rate ids.

## Proof: jobs 02 and 04 rebuilt from their plot-result PLT (2026-11-23)

| Job | EDC's calculator | Plot | Difference and why |
| --- | --- | --- | --- |
| 04 Drinq Linq | 89 h, $13,350 (CORP PRICE C9, E9): 16 indoor, 11 outdoor, 18 runs, NVR, VMS, switch | 74 h, $11,100: 13 indoor, 5 outdoor, 18 runs, NVR, VMS, switch | 15 h less, all from cameras: Plot's design has 3 fewer indoor and 6 fewer outdoor cameras (a design gap, not a rate gap). Runs, NVR, VMS and switch match |
| 02 OneKey | 27.85 h plus $1,747.50 set-up and PM: $6,206.25 (Hardware+ BOM G22) | 35.25 h plus $1,900: $7,562.50 | 7.4 h more. Plot counts 10 doors (the intercom door IC-1-01 too: 5.25 h with its new wiring), calls 2 reader doors exterior from their Location, where EDC put all 9 as interior (+0.5 h), and runs CAT 6 to all 3 AC42s (EDC: 2, +1.5 h); head end 10 doors (+0.15 h). Door-for-door on the 9 reader doors, Plot gives 11.75 h to EDC's 11.25 h |
