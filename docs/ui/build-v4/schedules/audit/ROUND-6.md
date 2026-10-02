# Set schedules fidelity audit, round 6

I ran `scripts/schedules-job.ts` fresh (5 Arch D pages: G02, G03, I01, K01, N01), rendered it at 400 dpi, read every table, and measured K01 with `pdftotext -bbox`.

## Round 5 should fixes

1. **WAP-1-01 Cable Tag: fixed.** G02 now shows WAP-1-01 to WAP-1-04, each with a tag, cable "TBD", "Not chosen yet", Typical "TBD", and the right sheet (B01, B01, B01, B02).
2. **K01 Tap and Cable Tag alignment: fixed.** Tap "1 W @ 70 V" is centered at 1788 pt, and its header is too. Cable Tag "SPK-01-01" and "SPK-01-02" are centered at 1934 pt, and the header is at 1933.5 pt. Description stays left-aligned, as it is on SEC-K01A.

## Fresh pass

1. **G02.** Sort and grouping hold: cameras, then doors (CR, REX, DC, LU per door), speakers, and WAPs. B02 rows leave Pathway and Length blank, as expected.
2. **G03.** There are 22 devices (1+11+2+1+1+1+1+4). A1 is 13 runs, 6 measured, 692 ft. L1 is 220 ft. L2, L3 and L4 are 376 ft each. L5 is 156 ft. TBD has 4 runs and U1 has 1. All of these match G02.
3. **I01.** The merged MDF/ACP-1-01 cells, boards A (LP1502) and B (MR52), readers 2, 1 and 1, and LPS outputs 2, 1 and 3 all agree with G02.
4. **K01.** IC-1-01 is listed before IC-1-02. V1 runs U1 to the Amplifier's 70 V Zone Output, and V7 runs A1 to SW1. Both match G02.
5. **N01.** C-1-02 shows "(2)A1", which matches the two G02 rows. Every column is centered except Device Description.
6. **Conductors.** L1 (1P+2C) has 4 terminations. L5 (3P) has 6. REX is 4C, door contact 2C, and lock 18AWG 2C. CAT6 is always A1, including the IP speaker.

## Isaiah decides (unchanged)

The 12 items from round 5 still stand. They include the amplifier with no record, parts with no maker, wire colors, the tag scheme (C-01-xx, WAP-1-xx), the blank IP, switch-port and lock-type columns, and the gray header fill.

**Count: 0 must fix, 0 should fix, 12 Isaiah decides. PASS.**
