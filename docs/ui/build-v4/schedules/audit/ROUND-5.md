# Set schedules fidelity audit, round 5

I ran `scripts/schedules-job.ts` fresh (5 Arch D pages), rendered it at 400 dpi, and measured cell positions with `pdftotext -bbox`.

## Round 4 should fixes

- **Alignment: fixed.** On N01, Lens (H) and Purpose are now centered, within 1 pt of their header centers. On G03, the Total "22" is centered under Qty.
- **WAP rows: half fixed.** Typical now reads "TBD" on all four rows, and Cable reads "TBD / Not chosen yet". WAP-1-02 to WAP-1-04 carry a tag. **WAP-1-01 still has a blank Cable Tag** (`r5-g02-wap-tag.png`). The cause is in `src/document/set-schedules/cable.ts`: the job sets WAP-1-01's Typical to "TBD" by hand, so the row goes through `cabledRuns`, which gives a TBD bubble an empty tag. The other three rows go through the fallback, which uses the device name. **Should fix.**

## Fresh pass

1. **K01 alignment.** On SEC-K01A (p77), every column is centered except Description. On Plot's K01, Tap ("1 W @ 70 V") and Cable Tag ("SPK-01-01") are left-aligned between centered columns. This is the same rule round 4 enforced on N01. **Should fix.**
2. **G02 tag scheme (minor).** Camera tags drop to a two-digit floor (C-1-01 becomes C-01-01). WAP tags repeat the device name (WAP-1-02). The tag scheme is already under Isaiah decides. I am noting it, not adding it.
3. **I01.** The merged cells, board ports, LPS outputs and Device List all hold. I found nothing new.
4. **N01.** "(2)A1" on C-1-02 matches the two G02 rows. I found nothing new.
5. **G03.** The sums check against G02: A1 is 13 runs, 6 measured, 692 ft (200+89+89+138+53+123). L1 is 2 runs at 220 ft. L2, L3 and L4 are 376 ft. L5 is 156 ft. The 4 TBD runs and 1 U1 run also match. Total Devices is 22. The table style is consistent.
6. **Conductors.** All are correct. L1 is 1P+2C, so 4 conductors with 4 terminations. L5 is 3P with 6 terminations. REX is 4C, door contact 2C, lock 18AWG 2C. CAT6 is always A1, including the IP speaker.
7. **Cross-schedule.** I01, G02, K01, N01 and G03 agree on boards (A LP1502, B MR52), reader numbers, Outputs 2, 1 and 3, cable codes, and SPK tags.

## Isaiah decides (unchanged from round 4)

There are 12 items, including the K01 amplifier with no record, parts with no maker, wire colors, the tag scheme and the gray header fill.

**Count: 0 must fix, 2 should fix (WAP-1-01 tag, K01 Tap and Cable Tag alignment), 12 Isaiah decides. FAIL.**
