# Job 122: First New Jersey Realty, Warren cameras, multi-lens option (ClickUp 86ajqtyp2)

- Job: jobs/First NJ Realty Warren/ ("First New Jersey Realty Warren Cameras.pdf"). Built Nov 14 on 3f22cebe from the "Multi Lens Cameras" System Surveyor layout (8-20-2026, one aerial page: 5 CH53-E, 3 CD63-E) and its calculator ($52,881). The "Dome Cameras" layout + calculator (the other option), 14 site photos and a Google Earth docx were not built. 9 Pages, job check passes.
- Built: plan = the layout's aerial alone on a same-size page (work/plan.pdf), `device import --system-surveyor` placed all 8. CH53-E on library R14 (corner + XLARM + HPEND) with the J-box patched to SJBOX; one (MCAM-004) on a job copy without the corner (R15 wall arm, work/r-wall.json) since EDC buys 4 corners for 5 cameras. CD63-E on N18 + SJBOX. One "Office IDF" guessed inside the building (no closet on the layout), 3 Netgear GSM4212UX by `gear set` / `gear add SW24 --model`. UPS and patch panel by others. Scale from 9 ft parking stalls (guess). 1-year licenses.
- Calculator compare: CH53-E 5, LIC-CAM-MLT4-1Y 5, CORNER 4, HPEND 5, XLARM 5, SJBOX 8, LIC-CAM-1Y 3, LBRAC 3, GSM4212UX 3 match. Domes: calc CD53-E, layout CD63-E (Plot follows the layout). Plot adds 5 ACC-POE-90W-NA injectors that EDC does not buy (the Netgear switches are PoE++).

1. FIXED (Nov 14: a closet whose switches all name PoE++ / 802.3bt / UPOE / Class 5 to 8, or a Netgear GSM4212UX, GSM4230UP, GSM4248UX, hangs no injectors; this job buys none now) GAP Injectors on a PoE++ switch: Plot gives every CH53-E a 90 W injector even after the switch is set to an 802.3bt switch (GSM4212UX, 8 x PoE++). The injector rule should look at the closet switch's PoE class, and gear set should let a box be removed.
2. FIXED (Nov 14: `gear add GSM4212UX` adds a switch sized by its port count and typed as that part; on a rack none closet a typed switch takes --size in inches) GAP Typed switch model is not known: `gear add GSM4212UX` fails ("no box"); had to add an SW24 and retype it. `gear set` on a rack-less (rack none) closet still says the switch "sits in the rack" and wants --units. A typed part should go in with gear add directly, and rack none should mean a wall switch.
3. GAP Model mismatch layout vs calc (CD63-E vs CD53-E) not flagged; same as 121 gap 2.
4. GAP Library R14 is corner-only; a CH53-E/CH63-E wall-arm (no corner) Typical is missing, and its J-box row is generic (EDC buys SJBOX). Same family as 119/120/121.
5. GAP Two design options on one task (multi-lens vs dome): Plot has no "option" or alternate set; built the multi-lens one only.
6. NOTE The aerial carries a burned-in map label of a neighbouring business; it prints on the plan. No crop/whiteout tool short of clean-scan.
7. NOTE No closet on the layout; Office IDF placement guessed.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (9 Pages). Open items tested again:
- 3 still (same as 121-2).
- 4 PARTLY: library R9 is a CH53-E exterior large-arm wall Typical (it was already there), but no CH63-E wall-arm Typical exists (R14 is corner only).

## Lead thread, Nov 15
- 4 FIXED IN PART (f06d1397): library R9 (CH53-E on the large arm, on a wall) now keys its junction box as Verkada ACC-MNT-SJBOX-1, bought by the BOM. For a CH63-E on a wall arm, use R9 and `typical swap-part <job> R9 1 --part CH63-E` (no separate library Typical). R12 (CH52-E) is left as Kent Place bought it; the corner R13 and R14 buy no box.

## Re-check Nov 15 on lead 81e01ce3 (rebuild thread)
Re-issued: 9 Pages, check passes.
- 4 FIXED for the J-box: R2 (corner) and R3 (CH53-E wall large arm) buy ACC-MNT-SJBOX-1 (8 across N1, R2 and R3). No CH63-E wall-arm Typical yet; this job does not need one.
