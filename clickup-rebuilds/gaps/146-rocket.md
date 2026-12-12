# Job 146: Rocket Sports Bridgewater Arena: cameras, UniFi network, WAPs, data drops (ClickUp 86af1ep0g)

- Job: jobs/Rocket Sports/ ("Rocket Sports Bridgewater Arena IT Infrastructure and Security.pdf"). Built Nov 15 on lead 795a5f3d. 18 Pages, job check passes.
- Sources: EDC one-page design (REV A 2-24-2026, "IT Infrastructure and Security Updates 2026") on the arena occupancy plan plus an aerial. Not pulled: ~55 site photos, the two Phase 1/2 architectural PDFs and the curb layout (the design carries the plan). The task names two locations; only Bridgewater has a design.
- Work: 146-rocket/work/pts.py (page points to B01 inches), site.pdf (the aerial cut to its own file, see gap 1).
- Built: B01 Floor Plan from the design (crop 430,336 to 1650,1292 pt; plan marked 1/16" but printed reduced, so scaled from the 350' dimension, 1" = 30' on 11x17). B02 Site Plan from the aerial (scaled from the 350' building, 1" = 100').
  - Closets: MDF Lower Level, new 18U rack, USW-Pro-48-PoE plus a typed UDM-Pro (FW-1). IDF Management Office (3rd floor, drawn on the plan's IDF box), 6U rack, typed USW-Pro-24-PoE, UPS hidden (design buys none). CAT6 backbone IDF to MDF (design drop 7).
  - 21 Verkada cameras: 9 CY63-E (R2 wall arm; 7 in, 2 out), 5 CD53 (N1 circle j-box), 2 CH63-E pendant (R1) + VMP IBA1 I-beam adapters as BOM rows, 2 CH63-E exterior corner/large arm (R3), 3 CB52-E (Q1) aimed at the roofs.
  - 6 WAPs (W1, AP swapped to Ubiquiti U7-Pro) and 11 data drops (J1). Drops 9-11 are the dehumidifiers ("confirm drop locations"), in the Ice Plant for now. Office devices go to the IDF, everything else to the MDF.
- Compare: camera counts match the legend except CD53: 5 drawn (Int-1 to Int-5) against "(4) 5MP Dome". Cable: Plot 39 runs, 8,765 ft; the design estimates 12,500 ft (5500 + 3000 + 2000 + 2000).

1. GAP (worst) Two Sheets cropping different parts of the same PDF page share one placement. Placing and scaling the aerial on B02 (same design.pdf page 1, another crop) rescaled B01: its title block read 1" = 113'-9 7/8", every B01 run estimate grew (C-1-05 250 ft, DO-1-02 780 ft) and a false "backbone IDF to MDF about 565 ft" warning appeared. Nothing warned that B01 changed. Worked around by cutting the aerial into its own PDF.
2. GAP The IDF's 6U rack is overfilled: UPS (2U) + PDU + switch + patch panel + 2U cable manager = 7U, with the cable manager at "6-7". No warning; I hid the UPS (design buys none) so it fits.
3. GAP USW-Pro-48-PoE has 8 PoE++ (802.3bt) ports, but the catalog does not say so, so Plot buys 4 ACC-POE-60WHS-NA injectors for the four CH63-E. Neither UDM-Pro nor USW-Pro-24-PoE is in the gear catalog, and `closet wall --switches` offers only aruba|meraki.
4. GAP `gear add <closet> UXG-Lite --model UDM-Pro --units 1` is refused ("hangs on the plywood, give inches"): a typed rack item has to start from a rack catalog id (I used USW-Pro-48-PoE as the base).
5. GAP Racks print part number TBD ("Closed Lockable Wall Rack, 18U / 6U", Middle Atlantic). The design's "18U floor rack on wheels" has no choice in `closet wall --rack`.
6. GAP `typical swap-part W1 AP --as "Ubiquiti U7-Pro"` keeps the old words "Wi-Fi 6E Access Point" (the U7-Pro is Wi-Fi 7) and keeps both HPE Aruba mounts (AP-MNT-B, AP-MNT-E). No UniFi AP Typical in the library.
7. GAP R1 "CH63-E Multisensor – Pendant" buys no pendant mount (R3 buys ACC-MNT-HPEND-1, R1 nothing), and the design's ACC-MNT-HPEND-1 + I-beam adapter can't be picked. CY63 on ACC-MNT-YJBOX-1 has no Typical; R2 buys ARM-1 + YPEND-1.
8. GAP Plot took the design's camera tags as location words: devices printed "Ms-dual-1" and "Wap" as their location until I typed real locations.
9. NOTE (design finding) Nine runs are over 295 ft by Plot's estimate (C-1-07 465 ft, WAP-1-05 450 ft); the MDF sits in one corner of a 350 x 300 ft building. The design's own estimate (5500 ft for 13 cameras, about 420 ft each) agrees. A third closet near the ice resurfacer room would fix it; I kept EDC's two closets.
10. NOTE The task also lists access control, AV and equipment control wiring (dehumidifier, ice chiller) at both sites; the design covers only cameras and network at Bridgewater.

## FIXED (integrator, branch claude/gallant-brahmagupta-12ilw6, 465ae397, test site v376)

- 1 FIXED: two crops of one PDF page that do not meet are two drawings. Set scale on one no longer rescales the other when the other has its own scale; crops that touch or overlap (one floor cut over Sheets) still share one scale. Tests in tests/plan-scale-gaps.test.ts.
- 2 FIXED: a rack too small for its gear is an Issue box warning ("IDF's gear takes 7U and its 6U rack holds 6U ... --rack auto, or hide a box"). Test tests/rack-full-warning.test.ts.
- 3 to 8: left for the lead.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 3 FIXED 868b0be7 (part): USW-Pro-24-PoE and USW-Pro-48-PoE count as 802.3bt switches, so the CH63-E take no injector; a typed UDM/UXG gateway does not count against that. They are still not catalog picks, and --switches stays aruba|meraki.
- 6 FIXED 868b0be7 (part): an AP whose Typical names a non-Aruba access point buys neither Aruba mount. The swapped part keeps its old words (swap-part); no UniFi AP Typical yet.
- 2 FIXED 868b0be7: Issue now warns when a rack is overfilled (job 152).
- 4, 5, 7, 8 OPEN.

## FIXED (KAL-606 hand-fix thread, Nov 16)

7. R1 and R5 already buy ACC-MNT-HPEND-1 (c2be2005, KAL-622). Fixed in 2276f3c7: library R26, the CH63-E pendant from an I-beam, buys HPEND-1 and the Video Mount Products IBA1 I-beam adapter (1.5 in NPT, the cap's thread). Use `--typical R26` and drop the IBA1 bom rows. CY63-E on YJBOX-1 is R22 (5650eebb). Test: test/rebuild-gaps-166-pole.test.ts.
- 4 Already fixed in 09709a7a (KAL-627, KAL-630): `gear add MDF UXG-Lite --model UDM-Pro --units 1` puts a racked gateway in the rack (checked again today; test in test/hf-closet.test.ts).
- 8 Already fixed in 821fc248: the room finder skips plan words that name a device (MS-DUAL-1, WAP), so they never become a Location (test in test/hf-import.test.ts).
