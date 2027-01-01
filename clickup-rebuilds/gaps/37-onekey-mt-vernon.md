# Job 37: OneKey LLC, The Millennial, 135 N High Street, Mount Vernon NY (ClickUp 17tn9e9f7nz, Intake Form list)

- ClickUp: read only. Originals in 37-onekey-mt-vernon/originals/ (EDC design ipro-design.pdf REV A 10-8-2026, 7 pages; electrician's plan set electrical-plans.pdf, 19 pages; i-PRO camera, AC/intercom, WAP and cabling calculators; SOW).
- Job: jobs/OneKey Mt Vernon/ ("The Millennial, 135 N High Street.plt", "OneKey Mt Vernon.pdf"). Built Nov 12 by the old hub thread (placed, not wired); wired and finished Nov 13 by its replacement thread.
- Build: Plot at PR #356 head db2a8340 (on top of the PR #33 branch f0d725de). 34 pages, Arch D. `job check` passes all 11 checks; 111 cable rows, every length measured, none TBD.
- Systems: 35 Hanwha QNV-C9011R / XNP-C9253R PTZ / PNO-A9081RLP LPR on Video Insight 8, 7 card reader doors (MC-40NKS, HES 1006CS strikes, no REX) on MonitorCast MP1502 + three MR52 in a Trove, 2 Aiphone IXG-DM7-HIDA entrance stations, 30 IXG-2C7 apartment stations, 9 UniFi WAPs, 30 owner-supplied Schlage BE467F ENGAGE locks, 30 future apartment Cat6 links, 3 analog phone links.

## What was done Nov 13

1. Plans: the electrician's power plan was the backdrop (circuits, homerun arrows, outlets over every room). The architect's walls are gray and the electrician's work is pure black in that PDF, so a script drops black paths and black text from the content stream (work/strip_black.py; cleaned pages in work/electrical-plans-architect-only-p2-6.pdf) and the cleaned page replaced each Sheet's embedded plan, same page and coordinates. Display Color 55 %. Plans now read like the EDC design's own clean backgrounds.
2. Landing: `closet land-all` twice (the first pass filled SW-IDF and stopped; the second used SW-2).
3. Panel: Plot gave both entrance stations a reader port (MP1502 + four MR52). Design: "MP1502 + three MR52"; IC-1-01 is call-only, IC-1-02 releases through the panel. IC-1-01 moved to a new intercom Typical K2 (call only, A1 only, work/k2-callonly.json); A2 (was A12) relay now lands on IN2/GND (the Mercury reader port has no "REX IN"). Panel is now MP1502 + 3 MR52, 8 reader ports, 4 batteries.
4. Apartment station cable tags: K1's label legend read "yy-Floor, zz-Device" under the rule IC-xx-yy, so all six stations on a floor printed IC-0f-0f. Legend fixed to xx floor, yy device.
5. Owner's locks: new door Typical C1 (Schlage BE467F ENGAGE, standalone, owner furnished, no cable; work/c1-engage.json).
6. Added from the design notes: 30 future-use apartment Cat6 links (DO-2-01 to DO-6-06, library J3 ceiling outlet, "10 ft coil at an accessible ceiling point", placed at each unit entry beside its IXG-2C7: EDC's pick, the design gives no spot) and 3 analog phone links on J4 (DO-1-01, DO-1-02 at the FACP; DO-R-01 at the elevator controller in the roof bulkhead).
7. Home runs, navy, one per Device: floor 1 to the IDF in the Electrical Room (garage ceiling for the north and parking cameras, corridor for the core, along the south wall for the south side); floors 2 to 6 along the corridor to a common riser at the refuse chute room (EDC's pick: the design says "through the common riser" and shows none); roof to the Stair 2 bulkhead landing. Plot adds 14 ft a floor. TBD lengths cleared.
8. C-1-15 moved 0.3 in. off C-1-14 (one spot); Typicals renumbered (A1, A2, N1, N2, S1, Q1, K1, K2, C1, J1, J2, W1, W2).

## Plot gaps and faults

Broken
1. An intercom on a door Typical always takes its own reader port, even with no panel and an A1-only cable (`panel assign --panel none` and `device set --cable A1` left IC-1-01 on board D port 1). A relay into an existing door's input (IC-1-02 into D-1-05's port) can't be said: `device set --door D-1-05` made a second D-1-05 landing on its own port. **Partly fixed Nov 13 (PR #368): a call-only intercom on a door Typical (network plug only) takes no port. The relay into another door's input is still open.** **Fixed Nov 14 (PR #383): `device set IC-1-02 --door D-1-05` joins the intercom to D-1-05: no port of its own, the panel lists D-1-05 once, and I01's D-1-05 row notes "IC-1-02 relay into this door's REX input". Not set on the job yet (the file write needs Isaiah's go).**
2. A wireless lock Typical with no gateway in the job warns "No gateway ... Put a Type M10 gateway" 30 times and "No voltage" for battery locks: Plot has no standalone/offline lock (ENGAGE basic, owner furnished). **Fixed Nov 13 (PR #368): a battery note gives the voltage; a lock that stands alone skips No gateway.**
3. `closet land-all` stops when the first switch is full and leaves the rest open; a second run lands them on the next switch. **Fixed Nov 13 (PR #368): one pass goes on to SW-2; a camera placed past a full switch lands on the next one.**
4. A label legend that names only two of a rule's placeholders wrongly (yy = floor under IC-xx-yy) gives every Device on a floor one tag; Issue then says "Six cables share tag" but nothing points at the legend. **Fixed Nov 13 (PR #368): legend letters read in order; the clash names the Type and its legend.**
5. Adding Typical K2 removed the Camera Schedule Sheet N01 (its table moved onto G01 "Schedules"): the reply lists "removed: Sheet N01" with no word on where it went. **Fixed Nov 13 (PR #368): the reply adds "Camera Schedule (was N01) is on G01 now".**

Missing
6. No vector plan clean-up: `sheet clean-scan` works on pictures only. A CAD plan with another trade's ink (here pure black over gray architecture) needs a "drop colour" or "keep layer" choice.
7. Phone links (66 block, RJ11) land on a switch port and count as data outlets on the riser; Plot has no voice termination. **Fixed Nov 14: a Device whose description says analog phone, RJ11, POTS or 66 block (not VoIP/SIP/PoE) is a phone link: Land all leaves it off the switch, Issue does not call it Not landed, and the riser names it "To Phone Links". Opening the job takes the three links off the switch ports they were given (on-load fix, PR #383).**
8. The riser has no place of its own on an upper floor plan: each route ends with a "TO IDF" arrow at the spot the drawer picks. **Fixed Nov 14 (PR #383): `closet spot IDF --sheet B03 --riser --at x,y` (or Show riser on plan in the Closets panel) puts "RISER DOWN TO IDF (Telecom / Electrical Room)" where the cables leave the floor; routes ending there drop their TO IDF words, and estimates to it add 14 ft a floor. Not placed on the job yet: the refuse chute spot is EDC's pick (Open list).**

Awkward
9. `typical show` prints a wiring summary that `typical new --wiring` refuses ("That is not wiring"); `spec from` gives the real spec. **Fixed Nov 13 (PR #368): the refusal names spec from; show adds wiringToEdit.**
10. `device add --mountHeight` refuses words ("Above ceiling, 10 ft coil"); only heights or "Field verify". **Fixed Nov 13 (PR #368): place words like "Above ceiling, 10 ft coil" are taken.**

## Open (EDC's picks, logged, never asked)
- Riser location on floors 2 to 6 (refuse chute room) and roof (Stair 2 bulkhead).
- Future-link spots (unit entries) and phone jack spots.
- Switch brand: the design names a "Pro24 PoE++" for PTZ ports 17-24; Plot draws two Aruba 48-port switches by others.
- Not judged in a separate look pass yet; by my own read beside the EDC design the plans are cleaner and every cable has a route and length.
