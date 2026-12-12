# Job 79: Perth Amboy Marina: 13 Verkada exterior cameras on an aerial site plan, 2 Ubiquiti PTP links, reused Cat6 and switches (ClickUp 86ae9xacw)

- Job: jobs/Perth Amboy Marina/ ("Perth Amboy Marina.plt", "Perth Amboy Marina Video Surveillance.pdf"). Built Nov 14 on db07e6a2. 14 Pages, job check passes (2 cable lengths TBD by design).
- Originals: 79-perth-amboy-marina/originals/ (design.pdf: EDC aerial site plan with camera marks; calc.xlsm: Verkada calculator, 3-year licenses, VX52). Work: aerial.jpg (image xref 6, stored flipped), clean.pdf, marks.json, devs.json.
- Built: C-1-01/02 CB62-512TE bullets (Q5 patched), C-1-03 CY63 under the office awning (R6 patched to ceiling), C-1-04 to 06 corner CH63 (R14), C-1-07 to 11 pole CH63 (R5), C-1-12 CP52 PTZ on a wall (S3), C-1-13 CP52 on a pole (S1 patched + swapped). PTP-1-01 to 04 on M15 patched to NS-5AC-US, pairs 1-2 and 3-4. Closets: IDF (Marina Office, existing wall, network by others, existing rack), Ferry Slip (outdoor, gear by others), Pier (pole), Dock (outdoor, existing). VX52 as a BOM line. Plan placed at 1" = 100' crop, drawn at 1" = 200', tone photo.

1. OPEN (as jobs 74, 76) No CH63-E pole Typical. R5 patched with HPEND, XLARM and POLE, but `typical swap-part` fails since R5 draws no parts 3 and 4.
2. OPEN CB62-TE (telephoto bullet) has no drawn part or lens of its own; Q5 draws the CB62-E and was patched by code only.
3. OPEN No viewing-station (VX52) Typical or Block: placed device VS-1-01 had no Typical, so it was deleted and the VX52 went in as a BOM line.
4. OPEN (as job 44) A new job has no PTP radio Block though M15 is in the library: added Block PTP (figure gateway, Typical M15).
5. NOTE The bullets drew no cone until headings were set by hand (`device view --heading 138 / 225`); `device aim` alone does not.
6. NOTE PTP-1-03 to PTP-1-04 is ~1381 ft at the guessed scale against M15's default 1000 ft reach: set `device range --reach 3000` (NanoStation 5AC is rated well past that). Plot should take reach from the radio model.
7. NOTE (design finding) The calc buys no PoE injectors; Plot wanted 7 for the outdoor cameras. The design reuses the marina's switches, so the injectors were hidden. Field verify PoE budget for the CP52 PTZs (PoE+).
8. NOTE The design says "Reuse Cat6": C-1-08 (~325 ft) and C-1-10 (~375 ft) run past 295 ft from the Dock box at the guessed scale; typed `--cableLength TBD`. Reused cables still print as new runs (as job 78 gap 3).
9. NOTE Scale guessed off boat and slip sizes on the aerial; field verify all lengths. Dock power at the pole/outdoor boxes is existing, not drawn.

## Fixed in Plot (Nov 14, PR #395)
- Gap 1: library R17, the CH63-E on a pole (ACC-MNT-HPEND-1 pendant cap on ACC-MNT-XLARM-1 on ACC-MNT-POLE-1), laid out as S1. Set the pole cameras to R17 in place of the patched R5.
- Gap 2: CB62-TE in the camera catalog with its lens (8-20 mm, 42° to 17°), its own Block "Verkada CB62-TE" and Typical Q7. `typical swap-part <job> Q5 CAM --part CB62-TE` also works.
- Gap 3: library J5, the VX52 viewing station on a one-jack wall outlet behind its display; a new job's VS Block takes J5.
- Gap 4: a new job (and an old one that lacks it) gets a PTP Block on M15. A job that made its own Block of the same name keeps it, with no second one.
- Gap 6: radio reach comes from the radio model: Ubiquiti NS-5AC (and NS-5AC-US) 45°, 15+ km; Loco5AC 45°, 10+ km. On a copy, `device range PTP-1-03 --reset` then `--aim PTP-1-04` gives no gaps with no typed reach.
- Left: 5, 7, 8, 9 (notes).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes.
- 1 FIXED in the library: R17 Verkada CH63-E Multisensor, Pole.
- 2 FIXED: CB62-TE Block (Q7).
- 3 still: no VX52 Typical (as 129-6).
- 4 FIXED: a PTP Block is in every job.
- 3 FIXED (eb5199f2, re-checked Nov 15): library J5 is the VX52 viewing station and a new job's VS Block takes it (`block list` shows VS, default J5); 34d29978 added the VX52 row and LIC-VX.
