# Job 59: Waldo International School, two-door intercom replacement (ClickUp 17tn9e9tnu9)

- ClickUp: read only. Originals in 59-waldo/originals/: design.pdf (Isaiah's own one-sheet Visio design, Nov 2 2026, REV A: vector floor plan, IC-1-01, IC-1-02, ACP-1-01 with a closet photo, install notes), calculator.xlsm. Not downloaded: .vsdm, SOW, site photos.
- Job: jobs/Waldo School/ ("Waldo International School, Two-Door Intercom Replacement.plt", "Waldo Intercom Replacement.pdf"). Built Nov 14 on 0f45956b.
- 9 pages on 11x17. `job check` passes 11/11. 4 Devices (2 TD63, reception iPad, existing ACM8), 4 cable rows (1 new CAT6, 3 existing).
- The design: 2 TD63 replacing the front entrance reader and Eufy doorbell (rain hood, angle mount) and the interior reader (surface mount), each TD63 Relay 1 on a reused reader pair to the existing ACM8 input; 2 high-surge PoE++ injectors at the existing non-PoE switch; one new CAT6 to IC-1-02, existing CAT6 reused to IC-1-01 after testing; reception iPad on a stand; 2 intercom and 1 desk station 5-year licenses. Existing locks, contacts, exit hardware, lock power and fire release stay.

## How it was built
1. Plan: the design's vector plan rendered at 150 dpi with its symbols, labels, closet photo and red arrow whitened, cropped, placed --fit. Working scale 12 px/ft off the classroom bays (my guess), printed NTS.
2. Devices at the design's symbol spots. IC Block, Typical A1 = library A9 retyped TD63; rows for contact, REX, lock and lock power marked existing; notes and door operation rewritten (relay to the ACM8, existing hardware stays). DS Block for the iPad at reception (spot my guess). ACP-1-01 status existing, model "ACM8 (existing)".
3. Closet: IT Closet in the Elec. Closet (wall existing, owner network and rack).
4. Cables: new Cable Types A1X (existing CAT6, test before reuse) and L1X (existing reader cable, one pair, relay to panel), both --existing. IC-1-01 A1X + L1X, IC-1-02 A1 (60 ft) + L1X.
5. BOM rows: angle mount and rain hood (IC-1-01), 2 ACC-POE-60WHS-NA. Licenses 5 years.

## Plot vs the design
- TD63 x2, intercom licenses x2, desk station iPad, stand and license, angle mount, rain hood, injectors, one CAT6 run: same.
- Plot's stand reads "Stouchi Tablet Stand" under part ACCX-TBL-STD-1; the calculator calls it an Apple iPad stand.
- Beyond the design: cable schedule, patching, door wiring detail, closet equipment list, system diagram.

## Plot gaps and faults
Broken
1. `typical edit --patch '{"parts":[one row]}'` replaces the whole parts list with that row and renumbers it key 1, silently: A1 lost its TD63 row, so the BOM bought no intercom and no license, until the full list was patched back. **Fixed Nov 14 (PR #33 df9aae89): a short keyless list is refused; --replace-parts replaces on purpose.**
2. **FIXED Nov 14 (db07e6a2: both doors on library A22, old A1 deleted, renumbered; re-issued 9 Pages, check passes, no part warnings).** Cable tags: IC-1-01's two cables both print CR-D-01-01; IC-1-02's CAT6 prints IC-01-02 and its pair CR-D-01-02 (two label rules on one door, and a repeated tag).
3. **FIXED Nov 14 (db07e6a2: both doors on library A22, old A1 deleted, renumbered; re-issued 9 Pages, check passes, no part warnings).** The door detail draws the A9 picture whatever the rows say: TD53, new electric strike, REX motion sensor, lock power wiring and 3/4" conduit, and its own parts legend (TD53, "Junction Box (by others)"); here every door part is existing and the only new wiring is CAT6 and one relay pair. The Issue warns "still draws TD53"; this checkout has no TD63 library part to swap (`swap-part --part verkada-td63` refused; job 54 notes say a later build has it).
4. **FIXED Nov 14 (db07e6a2: both doors on library A22, old A1 deleted, renumbered; re-issued 9 Pages, check passes, no part warnings).** The Device Count row for A1 reads maker and part "TBD TBD" though key 2 is Verkada TD63.
5. **FIXED Nov 14 (db07e6a2: both doors on library A22, old A1 deleted, renumbered; re-issued 9 Pages, check passes, no part warnings).** The closet wall page lands "D-1-01, D-1-02" on the ACM8: the doors are IC-1-01 and IC-1-02.

Missing
6. **FIXED Nov 14 (db07e6a2: both doors on library A22, old A1 deleted, renumbered; re-issued 9 Pages, check passes, no part warnings).** No Typical for an intercom wired as a reader to an existing panel (TD63 relay into the panel's input, existing door hardware). A9 assumes the TD is the door's own controller.
7. Existing reused cable needs a hand-made Cable Type (A1X, L1X); the library has none, and the A9 default cables (L2-L4, E1, E2) had to be dropped by hand.
8. An existing panel placed as a Device prints an Enclosure Schedule row and lands doors on it, but there is no "existing panel by others" type with a model field.

## Open (EDC's picks, logged, never asked)
- Reception iPad spot (lobby), scale (NTS), IC-1-01 cable length not measured (existing).
- Not judged in a separate look pass yet.

- Nov 14: re-issued on df9aae89. Gaps 2-8 still show (cable tags, A9 picture, TBD row; still no verkada-td63 library part to swap).

## Fixed in Plot (Nov 14, PR #390)
- Gap 6: library A22, "Verkada TD63 Intercom Relaying into an Existing Access Panel, Existing Door Hardware". Relay 1 goes over a reused reader pair (L1, existing) to the panel's request input. The door contact, REX, strike and their cables are existing; only the TD63 and A1 are new. On this job: `typical new <job> --from-library A22`, then `device set <job> IC-1-01 IC-1-02 --typical A22`. Checked on a copy: job check 11/11, and the BOM buys the TD63s and licenses only.
- Also for any Typical: a part row marked existing now draws its wiring box dashed with "(existing)" under it, and a cable marked existing (or landing only on existing parts) draws dashed.
- Left: 2, 4, 5, 7, 8 (the elevation still draws conduit to existing parts).
- Nov 14 recheck (lead thread, copy with `typical new --from-library A22` and both doors set to A22): gap 2 gone (tags IC-01-01, IC-D-01-01, IC-01-02, IC-D-01-02), gap 4 gone (BOM row Verkada TD63, 5-year licenses), gap 5 gone (G01 and G02 land IC-1-01 and IC-1-02, no D-1-0x). These came from A9's door rules and go away once the doors take A22, so the rebuild thread only has to apply A22 to the job. Still left: 7 (A22 carries its existing cables; other doors still need hand-made A1X/L1X types), 8 (existing panel by others with a model field), and the elevation's conduit to existing parts.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 9 Pages, check passes, no warnings.
- 7 still: no library Cable Type for reused CAT6 or reader cable (A1X/L1X stay hand-made).
- 8 still: no existing-panel-by-others type with a model.

FIXED 59-8 (Polish thread, Nov 15): an existing panel already lists by its typed model (`panel list` shows "ACM8 (existing)", its doors land on it since b7cd0a08). The Enclosure Schedule's part column, blank before, now prints the typed model marked "(existing)" for an existing panel. No separate panel type was added: `device status <ACP> existing` plus `device set <ACP> --model ACM8` is the way. Checked on a copy of this job.
