# Manchester Regional HS Phase 3 access control (ClickUp 86ag82z4a): gaps found rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Manchester HS Phase 3/ (issued "Manchester Regional High School Access Control Phase 3.pdf", 16 pages, Arch D). Originals: ../32-manchester-phase3/originals/ (ac-diagram-len-edits.vsdx = EDC Visio, two plan pages plus an empty courtyard camera page; ac-diagram-040326.pdf = a PDF print of an April 3 state of the same drawing; ac-calc-032426.xlsx = EDC AC labor calculator and hardware BOM). Backdrops and script: ../32-manchester-phase3/work/.
Status key: OPEN, WORKAROUND, NOTE. Built Nov 12 on CLI w33. Same school as job 10 (gaps/10-manchester.md); this is its own job.

What the job is: 4 wired doors (i-PRO MC-MT11 mullion readers, HES strikes, recessed contacts), 18 wireless locks (5 AD-400 mortise and 2 AD-400 exit trims paired to three existing PIM400-1501 hubs; 1 LEB mortise and 10 NDEB cylindrical on 6 new ENGAGE GWE gateways), a new Trove 2 on the lower level (two MR52 on the existing LP1502 bus, one MP1501 for the gateways) and a new Trove 1 on the upper level (one MR52, one MP1501 for the gateways).

## Sources and choices
- The two sources disagree. The Visio and the calc agree with each other line for line (AD-400-993S x2, AD-400-MS x5, LEBMS x1, NDEBBD x10, MC-MT11 x4, MC-GWE x6, HES 1500 x1 / 9500 x2 / 9400 x1, Trove 2 x1, Trove 1 x1, MP1501 x2, MR52 x3; labor: 4 wired, 18 wireless, 3 closets, 6 gateways). The April 3 PDF shows a cut-down scope (2 wired, 8 wireless, 3 gateways). Built the Visio and calc scope, since it is the pair that agrees and the fuller one. Not in the PDF: Exterior Doors 7 and 16, Maintenance LEB, TV Studio aside, two of the three lower AD-400, both Stage Doors, Main Office Bathrooms, Gym Lobby Bathrooms, three gateways. EDC should confirm which scope stands.
- Device spots are exact: each mark's pin was read from the Visio page XML and carried through the picture's placement (work/mkplans.py).
- Plans: one raster picture per level, about 1014 x 905 px for the whole school. Room names are not readable and no scale or north is printed. Locations are the Visio's own callout words (BOE Break, Server Room, Library Storage, Exterior Door 7, Door 16, Courtyard Doors, Maintenance, TV Studio, Downstairs and Upstairs "T" Bathrooms, Faculty Room, Gym Lobby Bathrooms, Stage Door, Main Office, Main Office Bathrooms). No room names were made up.
- Scale: derived, not printed. The locker room block on this plan was matched to job 10's plan (true 1/8"): 95 ft across and 51 ft deep give 2.02 and 2.07 px a foot; used 2.04. Both levels sit at the same Visio size (the T bathroom stack lines up). Printed 1/16" = 1'-0", cropped to the part of each level that holds Devices, with a Sheet note that the scale is approximate (about 3%) and lengths are estimates. A cross-check: Plot's estimates come to 690 ft of door composite and 950 ft of gateway cable; the calc buys 800 and 1600.
- North: none in the sources (job 10 holds no north value either), so both arrows are off. This is why `job check` fails its plans check.
- Tags: CR-f-nn and GW-f-nn as in job 10, old tags kept where a source gives one (NDE-1 to 7, GWE-1 to 6, AC-W-1, AC-W-2, AD400-1, PIM-1501-1 to 3).
- Closets: the sources name none. EDC's names: Lower Level AC Closet (existing Trove 2, 5 doors), Library AC Closet (existing Trove 1, 3 doors, 1 free input), Upper Level AC Closet (three existing Trove 2, 12 doors), each at the spot the Visio's leader points to. Walls marked existing, network by others.
- All three lower wired doors land on the new MR52s in the Lower Level AC Closet ("Qty 3 New Wired" sits with the new Trove 2). Plot then flags Door 16 (275 ft) and Door 7 (270 ft) as over the 250 ft reader limit. Left as designed, with a Sheet note: the Library closet's free door input is close to Door 16. A real finding for EDC, not a Plot fault.
- Standards as job 10: i-PRO MonitorCast, GWE Typical from library M10 with D3 18/4 shielded, i-PRO MC-GWE parts row, 5 locks and 30 ft per GWE (every lock is in reach), IPMC-UL licences, PC1500BKD AA packs x4.
- Typicals (after renumber): A1 strike door with no REX (library A5 with the REX taken out: the calc buys none; the note asks EDC to confirm), C1 AD-400 mortise on an existing hub, C2 LEB, C3 AD-400-993S exit trim, C4 NDEB, M1 GWE, M2 PIM400-1501 (existing). Strike model per door by lockModel.
- No cable routes are in the sources, so no home runs are drawn; every length is Plot's estimate and says so.

