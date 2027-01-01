# Door typicals: defect → fix (2026-10-01 fix round)

Answers `doors.md` and `doors-2.md` item by item. The builder does not claim PASS; the independent auditor re-audits. Review set regenerated with `SCHNEIDER_DIR` (`docs/ui/build-v3/typical-gen/review/`).

How it was done: the scene-lift pipeline was not on the branch, so every typical stays generated. Where Schneider's page differs from the generator's rules, the preset now carries Schneider's own measurements (`layout`, `elevation`, `boxLayout`, splice rows, resistor assemblies), taken with PyMuPDF `get_drawings()` / `get_text("dict")` from the page itself. Overlays of each whole detail against the page (Schneider red, Plot blue) were checked at 150 dpi; device boxes, columns, label boxes and key lists land within about 1 pt.

## A1 (SE-011 page 81)

| Region / item | Fix |
|---|---|
| elevations 1, title font | Door titles are two runs: "Door Type A1" Carlito Bold, "Layout and Wiring" Liberation Sans Bold, starting at Schneider's x (71.3 pt). `detail.ts doorTitle`. |
| elevations 2, door size | A1 is SE-011's door: 42 x 96 under a 120 in ceiling. |
| elevations 3, frame face | 3 in. |
| elevations 4, lock and hinge height | Lock and hinge at 42"; the entry lever follows the lock. |
| elevations 5, curly quote | `3/4” Conduit` (U+201D). |
| elevations 6, 42" dimension | The dimension line now breaks around its words (1.5 pt clear). |
| elevations 7, home run 2 pt high | Came from the 7'-0" door; with Schneider's door the run and words sit at 49.5 / 51.8 pt, as his. |
| elevations-42x96 | Same as A1 now (the door is A1's default). |
| home runs 1, columns | Schneider's reader restored, and the junction box placed at his x (`layout.jbLeft`, `jbPad`): label boxes within 0.8 pt of his. |
| home runs 2, tag text | Door label words start 4 pt above the box end, as his (`labelBox(..., "bottom")`, doors only). |
| card reader 1, 2 | `CARD_READER_SE011`: the ten-terminal block word for word ("RS:485: B", "Power In +24DV"), +24 VDC. |
| card reader 3, fan-out | Falls out of the ten pins: White and Green to 12 and 11 at the far left, Red and Black to 2 and 1 at the far right. |
| card reader 4, slashed circles | Ruled: open circles approved (Rulings for the audits). No change. |
| card reader 5, caption | "Card Reader" in Arial (Liberation Sans), centred under the box, which puts it at his start. |
| card reader 6, box size | 69.75 x 54 pt. |
| a1w 1, caption | Arial, as above (the swap stays: EDC library variant, library A2). |
| door contact 1, 2 | Column back at his x; the box is 27 pt (it was 27 already; the earlier offset came from the reader). |
| lock-rex 1 | Column back at his x. |
| hinge 1, "W" | "Wt". |
| hinge 2, empty body | The eight pin-to-pin lines were drawn (each strip pin is dot, line, dot) but read light; they render as in SE-011 now that the strip sits on his. Checked in the overlay. |
| hinge 3, position | Back at his x (0.2 pt). |
| A1-OSDP | New EDC library typical (`DOOR_A1_OSDP`, library A3): A1 with only the reader swapped for the 4-wire OSDP reader, on EDC's 3'-0" x 7'-0" door under a 9'-0" ceiling. Built-in library, demo job (A1 wiring now SE-011's) and tests updated. |

## N1

Camera-side defects (J-hocks typo, slab hatch, camera outline, wiring column, cable offset, tag text) belong to the camera typicals and their fixers; not touched here. The door-side tag-text fix is limited to door typicals so N1's drawing does not change under the camera fixers.

## B4 (SE-011 page 83)

