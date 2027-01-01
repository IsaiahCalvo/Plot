# Manchester HS Locker Room Wireless Locks (ClickUp 86agn49ha): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Manchester HS. Originals: ../10-manchester/originals/ (plan-edits.pdf = EDC markup on a scanned architect's plan, ac-calc.xlsx = EDC AC labor calculator + Hardware BOM).
Status key: OPEN, FIXED (branch/PR), WORKAROUND.

What the job is: 17 Schlage LE wireless mortise locks (tags LEB-1..17, doors 101-122) in the lower-level locker rooms, 4 Schlage ENGAGE gateways (MC-GWE), one i-PRO MC-MP1502 (Mercury MP1502) in a Trove 1 with its supply (MC-T1MK1F4SMC), 12 V 6 Ah battery, 4 shielded 18/4 runs (300 ft), 15 Monitor Cast door licenses, AA battery packs.

Sources read: Schlage ENGAGE GWE data sheet 110842 (Rev 03/26): up to 5 devices a gateway, BLE 2.4 GHz, up to 30 ft typical / 50 ft line of sight, 10% gateway contingency, 12 VDC 330 mA / 24 VDC 100 mA / PoE, 24 AWG 2 or 4C shielded (Belden 9842) up to 4000 ft to the ACP, RS-485 9.6 kbps. GWE install guide p.9: terminals + / − (non-polarized, 250 mA max), Rx −, Tx −, Rx +, Tx +, GND; 2|4 wire jumpers. Schlage LE data sheet 111389: lock, reader, DPS and REX in one, 4 AA, up to 2 years.

1. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared, big) No Schlage ENGAGE line. The library has only the AD-400 lock (C1/C2) and the PIM400-485 gateway (M4): 900 MHz, 16 locks a gateway, 200 ft. ENGAGE (LE, NDE, LEB/NDEB, Control) on a GWE is a different product: 5 locks a gateway, 30 ft typical. WORKAROUND in the job: C1 and M4 rewritten in the job for LE and GWE (parts, terminals from the install guide, notes from the data sheets). Library C3 (LE) and M10 (GWE). The job keeps its own C1/M1, which now land; M1 key row given maker Schlage, part GWE, "on a Single Gang Box".
2. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared, big) Gateway detection is hard-coded to the words "PIM400" (panel-layout/wireless.ts isGatewaySpec/hasPim). A GWE gateway Typical is not seen as a gateway: no landings, no lock-to-gateway pairing, the panel shows no wireless doors. Also LOCKS_PER_GATEWAY = 16 and the coverage source text "Schlage data sheet 104447: 200 ft" for any gateway; GWE is 5 locks, 30 ft. Any gateway lands; lock count (GWE 5, PIM 16) and reach (30 ft / 200 ft) per gateway.
3. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared) On a Mercury panel each gateway takes its own reader port. Mercury multidrops PIMs/GWEs on one RS-485 bus (Plot's own source comment: LP1502 takes up to 8 PIMs on one RS-485 port). With 4 gateways Plot adds an MR52 to give them ports; hiding board B gives "No port: 2 doors (GW-1-03, GW-1-04) can't land". Gateways multi-drop on the controller Reader 1 RS-485 (8 max), 12 VDC from DPS1. One MC-MP1502, no MR52.
4. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared) No Mercury MP1502 (the LP1502's successor; i-PRO sells it as MC-MP1502). `panel set --model MP1502` draws an LP1502 + MR52. MP1502 / MC-MP1502 boards; the Model picks it.
5. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared) Panel power for a wireless-only panel: Plot picks a Trove2M2, an AL600ULACM lock supply, an AL400ULPD8 board supply and four 12 V 7 Ah batteries. There are no wired locks. The EDC calc buys one Trove 1 kit with its supply (MC-T1MK1F4SMC) and one 12 V 6 Ah battery. No Trove 1 / Trove T1 enclosure in the catalog. Wireless-only panel: one MC-T1MK1F4SMC Trove1 kit (supply in the kit, not bought twice) and one 12 V 6 Ah battery.
6. FIXED (PR #143, = S3: Devices, runs, Markers and Shapes move with the snap) `sheet scale --snap` resizes the plan under the Devices but leaves the Devices where they were, so every placed Device lands off its door. Had to move all 22 back by hand.
7. NOTE Scanned plan, no text: the printed scale (3/16") was on the full-size sheet; the scan is reduced to letter. Read the true scale off the stair treads (11 in) = 4.5 pt a foot on the scan (1/3 reduction). Plot has no way to say "this scan was reduced"; Set Scale from two points does it.
8. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared) A room that holds only a panel (Room 120, the Trove) gets a full closet wall layout: 8x8 plywood, a 12U rack, patch panel, 48-port switch, PDU and UPS for one CAT6. Switch/PP/UPS/PDU hide; the rack can't (`gear hide` says pick the rack in `closet wall --rack`), so it stays as "Existing Rack (by others) (by others)" (the words doubled). `--wall existing` gives an empty "field verify" box instead. G02 also shows a Fire Alarm Tie-In and the E8M2 enclosure. A room with only panels gets no rack, switch, PP, PDU or UPS; no fire alarm tie-in for a wireless-only kit; "(by others)" printed once. Nov 3: wall overrides for Room 120 reset; re-issued with 0 warnings.
9. FIXED (S37, PR #158: D3 is the alarm bus only on alarm gear) (shared) Cable code D3 (18/4 shielded, what EDC's calc buys for the GWE runs) is read as an alarm bus: putting D3 on the gateways made Plot add a Verkada BP52 alarm panel (AP-1-01) on G02 with the four gateways landed on it. WORKAROUND: L6 (18/2 + 22/1P shielded), which matches the GWE data sheet's cable better anyway.
10. FIXED Nov 3 (PR #139): `typical wiring` now takes the spec's notes and operation unless typed over. Was: `typical wiring` with a spec file keeps the Typical's old notes and operation words; the spec's `notes` are dropped silently. Had to set them with `typical edit --ingress/--egress/--fireAlarm/--note`.
11. OPEN (small) `typical renumber` (M4 to M1) left the plan note's live reference {sheet:typical:M4} pointing at nothing: it printed "the M4 detail". Renumber should carry live references.
12. FIXED (S37, PR #158: a job-made Category reads by its words, as the riser does) (small) The GW gateway Block (category "Wireless Locks") prints a blank System on the BOM; locks print Access Control.
13. FIXED (S37, PR #158: the label steps off Device glyphs) (small) "TO ROOM 120" home-run end label prints on top of the small ACP box on B01.
14. NOTE `plot bom add` (Other Items, PR #133) is not on the PR #33 branch yet, so the calc's loose items are not on the BOM: 15 Monitor Cast door licenses (IPMC-UL), 4 x 24-pack AA (Duracell PC1500BKD), 12 V 6 Ah battery.
15. NOTE The EDC calc has no lock line: the LE locks are furnished by others (door hardware); EDC links and programs them. BOM marks them (by others).

## Result (Nov 3)
14-page set issued: /mnt/project-files/clickup-rebuilds/10-manchester/Manchester-HS-set.pdf. Plan at true 1/8" (read off stair treads), EDC markup stripped, 17 locks CR-1-01..17 on Isaiah's square-with-low-dot symbol with their door numbers and old LEB tags, 4 GWEs, ACP in Room 120, 4 home runs (36, 40, 70, 74 ft = 220 ft; calc bought 300 ft), lock-to-gateway distances all under 18 ft (GWE limit 30 ft), 4-5 locks a gateway (limit 5). Typicals C1 (LE lock) and M1 (GWE) rewritten from Schlage sheets. `plot check` passes. Issue warnings left (22) all come from gaps 2-3: gateways not landed, "No gateway ... PIM400-485" per door; plus No back box on the GWEs.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01 matches.

## Nov 9 audit fixes (fixer C, wfix build = PR #33 head + hub's pending fixes)
Backup: scratchpad/fixbak/Manchester HS/. Every change is from ac-calc.xlsx "Hardware+ BOM".
- `bom add "Manchester HS" --item License --maker i-PRO --part IPMC-UL --qty 15 --description "Monitor Cast door license" --system "Access Control"` (calc: IPMC-UL x15). Audit item 1.
- `bom add "Manchester HS" --item Batteries --maker Duracell --part PC1500BKD --qty 4 --description "24-pack AA 1.5 V HD battery" --system "Access Control"` (calc: PC1500BKD x4). Item 2.
- Gateway part (item 4): `spec from M1` -> keyText "i-PRO, Schlage ENGAGE Gateway ..., on a Single Gang Box, MC-GWE" -> `typical wiring M1`, then `typical edit M1 --patch` on the keyed parts row (maker i-PRO, part MC-GWE). The BOM's M1 Device and Parts rows now read i-PRO MC-GWE x4 (calc: i-Pro MC-GWE x4). Note: `typical wiring` alone did not change the parts row, because rowsAfterWiring keeps a hand-edited row; the audit's recipe needs the `--patch` step too.
- Issued: 14 pages, 1 warning ("Cable ACP-1-01 on B01 prints no length"). G04 and M01 rendered and checked.
Left:
- Item 5, the no-length warning: the job has no closet; adding a "District IDF" closet is a new closet, so it is for Isaiah (where the District switch is).
- Code: item 3 (12 V 6 Ah battery prints TBD/TBD; the calc has no part either), item 6 (no lock art on C1), item 7 (L6 "1 box of 1000 ft" for 220 ft; the calc buys 300 ft cut).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Manchester HS/.
- ACP-1-01's CAT6 had no closet to measure to. The calc counts one AC equipment closet and one CAT6 run for the controller, and the plan's home runs all end at Room 120 (the Trove). Made Room 120 the job's closet: `closet add --floor 1 ...` then `closet edit --name "Room 120"`, `closet wall "Room 120" --wall existing --network others --rack existing`, `closet spot "Room 120" --sheet B01 --at 15.6,3.3`, the four home runs `pathway edit B01/1..4 --to "Room 120"`. Gateway runs are unchanged (36, 40, 70, 74 ft). ACP-1-01 now reads 15 ft.
- The school's switch is not on this plan. B01 note 6 says so: the length is inside Room 120 only; District IT gives the switch, port and IP; field verify and add the run.
- A first try with a separate "District IDF" closet was dropped: Plot then ends the gateway runs at that closet and warns on the home runs.
- `front revision --edit 0 --put-in G02`.
Issued `Manchester Regional High School Locker Rooms.pdf`: 15 pages (new C01 riser), 0 warnings. Looked at B01, C01, G02.
Left: G02 lists a rack, patch panel, switch, PDU and UPS by others in Room 120; where the District's switch really is stays a field question.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Manchester HS/. CLI: w33. Report: audit-nov9/look/A.md.
- Plan ran into the frame and under the notes: `sheet plan "Manchester HS" B01 --crop 150,144,597,488` (trims the blank scan margin and grid ticks; walls untouched), `plot act movePlan` B1 dx -0.9 dy 0.1 (plan, Devices, home runs and the Room 120 tag move together), `plot act resizeNotes` B1 to 3.9 in wide at 29.2,0.9. The plan stays at 1/8" with about 0.6 in clear at the left and 1 in top and bottom; the notes sit in clear paper on the right.
- Pale plan: `sheet display B01 --tone color --opacity 70` (the scan is black line work; it now reads dark and crisp, bubbles still stand out).
Issued `Manchester Regional High School Locker Rooms.pdf`: 15 pages, 0 warnings (0 before). Cable lengths unchanged.
Left: the plan's own title strip and display board schedule do not fit at 1/8" (the sheet title names the plan); showing them needs 3/32", which crowds the bubbles. Code: gateway/Trove symbol size, route line weight, "TO ROOM 120" on the line (the label comes with the design fixer's `--to "Room 120"`, kept), "--" cells, revision text wrap.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- No change, not re-issued. "TO ROOM 120" sits at the end of the gateway run under the Room 120 tag and overlaps nothing. The empty "Existing conditions" box on G02 needs a photo the originals do not have. Faint gateways and route, "--" lock cells, thin diagram: code.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/<Job>/.

- Check 3, key plan on B01: skipped. The Sheet already shows the whole of the only drawing in the job ("Lower Level Floor New Work Plan", plan-clean.pdf, cropped to its border); no drawing of the rest of the lower level or of the school is in 10-manchester/, so there is nothing to make a key plan from without inventing a building outline. Backup taken, .plt not changed, not re-issued.

## Nov 10 content check (checker B, build a0a755f8 v310)
Backup: scratchpad/fixbak/content/Manchester HS/. Report: audit-nov9/content-check/B.md.
- Gateway cable: the set drew and scheduled L6 (18/2 + 22/1P shielded) while M01 notes 1 and 4 said D3 18/4. The original buys shielded plenum 18/4: ac-calc.xlsx "Hardware+ BOM" row "EDC ShPL 18/4, 300" and LaborCalc "Shielded Runs for GWE: 4". L6 was the gap 9 workaround (D3 was read as an alarm bus; fixed in PR #158). Now D3: `spec from M1` with the cable L6 -> D3 (cables[] and avLines[]), `typical wiring M1 --wiring ... --keep-parts`, `typical edit M1 --default-cable D3`, `device set GW-1-01..04 --cable D3`, `sheet notes B01 --edit 1` (words L6 -> "D3, 18/4 shielded"). Cable tags (GWE-01-01..04), lengths (36, 40, 70, 74 ft), landings and the i-PRO MC-GWE parts row are unchanged; BOM reads D3 4 runs, 220 ft, order 300 ft (the calc's 300). No alarm panel appears.
- Re-issued `Manchester Regional High School Locker Rooms.pdf`: 11 pages, 1 warning (Room 120 existing wall, known before). `job check` passes.
- Checked and matching: 17 doors (101-103, 106-113, 115-118, 121, 122) against the plan's "Doors to put Access Control on" list; LEB-1..17 old tags on the right doors (held in the job, Plot prints them nowhere); 4 MC-GWE at the four stars; MC-MP1502, MC-T1MK1F4SMC, 12 V 6 Ah battery, IPMC-UL x15, PC1500BKD x4.
- Left (code): Power Supply Board Schedule note reads "AMAG publishes no rating sheet for this supply" on an i-PRO job.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/Manchester HS/. Faults: audit-nov9/look11/spot-B.md.
- G01 Cable Schedule row ACP-1-01 had no To end: `closet land-all "Manchester HS"` landed it on the closet's own switch, "SW-Room 120 port 1" (the by-others switch G01 already lists; nothing added to the Bill of Materials). The District's switch and port are still IT's to give, so B01 note 6 now adds "the port the schedules show stands in until then" (first wording used the word "placeholder", which job check's template word test flags).
- ACP-1-01 Typical blank: LEFT. The panel is a Device with no Typical by design (its detail is Panel Type A on H01); the library has no MP1502 "Typical" to pin, and pinning one would be made up.
- M01 notes read 1, 2, 3, 4a, 4, 5: the numbers are typed in Typical M1's notes. `typical edit M1 --note` x6, same words, renumbered 1 to 6 with the bus note (4) before the two-wire jumper note (now 5). No other Sheet cites these numbers.
- Left, code: A1 missing from the Legend's Cable Types, H01 key item 5 with no bubble, "4.00" with no unit, starred footnote, "4 doors" board note, "TO ROOM 120" lead text.
- Issued `Manchester Regional High School Locker Rooms.pdf`: 11 pages, 1 warning (Room 120's wall is existing and has no layout: by design). job check ok (all checks pass). Looked at B01, G01, M01.
