# Job 87: Morehead City Police Department (NC): 26 Verkada reader upgrades on 2 AC62 (ClickUp 17tn9e9q3u1)

- Job: jobs/Morehead City PD/ ("Morehead City PD Verkada Access Control.pdf"). Built Nov 14 on bf4c8522. 13 Pages, job check passes.
- Originals: 87-morehead-city-pd/originals/calc.xlsm (Access Control Calculator V2.1.2, Oct 20 revision: 26 existing openings, reader UPGRADE, mullion, marked exit, reuse wiring, under 25 ft; 2 AC62; 2 Cat6 controller runs). No drawing: the task says the email drawing shows only one IDF/MDF on floor 2 and no doors.
- Built: plan-less (B01 deleted). Doors D-1-01..26 unplaced, location "Opening NN (owner to locate at field survey)", cable length TBD. A1 (22, AD34) and A2 (4, AD64) copied from Adelphi's existing-hardware Verkada door Typical; contact, REX, lock and cables L1-L4 marked existing. Closet IDF/MDF floor 2 (existing, network by others), ACP-2-01 and ACP-2-02 AC62 (16 + 10 doors). 1-year licenses (26 LIC-AC-1Y-CAP).

1. OPEN No drawn AD64: A2's key row says AD64, the drawing still shows the AD34 (library has no verkada-ad64 part).
2. OPEN The BOM "Parts" block lists the existing, reused door contact, REX and lock with maker/part TBD and a quantity of 26, as if bought. Existing parts should drop off the BOM or print "existing, reuse" with no quantity.
3. OPEN Unplaced panels warn "no plan shows them" on a job with no plans at all.
4. NOTE (design finding) Calc buys 2 ACC-BAT-18AH; the doors floor is unknown (all put on floor 1). Mullion backplates not bought (calc note).

## Fixed in Plot (Nov 14, PR #395)
- Gap 2: a key row whose words say it stays ("Door Contact, existing, reused after test") is not bought; checked on a copy, the TBD contact, REX and lock rows are gone. "Replaces the existing reader" still buys the reader.
- Gap 3: no Unplaced warning on a job with no Device on any plan.
- Left: 1 (drawn AD64, queued).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 13 Pages, check passes.
- 1 FIXED: A2 swapped to the library AD64.
- 2 FIXED: no TBD rows on the BOM.
- 3 FIXED: no unplaced-panel warning.
