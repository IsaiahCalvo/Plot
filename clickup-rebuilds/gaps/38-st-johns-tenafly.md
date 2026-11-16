# Job 38: St. John's Tenafly, Verkada option (ClickUp 17tn9ea035n)

- ClickUp: read only. Originals in 38-st-johns-tenafly/originals/ (verkada-design.pdf, 3 pages; floor-plans.pdf, scans; verkada-sow.docx, Nov 10 2026).
- Job: jobs/St Johns Tenafly/ ("Cathedral of St. John the Theologian.plt", "St Johns Tenafly.pdf"). Built Nov 13 on Plot PR #356 head db2a8340.
- 22 pages on 11x17. `job check` passes all 11 checks; 73 cable rows, every length measured or typed, none TBD.
- Systems: 52 Verkada cameras (39 CD53-512-HW, 13 CD63-2TBE-HW), AC43 with D-1-02 (AD34, HES 9500-630) and D-1-03 (AD34, MG600DT, push button, no REX), TD53 intercoms IC-1-01 (existing strike) and IC-C-01 (MG600DT, push button, DS161), 4 existing panic buttons to an AX11, 2 iPad desks, VX52 + 55 in TV, MDF + IDF each with an SR25UB, two or three JL684B, two patch panels and an SMT3000RM2UC.

## How it was built
1. Plans: the design's three raster pages (ground + mezzanine, lower floor, church) pulled out of the PDF and turned upright (they are stored flipped). Ground and lower are 300 dpi scans at 1/16" = 1'-0" (1/4" grid paper checks it); the church is a pale blueprint scaled off its 60'-8" and 80'-10" dimensions (13.19 px/ft). Snapped to 1" = 20' (B01, B03) and 1/16" (B02). `sheet clean-scan` (church: ground 100, speck 0, darken 50).
2. Devices: spots read from the design's vector symbols (work/extract.py, work/spots.json), placed with the design's own tags, cameras aimed from the cone triangles. Locations named from the plan rooms. PB-1-02 and PB-C-02 are the doors' exit buttons, drawn inside their door Typicals, not placed.
3. New Typicals (Plot has neither): A1 TD53 intercom door with maglock, DS161 and push button (work/a1-td53-maglock.json); B1 Verkada maglock door with push button and no REX motion (work/b1-maglock-pb-norex.json). Both land L3 on the MG600DT's built-in door status contacts, so no separate contact is bought.
4. Panel: ACP-1-01 in the MDF; Plot picked AC43 + AL600ULACM. Intercoms are their own controllers.
5. Closets: MDF (Main Office, ground), IDF (room 10, lower). C-1-08 to 19 and C-1-25 to 28 home to the IDF (EDC's split, from the design); riser picked at the west stair of Fellowship Hall (EDC's pick, the design shows none).
6. Licenses set to 5 years (SOW). BOM rows added from the SOW: AX11, EV3 credentials x100, TD53 hoods and angle mounts, GRI 4460A, TV and mount, SR25UB x2. Guessed part numbers: LIC-AX-5Y, LIC-VX-5Y, ACC-CRD-EV3 (check against the Verkada price list).

