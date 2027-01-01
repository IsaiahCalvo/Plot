# Job 150: Greenwich Township Schools (Gibbstown), Verkada camera forklift (ClickUp 86adg009p)

- Job: jobs/Greenwich Twp Schools/. Built Nov 15 on lead c4034192. 29 Pages, job check passes, Issue has no warnings.
- Sources: EDC design PDF (3 pages: Nehaunsey MS, Broad Street ES floors 1 and 2, CRG 10-yard-grid plans), Scope of Work (.docx), two Verkada calcs (NMS, Broad St). Sub-task "Redesign Cameras to Verkada" is empty.
- Scope: swap every existing i-PRO camera one for one on the existing Cat5e; no new cable, existing NVRs/switches stay. One new LPR at NMS.
- Built: B01 NMS (1" = 50'), B02 Broad St 1st floor and B03 2nd floor (1" = 40'), scale off the CRG grid (30 ft cells). 140 cameras placed from the design's own symbol spots (work/ext.py, work/build.py): NMS 19 CM42, 24 CD43-E, 4 CY53-E, 2 CP52-E, 2 CH53-E, 1 CB63-TE LPR; Broad St 53 CM42, 33 CD43-E, 1 CP52-E, 1 CH53-E. All match the two calcs. Every camera is Replace (old unit on the Demolition List) on cable A1X (new Cable Type, existing Cat5e, reused). LPR is New. Design tags kept as Old Tag. One existing MDF per school (rack existing, network by others), room guessed (NMS main office, Broad St custodian room).

1. GAP A closet with network by others still names a switch: the BOM prints "CX 6100 48G ... (by others), HPE Aruba JL675A" x3 and an "Instant On 1930 8G (by others) JL681A" at NMS. Nobody specified the owner's switches; a by-others switch should print as "Existing PoE switch (by others)" with no model or part number, and Plot should not size a second one.
2. GAP With the owner's switch, Plot buys 6 PoE++ injectors (3 ACC-POE-60W + 3 ACC-POE-60WHS-NA) for the 3 CP52-E and 3 CH53-E. The calcs buy none. On a forklift onto an existing switch, the injector is a field check, not a sure buy: at least a note "verify the owner's switch gives 802.3bt, else add injector", or a closet flag "switch gives PoE++".
3. GAP Tags run on across buildings on the same floor: Broad St 1st floor starts at C-1-52 (after NMS) while EDC's design restarts at C-1-01 in each building. A campus job should number each building from 01 (or offer it), so the issued tags match the walkthrough and the old labels.
4. GAP Replacement mounts: every CM42 buys an ACC-MNT-MJBOX-1 and every CD43-E/CB63 an ACC-MNT-SJBOX-1 (130 junction-box mounts) plus 7 field junction boxes for CY53/CP52, on a job that reuses the existing camera spots. The calcs buy only the L-brackets and arms. Replace could default to "reuse the existing back box" with the box mount optional.
5. GAP No way to mark a whole job (or Sheet) "existing cable reused" except a hand-made Cable Type plus --cable on every Device. A camera Replace with "reuse cable" as one choice (status replace --reuse-cable) would cover forklift jobs.
6. NOTE The design draws a dual-sensor camera two ways: one symbol with two arrows (C-1-06, -08, -11) and two stacked symbols (C-1-04). Merged by hand into one CY53-E; the counts then match the calc (19 CM42 + 4 CY53).
7. NOTE Design finding: the LPR (C-1-36, CB63-TE) is on the drawing and in the Scope of Work but not in the NMS calc. The two CH53-E at NMS (C-R-51, C-R-52) are drawn only on the aerial, so their spots on B01 are a guess at the building corners.
8. NOTE The text on page 2 holds only about two thirds of the C-1 tags (the rest are outlines), so some cameras carry no Old Tag.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: a Plot-sized switch in a network-by-others closet prints "Network Switch, the owner's existing PoE switch (by others)" with no maker or part, once per closet. A model typed or picked stays.
- 2 FIXED 868b0be7: an injector on the owner's switch still lists, with "only where the owner's switch gives no 802.3bt PoE++ (field verify)".
- 4 FIXED 868b0be7: a Replace camera buys no junction box or JBOX mount (it goes on the old box).
- 5 FIXED 868b0be7: device status ... replace --reuse-cable turns each cable into its existing twin (A1 to A1X, made once).
- 3 OPEN (also job 156 gap 2): per-building tag restart; tags must stay unique for every command, so it needs a design.
