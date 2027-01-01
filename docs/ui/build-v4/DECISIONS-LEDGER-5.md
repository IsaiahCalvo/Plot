# Decision ledger, part 5: the rulings of 2026-10-02

Second audit, run 2026-10-02 on `claude/gallant-brahmagupta-12ilw6` at e982323. Every ruling in `docs/spec/v2/typicals-decisions.md` added after the first audit, plus a recheck of that audit's ten violations. Status words: **Built**, **Partly**, **Not built**, **Contradicted**, **Fixed** (was Partly or Contradicted; fixed in this audit, with a test in `test/decisions-audit-2.test.ts`). Summary: `DECISIONS-AUDIT-2.md`.

"Rendered" means I drew it and looked: `plot typical render` for single typicals, and `plot job issue` on a throwaway job (7 floors, a Gym IDF, 7 Verkada doors, a TD53 door, LENS, paging, clocks, cameras, an AP) for the sheets.

## Door, site and cable rulings

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K1 | Door typicals never draw the lock power supply or the panel; the lock cable ends in a label | Built | Rendered A9 and B5: the conduit ends in "To Lock Power Supply" / "To Access Control Panel", no supply box. Label words: see K19 and conflict C1 |
| K2 | Wall APs mount at 10 ft by default; you can change it per job | Partly | Rendered W2: 10'-0" dimension (`net-ap.ts:58`). Per job: `plot heights list` has no access point kind (`mounting-heights.ts:18-34`) |
| K3 | Maglocks sit on the header; a typical can move one to latch height | Built | `maglock()` mounts on `frameHead` (`hardware-locks.ts:59-60`); rendered B5 puts the M62 on the header. B4 keeps SE-011's 42" (reproduction rule) |
| K4 | Banana cable: Prysmian CAROL 4ERS1S riser, 4EPL1S plenum | Built | `cable-types.ts:64-66`; `cable-codes.md:30-31` |
| K5 | Poles get an Altronix NetWaySP4BTWPX on a PMK2, fed by fiber; PhyBridge only to reuse coax | Partly | N13 built (`camera-pole-ptz-lpr.ts:28-36`). N12 and Q3 still run outdoor CAT6 (A7) into a NEMA box with no NetWay; S1 likewise. No default uses PhyBridge |
| K6 | CD43 to CD63-E share `dome-cd43`, no CD63 bracket lines | Built | No `dome-cd63` file in `symbols/products/verkada/` |
| K7 | Verkada panel layouts keep the termination table | Built | Rendered G02: "Terminations" table under the MDF wall |
| K8 | Typical floors wait for a grilling round | Built (deferred as ruled) | Nothing built, on purpose |