| Region / item | Fix |
|---|---|
| whole 1, title | All Calibri Bold (`titleFont: "calibri"`), at his start. |
| whole 2, splices | `boxSplices` (new `wiring-splices.ts`): his five splice rows, measured under the box top (121.22, 125.9, 125.9, 131.13, 131.7 with his 4.42 pt jog), dots where he has them, L4 Red broken between its two dots. |
| whole 3, D1 and E1 | Both cables start in the box (`inBox`), regroup at his 166.4 pt, tags at the device fan as his (E1 right, D1 left). |
| whole 4, REX via the button | D1 White and Green (the button's NO pole) spliced onto the REX pair of L2, in parallel with relay 1. Lock power: L4 → E1 → relay 2 NC/C → E1 → D1 → button NC → D1 → L4 → lock. Every joint in the box. **Flag for Isaiah:** SE-011 labels the spliced L2 pair Red / Black, which its own device end lands on the sensor's power; spliced there the button would short the sensor supply. Plot splices the relay-1 pair (Green / White). Only those two colour words differ. |
| whole 5, Door Operation | His words, heading at his place (`layout.notesAt`), his line break. |
| whole 6, legend | Right of L3, Calibri italic, his words ("yy-access control board", "zz-port number"). |
| whole 7, columns | L1 / L2 / E1 / D1 / L4 / L3 within 1.3 pt of his (`columnOver` puts L2 over relay 1; `columnGap` 10 pt; his device gaps and box padding). |
| whole 8, reader | SE-011's block, as A1. |
| whole 9, DIP switch | `dipSwitch: [1, 3, 7]`: his 78.19 x 13.5 pt strip 18 pt under the box, cells, numbers, ON / OFF. |
| elevations 1, mesh | 6 x 11 cells in 1 pt lines (`context.mesh`). His mesh is a raster fill. |
| elevations 2, entry hardware | Trim plate with its cylinder at 42" on both faces (`trim: plate`). |
| elevations 3, key list | His six items and words, one line each, at his place. |
| elevations 4, exit view | 1 at the head beside the frame with its conduit down the side, 4 under the ceiling straight below the box, 3 on the latch jamb and 5 beside it at 42" (`elevation.fromCenterIn`, lanes). |
| elevations 5, 42" on the exit view | The button carries the dimension. |
| elevations 6, Floor | "Floor" in italics, 1.5 pt clear of the dimension's extension. |
| elevations 7, conduits | Box drops to 4, to 1 and to 5 only; taps 3 pt under the ceiling. |
| elevations 8, A1 items | Door, frame, quote, dimension break as A1. |
| motion 1, L2 Green and White | L2's column is over relay 1, so they come straight into C and NO as his. |
| motion 2, relay 2 feed | E1. |
| motion 3, circles | Ruled (open circles approved). |
| motion 4, DIP | As whole 9. |
| push-maglock 1, button art | `pushButtonZ`: his NO / NC plates, plunger and words, leads straight onto them (`bareLeads`), 49.5 pt box with his pin x. |
| push-maglock 2, D1 | As whole 3 and 4. |
| push-maglock 3, door switch leads | White, Black, Red as his; L3 Red to White, Black to Black, Red spare. |
| push-maglock 4, added words | No "When the door is open", no "(by others)" in the box. |
| push-maglock 5, L4 bus | Gone: L4 Red and Black go straight to the lock from the box. |

## G1 (SE-011 page 87)

| Region / item | Fix |
|---|---|
| elevations 1, storefront | Frame and opening only, top rail 4.8 in under the head, bottom rail 6.4 in up, no inner leaf outline (`lite()`, also used by G5). |
| elevations 2, hatch | His three strokes at the upper left and the lower right, his coordinates. |
| elevations 3, hardware | Full-height pull on the entry face, his L bar on the exit face (`trim: pull / bar`). |
| elevations 4, reader side | Hinge on the left from the entry, reader and 42" on the latch (right) side. |
| elevations 5, exit bubbles | 4, 1, 3 on the head, one conduit (to 1); 4 and 3 draw none. |
| elevations 6, panel line | Home run out of the box's right side at mid height (`homeRunFrom: "side"`). |
| elevations 7, callouts | Both one-conduit callouts at his height and offset (`callout.one`). |
| elevations 8, key list | "Motion Sensor", his place and rows. |
| wiring 1, L4 | Removed; the strike's leads rise to an open peak (`peakOnly`). |
| wiring 2, strike box | "Electric Lock" under the box, nothing inside. |
| wiring 3, legend clipped | 18.4 pt left of L1, inside the column, Arial italic. |
| wiring 4, columns | L1 / L2 / L3 at his x (L2 a pitch past the sensor's power pins, `columnShift`). |
| wiring 5, DIP | As B4. |
| wiring 6, L2 slant | `fanSlots`: Green and White fan to the next slots, run down to the splice row and slant 14.6 pt into relay 1, as his. |
| wiring 7, reader | SE-011's block. |
| wiring 8, circles | Ruled. |
| whole 1, title | Mixed fonts at his start. |
| whole 2, Door Operation | A1's words, as he copied them. |
| whole 3, heading font | Arial Bold (`notesHeadingFont`); paragraphs on one line each as his. |

## B3 (Galaxy page 127)

| Region / item | Fix |
|---|---|
| elevations 1, callouts | `1” Conduit` on the home run, `1/2” Conduit` on the exit view (taps 4.5 pt under the ceiling), `3/4” Conduit` on the entry view with the words on the left, all in Calibri as Galaxy. |
| elevations 2, key list | Galaxy's six items and words, its rows (9 pt, 4.5 pt per wrapped line) and its breaks ("...REX Switch" / "(by others)"). The second contact and hinge show key 1 and 5 (`keyAs`). |
| elevations 3, reader side | Right of the pair, 42" on its right. |
| elevations 4, exit bubbles | 5, 3, 4, 5 at 42" (hinges on the jambs, trim and exit device at the meeting stiles), 1 and 1 at the head; conduits to the right 1 and both 5s only. |
| elevations 5, astragal | Removed: the meeting stiles are one line (`astragal: false`); the push bar Plot drew is gone too (`bar: false`). 3'-6" leaves, 24 in of wall each side. |
| whole 1, overflow | Wiring placed at Galaxy's x (`jbLeft`, device gaps, box padding); nothing falls off the column. |
| whole 2, title | Calibri Bold plus Arial Bold at Galaxy's start. |
| whole 3, Door Operation | Galaxy's text (A1's words) with its breaks, "Fail-" / "secure" included (`notesHyphenate`). |
| whole 4, codes and legend | -310-Ryyzz labels, Galaxy's legend in Calibri italic, label boxes 40.5 pt as Galaxy. |
| whole 5, REX assembly, L2 twice | One L2 home run through a GRI 6644-1 assembly in the box (new `wiring-assembly.ts`: Blue leads in, 1K in series, 1K across, Black out, dashed box, "Resistor Assembly", "1K", "GRI 6644-1"), then spliced to the second leaf's L2 in the box; both regroup with their tags in the box and break out into their hinges, as Galaxy. One label box. |
| whole 6, inactive hinge | Galaxy's second hinge strip: it has ten pins on the page (dots at 189.5 ... 250.2), so both strips are 10-pin, named "Electrified Power / Transfer Hinge". Under them Galaxy's words (Rd Bk Wt Gn; Wt Gn). |
| whole 7, contacts | Galaxy's page has one GRI 6644-1 on L3, then the contacts in series (the right Black lead to the second contact's Brown, the first contact's Brown to the second's Red on the splice row with one dot). Drawn that way. The audit's "an assembly per contact" does not match the page; flagged for the re-audit. |
| whole 8, lock | "Electrified Trim w/ Built-in REX Switch", Lock and REX as Galaxy. The inactive leaf: "Exit Device w/REX Switch", White / Black / Red. |
| whole 9, reader | Galaxy's 8-pin block (`GALAXY_READER`): leads, words, pin strip; L1 dots 4.5 pt off the leads as Galaxy draws them (`fanShift`). |
| whole 10, L4 words | "To Lock Power Supply". |

