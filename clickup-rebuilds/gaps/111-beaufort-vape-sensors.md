# Job 111: Beaufort County Schools vape / air quality sensors, Verkada SV23 option (ClickUp 17tn9e9fvdt)

- Job: jobs/Beaufort Vape Sensors/ ("Beaufort County Schools Environmental Sensors (Verkada SV23).pdf"). Built Nov 14 on 7dd66038 from EDC's 6-page Verkada design PDF (one page per school). Six own-site plan Sheets B01-B06, 23 IDF closets (walls/rack existing, network by others), 90 ES Devices on M1 (SV23-HW). Sensor and IDF spots lifted from the PDF's red targets and green IDF marks (work/spots.py, plans.py, Hungarian match of ES labels to targets); each sensor homed to the IDF its "Sensors aa-bb (n) to X-IDF-k" note names. 6 field house sensors have no plan: closets SHS-FH / WHS-FH marked verify, typed 200 ft. Scales guessed per school from classroom size. 32 Pages, job check passes.
- Compare to EDC: 90 SV23 match. Switches 20 EN-SW10g + 3 EN-SW20g match EDC's 23 after `gear set` per closet. Cable 12,350 ft over 90 runs vs EDC's 14,000 ft budget (12,800 on plans + 6 x 200 field house). Plot's long-run warnings (>295 ft) hit ES-1-39/40, 57/58, 87/88: the same six runs EDC put TPE-P521ES extenders on. Two extra (ES-1-49/50) are likely my P.S. Jones scale guess.

1. FIXED (lead thread, Nov 14: every Verkada SV part takes one LIC-SV-3Y-CAP, "Verkada 3-Year Environmental Sensor License, Capacity Increase", at the job's term) No Verkada SV23 license: `schedule licenses --count LIC-SV-3Y-CAP=90` says the BOM lists no licenses at all for an SV job. Added by hand with `bom add` (90). Plot's license rules should buy one LIC-SV per SV sensor like LIC-CAM per camera.
2. GAP Long run found, but no fix offered: Issue flags runs over 295 ft but only says reroute or move closet. EDC's answer is a PoE extender midspan; Plot has no extender part or "add extender" choice. Added 6 TPE-P521ES with `bom add`.
3. FIXED (lead thread, Nov 14: in a closet whose network is the owner's, the by-others patch panel, cable manager, PDU and UPS Plot draws are left off the BOM; the switch row stays. A box he added by hand still lists. Switch size by port count: four drops or fewer now take the 8-port JL681A, Nov 14; EDC's 16-port is not in the catalog yet) Default closet gear is wrong for a small PoE job: every closet got a 24-port Aruba switch by others, a UPS by others and a patch panel by others. EDC's design buys EDC 8/16-port switches and has no UPS or patch panel. `gear set` fixed the switches one by one (23 calls); UPS and patch panels stay on the BOM as by others. A closet with network "others" should not invent UPS/patch panel rows, and switch size should follow the port count.
4. FIXED (lead thread, Nov 14: moot with gap 3, the by-others patch panels no longer list) Patch panel BOM split: PP-1 in BES-IDF-1 prints as its own row "Patch Panel, 24P, CAT6 (by others), part none" while the other 22 merge as Panduit; the first closet's default differs.
5. FIXED (lead thread, Nov 14: a sensor Device tagged ES, AQ or SV takes its own letters in its cable tag, ES-01-01, where the M5 rule says VS) Cable tags read VS-01-xx while the Block and tags are ES: the cable prefix follows the Verkada system code, not the Device tag.
6. GAP BOM "Where" says "Floor 1: 90" for six schools on six own-site Sheets; it should split by site (Bath 6, Chocowinity 22, ...).
7. GAP Closet labels land on sensors (ES-1-01/03, 08, 13, 53/54, 59): Issue warns but the label is placed blind; it should dodge Devices on its own.
8. FIXED (lead thread, Nov 14: a typed length answers the TBD a verify-in-field closet owes, so the row prints the length and Issue no longer counts it) Verify-in-field closet with a typed length: Issue says "4 cables print TBD" for SHS-FH while the Cable Schedule prints "Typed length 200 ft". One of the two is wrong; a typed length should win and silence the TBD line.
9. NOTE No Visio/PDF import of a Verkada design layout: spots were lifted by script from the PDF's coloured marks.
10. NOTE Field house sensors (6) have no plan; they print as Unplaced with an owner-to-locate location.
- BOM Where by site FIXED (3708c1ab): when the job's Devices sit at more than one site (a plan's building, or an own-site plan's site words), the BOM's Where says "Bath: 6, Chocowinity: 22", with the floor beside a site that has several ("Bath, Floor 2: 3").

## Re-check Nov 15 on lead 81e01ce3 (rebuild thread)
Re-issued: 32 Pages, check passes.
- 6 FIXED: Where reads Bath 6, Chocowinity 22, Northeast 8, P.S. Jones 16, Southside 18, Washington 14, plus "No site: 6" for the six unplaced field house sensors. Those would read better under their school.
- 7 still: six closet labels still sit on sensors.

## Fixes on 6ce51665 / 0aaea6f1 (lead thread)
- 6 FIXED: Where says "Not on a plan: 6" for Devices on no plan, after the schools (a placed Device on a Sheet with no site says "Site not named") (6ce51665). Moving them under their school needs them placed on that school's plan.
- 7 FIXED: `closet spot --at x,y` on a Device's symbol stands the words on the nearest clear spot (above, below, right, left, then corners) with a leader to the spot; cables still measure to the spot. --label still sets it by hand. Existing tags move only when the spot is set again (0aaea6f1).

## Confirmed Nov 15 on lead 0aaea6f1 (rebuild thread)
- 7 FIXED: the five closets were re-spotted with closet spot --at, and issue no longer warns that labels sit on sensors.
- Where now reads "Not on a plan: 6". 32 Pages, check passes.

## Lead thread, Nov 15
- 2 FIXED (12a4eae4): a Device takes a PoE extender midway: Extender under Typical and cable, or `device set <job> ES-1-39 ES-1-40 --extender yes`. Its CAT6 run may then go 590 ft (no long-run warning), and the BOM buys one TRENDnet TPE-P521ES per Device (a typed TPE- line under Other Items stands instead). The long-run warnings now offer it. On this job: set it on the six long runs and drop the typed bom line.