## Round 1 answers

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K9 | A door with no ACP on its floor is not flagged | Built | `set-schedules/sync.ts`; ANSWERS-ROUND-1 item 1 |
| K10 | Camera schedule prints no IP column | Built | ANSWERS-ROUND-1 item 2 |
| K11 | No "-2" on a second cable; tag shows "(2)A1", "L,A1" | Built | Rendered riser: "(3) A1", "(7) L"; `links/resolve.ts` |
| K12 | Site typed once, any Sheet can keep its own; Systems shared | Built | `plot sheet own-site`; `test/front-of-set-2.test.ts` |
| K13 | U2 is CAT 6 | Built | `cable-types.ts:90` |
| K14 | Location fills from the room; typed text wins | Built | ANSWERS-ROUND-1 item 6 |
| K15 | A cable with no part number prints gauge and conductors | Built | `set-schedules/bom.ts:135-138` |
| K16 | Agents edit jobs headless | Built | This audit made and issued its jobs with `plot` only |
| K17 | N13 draws no NEMA box round the NetWay | Built | `camera-pole-ptz-lpr.ts:36,93` |
| K18 | Plan symbols print in color; black is an option, off | Built | `model.ts:413`; `test/print-devices.test.ts` |
| K19 | The lock cable label stays "To Lock Power Supply" | Built | 14 presets, e.g. `door-a1.ts:242`; rendered A9 |
| K20 | IDF uplink: one CAT6 to the existing switch | Fixed | New closets were right. `riser backbone add` with no cables made an empty backbone, and its help (and `closet add`'s) said "N1 fiber". Now `closet-backbone.ts` applies the uplink rule; help fixed |

## Round 2 answers

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K21 | One paper for the whole set, Arch D default; 11x17 shrinks each Sheet | Built | `plot job issue` reports "paper: Arch D"; `test/print-paper.test.ts` |
| K22 | PS914 exit supply: per door, on by default | Partly | Field and budget built (`test/exit-device-supply.test.ts`); no built-in door Typical has a QEL exit device, so the PS914 is drawn nowhere |
| K23 | Riser Sheet holds up to 8 floors; else split evenly (7: one Sheet, else 4 and 3) | Built | Rendered: 7 floors did not fit, C02 holds 1 to 4 and C03 5 to 7; `test/riser-floor-split.test.ts` |
| K24 | A room's area never prints | Built | ANSWERS-ROUND-2 item 4 |
| K25 | A match line draws its partner, pointing back | Built | `test/match-lines.test.ts` |
| K26 | Accepted list: white bubbles, tag stays put, Rotation field, far-end warning, Drawing List cloud, no blank revision columns, Legend table, Revision Log, check prints, SE-011 riser, blank Ceiling Type, speaker on amp zone | Built | `test/device-rotation.test.ts`; rotation from the CLI goes through `plot act` (no `device set --rotation`) |
| K27 | Non-Verkada lock power: AL600ULACM; Trove2M2 and FPO alternates | Built | `test/panel-layouts.test.ts` |
| K28 | Verkada controllers by doors per closet: 1 AC12, 2-4 AC43, 5-8 two AC43, 9-16 AC62 | Built | Rendered G01/G02: 7 doors on ACP 1-A and 1-B, both AC43; `gear-model/rules.ts:34-40` |
| K29 | A TD53 door is its own controller: no AC12, no port | Built | Rendered G02: IC-1-01 lands on no AC43; `test/panel-layouts.test.ts:106`. Conflicts with K28's "(an AC12)"; see C2 |
| K30 | Wall rack: 12U Middle Atlantic EWR, closed, lockable; 6U, 18U, existing; fill order | Built | `test/wall-fields.test.ts`; rendered IDF 2 takes 18U when its gear needs it. 6U and 18U have no part number yet |
| K31 | Uplink CAT6 in one building, 6-strand OM3 armored fiber (N1) between buildings or past 300 ft | Built | Rendered riser: Gym backbone "(1) N1", others "(1) A1, port by owner IT". The 300 ft case waits for backbone lengths |
| K32 | PIM takes one cable (first said L1, "18/2 + 22/2") | Replaced by K34 | – |
| K33 | Parts list: no part number leaves the maker blank | Built | `bom.ts:137` |
| K34 | PIM gets L6, one composite run; L1 stays the reader's | Built | Rendered C2: one L6 to POWER +/−, TDA, RDB+; `cable-types.ts:73` |
| K35 | Issue dialog shows the set's paper, no pick; `--paper` changes the set | Built | `plot help` line for `job issue` |
| K36 | A9 wires the TD53 as its own controller | Built | Rendered A9: A1 PoE, L3 on IN 1, L2 on IN 2, E1 relay 1 to the supply trigger, L4 fail secure, E2 AUX; `plot check` keeps the exposed-relay finding as a written exception |

## School systems and the systems fixes

| # | Ruling | Status | Evidence |
|---|---|---|---|
| K37 | LENS family X1-X12, section X | Fixed | Typicals and library built, but X, V and Z detail Sheets printed "Typical to be issued" (library drawing kind "none"). Now generated; rendered X01, V01, Z01 |
| K38 | Clock family Z1-Z8; paging V11-V17 | Fixed | Same fix as K37 |
| K39 | New jobs default to LENS IP; field Blocks carry X1-X6 | Fixed | `device add LDB` gives X1, ST-E X6. `plot block list` showed every default as null until a Device copied it in; now it names X1 |
| K40 | LENS tags, cable codes S1-S4, RECT-37 home runs | Built | Rendered riser "To LENS ... ST-E-2-01 thru ST-E-2-05", "(5) S1"; `cable-types.ts:79-82` |
| K41 | Supplies at 80% with strobes at Tomar's current; EXP for more | Partly | Checker built: "LENS-1-01 carries 5.7 A on its 4 A AL400ULXB2 (143%)". Wall layouts do not follow it: G01 lists "EDC, LENS Controller Enclosure (size to be confirmed)" and adds a second LENS enclosure (LENS-2-01) in IDF 1 for floor 2's strobes, not an EXP |
| K42 | Battery 4 h + 15 min, 80%, 9 Ah; not supervised note; police path | Built | `plot check`: unsupervised note, no battery warning |
| K43 | Paging default C4000 on existing wire; U1 18/2, U1H, U4, U5; zones on Devices; LENS all-call | Built | `plot check`: "Give SPK-1-01 a Zone", "Tie LENS into paging as an emergency all-call" |
| K44 | Clocks: Sapling default, tags, heights, bells | Built | Rendered Z2: SAL-4BS-16R-0, note "8'-0" AFF to center"; riser "Bells: Nyquist schedule" |
| K45 | RECT-37 0.79 A, RECT-16 0.76 A, Fusion server off 12 V, 0.97 A fixed load, two strobes on the head end | Built | Checker figures above; `test/systems-lens.test.ts` |
| K46 | Head-end details draw the cabinet from the front, door off | Built | Rendered X7: AL400ULXB2, D-1384, Fusion, two IP-1522LR, K-202-DVA, 9 Ah battery, own parts bold |

## The first audit's violations, rechecked

| First audit | Now | Evidence |
|---|---|---|
| T5 Blocks have no default Typical | Built | `block-defaults.ts`; CR gives A6, C gives N1 |
| A1 `job new` has no front Sheets | Built | `plot job new` makes 4 Sheets |
| P4 CD63 own stencil | Built | K6 |
| A7 job number not on the title block | Built | `title-block.ts:58` |
| T15 height moves invisible | Built | `plot heights list` lists moves; `plot heights set` |
| R11 no half-size print | Built | K21 |
| W9 D2's D1 on 2 conductors | Built | `door-galaxy-d2.ts:107-113` |
| W8 A5 DIP note | Built | `door-strike.ts:43` |
| U1 file errors in jargon | Built | No "is invalid" string left in `src` |
| G15 Verkada termination table | Built | K7 |
