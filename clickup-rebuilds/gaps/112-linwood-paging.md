# Job 112: Linwood Public Schools paging head end replacement, Seaview and Bell Haven (ClickUp 86aj7cxxn)

- Job: jobs/Linwood Paging/ ("Paging Head End Replacement.pdf"). Built Nov 14 on 3f22cebe (lead branch tip, has the gap 107 NQ-A four-channel fix) from the two System Surveyor layout PDFs (7-20-2026) and the two Nyquist calculators (C4000 tab; the E7000 tab is empty). Two own-site plan Sheets from the scanned school maps (stored upright, placed turned on the survey page; marker colours and legends whitened, work/clean.py). Scales guessed from classroom size, north unknown. 11 Pages, job check passes.
- Built: head end V1 (job 107's existing-rack head end with no paging switch or ATA, since the calc buys neither; office DDU250 on P0100 ch 1; ASAPLING bell controller relay on E7010 IN1; C4000-B1 and 3-year updates patched in). Amps V2 (A4060-G2, 3 zones: outdoor bridged + 2 singles), V3 (A4060-G2, 2 bridged zones), V4 (A4120-G2, 2 bridged zones). Seaview: V3 + 2 x V2; Bell Haven: V4 + 2 x V2; all at the "Intercom Amp + Control" office mark. Zones from the survey callouts, all existing 70 V wiring (U1 set existing). Rack shelves (3, Seaview) and 2 extra UPS wall shelves (Bell Haven) by `bom add`.
- Calculator compare (both schools): 5 A4060-G2 + 1 A4120-G2, 2 SYSCTRL, 2 E7010, 2 T1100, 2 P0100, 2 DDU250, 2 C4000-B1, 2 SWUP B1, 2 UPS, 2 ASAPLING, 3 shelves, 4 UPS wall shelves: all match. No speakers on either side (head end swap on existing wiring).

1. FIXED (lead thread, Nov 14: Issue warns when a typed NQ-C4000-Bn holds fewer zones than its head end pages, counting every zone an amplifier lists, existing-wiring zones too, and with two controllers only the amps in its own closet; here "PA-1-01's NQ-C4000-B1 holds 3 zones, and it pages 8. Use NQ-C4000-B2 (9 zones)" for both schools. The bundle Plot picks itself counts those zones too) C4000 license tier is not checked against zones: each school has 8 zones on the callouts but the calc (and Plot) buy Bundle-1 (3 zones). Plot knows the zone count; it should warn "8 zones need Bundle-2 (9 zones)" or pick the tier itself. Possible EDC calc slip worth a look.
2. GAP Plot always bridges CH1+CH2 for the first zone; EDC's callouts bridge CH3/4 for outdoor speakers. I listed Outdoor first so the watts land right, but channel numbers on the riser and schedule differ from EDC's plan.
3. GAP Zones with existing speakers only still get no Paging riser and no Amplifier Schedule: the riser page prints only the network riser (same as 107 gap 2). A head-end-only job has no drawing of which zone goes to which amp channel except the AV schedule's zone list.
4. FIXED (lead thread, Nov 14: the AV schedule's Zone column and the amp channel cable's far end read the Zone list as paging does, so "@ 70 V" is off and a quoted name stays whole; the amp lookup by zone name ignores it too. The Termination column naming only the first zone is still open) "@ 70 V" stays in the zone names on the AV and Paging Schedule (Zone column and termination "Zone Gym and Cafeteria @ 70 V Speakers"): the voltage parser reads it but the printed name should drop it. The Termination column names only the first zone of a multi-zone amp.
5. GAP A comma inside a zone name splits it ("A Wing Halls, Bathrooms and Media Center" became two zones and Issue said the amp has 4 zones on 3 channels). Quoted names were fixed in gap 99 but the CLI help does not say to quote; the warning could suggest it.
6. GAP Existing-wall closet "Equipment to fit" lists only the head end (12x16x6) and not the three 2U amplifiers in the same rack.
7. GAP A part added by `bom add` with the same maker/part as a Typical part (Wall Mount Shelf) prints as a second row, not merged; BOM "Where" says "Floor 1" for two schools on own-site Sheets (same as 111 gap 6).
8. GAP Typical renumber does not rewrite the codes inside notes and operation text ("Types V18 to V20" stayed until I re-sent the wiring with --keep-parts).
9. NOTE The survey shows a second "Intercom Amp + Control" mark at Bell Haven room K (IT Dept); I put all head-end gear at the Main Office mark. No speaker counts per zone on either survey, so loads and tap checks cannot run.

## Lead thread, Nov 15
- 8 FIXED (c95bd67c): a renumber or new code also rewrites a range in a Typical's words and wiring ("Types V18 to V20", "Type V18 through V20", "Types V18–V20"). Lists with commas and "and" already worked.
- 7 LEFT: a `bom add` line stays its own Other Items row on purpose (it can be edited there); an Other Items line with the same part number already stops Plot's own count for licenses, the IOX relay and the hood.
- BOM Where by site FIXED (3708c1ab): when the job's Devices sit at more than one site (a plan's building, or an own-site plan's site words), the BOM's Where says "Bath: 6, Chocowinity: 22", with the floor beside a site that has several ("Bath, Floor 2: 3").
- 6 FIXED (9a65a55e): an amplifier homed to a closet that feeds no new speaker (a head end swap on existing 70 V wiring) is now on that closet's page, in Equipment to fit and Current. A Nyquist amp whose Typical says it goes in an existing rack (V2 to V4 here: "in Existing PA Rack") is listed alone, "in the existing rack", with no 10U cabinet drawn. The BOM did not change. Checked on a copy of this job: G01 lists AMP-1-01..03 + PA-1-01 (12.00 A) and AMP-1-04..06 + PA-1-02 (14.00 A).
- 3 FIXED IN PART (603c5751): the Amplifier Schedule names each zone an amp lists in its Zone field that has no new speaker on the plan ("Gym and Cafeteria", Tap W "Existing"), not "Spare". A bare number ("2") is a zone still to draw and stays Spare. Still open: the Paging Zone Schedule and the paging riser show only zones with speakers drawn.
- Riser (7540048d): the paging riser page (`sheet diagram <job> --system paging`) draws a bubble per zone an amp lists by name with no new speaker: "Zone Gym and Cafeteria: existing wiring, AMP-1-01 Ch 1", line "Existing 70 V" (checked on a copy of Linwood: all 16 zones). The network riser's paging groups and the Paging Zone Schedule still show only zones with speakers drawn.
- Zone Schedule (81e01ce3): the Paging Zone Schedule now has a row for each such zone (fed by the amp's channel, Speakers / Tap W / Cable "Existing"). Left: the network riser's paging groups.

## Re-check Nov 15 on lead 81e01ce3 (rebuild thread)
Re-issued: 12 Pages, check passes.
- 3 FIXED for the schedule: the Paging Zone Schedule lists all eight existing-wiring zones by amp channel. The riser has no paging zone groups (the lead names this as left).
- 6 FIXED: Equipment to fit lists all six amps.
- 7 FIXED for Where: the BOM names Bell Haven School and Seaview School. The bom-add shelf merge was not re-tested.
- 8 FIXED: notes read "Types V2 to V4" after renumbering.
- New warning "C4000-B1 holds 3 zones, and it pages 8" on both head ends. This is item 1's rule; EDC's calc buys B1, so it is a design finding.

## Fixes on c102163e / 6ce51665 (lead thread)
- 3 FIXED: riser groups for existing-wiring zones (c102163e), with 107-2.
- C4000-B1 warning kept: Bogen 750-00031E rates the B1 at 3 zones (B2 9, B3 24), so 8 zones need a B2 or zone packs; EDC's calc under-buys. The warning now offers "or add 2 NQ-C4000PZK zone packs (3 zones each)", and packs bought by Typical row or bom add clear it (6ce51665).

## Confirmed Nov 15 on lead 0aaea6f1 (rebuild thread)
- 3 riser FIXED: existing-wiring zones draw on the riser. The C4000-B1 warning now offers 2 NQ-C4000PZK zone packs. 12 Pages, check passes.
- 5 FIXED (lead thread, Nov 15, 565aab50): when an amplifier lists more zones than channels and a worded piece of its Zone field names no drawn zone, the warning adds: put a zone name that holds a comma in quotes. `--zone` help says the same.