## Gaps and faults in Plot

### Broken
1. OPEN `panel set --model` takes any word. "MP1501" and "MC-MP1501" were accepted with no warning and drew an LP1502. Expected: a refusal that lists the models.
2. OPEN `typical edit --patch '{"parts":[one row]}'` replaces the whole parts list with that one row (the door position row went, and the maker doubled: "Schlage, Schlage, ..."). Expected: a patch by key changes that row only.
3. OPEN `typical wiring` on a library Typical kept the old egress line though the spec's notes changed it (A5: "REX motion sensor shunts the door contact" stayed after the REX was removed). Job 10's gap 10 is marked fixed; it is not for the operation lines. On `typical new --wiring` the Ingress, Egress and Fire Alarm paragraphs landed in the notes list and the operation fields stayed empty.
4. OPEN `typical wiring` kept a parts row marked "(by others)" (C3's lock) though the spec no longer says so; needed a `--patch`.

### Missing
5. OPEN No Mercury MP1501 (one-door PoE controller; i-PRO MC-MP1501). The calc buys two as gateway bus masters. Drawn as MC-MP1502; Sheet notes say to furnish the MP1501. BOM reads MC-MP1502 x2.
6. OPEN An MR52 cannot hang off an existing controller. The design puts the new MR52s on the existing LP1502's RS-485 bus; Plot needs a controller in the same panel, so the MP board shows as their master.
7. OPEN No way to pick the enclosure. The upper panel should be a Trove 1 kit (MC-T1MK1F4SMC, on the calc); Plot picks a Trove 2 for any panel with a wired door. `gear set ... ACP-2-01 --model` says "ACP-2-01 is a Device on the plan. Change it there", and `panel` has no enclosure flag. BOM reads Trove 2 x2 where the calc has one of each.
8. OPEN Panel batteries are fixed at two 12 V 12 Ah a panel, maker TBD. The calc buys three 12 V 6 Ah. No command changes them.
9. OPEN Existing panels cannot be shown. Five existing Troves (20 doors) sit in these closets; they are in Sheet notes only. Expected: an existing enclosure on the riser and the wall, off the BOM.
10. OPEN No Typicals for the AD-400 exit trim, the NDE/NDEB cylindrical lock or an AD-400 on a PIM400-1501. Made in the job from C1 and C3; the NDEB and exit trim details draw the LE and AD-400 lever art.
11. OPEN No strike door without a REX on the Mercury side (the Verkada side has A8). Made from A5.
12. OPEN A PNG plan with no printed scale and no north: `job check` cannot pass its plans check without a north arrow, and there is no "north not known" state.
13. OPEN Licences: Plot counts 12 IPMC-UL for 22 doors with no rule shown; the calc has no licence line. Left as Plot counts.

### Awkward
14. OPEN A new job starts on 11x17, where `--snap "1/16\" = 1'-0\""` means half the Arch D size. The paper is only set by `job issue --paper` or `plot act setPrintPaper`; I scaled first and had to scale again. Expected: `job new --paper`, or the scale reply says which paper it counted on.
15. OPEN D3 prints as "Alarm Bus (Keypad, Expander, Siren Strobe)" on the Cable Schedule and BOM when it is the gateway RS-485 run. The library M10 still defaults to L6, so a job that follows EDC's 18/4 has to edit the spec, the default cable and each Device.
16. OPEN `closet add` drew a CAT6 backbone to each new closet again (as on job 31); the sources show none. Removed.
17. OPEN Each closet got a rack, cable manager, patch panel, switch, PDU and UPS "by others" on the BOM. Hid the PDU, UPS and cable manager by hand in both.
18. OPEN A built-in door position sensor is a parts row, so the BOM lists 18 of them. No "part of the lock" state.
19. OPEN After `typical renumber` the Typicals' own words still said the old numbers ("Type M10", "Type C2"). Sheet note references did follow (job 10's gap 11 is fixed for those).
20. OPEN The riser shows nothing for the three existing hubs or the Library closet's doors; an existing Device with a CAT6 has no line.
21. NOTE Two reader runs over 250 ft are flagged on Issue, which is right and useful; the warning can only be cleared by drawing a route the sources do not give.

