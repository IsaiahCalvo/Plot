# Job 124: SCA Advanced Surgery Center of Clifton access control + alarm (ClickUp 86ajmd972)

- Job: jobs/Clifton Surgery Center/. Built Nov 14 on 3f22cebe plan-less from the SOW (12 doors with existing never-electrified strikes, 12 AD34, 3 existing AC42 in the MDF; BK22 keypad, WH52 hub + BR33 panic, BP52 + battery enclosure; all Verkada gear a separate order), the AC calculator and 12 door photos (no floor plan anywhere; the zip holds the same photos). 12 Pages, job check passes.
- Built: closet MDF (existing rack, network by others). 12 doors on library A8 cut by `typical edit --replace-parts` to J-box (by others), AD34 (by others), existing strike; composite L; lengths typed (100 ft, dock 150 ft). 3 AC42, BP52, BK22, WH52, BR33 set owner. Battery enclosure and dock conduit by `bom add`. Licenses none.
- Calculator compare: EDC buys only composite cable (3 x 500 ft) and dock conduit; Plot orders 1 x 1000 + 1 x 500 ft of L for 1,250 ft. Everything Verkada prints as owner furnished / by others. Plot still buys the BP52's cellular communicator and 200 Wh battery.

1. FIXED (Nov 14: rows with no maker, part number or key are filled in, no crash) BUG `typical edit --replace-parts` with a row that has no maker crashed: "Plot did not make that change: Cannot read properties of undefined (reading 'trim')". Giving every row a maker worked.
2. FIXED (Nov 14: a keyless row takes the key of the old row it names, by part number, words, or the words before the first comma; a key nobody fills keeps its old row as "not used", so the reader stays the Device row) GAP `--replace-parts` keeps the lead-part key number, not the part: after cutting A8's contact, the Device row became the existing strike ("Existing Existing x 12") until I re-ordered rows so the reader sat at key 2. Replace should follow the lead part by productId, or say which row leads.
3. FIXED (Nov 14: an owner-furnished Device's parts from its own maker are not bought; the BP52's LTE and battery left this job's BOM) GAP Owner status does not carry to a Typical's accessories: BP52 is owner furnished (Verkada separate order) but Plot still buys its ACC-CEL-LTE-2 and ACC-VBX-200WH. AC42 batteries do go by others; the alarm panel should match.
4. GAP No Verkada BP52 dual battery enclosure Block/part; BE is the BE32 expander. Done by `bom add`.
5. FIXED (594b3e31: maker or part typed "Existing" names nothing, so the key reads "Electric Strike, never electrified (existing)") GAP Existing strikes "never electrified": the only way to show reuse is a key row `existing:true` with typed maker "Existing"; the row prints "Existing, Electric Strike ..., Existing". An existing-hardware row should print its words without maker/part.
6. GAP Composite order for 1,250 ft is 1000 + 500 ft; EDC buys 3 x 500 ft rolls (lighter pulls per door group). A reel-size rule per job would match.
7. NOTE Plan-less: door spots, panic button and hub locations by customer; typed lengths guessed.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (12 Pages). Open items tested again:
- 4 still (no BP52 battery enclosure part; bom add row stays).
- 5 still: L01 still prints "Existing, Electric Strike, existing on the door, never electrified, Existing (existing)".
- 6 still (composite 1,250 ft orders 1000 + 500 ft).

## Lead thread, Nov 15
- 4 checked, left as bom add: the part is Verkada ACC-VBX-ENC (dual battery enclosure, two ACC-VBX-200WH; the BP52 takes two built in and up to two enclosures, six batteries). Verkada publishes no size, and how many a job needs is a backup-hours choice (load x hours / 200 Wh, help.verkada.com), so no rule buys it yet.
