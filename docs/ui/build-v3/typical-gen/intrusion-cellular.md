# Intrusion alarm (M6) and cellular booster (M7)

ClickUp gaps 6 and 9 (`docs/reference/edc-project-gaps.md`), built 2026-10-02. Both are EDC library typicals in family M, drawn by the new elevation generator (`src/document/typical-gen/elev-view.ts`, `elev-detail.ts`): each view puts every part at its own height and place, as its maker's stencil at one true scale, and the wiring draws each cable from terminal to terminal.

Renders: `review/lib-m6-intrusion-plot.png`, `review/lib-m7-cellular-plot.png` (in `review/manifest.json`). Walk: `scripts/intrusion-cellular-walk.mjs`, 13 of 13 checks on a throwaway `PLOT_JOBS_ROOT`, desk and phone width. Tests: `test/intrusion-cellular.test.ts`.

## M6: Honeywell VISTA-21iP intrusion alarm

ClickUp: EDC quotes Verkada alarms first and Honeywell ProSeries as the low-cost option (`edc-project-types.md`, 17 jobs). No DMP. ProSeries (PROA7PLUS) has no wired zones, so the wired Honeywell panel is the VISTA-21iP (VISTA-21iPLTE with the LTE-21V cell module).

- **Panel**: VISTA-21iP on the backboard, 5'-0" to center; terminals by the board's numbers. Transformer 1361-GT (16.5 VAC 40 VA) on 1 and 2 over E2; battery 12 V 4 Ah on the board's red and black leads; IP on the board's RJ45 over A1; LTE-21V snaps on the board.
- **Keypad** 6160 on the ECP bus (5 Red +, 4 Black −, 6 Green data in, 7 Yellow data out) over D3, 48" to center.
- **Zone 2, door contact** 1078C on L3: Red to 11 HI, Black through 2000 Ω to 10 LO, the resistor at the contact.
- **Zone 3, motion** IS3035 on D4: power on 5 and 4; Green to 12 HI, White through 2000 Ω at terminal 4 of the detector to 13 LO. 7'-6".
- **Zone 5, glass break** FG-1625 on D4: power on 5 and 4; loop on C and EOL, the 2000 Ω between NC and EOL, as Honeywell's "Normally Closed Loop/With EOL Resistor". 7'-6".
- **Bell**: 702 siren on 3 (+) and 4 (−) over E2, Yellow steady and White, the 820 Ω across the siren (supervised bell, field *91). 8'-0".

## M7: WilsonPro Enterprise 1300 booster

ClickUp: WilsonPro 1300 / 1330 on 13 jobs; one K-12 job used 3 donors, 4 domes, 3 taps and about 500 ft of 1/2" coax. M7 draws Wilson's default common mode with one donor; split mode is a note.