## What the original shows that the rebuild does not
- The whole school on each level. The rebuild crops to the wings that hold Devices so the plan can print at 1/16"; the gym, auditorium far side and locker rooms are off the Sheet.
- Colour-coded lock symbols by lock type (the rebuild tells types apart by Typical number in the bubble) and the legend's full order strings (carried in the Typical notes).
- Red leaders from each note to its closet (the rebuild has closet tags and Sheet notes).
- The April 3 PDF's reduced counts.

What the rebuild adds: lock-to-gateway and lock-to-hub pairing with a reach check, controller wiring by port, power budget, door and gateway details, cable schedule with estimated lengths, BOM, riser, system diagram.

## Result
16 pages. Issue warnings: 4 (two reader runs over 250 ft; two closets with existing walls and no layout, by design). `plot check` passes. `job check`: 10 of 11 pass; plans fails for the north arrow only (the sources give no north). B01, B02, C01, C02, G01, H01 and L02 looked at beside the originals.
Left open: which scope stands (Visio and calc, or the April PDF); MP1501, Trove 1 and battery lines differ from the calc on the BOM (gaps 5, 7, 8); the scale is derived; Door 7 and Door 16 run lengths.

## Nov 12 look pass 20 fixes (job side; CLI w33 at 24656241)
Backup of the job file before this pass: scratchpad fixbak/look20/. Pictures: audit-nov9/bg-nov10/l20-manchester-*.jpg.
1. Both backdrops rebuilt from the Visio's own pictures with the greys kept (work/mkplans_look20.py: 4x Lanczos, a mild gamma, no threshold and no sharpening). Same pixel size, box and crop, so no Device moved. Room names now read as well as the Visio's picture does (WOMEN, LOUNGE, MEN, STORAGE, CLASSROOM, GIRLS, BOYS, MAIN OFFICE, ATTENDANCE, CONFERENCE ROOM, GENERATOR ROOM); they are still a small soft raster, and the tag numbers under them do not read in the source either. Old pictures kept as work/lower-before-look20.png and upper-before-look20.png.
   Job 10's plan was looked at and not used: it is the locker room new-work plan only (3/16", one block), not the wings these Sheets show.
2. Bubbles pulled off room names with `device tag --at`. B02: GW-2-01 (was on GIRLS), CR-2-09 (LOUNGE) and GW-2-02 now stand in the clear paper under the plan on leaders; CR-2-08 (was on WEST CORR.) stands in the Women's room under its name; CR-2-10 off the Storage tag; CR-2-11 and CR-2-12 off the two Gym Lobby bathrooms; CR-2-05 off MEN and WOMEN by the Main Office. B01: PIM-1-01 off CLASSROOM, CR-1-06 off CONFERENCE ROOM, CR-1-08 off GENERATOR ROOM. One left short: CR-2-08's bubble still laps the number box under "WOMEN" (the name itself reads); every other clear spot puts its leader through "WEST CORR." or another bubble.
3. Existing closet gear: in both closets the switch is now "Existing Network Switch, TBD (by others)" and the panel "Existing Patch Panel, Field verify (by others)", no maker. HPE Aruba JL677A and Panduit CPP24FMWBLY are gone from the wall layouts, the patching words and the BOM. With no rack gear to draw, the wall layouts moved onto G01 and the set is 15 pages (G04 went).
4. C4's order string is whole again: NDEBBD-RHO-626-13-247-47267101, as the Visio legend and the calc have it. C1, C2 and C3 strings checked against both sources: they match.
Cable Schedule: every row the same before and after (20 rows, 3,050 ft); only the Sheet it prints on changed.
Result: 15 pages, the same 4 issue warnings, `job check` 10 of 11 (plans fails for the north arrow only, as before; links 154). `plot check` passes.

