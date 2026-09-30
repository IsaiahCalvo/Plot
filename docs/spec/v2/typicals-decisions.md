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