- Donor 311233 (the kit's 314411) on a roof pipe mast, the mast bonded to ground.
- Surge protector 859902 where the coax enters, its ground screw on #10 AWG to the telecom ground bar.
- Amplifier on the IDF backboard, 5'-0" to center, on its own power supply into a UPS receptacle; optional Ethernet on A1.
- INSIDE port to a -10 dB tap 859119 (near dome), THRU to a 2-way splitter 859105 (two far domes); domes 304412 through the tile.
- All coax J2 (new): 1/2" plenum, 50 Ω, N connectors.

## What changed in Plot

- **Circuit checker, end-of-line supervision** (`circuit/check-supervision.ts`): a panel terminal can carry `zone` (loop, hi or lo, ohms). At rest the loop must read its resistor; the resistor must sit at the device, not at the panel; and every device contact on the loop must open or short it when it trips. Findings: Open loop, No end-of-line resistor, Wrong resistor, Resistor at the panel, Not supervised.
- **Circuit checker, lightning** (`circuit/check-surge.ts`): every coax path from a donor antenna to the amplifier must pass a surge protector whose ground screw is wired to ground. Findings: No surge protector, Ungrounded surge protector.
- Trace view reads an alarm zone round its loop, from the panel's LO screw through the resistor and device back to HI.
- AV wiring draws end-of-line resistors (in series on a conductor, across two screws, across two flying leads) and room for three or four wires on one screw.
- Plug cords in the netlist land on the jack the line names (an amplifier's INSIDE port, a splitter's output).
- Saved jobs keep a terminal's `zone`, `jack`, `blockStart` and `strip` (`typical-wiring-parse.ts`).
- Cable codes: **D4** 22/4 alarm detector (power and zone), **J2** 1/2" 50 Ω plenum coax.
- Stencils, drawn to published sizes (no maker publishes an orthographic vector drawing for these): Honeywell VISTA-21iP cabinet, 6160, IS3035/DT8035, 702, 467/NP4-12 battery; WilsonPro Enterprise 1300, 311233/314411, 304412, 859902, 859105/859119. FG-1625 and 1078C were already in the library.

## Sources

Saved under the session scratchpad (`intrusion/`, `cellular/`).

- Honeywell (Resideo) VISTA-21iPLTE Quick Installation Guide 800-25360V1A, p. 2 wiring diagram (terminal numbers, 2000 Ω zone EOLR, keypad colors, 1361-GT). [alarmgrid.com](https://www.alarmgrid.com/documents/vista-21iplte-quick-install-guide-dated-8-19)
- Honeywell VISTA-21iPLTE Installation and Setup Guide 800-25358V1A: p. 5 transformer, battery, earth ground; p. 6 bell, 820 Ω, 600 mA aux; p. 7 wire runs, 750 ft shielded; p. 8 hardwire zones, "If the EOLR is not at the end of the loop, the zone is not properly supervised"; pp. 17-18 IP and LTE-21V; p. 77 cabinet size. [alarmgrid.com](https://www.alarmgrid.com/documents/vista-21iplte-install-guide-dated-8-19)
- Honeywell 6160 data sheet (size, wire colors, 40/160 mA) and 6150/6160 guide K3590 (one wire per keypad screw). [alarmgrid.com](https://www.alarmgrid.com/documents/honeywell-6160-data-sheet)
- Honeywell IS3000/DT8000 data sheet p. 2 (IS3035 size, power, energized form A relay, 6'-9" to 8'-9"); terminal numbers from Alarm Grid's [IS3035 wiring guide](https://alarmgrid.com/faq/how-do-i-wire-an-is3035-motion-to-my-security-system).
- Honeywell FG-1625 guide 5-051-736-00 Rev C p. 1 (terminals, NC loop with EOL), p. 2 (6.5 ft, 25 ft). [alarmgrid.com](https://alarmgrid.com/documents/honeywell-fg-1625-and-fg-1625t-install-guide)
- Honeywell 702 siren guide (lead colors, 1.2 A, size). [alarmgrid.com](https://www.alarmgrid.com/documents/honeywell-702-installation-guide)
- WilsonPro Enterprise 1300/1300R Installation Guide GDE000151 Rev01: p. 1 kit, p. 5 split mode and surge protector, p. 6 common mode, p. 7 ports and power, pp. 8-9 oscillation colors, p. 42 6 ft and 8 in, 31'-9" AWS height. [wilsonamplifiers.com](https://www.wilsonamplifiers.com/content/pdfs/WilsonPro_Enterprise1300-1300R_Manual.pdf)
- Enterprise 1300 spec sheet (19 x 12 x 2.5 in, three outdoor ports, 30 W). [enter-sys.com](https://enter-sys.com/wp-content/uploads/2023/05/Enterprise-1300-1300r_spec-sheet.pdf)
- Wilson 311233 directional and 304412 dome spec sheets; Wilson Connectivity splitters and taps list (859105, 859119).

## Questions for Isaiah

1. ProSeries has no wired zones, so M6 uses the VISTA-21iP; I recommend keeping it and adding a ProSeries wireless typical later if EDC wants one.
2. Verkada BP52/BP42 is EDC's main alarm, so I recommend a Verkada alarm typical next on the same generator.
3. The panel's 4 and 5 screws carry three or four wires; I recommend pigtailing each to one wire per screw and drawing the splices.
4. I put the panel at 5'-0" and the keypad at 48" to center; I recommend those unless EDC has its own heights.
5. Alarm detectors use a new D4 (22/4) code, not L2, which means REX; I recommend keeping D4.
6. M7 uses the new J2 for every coax run, since J1 (RG6) is 75 Ω and WilsonPro is 50 Ω; I recommend J1 only for 75 Ω weBoost kits.
7. M7 draws common mode with one donor; I recommend a split-mode M8 with three donors, since EDC's school job used three.
8. The IS3035 tamper terminals are not in any sheet I found, so the tamper is not wired; I recommend checking one in the field before we add it to the loop.
9. Wilson does not publish the splitter and tap body size, so their stencils are drawn inside the box size; I recommend measuring one.
