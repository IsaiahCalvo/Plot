# Job 62: Wholesale bakery, cameras and one access control door (ClickUp 86ak5ygkq)

- ClickUp: read only. Originals in 62-boogie-bakery/originals/: design.pdf (Isaiah's own Arch D design: first floor and cellar on the owner's plan, cones, tags, notes), camera-calculator.xlsm. Not downloaded: access control calculator.
- Job: jobs/Boogie Bakery/ ("Boogie Bakery, Access Control and Video Surveillance.plt", "Boogie Bakery Cameras and Access Control.pdf"). Built Nov 14 on df9aae89.
- 17 pages on 11x17. `job check` passes 11/11. 21 Devices: 11 CD53, 2 CD53-E, 3 CY53-E, 2 CH53-E, 1 door (D-1-01, AC12), 1 audio intercom (IC-1-01, TS12-N), ACP-1-01.
- The design: customer IT furnishes the switch (20 ports: 18 PoE+, 2 PoE++), two optional ACC-POE-90W-NA injectors for the CH53-E, 50 LF conduit, 5-year licenses (13 single, 3 two-sensor, 2 four-sensor).

## How it was built
1. Plans: design marks stripped (full-page redaction), first floor and cellar cropped to B01 and B02 (cellar floor LL). The design gives no scale and no dimensions; I set 3/32" = 1'-0" on the design page from door swings (about 3 ft), then snapped the Sheets to 1" = 16'-0". A guess: field verify.
2. Spots and aims from the design's camera symbols and cones (spots.json); `device aim` plus `device view --heading/--heads`.
3. Typicals: N1 (was N14) CD53 with CJBOX row, N2 CD53-E, R2 CY53-E with YJBOX, R1 CH53-E pendant, A6 door (GRI 4460A, AD34, DS161, existing HES strike), A2 (was A11) audio intercom TS12-N.
4. Closet MDF: wall existing, network by others (customer switch JL675A shown by others), rack existing. Plot measures B01 cables; the cellar camera typed 95 ft.

## Plot vs the design
- Cameras, licenses, injectors (EDC): same. Switch by others: same.
- Plot adds an AL600ULACM power supply for the AC12 door; the design lists none (the strike is existing). Field check.
- The design's 50 LF conduit is not in Plot's BOM (no conduit line item from the closet; add by hand with `bom add` if wanted).

## Plot gaps and faults
Broken
1. Swapped parts with no library part (TS12-N, ACC-MNT-CJBOX-1, ACC-MNT-YJBOX-1): the rows change but the drawings still draw GRI 4460A, ACC-MNT-REC-2 and ACC-MNT-YPEND-1 (Issue warns). The library needs these Verkada parts.
2. The Access Control Schedule prints IC-1-01 as "Video Intercom" though its Typical says audio-only.
3. Cones need a Drawing Scale: an NTS plan prints no camera views and job check fails "cones". A picture plan with no known scale should still draw cones at a nominal size.

Missing
4. No audio-only intercom Typical in the library (TS12-N); built from A11 by --replace-parts.
5. No joist or beam mount option for the CY53-E (C-1-10 is joist-mounted in the design).
6. No conduit footage line from the design (50 LF).

## Fixed in Plot (Nov 14, PR #386)
- Gap 1: library parts verkada-ts12 (TS12-N audio intercom, labelled Audio Intercom), verkada-cjbox, verkada-mjbox, verkada-yjbox for `typical swap-part`. Checked on a copy: swapping N1 2 and R2 2 clears both mount warnings. The library already had N21 (CD53 on CJBOX) and R7 (CY53-E on YJBOX) as whole Typicals.
- Gap 4 (and 1, 2 for the intercom): library A21, the TS12-N audio intercom door (A9's wiring with the TS12, strike, REX motion). `device set B IC-1-01 --typical A21` replaces the A11-based A2, whose drawing still drew a TD33 and printed "Video Intercom".
- Gap 3: a camera on a picture plan with no scale draws its cone at a nominal 1/8" = 1'-0", cut short to the usual 1.1 in, so an unscaled plan still shows where each camera looks.
- Left: 5 (joist mount for CY53-E), 6 (conduit line).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 17 Pages, check passes.
- 1 FIXED for the mounts: N1 and R2 swapped to the library ACC-MNT-CJBOX-1 and YJBOX-1, so the warnings are gone. TS12-N on A2 still draws the GRI 4460A; library A21 (TS12) now exists, so the Typical could be rebuilt from it.
- 4 FIXED: library A21 "Verkada TS12 Audio Intercom Door".
- 2, 3, 5, 6 not re-tested; no command found for a joist mount or a conduit footage line.
