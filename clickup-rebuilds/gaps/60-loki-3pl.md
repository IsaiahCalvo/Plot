# Job 60: Loki 3PL warehouse, wireless intrusion alarm (ClickUp 17tn9e9rz2k)

- ClickUp: read only. Original in 60-loki-3pl/originals/wireless-design.pdf (Isaiah's own one-sheet Visio design, Nov 1 2026, REV A: warehouse plan picture with vector contact, keypad, hub, panel, switch symbols and install notes). A wired option (BP52, BR12, EMT, 18/2) exists; not downloaded, nor the calculators, SOWs and photos.
- Job: jobs/Loki 3PL/ ("Loki 3PL Warehouse, Wireless Intrusion Alarm.plt", "Loki 3PL Wireless Intrusion Alarm.pdf"). Built Nov 14 on 0f45956b.
- 11 pages on 11x17. `job check` passes 11/11. 31 Devices: 28 QC11 contacts (D-1-01..28), BP32 panel, BK22 keypad, WH52 hub (GW-1-01).
- The design (wireless): 28 openings (18 dock doors, 1 drive-in gate, 9 pedestrian doors), QC11 contacts top-mounted on the gates, BP32, BK22 by D-1-20 (Cat6/PoE, 20 ft EMT drop), one WH52 at the center column, new 8-port PoE+ switch JL681A beside the existing camera switch in WHSE Office #2 with a Cat6 uplink from the ISP router; 4 Cat6 runs, 350 ft; panel batteries; 5-year Basic Alarms license; no cellular.

## How it was built
1. Plan: the design's picture (stored flipped in the PDF; flipped upright), placed --fit. Working scale 10.7 px/ft (dock doors on 12 ft centers, my guess), printed NTS.
2. Spots from the design's vector symbols, each contact matched to its D-1-xx label (linear_sum_assignment); tags kept D-1-xx and GW-1-01. Locations: Dock Door 1-18, Drive-in Gate (D-1-19), pedestrian doors by wall.
3. Blocks with their default Typicals: WDS (QC11-W), BP (I1, retyped BP32, cellular row dropped), KP (BK22, cable set A1 PoE per the design), WH (WH52).
4. Closet "Alarm Closet" in WHSE Office #2, wall existing, network EDC, switch typed JL681A by EDC. Licenses 5 years.

## Plot vs the design
- Contacts, panel, keypad, hub, switch: same counts.
- License: Plot buys LIC-BX-MA-5Y-CAP "Advanced Video Alarms"; the design sells Basic Alarms.
- Cat6: Plot draws 3 runs, 165 ft (panel, keypad, hub); the design carries 4 runs, 350 ft (adds the ISP uplink, and longer free-air routes).
- Beyond the design: zone list per contact, cable schedule, closet equipment list, panel and hub details.

## Plot gaps and faults
Broken
1. BP32 typed on I1 still draws the BP52 with its cellular communicator (Issue warns); no BP32 part.
2. BK22 on PoE: I2 is "Touchscreen Keypad on RS-485" with cable D3; set to A1 the Issue says "No terminal: KP-1-01's A1 cable is not in Typical I2's wiring". The design runs the keypad on Cat6/PoE.
3. Devices bought twice: each Typical prints a Devices row and again a Parts row for the same part (QC11-W 28 and 28; same as job 41 gap 2, fixed on the lead branch after this checkout).
4. No choice of alarm license tier: Basic Alarms can't be picked.

Missing
5. No ISP router or uplink in the closet: the existing camera switch and the ISP router the design shows have no place; the uplink Cat6 is not counted.
6. No program/entry-exit delay field per contact (D-1-20 timed exit, D-1-20/21 delayed entry, the rest instant) for the zone list.

## Open (EDC's picks, logged, never asked)
- Built the wireless option (cheaper, Isaiah's notes list it second but complete). Scale guessed.
- Not judged in a separate look pass yet.

## Fixed in Plot (Nov 14, PR #386)
- BK22 on Cat6/PoE: library Type I13 (Touchscreen Keypad on PoE) already lands the keypad's A1 on the closet switch. Now `device add --block KP --cable A1` or `device set <keypad> --cable A1` on the RS-485 keypad Typical switches the Device to I13 in place of a hand cable, so "Not landed" (after land-all) and "No terminal" go away. On the desk, the "No terminal" warning on a BK22 with a Cat6 cable now says to use Typical I13. On this job: `device set <job> KP-1-01 --typical I13`, then `closet land-all`.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 11 Pages, check passes.
- 1 still: I1 still draws the BP52 for the BP32 (no BP32 part).
- 2 FIXED: KP-1-01 moved to library I13 (BK22 on PoE), which lands it on the switch; Typicals renumbered.
- 4, 5, 6 still: no alarm license tier, no ISP router/uplink, no entry/exit delay field.

## Lead thread, Nov 15 (9cd7cc90)
- 1 FIXED: the BP32 already has library I12 (BP32 on PoE+, battery and LTE built in). Issue now says so when a BP32 is typed over I1: "Library Typical I12 is drawn and wired for Verkada BP32: plot device set <job> <device> --typical I12". On this job: `device set <job> BP-1-01 --typical I12`.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 1 FIXED and applied: BP-1-01 (and Block BP) on library I12 (BP32); old I1 deleted, renumbered. 11 Pages, check passes; only the existing-wall note.

FIXED 60-6 (Polish thread, Nov 15): Device field alarmDelay (`device set <job> D-1-20 D-1-21 --alarmDelay "Entry/Exit Delay"`; the schedule grid offers Instant, Entry/Exit Delay, Exit Only, Interior Follower, 24 Hour, or free text). The Intrusion Zone Schedule adds a Zone Type column once any zone has one typed; jobs with none print as before. Checked on a copy of this job.

FIXED 60-5 (Polish thread, Nov 15): catalog box ISP ("ISP Router", Internet Service Provider Router / Modem, part "By ISP", drawn 10 x 7 x 2 in since no model is known, one drop for the switch uplink). `plot gear add <job> "<closet>" ISP` puts it on the wall layout marked by others; the BOM lists it as "(by others)" and buys nothing. The existing camera switch goes in the same way with `gear add <job> <closet> SW8` then `gear set ... --by others`. Checked on a copy of this job.
