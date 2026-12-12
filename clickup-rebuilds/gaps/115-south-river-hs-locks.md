# Job 115: South River High School wireless lock reconfiguration (ClickUp 86ajzw4dr)

- Job: jobs/South River HS Locks/ ("Wireless Lock Reconfiguration.pdf"). Built Nov 14 on 3f22cebe from EDC's Visio (South River Schools_HS_IC.vsdm, pages NEW HS 1 / NEW HS 2 / Door Schedule, rev A 8-17-2026), the Door Schedule PDF, the Ops SOW and the AC calculator V2. The .vsdm was turned into a PDF with LibreOffice; plans = the clean plan pictures inside it (work/plans.pdf); lock, hub and IDF spots from the blue circles, red stars and cyan boxes matched to their tag text (work/spots.py; floor 2 hub tags are cut off in the Visio, so placed west to east). Scale guessed from a 30 ft classroom (no scale on the Visio). 84 Devices, 15 Pages, job check passes.
- Built: 59 existing Aperio locks C1 (tags WL-1-01..45, WL-2-01..14 as EDC numbered them, each Panel field names its hub), 20 existing AH30 hubs M1 (HUB-1-01..16, HUB-2-01..04) on 5 existing Verkada AC42s (ACP-1-01/02 IDF 136, ACP-1-03 IDF 116, ACP-1-04 IDF 107, ACP-2-01 IDF 208), 4 hubs a panel exactly as the schedule. Locks, hubs and panels marked owner furnished (EDC re-pairs / rewires, buys none). Network CAT6 marked existing; licenses off (calc buys none).
- Calculator compare: the only part EDC buys is 2 x 1,000 ft ShPL 18/4 (2,000 ft). Plot buys 2,625 ft (3 boxes) of L6. Hub, lock and panel counts match the schedule and SOW (20 / 59 / 5).

1. FIXED (Nov 14: a gateway second to fourth on a board's RS-485 chain measures from the one before it, To and Termination Location name it; this job's L6 reads 2,065 ft against EDC's 2,000, was 2,625. Coax (106) and alarm RS-485 (110) chains are still open) GAP Hub chains are measured as home runs: each AH30 gets its own L6 length to the closet (65 to 255 ft, 2,625 ft total) while the design and SOW pull one linear RS-485 daisy chain per AC42 (AC42 to hub 1, hub to hub). The riser and terminations already say "chained", so the cable schedule should measure closet -> first hub -> next hub in chain order and give each leg its own row. That alone is the difference against EDC's 2,000 ft.
2. GAP No Aperio line: Plot knows AH30 only as a coverage radius (radio-range.ts). It reads the hub as a generic "lock hub" gateway (no lock count, no line pairing), so the "No gateway" / locks-per-hub checks are blind. A library Typical pair (Aperio lock, AH30 on Verkada AC42 Door 1 RS-485, 25 m reach, lock count per hub) would cover this and South River's other jobs.
3. GAP Reconfiguration jobs have no status that fits: Existing drops the Typical sheet and the cable a reused hub still needs; "owner furnished" was the only way to keep the Typicals, the hub cables and a zero buy. The BOM then prints the locks and hubs as "owner furnished, EDC installs" with counts, which reads like an install job. A "reuse / re-pair" status (no buy, keeps the detail and the new cable) would read right.
4. GAP The hub / panel 12 VDC: the design reuses 4 AL600PSU supplies (Visio legend) and the SOW checks 12 V at every hub, but the cable schedule prints "Separate 12 VDC supply" for chained hubs with no supply to name and no existing supply Device to place. `panel supply` cannot add an existing AL600.
5. GAP L6 is the PIM cable (18/2 + 22/2 shielded); EDC uses 18/4 shielded plenum for RS-485 + 12 V. Retyped with `cable edit L6 --application --description --partNumber`; maker prints TBD (EDC's calc gives none).
6. GAP No way to read a lock-to-hub assignment back as a Door Schedule like EDC's Page 3 (Location / ACP / Hub / Lock / Customer tag, merged cells). Plot's door schedule lists doors; the hub column only lives in each lock's Panel field.
7. NOTE Visio (NEW HS 1 legend) says (4) AC42 and (16) AH30 for floor 1 while its notes and the SOW say 5 AC42 in all; built 5 (4 on floor 1, 1 on floor 2).
8. NOTE The Visio's floor 2 hub labels are clipped to "HUB-2-" in the file; hubs numbered west to east, which matches each hub's lock group on the Door Schedule.
9. NOTE No scale on the plan pictures; 30 ft classroom used (2.53 pt/ft). Lengths are estimates either way, and the SOW says final footage depends on the pathway.
10. FIXED (Nov 14, closet-words.ts: a room the closet name already ends with is left off) GAP Closet room words repeat the name ("IDF 136 (136)") when the room number is the closet name; cleared with --room "" (same as 114 gap 7).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 15 Pages, check passes.
- Still warns "No back box" for 20 hubs (HUB-1-01...).
- 2-6 not re-tested; no Aperio parts found.

## Lead thread, Nov 15 (b52bfc5c)
- 2 FIXED (hub side): library M19 ASSA ABLOY Aperio AH30 RS-485 hub (J101 A, B, GND, 8-24 VDC; 0.8 W; single gang box with the Americas plate; DIP address / TERM / antenna notes from guide D001042371), read as a 16-lock gateway with 25 m reach. Retype the 20 hubs to M19 to clear "No back box". No Aperio lock Typical yet (locks stay the job's C1).

## Re-check Nov 15 on lead b52bfc5c (rebuild thread)
- 20 hubs retyped to library M19 (block HUB too), old M1 deleted, renumbered (M19 now M1). "No back box" gone. 15 Pages, check passes; only warning is the existing-closet-walls note.
- Hubs stay owner furnished, and the new AL175ULX rule rightly buys none here (reused AL600s).
- Still: L6 BOM row prints maker TBD (ShPL 18/4); 3, 4, 6 unchanged.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- L6 maker set to Remee (EDC's low-voltage cable maker on other rows; ShPL 18/4 kept; a guess, confirm the part). 15 Pages, check passes.

## Lead thread, Nov 15 (164eae27)
- 4 FIXED: a chained hub past the first names its supply. The owner-furnished hubs here read "Existing 12 VDC supply +/−" (the reused AL600s), not "Separate 12 VDC supply", and an owner-furnished hub buys no AL175ULX. A new Verkada hub reads "AL175ULX 12 VDC supply", the one the BOM buys.
