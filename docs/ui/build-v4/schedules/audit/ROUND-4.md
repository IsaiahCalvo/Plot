# Set schedules fidelity audit, round 4

I ran `scripts/schedules-job.ts` fresh (5 Arch D pages) and rendered it at 400 dpi. Sizes are cap heights. Crops are in `r4-*.png`.

## What round 3 asked for, now

**Fixed:**
- Merged cells. In I01, "MDF (1-10)" and "ACP-1-01" now sit in the vertical middle of the merged cells, as in SEC-I02 (SE-011 p56) (`r4-i01-merged-centered.png`).
- Location alignment. Location is now centered on G02, K01 and N01, matching SEC-N01 (p90) and SEC-K01A (p77).
- G03 Qty units. Every cable row now puts a run count in Qty and the feet in Where. L5 reads "1" and "1 run, 156 ft". The sums still check: A1 13 runs (11 cameras, a second C-1-02 run, IC-1-02), 692 ft over 6 measured; L2, L3 and L4 376 ft = 220 + 156 (`r4-g03-cables-total.png`).
- G03 Network Switch row. The Description reads "Network Switch, 48 ports" and Where reads "SW1 in MDF".

**Not fixed:**
- WAP rows in G02 (see below).
- K01 amplifier. I moved this to Isaiah decides, because the model has no amplifier record.
- Parts with no maker. I moved this to Isaiah decides, because the brief says the library has no maker for these parts.

The cross-schedule check passes again. Boards (A LP1502, B MR52), reader ports, LPS outputs (D-1-01 Output 2, D-1-02 Output 1, D-1-03 Output 3) and cable codes agree between I01 and G02. N01's "(2)A1" goes with the two C-1-02 rows. Conductors are right: L1 4, L5 6, REX 4, DC 2, lock 2, CAT6 A1.

## Every schedule

1. **Type and header.** Plot's title is 6.8 pt, the header is 6.1 pt bold on gray, and the body is 6.1 pt. Schneider's SEC-I02 title is 4.7 pt, its header is 4.7 pt, and its body is 5.8 pt. Plot's text is easy to read and the levels are clear. The size is not a finding. The gray fill stays under Isaiah decides.
2. **A few cells break the alignment rule.** On SEC-N01, every column is centered except Device Description. On Plot's N01, Lens (H) ("36° to 100°") and Purpose ("Observe") are left-aligned, while the columns on each side of them are centered. In G03, the Total "22" is bold and left-aligned in a Qty column whose numbers are centered. **Should fix.**

## Access Point Schedule (I01) vs SEC-I02 p56 and Columbia I01 p49

Columns, order, stacked terminations, the Device List form and "A1(L01)" all match. The merged cells are fixed. Lock Type is blank, which is expected. I found nothing new.

## Camera Schedule (N01) vs SEC-N01 p90

The content matches. Location is blank on C-1-05 to C-1-11 because they are B02 devices with no room, which is expected. The only finding is the alignment in item 2 above.

## AV and Paging Schedule (K01) vs SEC-K01A p77

The columns follow K01A, and Description is left-aligned as Schneider does it. The board reads "Amplifier, 70 V Zone Output" with no tag. This is expected with no amplifier record (Isaiah decides).

## Cable Schedule (G02). No Schneider equivalent.

1. **The WAP rows are still not finished.** All four rows have no Cable Tag. Typical reads "TBD" on WAP-1-01 and is blank on WAP-1-02 to WAP-1-04 (`r4-g02-wap-rows.png`). Fill the Typical cell the same way on all four rows. Either give each row a tag or print "TBD" in the tag cell. **Should fix.**
2. The home-run lengths, boards and two-line terminations read cleanly. B02 rows have no length, which is expected.

## Device Count and BOM (G03). No Schneider equivalent.

The sections (Devices, Parts, Head End, Cables) and the units in each column are now consistent. "Total Devices 22" is correct (1+11+2+1+1+1+1+4). The Total alignment is in item 2 above.

## Isaiah decides

- Sheet size: ANSI B vs Arch D.
- Row height: 16.7 pt vs 11.9 pt.
- Unlock on FA reads "Yes" on every door.
- Conductor colors in I01.
- N01's extra and missing columns.
- K01's extra columns.
- G02 tag scheme.
- MD is counted but has no schedule.
- The "ACP, no Typical yet" device row.
- The gray header fill.
- **Moved here:** the K01 amplifier has no tag or zone.
- **Moved here:** these BOM parts have no maker or part number: Card Reader, Card Reader Wiegand, Door Contact, Battery and U1. Printing "TBD" would be more honest than a blank.

**Count: 0 must fix, 2 should fix, 12 Isaiah decides. FAIL.**
