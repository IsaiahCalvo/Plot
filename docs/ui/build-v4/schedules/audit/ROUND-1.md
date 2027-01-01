# Set schedules fidelity audit, round 1

Checked `plot-schedules-r0.pdf` and a re-run of `scripts/schedules-job.ts` on today's working tree. r0 is stale (it printed "Floor 1" where the tree now prints "MDF (1-10)"). Findings are against the re-run. Sizes are cap heights at 400 dpi. Crops: `r1-*.png`.

Conductors pass: L1 OSDP 1P+2C = 4, L5 Wiegand 3P = 6, L2 REX 4C, L3 DC 2C, L4 lock 2C, CAT6 = A1 everywhere.

## Applies to every schedule

1. **Sheet size.** Schneider prints schedules on ANSI B with the table filling the sheet (SE-011 p56, p76, p90). Plot prints Arch D; tables fill the top 10 to 25 percent. Isaiah decides.
2. **Title and type size.** Schneider's title is a small bold strip on top of the table (I02 cap 4.7 pt). Header cap is 4.7 pt, letter-spaced. Body cap is 5.6 pt. Plot's title cap is 11 pt (about 15 pt type), 2.3 times the header. Header and body caps are both 6.8 pt. Should fix: make the title the size of the headers.
3. **Alignment.** Schneider centers header text and sets it on the bottom line (N01, K01). It also centers short code cells (Point Name, Floor, Cable, Type, Typical, Unlock). Plot puts every header at the top left and every cell on the left. Grey fill (K01 uses it) and rules (0.54/1.2 pt vs Schneider 0.7 pt) are fine. Should fix.

## Access Point Schedule (I01) vs SE-011 SEC-I02 p56, Columbia I01 p49, Galaxy I02 p90

1. **Port double-booked.** CR-1-02 terminates on "Reader 1" of ACP-1-01, and so does CR-1-01. Must fix.
2. **Point Name.** Schneider uses door IDs such as "D-SC-01". Plot mixes "B01 door", "B02 door" and "CR-1-02". Must fix.
3. **Point Description.** Schneider prints the room, such as "Stair D (C1-27)". Plot leaves it blank. Should fix.
4. **Device List.** Schneider prints type codes: "CR(T1),DC(T1),REX(T1),LU(T1)". Plot prints device names plus prose: "CR-1-01, DC-1-01, Electric Lock w/ Built-in REX Switch (by others)". CR-1-02 lists no DC yet lands DC(L3). Must fix.
5. **Terminations layout.** Schneider stacks one device per line ("CR(L1)-READER", "DC(L3)-INPUT/IN2"). Plot joins all of them with " / " on one line. Should fix.
6. **Missing columns.** Plot has no Access Control Board column, which all three sets have, and no Device Power Terminations column. Lock Type (Columbia) prints blank. Should fix.
7. **Typical form.** Schneider prints "A1(SEC-L01)". Plot prints "A1" with no detail sheet. Should fix.
8. **Unlock on FA.** Plot prints "Yes" on every door, which looks like a default. SE-011 sets it per door. Isaiah decides.

## Camera Schedule (N01) vs SE-011 SEC-N01 p90

Termination Location "MDF (1-10)" matches Schneider's "IT Room (C-10)" form.

1. **Location.** Schneider prints "Employee's Café (C1-01)". Plot leaves it blank. Should fix.
2. **Camera Type and Device Description.** Schneider splits these into "Fixed" and "Mini-Dome Camera". Plot puts "Interior Fixed Mini-Dome" in Camera Type and leaves Device Description blank. Should fix.
3. **Value words.** Schneider prints In/Out as "Indoor" and Installation as "Recessed". Plot prints "In" and the part name "Recessed Mount Kit". Should fix.
4. **Columns Plot lacks.** Surface, Ceiling Type and Wall Type. Isaiah decides.
5. **Columns Plot adds.** Mount Height, Lens, Set To, Heading, Purpose, Reach and IP Address. No Schneider set has any of them. Heading is 0° on all rows; IP is empty. Isaiah decides. Rows 16.8 pt vs 12 pt.

## AV and Paging Schedule (K01) vs SE-011 SEC-K01 p76, K01A p77

Column order matches K01.

1. **Location.** Schneider prints "Security Room (1-18)". Plot leaves it blank. Should fix.
2. **Termination board and port.** K01A has Termination Board and Termination Port columns ("Supervisor 1", "1"). Plot drops the amplifier zone and switch port. Should fix.
3. **Name prefixes.** Speakers are named "IC-1-01" (intercom), but their cable tags are "SPK-01-01". Isaiah decides the prefix. Then make them agree.
4. **Extra columns.** Tap, Cable Tag and IP Address (empty). Isaiah decides.

## Cable Schedule (G02). Schneider has no equivalent, so judged on consistency.

1. **Pathway and Length are blank on every row.** A home run is drawn on B01 at 3/16". Must fix.
2. **"To" is wrong.** It reads "PoE Switch (By Others)" for cameras and the IP speaker, but SW1 sits in the MDF. Must fix.
3. **Location is blank.** Should fix.
4. **Terminations is blank,** while I01 knows "Reader 1 IN DC" and the rest. Should fix.
5. **WAP rows.** WAP-1-01 has one row with no tag and a TBD cable. The other three WAPs (the BOM counts 4) have no rows at all. Should fix.
6. **Tag scheme.** Tag "C-01-01" sits beside device "C-1-01", the second cable is "C-01-02-2", and the Cable column reads "L1 (L)". Isaiah decides. (G is Schneider's enclosure letter.)

## Device Count and BOM (G03). No Schneider equivalent.

1. **Door contacts counted twice.** The BOM has 2 standalone DC devices on doors whose Typicals already include a contact (Parts: 3). That makes 5 contacts for 3 doors. Must fix, or flag it in the checker.
2. **Cable is counted in runs, not feet.** Must fix once the length exists.
3. **Item column.** It shows the prefix ("C", "CR"), and Parts rows are blank. Should fix: show the item or Typical code.
4. **Rows with no source.** U1 and TBD have no manufacturer, and TBD reads "Not in this job's Cable Types". Should fix.

**Count: 7 must fix, 16 should fix, 7 Isaiah decides. FAIL.**
