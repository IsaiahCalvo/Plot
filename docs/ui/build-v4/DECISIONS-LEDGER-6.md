# Decision ledger, part 6: the rulings since audit 2

Third audit, run 2026-10-03 on `claude/gallant-brahmagupta-12ilw6` at eb0b3ce. Every line of `docs/spec/v2/typicals-decisions.md` dated after audit 2 (the audit 2 rulings of 2026-10-02 and every 2026-10-03 line), plus the rulings the build reports of the same hours made (BUGHUNT-2, SCHNEIDER-FIDELITY, PLAN-SYMBOLS, VERKADA-AE, CLI-E2E, TYPICALS-GAPS). Status words as in part 5: **Built**, **Partly**, **Not built**, **Contradicted**, **Fixed** (was Partly or Contradicted; fixed here, with a test in `test/decisions-audit-3.test.ts`). Summary: `DECISIONS-AUDIT-3.md`.

"Rendered" means looked at: the Audit Three Elementary job, built with `plot` only (two floors on the test site's school plans, MDF and IDF 1, Verkada doors, an A1 door, an A9 intercom, a C1 wireless lock on an M4 gateway, two M9 radios, cameras, a wall AP on W2, LENS IP with 3 buttons, a 4-button box and 9 strobes, a V17 paging head end, a V18 amplifier feeding two zones, 8 speakers, a master clock and 5 clocks, every set schedule), issued to 35 Arch D pages and read with `pdftoppm` and `pdftotext`; plus `plot typical render` of X7, C1 and W2.

## The audit 2 rulings (2026-10-02, evening)

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K47 | Wall AP height per job, 10 ft to the AP's top; W2 and W4 move | Built | `plot heights list` has "wall access point, 120 in ... to its top"; `heights set ... 132` redrew W2 at 11'-0" |
| K48 | NetWay on a pole fed by fiber or more than 295 ft of copper (N13); short copper poles keep the NEMA box and surge (N12, Q3, S1) | Built | `camera-pole-ptz-lpr.ts:28-32,102`; no pole note prints 328 ft |
| K49 | LENS on the wall layouts: the real cabinet in one closet, EXPs beside it as the power rules need, no second enclosure, no "size to be confirmed" | Built on the wall; see C6 | G02: LENS-1-01 "LENS IP" 30 x 24 x 8 in and EXP-1-01 "LENSEXP-2" with 7 strobes; IDF 1 has no LENS box; no "size to be confirmed" in `src` |
| K50 | Riser: S and U runs skip the patch panel; "To LENS IP (MDF)"; edge notes one line each | Built | C01: IDF 1 "(2) S1 To LENS IP (MDF)", "(2) U1 To AMP-1-01 (MDF)"; MDF "(7) S1, (1) S3" onto LENS IP, "(6) U1" onto AMP-1-01 |
| K51 | X7's 12 VDC barrel cord lands on the fuse block's V4+ | Built | Rendered X7 |
| K52 | Plot is a desktop app; phone width only must not break | Built (rule); see C9 | AGENTS.md still asks for a phone-width look at every slice |
| K53 | Words: Schneider notes keep his words; app words follow the writing rules | Partly | One app error fixed (fix 4). Plot's own C1 note says "free egress is kept" (passive), as the older door notes do |

## Typicals that had no drawing (2026-10-03)

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K54 | C1 is the AD-400 alone at the door, linked by radio to its M4 | Partly | Rendered C1 (L01 page 24): right. But a C1 door lands on an ACP port: G02's AC62 terminations list door 103, the C1 door (CLI-E2E's open item). M4's own note says "the AC62 takes no wireless locks" |
| K55 | M4: PIM400-485 at 7'-0" to center, one L6 to the reader port, label PIM-xx-yy, 200 ft reach | Built | Rendered M01; `plot device range GW-1-01` gives 200 ft from data sheet 104447 |
| K56 | A Device whose Typical takes no cable gives no label, termination or back box | Built | The C1 lock raised no spec-fact warning on Issue |
| K57 | M8 and M9: building section, roof mast, ETH-SP-G2, #10 AWG ground, A7, PTP-yy-zz; M9's AF60-LR on its 48 VDC adapter | Built | Rendered M9 on M01; M8 from the TYPICALS-GAPS review render |
| K58 | The AMP Block defaults to V18, an NQ-A4060-G2 in a 10U wall cabinet | Fixed | V18 printed right on V03, but G02's wall layout drew AMP-1-01 as a Bogen TPU60B with a UTI1 beside it (`paging-feeds.ts` fell back to the TPU60B when no Model was typed). Now the NQ-A4060-G2 in its 10U cabinet, and no UTI1 unless a TPU is typed |