## D2 (Galaxy page 129)

| Region / item | Fix |
|---|---|
| whole 1, vertical layout | Title, views, notes and wiring at Galaxy's places (`titleAt`, `keysAt`, `notesAt`, `devicesLeft`); the overhead door uses the 72 pt leaf at Galaxy's proportions. |
| whole 2, ceiling | None drawn or labelled (`noCeiling`). |
| whole 3, junction box | None in the wiring (`noWiringBox`); the elevation keeps Galaxy's box 2 over the door and its low box 2 on the jamb. |
| whole 4, callouts | 1", 1/2" (two taps; the button's run has none), 3/4", and "Armored Cable" from the low box to the floor contact. |
| whole 5, key list words | Gate Contact, Junction Box, Roll-Up Door Operator (by others), Card Reader, Push Button (by others). |
| whole 6, exit bubbles | 3 at the head on the right, 2 low on the right jamb, 1 at the floor, 5 left of the door. |
| whole 7, Door Operation | Galaxy's words, Calibri. |
| whole 8, cable codes | -310-Ryyzz; Galaxy prints no legend on D2, so none. |
| whole 9, reader | Galaxy's 8-pin block. |
| wiring 1, assembly | The GRI 6644-1 on L3 as B3. |
| wiring 2, 3 | "Door Contact"; "Push / Button / (by other)". |
| wiring 4, operator | "Open" / "Input" in the box, terminals without words, D1's colour words where Galaxy puts them. |
| wiring 5, 6 | Reader; boxes at Galaxy's places. |
| deltas | Galaxy's revision triangles are not carried (Isaiah's ruling). |

