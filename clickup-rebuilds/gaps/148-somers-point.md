# Job 148: Somers Point School District, Verkada access control with Schlage LEBMB wireless locks at two schools (ClickUp 86aeurgv7)

- Job: jobs/Somers Point/ ("Somers Point School District Access Control.pdf"). Built Nov 15 on lead 795a5f3d. 33 Pages, job check passes.
- Sources: EDC wireless design (4 pages, 1-29-2026: Jordan Road School first floor, Dawes Avenue School first and second floors, photos page) and the two EDC Access Control Labor Calculators v1.3 (Jordan, Dawes). Not pulled: the district's door-reader floor plans and three lock photos (the design carries the plans).
- Work: 148-somers-point/work/ext.py (reads GWE stars and EXT/INT door labels from the design PDF into pos.json), build.py, panels.py and the .sh files it wrote.
- Plans: B01 Jordan Road School (own building), B02/B03 Dawes Avenue School floors 1 and 2. All scanned plans with no scale. Guessed from classroom size: Jordan 2.5 pt/ft (1" = 60'), Dawes 3.3 pt/ft (852 SF rooms, 1" = 40').
- Built:
  - 53 ACCX-HUB-GWE gateways (M1) at the design's stars (Jordan 30; Dawes 15 + 8).
  - 124 LE wireless locks (C1), spread evenly over each school's gateways (2 or 3 per hub, about 12-15 ft from it). The design marks hubs, not doors, so lock spots are mine.
  - 33 wired doors (A1, AD34 + strike) at the design's EXT/INT labels. N doors (new) have lockModel HES 9600-12/24D-630; E doors (existing) "Existing strike, reused".
  - Closets: Jordan IDF-1 (243), IDF-2 (123), IDF-3 (135); Dawes IDF-1 (first floor, TBD) and IDF-2 (second floor, TBD). Network by others, no rack.
  - 14 AC12 and 9 AC42 homed per the design's chains (each AC12 carries its listed GWE chain, each AC42 its listed doors). 5-year licenses.
  - BOM rows: 124 LEBMB locks (EDC furnished), 200 8643T fobs, 25 AA battery packs, 2 Pro-Lock jigs, 4 clamps.
- Calc compare (Jordan + Dawes): AC12 14, AC42 9, GWE 53, locks 124: all match. AD34 33 vs 31 (Jordan's design labels 18 doors against the calc's 16; one duplicate "EXT-N-4" label at Dawes dropped). HES 9600 17 vs 15. Licenses 157 vs 155.
  - Plot buys 14 AL175ULX hub supplies; the calc buys 5 AL600ULACMCB. Plot buys 9 ACC-BAT-4AH; the calc buys 11 "12V6AH". GWE cable: Plot 53 home runs, 9,760 ft of L6; the calc buys 5,500 ft of shielded 18/4.

1. GAP GWE hubs on one AC12 are a daisy chain (design: "GWE-1 -> 2 -> 3 -> 4", 25 ft reach). Plot gives every hub its own L6 home run to the closet (53 runs, 9,760 ft), though it already knows the bus ("AL175ULX for the hubs past the first on each panel's RS-485 bus"). It should run hub to hub.
2. GAP The wireless lock is always "LE Series (owner furnished, EDC installs)". `--lockModel` on a C1 lock is ignored in the BOM, so EDC's LEBMB-GRW-BD-06-626-A-RH-10-136-1 3/4" purchase has to be a separate BOM row. C1's title also says "Type M10" while the hub is the Verkada M1 (ACCX-HUB-GWE).
3. GAP `--lockModel "Existing strike, reused"` is bought: the BOM prints "Electric Strike | TBD | Existing strike, reused | 16". PR #395's "existing, reused" rule does not reach the lockModel field.
4. GAP Two closets with the same name in two buildings (IDF-1 at each school) break every later command that names the closet: "More than one closet is named IDF-1". It has to be typed "IDF-1, Dawes Avenue School" everywhere, which the design's own naming makes hard.
5. GAP The AC12 prints "1-Door Access Controller"; with GWE hubs it carries up to 16 wireless doors (calc: "ACU up to 16 Wireless Doors"). The Head End line could say so.
6. OPEN (job 140) Door contacts print TBD (calc: GRI 4460A).
7. NOTE (design finding) Several wired doors sit far from the closet the design gives them: EXT-N-9 (east) on IDF-2 (west) is about 670 ft by Plot's estimate; Plot warns on 5 reader runs past 250 ft. The calc's distances say "Normal <100FT".
8. NOTE The design's chain lock counts (Jordan 10+13+10+9+9+9+13+11 = 84) don't match its own BOM (61 locks); I built the BOM's 61. The B02 plan keeps EDC's IDF callout box and BOM boxes, which sit inside the building's crop.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: a panel's gateways run hub to hub in their bus order (first to the panel, each next from the hub before it, "chained from GW-..."). This job: 14 runs looped through 53 Devices, 5,880 ft (calc 5,500).
- 2 FIXED 868b0be7: a Lock Model typed on a wireless lock (the Typical's lead) is bought under its maker and part, not owner furnished. Library words that name a Typical the job does not hold ("Type M10") drop off the BOM line.
- 3 FIXED 868b0be7: a Lock Model with existing/reused buys nothing (existing); by others/owner/locksmith lists it by others.
- 4 FIXED 868b0be7: "IDF-1, Dawes" (a word of the building) names the closet; device set --closet IDF-1 picks the closet in the Devices' own building; the refusal says so.
- 5 FIXED 868b0be7: an AC12 with gateways prints "1-Door Access Controller, up to 16 Wireless Doors on its Gateway Hubs".
