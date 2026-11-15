# Job 89: Ringwood Public Schools, Peter Cooper School: Verkada doors plus the District's added Exit 3 (ClickUp 17tn9e9kuvx)

- Job: jobs/Ringwood Cooper/ ("Ringwood Cooper Verkada Access Control.pdf"). Built Nov 14 on bf4c8522. 14 Pages, job check passes.
- Originals: 89-ringwood-cooper/originals/map.pdf (EDC "Verkada Access Control Security Updates 2026", Rev A 3-2-2026, on the school's fire evacuation scan; the District added a green box and arrow at Exit 3 on Oct 12 asking for one more reader door), door1.jpg (a pair of aluminum storefront doors with surface vertical rod exit devices, marked "6"). Door pictures 2 and 3 not pulled (saves ClickUp calls).
- Work: clean.py (scan xref 13 flipped upright, customer blue pen and red dash whitened), clean.png, spec-A8.json.
- Built: B01 one scan, scale set from a 30 ft classroom pitch (guess) then NTS, north up (scan arrow). MDF in Computer Room 10 (existing, network by others). IC-1-01 existing intercom at Exit 1 (status existing, controls the door, note 4). AC12 at each door (ACP-1-01..03, A1 cable to MDF). D-1-01 Exit 6 on A1 (AD34 replaces iSonos, existing lock reused, new DPI, reuse Cat5e). D-1-02 Exit 4 and D-1-03 Exit 3 (new) on A3 (AD34, 3275VRP-LC-ALUM latch retrofit on the vertical rod, new DPI, new Cat6). 3 one-year door licenses (term not in the design: guess).

1. OPEN Plot buys an AL600ULACM and two batteries for the AC12 on the door whose lock is existing and reused. The design buys no supply: the AC12 runs on PoE+. `panel supply` cannot set "none".
2. OPEN No drawn electric latch for a vertical rod exit device: A3's key row says 3275VRP-LC-ALUM, the drawing and the Operation text still say electric strike. Same for A1's existing lock (drawn "Electric Strike (existing)", fine) but its Operation text still says the strike is energized.
3. OPEN `typical new --from-library A8` refuses when A8 is already in the job; a second variant takes `spec from` + `--wiring`.
4. OPEN A Typical's heading prints "title: subtitle", and editing --title alone left the old subtitle ("Electric Strike") on the heading and the BOM line until --subtitle was set too.
5. NOTE (design finding) The design counts 3 DPI for 2 new doors; with Exit 3 the job buys 3 (one per door). A pair of doors (Exit 3, photo) may want a second DPI; flagged in note 5. The photo is marked "6", so it may show Exit 6, not Exit 3.
6. NOTE (design finding) The customer's request is a quote for Exit 3 only; the rebuild carries the whole Rev A design plus Exit 3, 3 licenses (2 in Rev A + 1).

## Fixed in Plot (Nov 14, PR #395)
- Gap 1: `panel supply <job> ACP-1-01 LPS1 --model none` buys no lock supply and no batteries; the AC12's Door 1 relay powers the lock (wet), as the panel page and Termination Schedule now say. `--plot` puts the supply back.
- Gap 2: not a Plot gap. The Trine 3275VRP-LC is an electric strike for vertical rod exit devices (Trine's own name: "3000 Series Electric Strike, Vertical Rod Solution"), so drawing and Operation text saying strike are right.
- Left: 3 and 4 (kept as designed: two Typicals of one library code need `spec from`; title and subtitle are two fields, set --subtitle too).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes, no warnings.
- 1 FIXED by rule (abf68504): a door whose lock rows are all existing pulls no supply. Mark the existing rows to use it.
- 4 PARTLY: --title now goes to the subtitle.
- 2, 3 not re-tested.
