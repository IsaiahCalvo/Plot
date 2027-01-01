# Job 95: Whippany Actuation: one new Verkada pair door 1DR-006 with a strike in the inactive leaf (ClickUp 86akkh7e0)

- Job: jobs/Whippany Actuation/ ("Whippany Actuation Access Control.pdf"). Built Nov 14 on bf4c8522. 10 Pages, job check passes.
- Originals: 95-whippany-actuation/originals/design.pdf (EDC Rev A 9-22-2026 "Surface Wiring for Electric Strike": plan picture, door photo inset, 1DR-001..006 reader marks, MDF, notes; AD34, 2 BR13, HES 1006CLB-630, Keedex K-DLA45, AC43, four 3-year licenses). The two earlier options (cylindrical lock, through-door strike), calcs, SOWs, Visio and photos not pulled.
- Work: clean.py (plan picture xref 5 flipped upright; inset and marks left off), clean.png.
- Built: B01 NTS, north unknown. MDF (existing, network by others). ACP-1-01 AC43 in the MDF (10 ft). D-1-01 1DR-006 on A1 (library A8, no REX: AD34, BR13 contact, HES 1006CLB-630 in the inactive leaf; notes on the flush bolts and the armored loop route). 1DR-001..005 shown as existing doors. 3-year license plus BOM rows for the second BR13, the K-DLA45 and 3 more licenses (customer asked for four).

1. OPEN Existing doors still claim ports on the new AC43: `panel assign --panel none` on Existing doors did not clear them, and Issue warns "No port: 2 doors can't land" although only one new door lands there.
2. OPEN A pair door with one contact per leaf has no Typical row quantity: the BR13 row buys 1; the second leaf is a typed BOM row. Same for an armored door loop (no part).
3. OPEN No way to buy spare licenses on the license schedule; the 3 extra LIC-AC-3Y-CAP are a typed BOM row.
4. NOTE (design finding) Notes say the AC43 goes in "the downstairs closet" while the plan's MDF is on the drawn floor and the door is called a second-floor pair; floor left as drawn.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 10 Pages, check passes.
- 1 still: "ACP-1-01: No port: 2 doors (D-1-05, D-1-06) can't land"; Existing doors still claim AC43 ports.
- 2, 3 not re-tested (no row quantity per leaf, no spare licenses).
- 1 FIXED (db0f1aff): an existing door takes no port on a new panel unless it is landed or named there (`panel assign`); Whippany's ACP-1-01 now lands only D-1-01, no port finding.
- 2, 3 AVAILABLE (re-checked Nov 15): a row quantity per door is `typical edit <job> A1 --patch '{"parts":[{"key":N,"qty":2}]}'` (the BOM buys 2 per door; BR13 then rounds to 5-packs, 3867c067); spare licenses are `schedule licenses <job> 3 --count LIC-AC-3Y-CAP=4`.