## Spec facts across the library (2026-10-03)

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K59 | Voltage reads whole words and where a cable goes | Built | `test/spec-facts-library.test.ts`; no voltage warning on the audit job |
| K60 | Data outlets and dry-contact button boxes take no power | Built | Same test; BB-1-01 (X4) raised none |
| K61 | Voltages from maker data (A2, V15, V16, X12, Z8) | Built | Same test |
| K62 | Voltages that show on the sheet (M7, Z4) | Built | Same test |
| K63 | A field cable landing on the head end the detail draws is its termination | Built | No termination warning for speakers, strobes or the button box. The cable schedule's Termination column is still blank for strobes (other things seen) |
| K64 | A Device with no field cable gives no label, termination or back box | Fixed | Typical Devices were right. The LENS IP head end (its Block has no default Typical) raised seven warnings, "No mounting height ... No panel termination: LENS-1-01", although its cabinet prints on G02 like an ACP. Now skipped like an ACP |

## Rulings made in the build reports since 2026-10-02 21:00

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K65 | A new plan Sheet starts with the general notes | Built | B01 (job new) and B02 (sheet add) each print three notes, upper right |
| K66 | The door Sheet is the "Access Control Point Schedule" | Built | I01 title, Drawing List and the Schedules card agree; the table keeps SE-011's "Access Control System Point Schedule". The Door Schedule stays the separate one-row-per-door table |
| K67 | Plan bubbles: at most three codes, a list that does not fit prints counted ("A1+2") | Fixed | Two helpers counted differently: BUGHUNT-2 printed four codes as "N1,A1+2", SCHNEIDER-FIDELITY three as "A1+2". The "N1,A1+2" form read as two codes, so it was never counted again and grew every bubble on its Sheet. Now one form, "N1+3" |
| K68 | Head-end gear prints "See G0x" | Built | B01: LENS-1-01, ACP-1-01, SW-1-01 "See G02" (the MDF's Sheet). AMP-1-01 keeps a split bubble (A1,U1 / V18), as the rule allows a head end with codes |
| K69 | North arrow lower right; key plan when a floor takes two Sheets | Built | B01 and B02 print the arrow lower right; no floor here takes two Sheets, so no key plan (`test/schneider-fidelity-2.test.ts` holds it) |
| K70 | LENS, AMP, PA and MC are head ends in their closet on the riser | Built | C01 MDF box |
| K71 | One AMP per zone; a closet amplifier only for unfed zones | Built | IDF 1 has no amplifier; its speakers go "To AMP-1-01 (MDF)" |
| K72 | LENS, paging and clock power figures (0.79 A strobes, 0.97 / 1.2 A fixed load, 80%) | Built | Checker: 1.2 A + 9 x 0.79 A = 8.3 A on the 4 A AL400ULXB2; see C6 |
| K73 | Switch maker per closet; Meraki is the MS130 | Built | `closet wall MDF --switches meraki`, G02 keys MS130-48P |
| K74 | TD53 is its own controller; A9 rewired | Built | IC-1-01 lands on no AC62 port; bubble "A1,L"; its cables end on the lock supply |
| K75 | Verkada Wiegand port reads D0 D1 RLED GLED | Built | `panel-layout/catalog.ts:108` |
| K76 | Symbol sets: EDC color by default, Line for black-and-white | Built | B01 colored symbols; `test/plan-symbols.test.ts` |
| K77 | Cable codes L6, S1 to S4, U1H, U4, U5, Y1, Y2 | Built | `cable-types.ts:73-99` matches `cable-codes.md` rows |
| K78 | IP lockdown buttons home to their closet's PoE switch; wired LENS inputs and strobes to the cabinet | Built | C01 "To Lockdown Buttons", A1 into the patch panel; G02 lands only BB-1-01 and strobes on LENS |
