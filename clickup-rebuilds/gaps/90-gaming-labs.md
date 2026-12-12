# Job 90: Gaming Laboratories International, 600 and 650 Airport Rd: Verkada reader and controller swap (ClickUp 17tn9e9egz5)

- Job: jobs/Gaming Labs/ ("Gaming Laboratories International Access Control.pdf"). Built Nov 14 on bf4c8522. 23 Pages, job check passes.
- Originals: 90-gaming-labs/originals/design.pdf (EDC Rev A 10-15-2026, 4 pages: Building 1 floors 1-2, Building 2 floors 1-2; plan as 173 thin picture strips, EDC tag boxes, reader squares, leaders, IDF, push buttons). Calculator, Visio and SOW not pulled (the task text carries the scope; saves ClickUp calls).
- Work: clean.py (redact all but the pictures, crop to the plan at 288 dpi; spots by reader square, tag by leader line else nearest tag box), clean0-3.png, spots.json, spec-A1.json (from job 87).
- Built: B01-B04, one per building floor (`sheet building`), scale from a guessed 250 ft building width, then NTS, north unknown. 4 closets IDF B1-1 .. B2-2 (existing, network by others, floor rules per building). One Device per reader on the plans: 48 on A1 (AD34 replaces the Avigilon reader; contact, REX, lock, cables L1-L4 existing), EL-1-01 on A2 (library A13, elevator hall-call enable). 4 AC62 (ACP per IDF). PB-1-01/PB-1-02 existing (front desk lockdown/reset). 49 five-year licenses. All lengths TBD (existing cable).

1. NOTE (design finding) The plans show 29 readers in Building 1 and 20 in Building 2 (49); the task's customer counts are 28 and 23 (51 licenses, 51 AD34), which it says supersede the plans. The rebuild follows the plans; 2 licenses and 2 readers short of the scope, and Building 1 shows one reader the count does not.
2. NOTE (design finding) Building 1 floor 1 has 17 readers on one AC62 (16 ports). Plot refused the 17th; I moved CR-1-17 (the elevator reader) to the floor 2 AC62. The design's "one panel per floor IDF" works only because floor 2 has room.
3. OPEN Existing reused contact, REX and lock still print on the BOM with qty 48 on bf4c8522 (fixed upstream in PR #395, same as job 87 gap 2).
4. OPEN No room names on a picture plan: 48 schedule rows print a blank Location. Plot could fall back to the design tag (oldTag) or offer zones from the plan picture's words.
5. OPEN No drawn AD34 part in the library (`swap-part --part verkada-ad34` refused), so A1's drawing still draws the Wiegand reader from the spec.
6. NOTE The design stores its plan as 173 picture strips 3 pt tall; `sheet plan` takes one picture, so clean.py renders them into one PNG.

## Fixed in Plot (Nov 14, PR #395)
- Gap 3: fixed by PR #395 (job 87 gap 2).
- Gap 4: left as designed. A tag in the Location column would print a wrong fact; blank says nobody named the room.
- Gap 5: `typical swap-part <job> A1 2 --part verkada-ad34` (or AD34) takes the AD34 the library's A13 and A18 draw; the cables' landings move to the AD34's own pigtail terminals by role, so the check passes.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 23 Pages, check passes.
- 4 still: 48 blank Locations, now warned.
- 5 FIXED in the library (verkada-ad34); not swapped here.