## T1 (550 Madison page 76)

| Item | Fix |
|---|---|
| 1, 2, terminal words; FACP, General Alarm | The controller reads Madison's Gunnebo access card and DTC card: Ground, Enter, Exit, Invalid, FACP, Enter Disable, Exit Disable, General Alarm, 24VDC, Common. FACP lands on a 2C#18AWG "To TS FA Interface Panel"; General Alarm on D1 "To ACP I/O Module"; the operation text says both. The invented passage outputs are gone. |
| 3, cable tags | Madison's: TS-PEDX-IN, TS-PEDX-OUT, TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID, FACP (2C#18AWG), TS-PED1-IN-Alarm, "typical for only lane 1" in the notes. Madison lands five conductors (one Black on Ground, Red on Enter, Exit and FACP, Black on General Alarm); the rest stop in the box. |
| 4, circles | Ruled. |
| 5, duplicate IDs | Every label box is its own. The tick codes are cable types and repeat where Madison's do (two L1 readers, two L4 valid cables). |
| 6, title | Mixed fonts, as A1. |

## D5 and G5

| Item | Fix |
|---|---|
| D5 1, DPDT | The push button is a two-pole (form Z) button wired as SE-011 B4, every joint in the box: its NC pole breaks the (now fail-safe) strike's L4 power through D1, its NO pole is spliced onto L2 and sends REX. Door Operation text says so. |
| D5 2, G5 2, titles | Mixed fonts. |
| G5 1, duplicate D1 | The glass-break cable takes L2 (a four-conductor cable like the REX cable); D1 stays the operator's. |

## Tests

Typical tests updated to the reproductions (A1's ten terminals and door, Galaxy's pair, Madison's words, B4 and D5 splice wiring, unique label boxes, the splice links that Schneider and Galaxy draw across other conductors: B4 five, B3 one). `npx tsc` and the full `npx vitest run` pass.
