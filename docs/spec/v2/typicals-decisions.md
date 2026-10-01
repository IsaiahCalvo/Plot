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

## Follow-up round (2026-09-30)

- **Interim picture typicals are allowed.** Until generation is good enough, a Typical may use a crop of the matching Schneider detail as its drawing. Plot still numbers, lists, links and lays it out. Generation work runs in parallel and is always compared against the Schneider pages.
- **Unknown or none in the split bubble:** `TBD` = not decided yet, `--` = none (e.g. wireless, no cable), blank = not used on this job. Issue warns about every `TBD` before a set goes out.
- **Mounting heights:** each Block carries a default height and its reference (finished floor, top of door frame, ceiling), in the company library. A job can override one, and every typical on the job redraws.
- **No collisions, ADA kept:** when a height change makes two parts overlap (reader moved to 44" into an intercom at 44"), Plot moves the other part by rules, never outside ADA reach and protrusion limits, and says what it moved. If no legal spot exists, it flags the conflict instead of guessing.
- **Terminals** are typed once per product in the Block library from install sheets. The library starts with Schneider's common parts **and** the lines EDC sells (Verkada, i-PRO, Brivo, Bogen and the rest), researched now, not at the last minute.
- **Generated wiring must look like Schneider's:** square routing, no line crossing a door or a device, lines kept apart, series and parallel drawn correctly, end-of-line and other resistors placed where the product calls for them.
- **Cable label rule** lives on the Typical (Schneider: `CR-D-xx-yy`, xx floor, yy device number); schedules fill the real label per Device.
- **Prove it first:** one door typical (A1: single door, reader, contact, REX, strike) and one camera typical built end to end and compared with Rock Center's pages before the rest of the library.

## Library scope round (2026-10-01)

- Generated typicals print on the detail sheets (screen and PDF), not a placeholder.
- A Device whose kind has no typical form yet shows `TBD` in the bubble, and its detail column is a titled placeholder ("Typical to be issued") so the set still issues.
- Device boxes grow and shrink with their terminal count; the wiring column reflows so no box, label or wire collides with its neighbour.
- Combined and separate hardware are both first-class: an electrified lock with built-in REX, or a maglock with a separate REX motion sensor, push button, strike, exit device (crash bar), glass-break, turnstile.
- Door contexts: single, double, glass sliding, cage/gate, overhead/garage door.
- Camera typicals: interior and exterior; recessed, surface, pendant, wall, pole, corner, elevator; dome, bullet, mini, fisheye, multi-sensor, dual-lens.
- AV typicals next: Bogen ceiling and wall speakers, horns, sirens, strobes, paging amplifiers (25/70 V taps).
- Not a phone feature: typicals are built at a desk with a mouse; phone layouts get no further work here.
- Spelling: American English everywhere in the UI ("color", not "colour").

## Fidelity rule (2026-10-01)

A Plot typical is one-to-one with Schneider's. The only allowed differences: the device itself (Verkada, i-PRO, Hanwha, Axis... in place of Schneider's), crisp vector art in place of his raster crops, and text formatting Isaiah approves (e.g. line breaks). Everything else — layout, wall and ceiling construction, how the ceiling dies into the wall, wiring, junction boxes, splices, callouts, notes — matches Schneider. No "justified" differences without Isaiah's sign-off.
- Every wire goes through the junction box as Schneider draws it, so terminations can be tested there.
- A DPDT push button: one pole breaks lock power, the other sends a REX.
- Every typical is checked by an independent auditor (a model that did not build it), region by region, until it finds no unapproved difference.

## Rulings for the audits (2026-10-01)

- Terminals: every terminal is a plain open circle; filled dots only at splices (Isaiah approved, terminal-editor round). Approved difference from Schneider's slashed reader terminals.
- A Schneider reproduction keeps Schneider's own device, size, heights and door: A1 reproduces SE-011 exactly (10-terminal reader block, +24 VDC, lock and hinge at 42", 3'-6" x 8'-0" door, 3" frame face). The OSDP 4-wire reader, the 3'-0" x 7'-0" door and other EDC choices live in EDC library typicals (A1-OSDP and the like), which copy the reproduction with only the device swapped.
- Revision clouds and deltas from a Schneider job are not carried into library typicals.
- Every push button that releases a door breaks lock power on one pole; a DPDT button also sends REX on the other (applies to D5 and every other door with a button).
- AV typicals use the family letter V, and cable codes that appear in no Schneider legend.
- G1 strike gets a home run (Isaiah, 2026-10-01). Schneider's G1 sheet (SE-011 SEC-L07) omits it: the strike's Red/Black leads loop to an open peak and nothing powers it. Approved difference: Plot draws A1's lock cable (SEC-L01) in the free column over the strike, L4, LU-D-xx-yy, "To Lock Power Supply", with L4 tags at the junction box top and the breakout and Red/Black to the strike's two terminals. The elevation is unchanged; the strike was already on the junction box conduit.
