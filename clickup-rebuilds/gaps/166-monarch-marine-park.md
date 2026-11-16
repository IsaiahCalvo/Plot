# Job 166: Red Bank Township Marine Park Phase 2 cameras, for Monarch Excavation (ClickUp 86ac3dbxw)

- Job: jobs/Red Bank Marine Park/. Built Nov 15 on 8afaaded from EDC's System Surveyor layout (Oct 3 2025, the duplicate with labels, over the civil lighting plan) and the cameras scope of work. 11 Pages, `job check` passes. Not pulled: the Jul 31 layout (older copy).
- Built: B01 Site Plan, scaled off the lighting plan's own graphic scale (80 ft bar = 74.2 pt on the SS page), 1" = 80'-0". Closet "Electrical Room" in the pavilion at NODE-001; network EDC; cabling by others (the electrician pulls it, per the SOW).
- Devices, matching the legend and the SOW: 4 CH52-E on light poles (EMS-001 to 004, Typical R17 pole with the camera swapped to CH52-E), 5 CD63-E (EDC-001 to 004 on buildings, EDC-005 on a light pole on library N12).

1. GAP A PoE extender on a PoE++ camera. Three CH52-E runs (and EDC-005) are 365 to 510 ft from the pavilion, so `--extender yes` buys a TRENDnet TPE-P521ES, which the BOM itself calls a "PoE+ Extender". The same CH52-E runs get a 60 W 802.3bt injector (ACC-POE-60WHS-NA). Plot should either pick an 802.3bt extender for a camera that needs one, or say this one can't carry it. (EDC's design has no extender at all: the long runs are the electrician's.)
2. GAP No CH52-E pole Typical: used R17 (CH63-E pole) with swap-part. It keeps the HPEND four-camera pendant cap; the SOW lists ACC-MNT-8 pendant cap + XLARM + POLE-1 for each CH52-E. Not checked which cap the CH52-E takes.
3. GAP The small closet fills up on its own. EDC's SOW: one Aruba Instant On 1930 24-port on a VPM-3. Plot adds a patch panel, cable manager, PDU and SMX2000 UPS (7U), then warns the 4U rack is too small, so the job now has a 12U rack. There is no "switch only" closet, and no VPM-3 (rack takes 4, 6, 12, 18, 25, 42).
4. GAP CD63-E building mounts: Plot buys L-bracket + SJBOX on all four; the SOW has ARM-1 + ACC-MNT-8 on EDC-001/002, CJBOX on EDC-003, CJBOX + ACC-CAM-SHIELD-1 on EDC-004.
5. NOTE EDC also drew a second NODE near EMS-004 that the SOW doesn't mention; left out. Cameras take the default heading.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

1. Fixed in 723b84d2: an extender on a camera that needs 802.3bt is TRENDnet's TI-BE200 (802.3bt in, a 60 W PoE++ port out, IP67). Re-run on a copy of this job: TI-BE200 3 (the CH52-E runs) and TPE-P521ES 1 (the CD63-E).
3. Fixed in 5b69309f: `closet wall <job> <closet> --rack 4` on a one-switch closet now holds the switch and its patch panel only (no cable manager, PDU or UPS), so it fits a VPM-4 with no warning. Re-run on a copy of this job with --rack 4: VPM-4, the panel, the JL677A. No VPM-3 in the catalog yet. Switch-only (no patch panel) is not a choice yet.

## FIXED (KAL-606 thread, Nov 16)

4. Fixed (KAL-606): CD63-E on CJBOX-1 (N38) and on ARM-1 with the ACC-MNT-8 cap (N39). 2 still open (CH52-E pole cap not checked).

## FIXED (KAL-606 hand-fix thread, Nov 16)

2. Fixed in 2276f3c7: library R25, the CH52-E on a pole with the ACC-MNT-8 pendant cap, the large arm and the pole mount, as the SOW buys (R17's drawing, no HPEND-1). Use `--typical R25` on EMS-001 to 004. Test: test/rebuild-gaps-166-pole.test.ts.

## FIXED (KAL-606 hand-fix thread, round 2)

3. Fixed: `closet wall <job> <closet> --rack 3` picks Middle Atlantic's VPM-3 (3 spaces, 19.3 x 5.25 x 6 in), and a one-switch closet on it holds only the switch and its patch panel (no cable manager, PDU or UPS), with no "too small" warning, as the 4-space pick does. The Closet panel offers "3U vertical panel mount" too. Re-run this job with `--rack 3`: VPM-3, the panel (by others with cabling by others), one switch. Still open: Plot buys the CX 6100 24-port (JL677A), not the SOW's Instant On 1930 24-port. Test: test/rebuild-gaps-166-vpm3.test.ts.
