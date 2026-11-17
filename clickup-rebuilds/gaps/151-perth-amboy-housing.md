# Job 151: Perth Amboy Housing Authority, camera additions at three sites (ClickUp 86adtjcv9)

- Job: jobs/Perth Amboy Housing/. Built Nov 15 on lead c4034192. 15 Pages, job check passes, Issue has no warnings.
- Source: one scanned PDF, 3 pages: Google Maps prints the owner hand-marked (hollow circle = new camera, dot = existing camera, T = existing antenna, DVR spots). Task asks for a budgetary design; no EDC design or calc attached.
- Built: B01 Admin Building (1" = 20'), B02 Dunlap Homes (1" = 60'), B03 Otlowski Gardens (1" = 40'), each turned clockwise (plan --fit, rotate-plan, then scale off the map's own 20 ft / 50 ft bar). 13 new Verkada CD43-E (budget pick: 7 Admin, 5 Dunlap, 1 Otlowski) on new CAT6 to the nearest DVR spot; 28 existing cameras (block C) and 6 existing antennas (PTP) drawn as Existing to remain. Closets at the owner's DVR marks (Dunlap DVR-1, DVR-2; Otlowski at the Lautenberg Center); Admin closet room guessed. Points and script: 151-perth-amboy-housing/work/build.py.

1. GAP A new camera at Dunlap (C-1-08) is about 420 ft from the nearer DVR. The site already links its buildings with existing antennas (drawn), but a Device cannot home over an existing point-to-point link to a closet: --reach offers cable, cell, or a Verkada Wi-Fi gateway only. Set to a PoE extender for now. A "reach over link PTP-x to closet Y" (short run to the building with the radio) would draw this right.
2. GAP Same as job 150 gap 1: closets with network by others still print switch models in the BOM (CX 6100 24G JL677A, three Instant On 1930 JL681A) at DVR closets nobody has surveyed.
3. GAP Existing analog cameras have no fitting Block: the generic C (Typical N2) is used, Existing to remain. A "Existing camera (by others)" Block with no Typical, no cable and no cone would read better than an EDC camera symbol screened.
4. NOTE The owner's counts do not all match the marks: Dunlap legend 7 new / 19 existing, marks show 5 new / 18 existing; Otlowski legend 2 new, one mark found. Admin has 2 "DA" (existing door access) marks, not drawn (no access control in scope).
5. NOTE Camera models are a budget guess (CD43-E with L-bracket); the owner gave no coverage goals.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 2 FIXED 868b0be7 (job 150 gap 1).
- 1, 3 OPEN. For 3, a Block with no Typical works now: plot block add <job> --name EC --figure camera --category Cameras, then status existing.

## FIXED (KAL-606 hand-fix thread, round 2)

1. Fixed: a Device reaches its closet over a point-to-point link already drawn between buildings by naming the radio at its own building as its Switch: `plot device set <job> C-1-08 --switch PTP-1-03`. Its cable ends at that radio and measures there (about 95 ft in the test, where it was over 1,000 ft to the DVR), so the long-run warning goes and no PoE extender is needed. This used the Switch rule built for a solar pole's Sentry; the fix here is that the radio no longer stands in the DVR closet as a switch named PTP-1-03, which made every other cable there read "To PTP-1-03". `--reach` help, the agent guide and the skill now say so. Still open: the riser and the closet's patch panel leave such a camera off (as for a solar pole), where EDC may want it drawn at the DVR across the wireless link. Test: test/rebuild-gaps-151-link.test.ts.

## FIXED (KAL-606 hand-fix thread, round 3)

1 (what round 2 left open). A camera landed on a radio (`--switch PTP-1-02`) now draws on the riser at the DVR closet the link lands in, on a dashed branch that reads "C-1-08; over Wireless Link PTP-1-02 to PTP-1-01" with "Wireless Link" where a cable code goes. Its cable does not count into that closet or its patch panel: it lands on the radio, not on a panel port. This follows how EDC drew links on its real jobs (Paramus and Englewood: a radio hop as a dashed run between the two ends, no cable). Test: test/rebuild-gaps-151-riser.test.ts.

New: the far radio of a pair no longer runs its own cable 1,000 ft back to the DVR closet. Of two radios that home to the same closet, the one farther from it is the far end. Ubiquiti (NS-5AC quick start: radio to the PoE adapter's POE port, the adapter's LAN port to the local network, the adapter on a wall outlet), and Cambium (PTP 550 on its own AC injector) both power each radio from its own adapter beside it, and the data rides the link. So the far radio's cable now ends at "PoE adapter at PTP-1-02", about 10 ft, with To "PoE Adapter at the Radio": no home run, no long-run warning, no "Not landed" at Issue, and Land all leaves it alone. The riser draws it across the link too. Its mate is the radio it is aimed at (`device range --aim`), else the nearest radio on its plan. Sending it to a closet by hand (`device set PTP-1-02 --closet DVR-1`) gives the home run back, and a radio whose mate homes to another closet (a pole enclosure with its own switch) keeps its cable to its own closet, as before. The same holds for an existing far radio. Test: test/rebuild-gaps-151-radio.test.ts.

## FIXED (KAL-606 hand-fix thread, round 4)

1 (the System Diagram). The C02 System Diagram now draws a radio link the way the riser does. The radio at the DVR's building hangs on the LAN bar. The far radio hangs under it on a dotted line (the legend's Wireless Connection). A camera landed on the far radio (`--switch PTP-1-02`) hangs under that radio on a thin line, not on the bar. It is left out of the DVR closet's count over the bar, as it is left off that closet's patch panel. Before, the camera hung on the bar like a wired one, and EDC's PTP Block read "Wireless Lock Gateway" (it draws the gateway figure); it now reads "Point-to-Point Radio". Test: test/rebuild-gaps-151-diagram.test.ts.

New (the M15 detail). M15's detail drawing ran the radio's cable "To PoE Switch Port (NetWay or Closet Switch)" at both ends of a link. The far radio has no switch port: its cable row says "PoE Adapter at the Radio". One detail serves every radio on the Typical, so now: when both ends use M15 (the PTP Block's own Typical), the label reads "To PoE Switch Port (NetWay or Closet Switch); Far Radio: To PoE Adapter at the Radio"; when only far radios use it, "To PoE Adapter at the Radio". Note 2 adds one sentence: at the far radio, set its adapter beside the radio, on a 120 VAC outlet. No far radio on it: M15 prints as before. Only a label that names a PoE switch port changes, so M8, M9 and every other Typical stay as they were. Test: test/rebuild-gaps-151-m15.test.ts.

3. Already fixed in b3ab38c9 (KAL-638): the "Existing camera (by others)" Block, a camera symbol with no Typical, no cable and no cone, for existing cameras left in place.
