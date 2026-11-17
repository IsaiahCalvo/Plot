# Job 172: Trenton McKnight ES, EDC's Wi-Fi structured cabling design (ClickUp 17tn9ea1ht5, KAL-725)

- Job: "Trenton McKnight/Darlene C. McKnight Elementary School.plt". Built Nov 17 on de7af523 + this thread's fixes with `172-trenton-wap-cabling/work/build.sh <scratch dir>`, issued with `172-trenton-wap-cabling/ic.sh`. 14 Pages, 58 Devices (all WAP), 3 closets. Typical check and job check pass; Issue's one warning is the three existing closet walls with no layout, which is right (TPS's racks, nobody surveyed them).
- New kind: a cabling-only job. EDC buys no device at all: TPS supplies the access points and the switching, and EDC pulls Cat 6A to each AP, an OS2 fiber backbone from the MDF to each IDF, and puts new patch panels in TPS's racks. Jobs 1 to 171 all buy and draw devices (cameras, doors, intercom, DAS, paging, AV).
- Originals (/mnt/project-files/clickup-rebuilds/172-trenton-wap-cabling/originals/): design.pdf (EDC's 2-page Visio export, REV A, 6-11-2026, one floor a page, no scale), design.vsdm, scope.docx (SOW EDC-TPS-CAB-2026-DM), calc.xlsx (fiber and copper calcs and the Bill of Materials tab), wap-counts.xlsx (the district's count list, all seven schools). The ClickUp task holds seven school packages; this is McKnight, the smallest (2 floors, 3 closets).

Reading the sources (no hand fixes):
- WAPs: `device import --edc-visio` on each page (after gap 1), each icon's old tag kept (C-1-01 ...); Plot tags them WAP-1-01 ... in tag order.
- Closets: EDC's "MDF" and "1"/"2" closet marks give the spots; the nearest-closet split lands 23 / 23 / 12 WAPs, one 24-port panel each, the calc's 3 panels.
- Fiber enclosures: Plot's Leviton 5R1UD-S12 in each closet, the calc's 3 rack-mount enclosures.

Counts against EDC's calc and BOM tab (EDC / Plot):
| Item | EDC | Plot |
| --- | --- | --- |
| WAPs, TPS-supplied | 57 | 58 (as drawn, mistake 1) |
| Cat 6A plenum cable | 15,000 ft | 4,780 ft (58 runs, average 82 ft, longest 190; a guessed scale, gap 5) |
| Cat 6A inserts / surface boxes | 57 / 57 | 58 Leviton 6AUJK-RW6 / 58 Leviton 41089-1WP (W5, gap 2) |
| Wallplates | 57 | none (a surface box takes the jack; see mistake 6) |
| 24-port Cat 6A patch panels | 3 | 3 Panduit CPP24FMWBLY + CJ6X88TGBL (gap 4 HAND) |
| Patch cords, 5 ft and 7 ft | 57 + 57 Cat 6 | 58 + 58 CAT6A (bom add, gap 6; mistake 3) |
| OS2 12-strand armored plenum | 350 ft | 2 runs, 350 ft (N3, gaps 3 and 8 HAND) |
| Rack fiber enclosures | 3 | 3 Leviton 5R1UD-S12 |
| Fiber adapter panels | 3 six-position | 4 LC 12-fiber (bom add, gap 6; mistake 4) |
| LC connectors / LC-LC 3 m cords | 48 / 6 | 48 / 6 (bom add, gap 6) |
| J-hooks, 2 in | 19 | 19 (bom add) |
| Pathway | 800 ft Panduit raceway (Option B) | 800 ft as an Option line (bom add --option) |
| Penetrations and fire-stop | lump | 1 (bom add) |
| WAP take-down and put-back | labor lump | W5 note 3; no BOM line |

EDC design mistakes (built as meant, noted here):
1. The drawing has 58 WAP icons (23 + 35) against the 57 the scope and calc price (23 + 34). Floor 2 tags C-2-14 and C-2-32 twice and has no C-2-33. Built as drawn; one floor 2 icon is likely a stray copy.
2. The fiber calc picks SC (six-position SC panels, SC choice ticked); the scope ("LC-LC fiber connectors") and the BOM tab say LC. Built LC.
3. The copper calc buys Cat 6 patch cords for a Cat 6A channel the scope certifies to Cat 6A. Built CAT6A.
4. 48 LC connectors end in 3 six-position panels, room for 36 strands (12 at each IDF, 24 at the MDF). Built 4 twelve-fiber panels (1 per IDF, 2 at the MDF).
5. The copper calc prices 800 ft of Cablofil wire tray; the BOM tab and the scope (Option B) say Panduit raceway. Built as the BOM tab.
6. The calc counts 57 "Normal Wallplates" as well as 57 surface boxes; a single-port surface box takes the jack itself. Not built.
7. The legend reads "Exisitng WAP".

Gaps (cost, then the HAND command left in build.sh, then evidence):
1. FIXED (see below) (cost: high) `--edc-visio` found no WAP: EDC's AP icon is a white disc 23.6 pt across, its black ring stroked as a separate op after the fill, with black Wi-Fi arcs inside and its tag in a red box beside it. The importer read only colored dots and colored stencil icons, so "holds no markers" and 58 `device add --at` lines by hand. `node bin/plot.mjs device import <job> --edc-visio design.pdf --sheet B01 --page 1 --dry-run`.
2. FIXED (see below) (cost: medium) No library typical for EDC's drop to an AP: scope 8, "horizontal cabling is Cat 6A copper, terminated at the WAP end in a single-port surface-mount biscuit and at the rack in a new CAT 6A patch panel", the WAPs "supplied by TPS". W3 (CAT6A ceiling AP) draws an Aruba AP-635 EDC does not buy and an unkeyed "CAT6 jack on faceplate" in a 4 in box, so the BOM bought no jack and no box (calc: 57 Cat 6A inserts, 57 surface boxes). HAND would have been W3, `device status <58 tags> owner` and two `bom add` lines.
3. OPEN (cost: low) No cable code for 12-strand OS2: N1 is 6-strand OM3 armored, N2 6-strand single mode (docs/spec/v2/cable-codes.md). The scope and BOM tab buy 12-strand OS2 armored plenum, LC. HAND `cable add <job> --code N3 --description "12 Strand, Single Mode OS2, Armored" ...` and `riser backbone edit --from "IDF 1" --cables N3`. Left open: the code list is the owner's, and the strand count should drive the connectors and panels (gap 109-1).
4. OPEN (cost: medium) An existing rack with network by others makes Plot's patch panels by others too (rack-fill.ts ownersPanels, from the Nov 9 audit: St Leos and Watchung landed on the owner's panels). Here the scope buys "New fiber and Cat 6A patch panels at the closets" and the calc 3 x 24-port Cat 6A, so the BOM dropped them. HAND `gear set <job> MDF PP-1 --by edc` in each closet. Left open: the two jobs disagree on what an existing rack implies; needs the owner's rule (a closet flag for new panels in an owner rack, or panels follow who pulls the cable).
5. OPEN (cost: medium) EDC's plans carry no scale and no dimension (a Visio page at 1:1 over the district's drawings). Without one Plot buys no cable feet. HAND `sheet scale <job> B01 --from 10,10 --to 13.114,10 --length "30'"` (a classroom bay, 82.8 pt, taken as 30 ft; both pages). Plot then measures 4,780 ft (average 82 ft) where the calc carries 15,000 ft (its 200 ft a drop guess plus waste). Left open: a budget set from an unscaled plan wants a rule (an average run per drop typed on the job, or the plan marked not to scale with typed lengths).
6. OPEN (cost: medium) Loose cabling items no Device stands for: patch cords at both ends of a drop (the Typical's PC cable never reaches the BOM), fiber connectors and adapter panels (gap 109-1, still open), fiber jumpers, J-hooks, fire-stop, and the Option B raceway. HAND 8 `bom add` lines in build.sh. Left open: each wants a counting rule (cords per landed drop, connectors per strand end, J-hooks per run length) that a grilling round should set.
7. OPEN (cost: low) `block typical WAP --typical W5` after the import leaves the Block's default W1 in the job with no Device on it; job check then asks to renumber ("W Typicals skip numbers: W1, W5"). HAND `typical delete <job> W1`, then `typical renumber` (W5 prints as W1). Left open: whether a swap should drop a library copy nobody uses is the owner's call.
8. OPEN (cost: low) The MDF is on B01 and both IDFs on B02, so Plot measures each backbone as the floor rise only (24 ft). Same root as gap 171-4 (no floor-to-floor riser point). HAND `riser backbone edit <job> --from "IDF 1" --cables N3 --length 175` (the calc's 350 ft for the two, split even).
9. OPEN (cost: low) A closet's riser words default to "PP (C6)" (closets.ts DEFAULT_CLOSET_CONTENTS) though its patch panel takes CAT6A jacks, so C01 printed C6 beside each CAT6A panel. HAND `closet add ... --contents "PP (C6A)" --contents "SW (By Others)"`. Left open: no Schneider riser shows a CAT6A panel, so the word is the owner's.
10. NOTE `device status <job> all owner` is refused ("all holds no access control door"): `all` and a Sheet ref name doors only, by design. Not needed here once W5 keys the AP as the owner's.
11. NOTE The scope prices two pathway options (free-air or Panduit raceway, about $14K apart). The raceway is one `bom add --option` line; the BOM cannot show both totals (gap 171-2).

## FIXED (KAL-725 thread, Nov 17)
- 1 FIXED: `pageFills` marks a fill stroked when it is a fill-and-stroke op or the next stroke-only op traces the same box (Visio's way); `edc-visio.ts` `ringIcons` takes a ringed white disc 18 to 40 pt across with a dark mark inside, whose size the page repeats, as a stencil icon, and names its kind from the legend line beside the one no tag sits by ("Exisitng WAP" gives "WAP", the Block's name, so no --map). Both pages import: 23 on B01, 35 on B02. test/rebuild-gaps-172.test.ts "finds the repeated ringed discs ...", "puts each tag on its ring ...", "marks a fill stroked ...".
- 2 FIXED: library typical W5, "Owner's Wi-Fi Access Point, Surface Box, CAT6A": the owner's AP keyed by others, a Leviton QuickPort surface mount box, plenum, 1-port, 41089-1WP (2.22 x 1.42 x 1.10 in, Leviton spec sheet), the Atlas-X1 CAT6A jack 6AUJK-RW6 the J family keys, A4 "W-yy-zz" to the patch panel and a CAT6A patch cord to the AP. A new view, outletSurface, draws the box under the ceiling with the cable through a hole into its back. The BOM buys 58 jacks and 58 boxes and no AP. test/rebuild-gaps-172.test.ts "keys the surface box ..." and "draws the box under the ceiling ...".