## Plot gaps and faults
Broken
1. Switch ports ignore the switch's size: a typed 24-port JL684B still takes 32 drops (SW-IDF ports 25 to 32), and switches added with `gear add` can't take patching (`device cable-port --switch SW-1`: "No switch is named SW-1"). The design's five 24-port switches can be drawn but not patched. **Fixed Nov 13 (PR #368): the wall model sets the size; Land all moves cables off missing ports onto the added SW-1, SW-2; cable-port --switch SW-1 works.**
2. Cable tags ignore the Device's own tag: C-C-10's cable is C-LL-10, and the church cameras (C-CH-01..09 on floor 1) get C-01-29 to C-01-37. **Fixed Nov 13 (PR #368): C-CH-01 runs C-CH-01, C-C-10 runs C-C-10.**
3. `typical new --wiring` crashes ("Cannot read properties of undefined (reading 'length')") when notes is a plain list; `spec check` passes the same file. **Fixed Nov 13 (PR #368).**
4. `spec render` gives width NaN when a cable's conductors all have empty `to` lists; `spec check` passes it. **Fixed Nov 13 (PR #368): the check names the cable.**
5. False closet warning: "D-LL-01 is homed to IDF (10), but it lands on ACP-1-01": a TD53 intercom door in another closet is counted as the MDF panel's own controller; `panel assign --panel none` doesn't clear it. **Reworded Nov 13 (PR #368): its maglock does take the MDF lock supply in Plot, so the warning now says only the lock power runs there; an intercom door with no panel power no longer warns.**

Missing
6. A home run can't continue to another Sheet (`--joins` is same Sheet only): the church Sheet's runs to the MDF on B01 measured only to the Sheet edge (C-CH-04: 17 ft). Typed lengths +65 ft (EDC's pick of the church-to-MDF run). **Fixed Nov 14 (PR #368): `pathway add|edit --continues B01/2[@x,y]` carries the run on along a home run on another Sheet: the feet from the join to that closet count on every cable, and the label reads "MDF (cont. on B01)". The feet are worked out when given; give it again if B01's route moves.**
7. No floor cabinet: `closet wall --rack` offers 6/12/18U wall racks; `gear set rack --model` refuses a typed model. Wall layout shows an EWR-12 by others; SR25UB bought as a BOM row. **Fixed Nov 14 (PR #368): `closet wall --rack 25|42` (and the closet card) picks a Tripp Lite SR25UB / SR42UB floor cabinet; the rack elevation draws it on the floor and the BOM buys it.**
8. No AX11 (Verkada aux input module) on the panel and no wired panic button Typical: the four PBs are Devices with E1 cable and "no Typical yet" on the BOM. **Half fixed Nov 14 (PR #368): library Type I14, a wired NC panic button (by others) on an AX11 input, 22/2 L3; the AX11 is drawn as the far end and not bought per button. Still open: the AX11 as a box in the closet (it stays a BOM row). AX11 terminal words "IN 1"/"GND" are a guess from the AC4x inputs.**
9. No Verkada TD53 maglock door, no maglock-with-push-button-no-REX door in the library (built here as A1, B1: save them to the library?). **Fixed Nov 14 (PR #368): both are library Typicals now, A17 (TD53 maglock door) and A18 (AD34 maglock, push button, no REX); spec check passes, drawings unchanged from the job's.**
10. `sheet plan --printed` does nothing for a PNG/JPEG: scale has to be set by two points. **Fixed Nov 13 (PR #368): a PNG or JPEG takes --printed with --dpi (or the dpi its header states) and goes on at scale; with neither it says to give --dpi.**
11. Floor names: `--floor 0` refused; the design's "C" (lower) floor tag can't be the floor name, so Plot names it LL (DS-LL-01 renamed by hand).

Awkward
12. A typical's key row is read as "Maker, Description, Model" from keyText; writing "Magnetic Lock, ..., Securitron MG600DT" put "Magnetic Lock" in the maker column. Nothing says the order. **Fixed Nov 13 (PR #368): a first bit that names a part (Lock, Contact, Button...) is read as the words, so "Magnetic Lock, ..., Securitron MG600DT" gives maker Securitron.**
13. `typical swap-part --from B5:ML` brings "(by others)" back. **Fixed Nov 13 (PR #368).**

## Open (EDC's picks, logged, never asked)
- Riser spot (Fellowship Hall west stair), MDF and IDF wall spots, church-to-MDF run 65 ft.
- AC43 in the MDF (SOW gives no spot); D-1-03 run 236 ft from there.
- Panic buttons: PB-1-01 church office, PB-C-01 principal's office, PB-CH-01 altar, PB-CH-02 narthex (SOW names; spots from the design).
- Not judged in a separate look pass yet. By my own read beside the design: same spots and aims, cleaner plans, plus details, wiring, panel, closets and lengths the design doesn't have.