Tool faults met in this pass
22. OPEN Two typed boxes that share a model word merge on the BOM. `gear set <closet> sw1 --model TBD --description "Existing Network Switch ..."` and `gear set <closet> pp1 --model TBD --description "Existing Patch Panel ..."` gave one BOM row: Item "Network Switch", Description "Existing Patch Panel (by others, field verify)", Qty 4. Expected: one row a kind. WORKAROUND: a different model word on the panel ("Field verify").
23. OPEN `device tag --at` cannot set a leader's path and will not keep a spot within a bubble's width of another bubble ("That spot is taken"); in a corridor with seven marks, three bubbles had to go to the paper under the plan. It also words its offset as "Sheet inches" where it counts Viewport inches.
24. NOTE `gear set` on a closet box can drop a Sheet from the set (the reply's changes list "removed: Sheet G04") with no word that the page count changes.

## Nov 12 look pass 23 fixes (job side; CLI w33 at 24656241)
Backup of the job file before this pass: scratchpad fixbak/look23/. Pictures: audit-nov9/bg-nov10/l23-manchester-*.jpg.
1. Key plans on B01 and B02 (`sheet key-plan <job> <sheet> --file work/key-b01.png` / `key-b02.png`). Made by us, not on the source: the Visio's two pictures each show the whole floor, so work/mkkey_look23.py traces the building's outer outline from the picture (closing, hole fill) and hatches the part the Sheet's crop shows, inside a dashed frame. The outline is a traced silhouette (courtyards filled, dashed "open to below" outlines included), good for finding the wing, not for measuring.
2. B02: CR-2-08's bubble moved off "WOMEN" and its number box, to the clear top of the classroom west of the Women's room on a leader (`device tag CR-2-08 --at=-1.325,-1.18`). The leader crosses one wall and no name.
Cable Schedule: every row the same before and after.
Result: 15 pages, the same 4 issue warnings, `job check` 10 of 11 (plans, as before). `plot check` not rerun.

Tool faults met in this pass
25. NOTE `sheet key-plan --file` takes any picture and titles it KEY PLAN; Plot has no way to make the outline-and-hatch itself from a picture plan and its crop, so the key plan had to be drawn outside Plot.

## Nov 12 head end to the estimate (CLI w33 at 62c5adc6, v346)
Backup of the job file before this pass: scratchpad fixbak/mp1501/. Re-issued with sweep-nov12.sh: 16 pages (the BOM now takes its own Sheet, G04), the same 4 issue warnings, `job check` 11 of 11 (north is marked unknown, so plans passes).
What the set now shows
- BOM Head End: MC-MP1501 x2, MC-MR52-S3B x3, as the estimate. Still off the estimate: Trove 2 kit x2 (estimate: one Trove 2, one Trove 1) and 12 V 12 Ah battery x4 (estimate: three 12 V 6 Ah).
- H01 (ACP-1-01, new Trove 2, Lower Level): MC-MP1501 at A with the three gateways on its Reader 1; MR52 at B (Door 7, Door 16) and C (Courtyard Doors).
- H02 (ACP-2-01, Upper Level): MC-MP1501 at A with the three gateways; MR52 at B (Main Office).
- The existing LP1502 panel is on B01 as ACP-1-02, marked Existing (screened, E): it prints on the plan, the riser (C01), the System Diagram ("Access Control Panel (Existing), MC-LP1502 (1)"), the Enclosure Schedule and the Lower Level wall key, and is off the BOM. No door lands on it.
- Sheet notes: B01 note 9 and B02 note 9 no longer say "furnish the MC-MP1501". They now say the MR52s wire to the existing LP1502's RS-485 bus though H01 and H02 draw them behind the MP1501, and B02 note 9 still says to furnish the Trove 1 kit. B01 note 13 and B02 note 11 printed the single word "true"; reworded to "North is not shown: the source plans give none."
- Typicals: `typical show` on A1, C1 to C4, M1 and M2 names no controller model; nothing to change. Gaps 5 and 1 are closed by v346 (MC-MP1501 is a real head now).

How it was done, and why not as asked
The ask was: mark the existing LP1502's panel Existing, land the three lower wired doors on it, add two MR52 to it, then set the new panels to MC-MP1501. Steps 2 and 3 do not work on an Existing panel (faults 26 and 27), so the two MR52 stay drawn in the new Trove 2 (where the estimate puts them physically) and one spare MR52 was hidden on each panel (fault 28): `panel assign CR-1-01 CR-1-02 CR-1-03 --panel ACP-1-01`, `panel set ACP-1-01 --model MC-MP1501`, `panel set ACP-2-01 --model MC-MP1501`, `panel board ACP-1-01 --hide D`, `panel board ACP-2-01 --hide C`.

Tool faults met in this pass
26. OPEN `plot panel assign "<job>" CR-1-01 CR-1-02 CR-1-03 --panel ACP-1-02` on a panel marked Existing fails: "There is no ACP "ACP-1-02". This job has: ACP-1-01, ACP-2-01." `device set ... --panel ACP-1-02` does land the doors there (the Door Schedule's Panel column says ACP-1-02), but then they have no board, port or H page.
27. OPEN `plot panel board "<job>" ACP-1-02 --add MR52` on an Existing panel fails with the same "There is no ACP" message; `panel show ACP-1-02` too. New boards cannot be bought into an existing panel, so "two new MR52 on the existing LP1502's bus" (gap 6) still cannot be drawn: the doors cannot read "New MR52, field verify".
28. OPEN An MC-MP1501 panel gets one MR52 too many. Gateways only (3 GWE): MP1501 + 1 MR52 with nothing on it. Three gateways and one wired door: MP1501 + 2 MR52 (one empty). Three gateways and three wired doors: MP1501 + 3 MR52 (one empty). The gateway chain sits on the MP1501's Reader 1 and needs no MR52. WORKAROUND: `panel board <ACP> --hide <letter>`.
29. OPEN `plot device add "<job>" --block ACP --sheet B01 --at 25.03,16.1 ...` took five doors off the panel beside it at once (nearest ACP) and added Sheets G04, H03 and I01; nothing in the reply's words says doors moved. Marking it Existing took the Sheets away again.
30. OPEN Enclosure: still no way to pick a Trove 1 kit for a panel with one wired door (`panel set` has only --model and --room; Plot picks a Trove 1 only for a panel with no lock to power). Batteries: still fixed by the enclosure (two 12 V 12 Ah). Gaps 7 and 8 stand.
31. OPEN The Enclosure Schedule's note for an Existing panel is fixed at "Existing panel; new doors land on it." though none does. `plot schedule set "<job>" enclosure --row ACP-1-02 --col Notes --value "..."` fails: "Notes is Plot's own value, so you can't type in it."
32. OPEN On H01 and H02 the MC-MP1501 board is so small that its callout bubble (5) prints over its own label (RM1-1-01 / MC-MP1501).
33. NOTE The Board Schedule gives the MR52s bus addresses 1 and 2 on the MP1501's bus; on the job they join the existing LP1502's bus, so the addresses need a field check (B01 note 9 says so).

## Clean scan trial (Nov 12, S/w33 at 411650b0, v348)
Backup before: scratchpad fixbak/cleanscan/. Pictures: audit-nov9/bg-nov10/cs-manchester-*.jpg.
- B01 and B02: `sheet clean-scan "Manchester HS Phase 3" B01,B02 --ground 88 --speck 0 --darken 50` on the backdrops that were there (work/lower.png, work/upper.png). The faint grey halo round every wall is gone, the paper is white and wall edges are a little crisper. Room names and number boxes read the same as before (the Visio's picture holds no more). `--off` puts the old look back. `device list` is the same before and after.
- Tried and not used: the raw Visio pictures (1014x905 and 1032x912) with no upscale, cleaned with --ground 100 --speck 0 --darken 50. In print they look the same as the kept result, no better on names or boxes. They could not be put under the Sheets without moving Devices: `sheet plan --file lower-raw.png --at 9.342,-4.649 --crop 0,190,575,775` fits the picture to the Sheet (pointIn 0.039161, no Drawing Scale; --scale and --printed are ignored for a picture), and the only way to the right size, `sheet scale --from --to --length --snap`, moves all 16 Devices with it.
Result: 16 pages, the same 4 issue warnings, `job check` ok, all 11 pass on this build.

Tool faults
34. OPEN A picture plan cannot be placed at a size or scale: `sheet plan --file x.png --scale '1/16" = 1'-0"' --printed '1/16" = 1'-0"' --at ... --crop ...` replies ok with drawingScale null and the fitted size. Swapping a picture for the same view at another pixel size therefore cannot keep the Devices where they are.
35. NOTE `sheet clean-scan --help` gives the default speck as 0.015 in the usage line and 0.012 in the words; the reply uses 0.015.
