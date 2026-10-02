# Closets, wave 2: wall fields (G) and panel layouts (H)

## Audit rounds

Four fresh auditors compared G and H with Schneider's four sets at 400 dpi. High and medium findings by round: 7 and 14, 5 and 13, 2 and 11, 4 and 7. I fixed or answered round 4's highs, but no round passed.

## What I fixed

- **One equipment model.** The wall now hangs exactly what each panel sheet builds.
- **G01 Enclosure Schedule**, with Schneider's columns.
- **H01 is Schneider's three schedules**: boards, power supplies and distribution boards. It includes fire alarm tie-in, DIP switches, jumpers and addresses.
- **AMAG layout**, copied from Columbia and 550 Madison. Galaxy uses Lenel, not AMAG.
- **Paging and LENS head ends** are real boxes with their amps, not reserved rack space.
- **Makers' numbers and terminal names**, cited by page in `docs/reference/products/closet-gear-sources.md`. Eight old numbers were wrong.
- **Wiring.** Mercury reader A and B now land the right way round, and ACM8 locks land on NC or NO with COM.
- **Drawings.** No overlaps, steady wall text, minus signs print, junction boxes, and a warning past 16 A.

## What is left

- Sheets are Arch D; Schneider's are ANSI B.
- No terminal-block wiring picture.
- No layout sheet for lock-power boxes.
- No conduit drawn to the 120 VAC junction boxes.
- AMAG publishes no board draw or terminal names; those parts are marked unconfirmed.
- Door-contact typicals disagree on NO and NC between brands.

## Questions for Isaiah

1. Should G and H print on ANSI B like Schneider? I recommend yes.
2. Should 5 to 8 Verkada doors get two AC42s? Plot now does this; I recommend keeping it.
3. Should Mercury supplies hang in their own boxes beside the Trove? 550 Madison does; I recommend yes.
4. Should every AMAG panel carry an AC8/4 for supply fault reporting? I recommend yes.
5. Should paging amplifiers be sized for 1 W taps when a typical gives none? I recommend yes.
