# Job 137 Guardian, Moonachie (86agyrnc2) - gaps

Built Nov 15 on lead build 164eae27. Folder 137-guardian, job "Guardian".
Sources: the customer's two marked-up plans only (status "design complete", Response Type "Budgetary Purpose"): "Office Layout Custom 1" (CR, camera, fisheye, quad and AP marks, legend "16 Access Points, 3 fish eye lenses, 11 Cameras, 9 strike locks, 3 mag locks") and the architect's A100 for the whole building ("ITP Area V7": two yard pedestrian gates with in and out readers, "panic push bar required", an IR beam). No EDC design and no calculator are attached, so nothing to compare counts against.
Built: 21 Pages, `job check` passes, no Issue warnings.
- B01 Office Area (the custom office layout; no dimensions, scaled by matching the six 9'-6" offices on A100, about 59 ft; field verify). B02 Warehouse and Yard (A100, scaled from grids A-F, 199'-4" by the bay dims; the overall 202'-0" string does not add up to the bays).
- 11 cameras, Verkada (budgetary guess): 2 "Quad" = CH53-E on large arm (R1), 5 exterior "WP" domes = CD63-E L-bracket (N2), vestibule CD63 (N1), 3 fisheyes CF83-E (P1). 11 = 8 + 3 fisheyes (the legend's "11 cameras" includes them).
- 11 doors + 4 exit readers on 4 AC42 in the IT Room (Verkada), network by EDC (JL677A, rack, UPS): 7 strike doors (A1 = library A6, HES 1006CLB-630 typed), 2 yard gates on A6 with HES 9600-630 rim strikes (panic bar by the gate vendor), vestibule inner door on maglock (B1 = library B5, Securitron M62), main entrance pair on two maglocks (B2 = library B7, reader swapped to AD34, contact and lock qty 2). Exit readers (in/out doors: two north exterior doors, both gates) on A2 = library A13. Locks: 9 strikes + 3 maglocks, matching the legend.
- APs (16 triangles, W6 circles), the ADP time clock and the IR alarm beam left out: the task's solution types are Video Surveillance and Access Control only.

1. GAP An exit reader has no tie to its door: it is a separate CR Device on A13 that takes its own door port. Plot split CR-1-01 (ACP-1-04 door 4) from its exit reader CR-1-12 (ACP-1-03 door 2); Verkada needs the in and out readers on the same AC42. A "second reader of door X" choice (or an exit-reader row on a door Typical) would keep them together and print one door with two readers.
2. GAP lockModel buys the lock but the BOM row still prints "Magnetic Lock, fail-safe (by others)" with a Securitron M62 count (same words-say-by-others issue as 136).
3. GAP No Verkada pair-of-doors maglock Typical: B7 is the generic one (OSDP reader, TBD contact and REX). Swapped the reader and contact, patched contact and maglock qty 2. The push button row stays TBD maker on B1 and B2 (no library push button part).
4. NOTE A yard gate with a panic bar gets A6's REX motion sensor; an outdoor gate wants the panic bar's RX switch instead (A28's QEL door does that, but no rim-strike gate Typical with an RX switch).
5. NOTE (design finding) The legend's 12 locks match 9 office doors + 2 gates only if the entrance pair takes two maglocks; mapped that way. The office layout's CR marks are all labelled "WP", even on interior doors, so WP read as the symbol's tag, not weatherproof. Camera "WP" marks were read as exterior.
6. NOTE The office plan prints the customer's own marks (CR boxes, camera icons, AP triangles, the counts legend) under Plot's symbols; not cleaned for a budgetary set.
7. NOTE A second closet spot for the same closet on its own floor's other plan Page works (`closet spot --sheet B02`, not --riser); the gates then measure 135 to 165 ft.

FIXED (lead, Nov 15, PR #398):
- 1 FIXED in 8417e205: an exit reader (JobDoor.exitOf, found by same Door field and spot) now lands on its door's panel; the door picks a panel with room for both, so CR-1-01 and its exit reader share one AC42. Test tests/rebuild-gaps-137.test.ts.
- 2 FIXED in eec24b59: a typed lockModel that matches a by-others BOM row is now bought; the row drops "(by others)" and no longer prints separately.
- 3 FIXED in b9c29836: library B8 = Verkada pair of doors, AD34, two Securitron M62 wet on the door relay (500 mA at 12 V fits the AC42's 700 mA), two contacts in series on DPI, DS160 and push button breaking both locks. The push button row on B5, B6, B7, B8 now names Alarm Controls TS-14 (pneumatic, form Z), also library part alarm-controls-ts-14.
- 4 FIXED in b9c29836: library A30 = Verkada pedestrian gate, rim strike wet on NO/COM, panic bar's RX switch on REX1 through a Von Duprin EPT-2 (armored loop note for gates), no REX motion.
