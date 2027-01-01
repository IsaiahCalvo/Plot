# Job 158: Byram Lakes Elementary: Verkada alarms (27 BR11 motions, BP52) and an entrance intercom (ClickUp 86ad5zzfn)

- Job: jobs/Byram Lakes/ ("Byram Lakes ES Alarms and Access Control.plt"). Built Nov 15 on 582350c9. 13 Pages, job check passes.
- Originals: 158-byram-lakes/orig/layout.pdf, EDC's Sept 2025 layout (one 24x17 page): raster first-floor plan with Verkada icons baked in (MTN-001 to MTN-027 with coverage wedges, IDP-001), a legend (BR11 x16 orange, BR11 x11 blue, BP52-HW-NA x1), a second-floor key plan with nothing on it, an aerial, and a red note "Intercom All-in-one reader controller" at the A2 entrance. Task: the school goes ahead with Verkada alarms and 6 CM42 hallway cameras; a visit was to confirm which door sensors get reconnected to the alarm.
- Built: icons found by colour blob and read against their labels; every MTN is an MS Device (library I4, now I2) with its MTN number as Old Tag, tags MS-1-01 to 27 in MTN order. BP-1-01 at IDP-001. IC-1-01 at the A2 entrance on library A9 (TD53). MDF in the main office, field verify, network by others. Scale guessed from five classrooms at 30 ft each (no scale on the layout), printed 1" = 40'-0".

1. GAP No motion coverage pattern: the layout draws each BR11's coverage wedge to prove the corridors are covered; Plot draws cones for cameras only, so the issued plan can't show motion coverage.
2. NOTE (design) The two icon colours both say BR11 in the legend (16 + 11); nothing says what the blue layer means (existing, ceiling, or phase 2). All 27 built as new; the blue ones say "(blue layer)" in Location.
3. NOTE (design) The 6 CM42 hallway cameras in the task are not on the layout, and neither are the existing door contacts to be reconnected (only red wall lines with no legend). Neither was built.
4. NOTE The plan has no scale; cable lengths rest on the 30 ft classroom guess.

## FIXED (KAL-606 hand-fix thread, round 2)

1. Fixed: a BR11 motion Device (library I4) now has a coverage wedge, drawn by the same Coverage Layer as a gateway's circle and a radio's beam: 49 ft (15 m) and 90° wide, from Verkada's BR11 instructions p. 1 (15 m range; the top-view pattern fans 45° each side). Aim each one with `plot device range <job> MS-1-01 --heading <deg>` (0 up, 90 right) and turn the Coverage Layer on with `plot sheet layer`; the Legend then lists "Motion sensor coverage". Test: test/rebuild-gaps-158-motion.test.ts.
