# Closets, wave 2: wall fields (G) and panel layouts (H)

## Audit rounds

Four fresh auditors compared Plot's G and H sheets with Schneider's four sets at 400 dpi. Each round failed on fewer and smaller things:

| Round | High | Medium |
|---|---|---|
| 1 | 7 | 14 |
| 2 | 5 | 13 |
| 3 | 2 | 11 |
| 4 | 4 | 7 |

All of round 4's highs are fixed or answered below. There is no fifth round, so no auditor has passed it.

## What I fixed

- **One equipment model.** The wall now hangs exactly what each panel sheet builds. Before, the test school's wall showed two AC42s where H showed one AC62.
- **G01 Enclosure Schedule**, with Schneider's columns.
- **H01 is Schneider's three schedules**: boards, power supplies and distribution boards. It includes fire alarm tie-in, DIP switches, jumpers and addresses.
- **AMAG layout**, copied from Columbia and 550 Madison. Galaxy uses Lenel, not AMAG.
- **Paging and LENS head ends** are real boxes with their amps, not reserved rack space.
- **Mercury, Altronix and LifeSafety numbers and terminal names** come from the makers' manuals, with page cites in `docs/reference/products/closet-gear-sources.md`. Eight old numbers were wrong.
- **Wiring.** Mercury reader A and B now land the right way round, and ACM8 locks land on NC or NO with COM.
- **Drawing fixes.** Boards no longer overlap. Wall text holds near 6.5 pt. Minus signs print, not "?". Hard-wired boxes get a junction box. A closet over 16 A asks for a second circuit.

## What is left

- Sheets are Arch D; Schneider's are ANSI B.
- No terminal-block wiring picture.
- No layout sheet for lock-power boxes.
- No conduit drawn to the 120 VAC junction boxes.
- AMAG publishes no board current draw or terminal names. Plot uses LifeSafety's AMAG wiring guide and marks those parts unconfirmed.
- Door-contact typicals disagree on NO and NC between brands.

## Questions for Isaiah

1. Should G and H print on ANSI B like Schneider? I recommend yes.
2. Should 5 to 8 Verkada doors get two AC42s? Plot now does this; I recommend keeping it.
3. Should Mercury supplies hang in their own boxes beside the Trove? 550 Madison does; I recommend yes.
4. Should every AMAG panel carry an AC8/4 for supply fault reporting? I recommend yes.
5. Should paging amplifiers be sized for 1 W taps when a typical gives none? I recommend yes.
