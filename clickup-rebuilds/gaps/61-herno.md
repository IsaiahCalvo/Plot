# Job 61: Herno retail store, Belmont Park Village, cameras and intrusion alarm (ClickUp 86akgzyjb)

- ClickUp: read only. Originals in 61-herno/originals/: design.pdf (Isaiah's own two-page Visio design, 11x17: first floor and mezzanine on the GC's plans, cones, contacts, keypad, rack callouts, install notes), alarm-calculator.xlsm. Not downloaded: .vsdm, camera calculator, SOW.
- Job: jobs/Herno Belmont Park/ ("Herno, Belmont Park Village Building G Unit G4, Cameras and Intrusion Alarm.plt", "Herno Cameras and Alarm.pdf"). Built Nov 14 on the integration head df9aae89 (first job on it).
- 14 pages on 11x17. `job check` passes 11/11. 15 Devices: 7 CM42, 1 CD53 (cashier), 5 BR13 contacts on 3 doors, BK22, BP52.
- The design: 8 cameras (C-1-01..03 wall, C-1-04..06 and the mezzanine pair ceiling), BP52 on the plywood beside the GC's 14-18RU wall rack in BOH, BK22 inside the storefront, 5 recessed BR13 (storefront double door, fitting-room hallway, BOH/office double door; none on the sliding door), EDC switch JL684B, patch panel, cords and UPS; all cable and pathways by the GC (Cat6 and 22/2). Alarm calculator: BP52, BK22, one BR13 5-pack, 3-year Advanced Video Alarms license.

## How it was built
1. Plans: every vector mark stripped from the design pages by one full-page redaction (images kept, text and line art out), rendered at 200 dpi, cropped; first floor B01, mezzanine B02 (floor 2). Working scale 25 px/ft (my guess), printed NTS.
2. Spots and aims from the design's vector symbols, mapped through the page's 90° rotation: C-1-01 45°, C-1-02 318°, C-1-03 224°, C-1-04 144°, C-1-05 135°, C-1-06 234°, C-2-01 90°, C-2-02 225°. Contacts one Device each (DC-1-01..05; the design labels three, one per door).
3. Typicals by Block default: N1 CM42 surface ceiling, N2 CD53, I1 BP52 (battery and cellular rows dropped with --replace-parts, the calculator buys neither), I2 BK22, I3 retyped Verkada BR13.
4. Closet "IT Rack" in BOH: wall new, network EDC, rack existing (the GC's), switch typed JL684B by EDC. All Cable Types by others. Mezzanine cables typed 75 ft. Keypad on Cat6 (A1) per the design. Licenses 5 years.

## Plot vs the design
- Cameras, panel, keypad, switch: same. Contacts: Plot buys 5 BR13-HW; the calculator buys one 5-pack.
- Plot buys 5-year camera and alarm licenses; the alarm calculator sells the 3-year alarm license (one term per job).
- Plot adds a PDU and a recessed ceiling mount for the CD53; the design shows neither. The patch panel prints "(by others)" though EDC furnishes it.
- Beyond the design: zone schedule, cable and patching schedules, rack elevation, details. The design's wall/ceiling split for C-1-01..03 is not in Plot (all on N1, surface ceiling).

## Plot gaps and faults
Broken
1. BK22 on Cat6: the keypad Typical is RS-485 only; set to A1 it warns "Not landed" and "No terminal" (job 60 gap 2, still on df9aae89).
2. BR13 retyped on I3 still draws the GRI 4460A (Issue warns); no BR13 part.
3. With all cable by others and EDC's network, the patch panel row reads "(by others)".

Missing
4. No pack quantity: a part sold in 5-packs is bought per Device.
5. Licenses take one term per job: 3-year alarm with 5-year cameras can't be set.
6. A plan made of hundreds of 1 px image strips (the GC's PDF) can't be placed from the design PDF directly; the redaction trick did it (should be `sheet plan --from-pdf --strip-marks`).

Fixed on df9aae89, seen here
- The BOM no longer buys a Device twice (job 41 gap 2): each Typical's Devices row carries the lead part, Parts lists only the rest.
- `typical edit --replace-parts` drops rows on purpose.

## Open (EDC's picks, logged, never asked)
- Scale guessed; mezzanine cable lengths typed 75 ft.
- Not judged in a separate look pass yet.

## Fixed in Plot (Nov 14, PR #386)
- BK22 on Cat6/PoE: library Type I13 (Touchscreen Keypad on PoE) already lands the keypad's A1 on the closet switch. Now `device add --block KP --cable A1` or `device set <keypad> --cable A1` on the RS-485 keypad Typical switches the Device to I13 in place of a hand cable, so "Not landed" (after land-all) and "No terminal" go away. On the desk, the "No terminal" warning on a BK22 with a Cat6 cable now says to use Typical I13. On this job: `device set <job> KP-1-01 --typical I13`, then `closet land-all`.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes.
- 1 FIXED: keypad on I13.
- 2 still: BR13 still draws the GRI 4460A.
- 3 still: the patch panel prints "(by others)" on an EDC network.
- 4, 5 still: no pack quantity; one license term per job.
- 6 still: no strip-marks placement (clean-scan exists for scans, not vector marks).

## Lead thread, Nov 15 (9cd7cc90)
- 2 FIXED: Verkada BR13 recessed contact (normally closed, 30 VDC 0.5 A; size not published) as library I16, wired like I6. Issue points a BR13 typed over a GRI contact at I16. On this job: `device set <job> <contacts> --typical I16`. Pack quantity (one 5-pack) is still gap 4.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: 5 contacts (and Block DPC) on library I16 (BR13); old I3 deleted, renumbered. 14 Pages, check passes, no warnings. 4 (one 5-pack) still open.
- 5 BY DESIGN, help clarified (dbb90bef): `schedule licenses <job> 5 --part LIC-BX-MA-5Y-CAP=LIC-BX-MA-3Y-CAP` gives the alarm 3 years on a 5-year job. 4 (alarm tier) likewise: --part LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP.
- 4 FIXED (3867c067): Verkada BR12/BR13 rows buy whole 5-packs (Herno's 5 contacts buy 1, the row reads "(5-pack, 5 used)").

61-3 CLOSED BY DESIGN (Polish thread, Nov 15): with all cable by others, the patch panel is the cabling contractor's (it terminates the horizontal runs), so "(by others)" is right even on EDC's network. EDC buys it only when EDC pulls the cable.
