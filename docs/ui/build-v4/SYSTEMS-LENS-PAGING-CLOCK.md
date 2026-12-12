# School systems: LENS lockdown, paging, clocks (2026-10-02)

Plot now draws EDC's three school systems end to end: parts, cable codes, plan symbols with EDC's tags, typicals, schedules, a seeded riser Sheet, and job checks that Issue lists. The research is the source of truth: `docs/reference/lens-design.md`, `lens-demo-wall.md`, `paging-design.md`, `paging-demo-wall.md`, `clock-design.md`. Every default is recorded as a dated ruling at the end of `docs/spec/v2/typicals-decisions.md`; estimates say so.

## Where it lives

| Piece | Files |
|---|---|
| Parts (makers, models, EDC parts, amps, PoE class, ratings, estimates) | `src/document/systems/products.ts`, `lens-products.ts`, `paging-products.ts` (with Bogen's wire loss chart), `clock-products.ts` |
| What a Device is (Block, tag prefix, Typical) | `systems/lens-roles.ts`, `paging-zones.ts`, `clock-roles.ts` |
| Job checks (Issue, `plot check`) | `systems/lens-check.ts`, `lens-power.ts`, `lens-wiring-check.ts`, `paging-check.ts`, `clock-check.ts`, `poe-check.ts`, `systems/index.ts`; hooked into `issue-checks.ts` as `kind: "system"` |
| Risers (seeded Shapes, like the system diagram) | `systems/riser-seed.ts`, `lens-riser.ts`, `paging-riser.ts`, `clock-riser.ts`, `risers.ts`; action `addSystemDiagram` with `system`; Add Sheet card "Start with: A LENS riser / A paging riser / A clock riser"; `plot sheet diagram <job> --system lens\|paging\|clock` |
| Schedules (Schedules panel, Sheets, Excel tabs) | `set-schedules/lens.ts` (LENS Device Schedule), `paging.ts` (Paging Zone, Amplifier, Station), `clock.ts` (Clock Schedule with totals) |
| Typicals | LENS X1–X12 `typical-gen/presets/lens-*.ts`; paging V11–V17 `av-nyquist*.ts`, `av-legacy.ts`; clocks Z1–Z8 `clock*.ts`; library `typicals-builtin-systems.ts`, `typicals-builtin-av.ts` |
| Plan symbols and Blocks | `device.ts` (Categories LENS IP, LENS, Clocks IP, Clocks), `sheet/figures.ts` (lockdown, strobe, buttonBox, lensPanel, sign, eight clock figures) |
| Cable codes | `cable-types.ts`, `docs/spec/v2/cable-codes.md`: S1–S4 (LENS), U1 18/2, U1H, U4 shielded, U5, Y1–Y2 (clocks) |
| Review images | `docs/ui/build-v3/typical-gen/review/lib-x*-lens-plot.png`, `lib-v1[1-7]-paging-plot.png`, `lib-z*-clock-plot.png`; `scripts/typical-gen/review-systems.mjs`. X7–X12 and V17 draw the cabinet from the front with its boards (`typical-gen/av-cabinet.ts`); X10–X12 show the LENS-2 cabinet (AL1012ULXB, 66 block, DNA-510, K-202-DVA, LENS-2 board with TDR1 and TDR2, fuse block) beside the field device; Z3 draws the SAG-1200 guard |

## LENS (family X, section X)

- Blocks and tags: LENS IP (head end, IP), LENS-2, EXP, LDB (PoE button, IP), LDS (wired Stopper), ST-E, ST-I, BB (2 or 4 buttons), RSS (status and reset station), ATS. New jobs default to LENS IP and give each field Block its typical.
- Typicals X1–X12 are the research's T1–T12. Field cables land on the cabinet's terminal strip; "In Cabinet" wires carry each conductor to its board. Every one passes the circuit checker; the LENS wiring rules (wetting voltage on every IP-1522LR input, LED never on an input) run on each.
- Checks: police path (Alyssa's Law), supply at 80% (strobes at steady current), output and fuse ratings, battery (4 h + 15 min, 80%), strobe voltage drop (13.8 V supply, 10.5 V minimum), no daisy chain, no 22 AWG strobe run past 50 ft, never clear, never on an FACP, CAT6 at 328 ft, own switch port, reset path, TDR between controllers, LENS-2 phone trigger, unsupervised note, unique tags, wetting voltage, lamp on input.
- Power model: a strobe lands on the supply its Panel names; else the first supply with room (marked "auto"). The 12 V supplies count only what the Altronix feeds (I/O modules, dialer); the Fusion server, DNA-510 and ATS integrator run on their own adapters from the UPS. With Tomar's figures (RECT-37 0.79 A, RECT-16 0.76 A) the LENS IP head end holds two RECT-37 at 80%, the expansion ten, so six strobes need an expansion. Sources: `lens-design.md` section 8 (fixed 2026-10-02).

## Paging (family V, V11–V17)

- Default head end: Nyquist C4000 (V17) on the existing 70 V wire. New SPK Devices take V11 (Nyquist amp zone), the PA Block V17.
- Zones are typed on Devices: a speaker's Zone ("3 Halls"), an amplifier's Zone the zones its channels feed ("1, 2").
- Schedules: Paging Zone (watts, line V, channel, load %, cable, longest and allowed run), Amplifier (two bridged channels each), Station (E7030 bridge and port).
- Checks: channel load 80%, Bogen's wire loss chart (25 V at an eighth), one line voltage per zone, E7030 port 40 W, bridge 120 W and 24 stations, all at 25 V, Algo 8373 500 W, every speaker in a zone, zone with no amplifier, talkback on unshielded cable, LENS on an emergency all-call input, PoE budget per switch.
- Riser: a bubble per zone ("Zone 1 Halls: 4 speakers, 4 W @ 70 V, AMP-1-01 Ch 1"), stations bundled per floor, the head end, phone (All Call), LENS, bells.

## Clocks (family Z, section Z)

- Default: Sapling SMA 3000 master, 900 MHz, SAL 16 in battery clocks. Options: PoE clocks (SAP Class 1), 2-wire converter box.
- Tags: CW, CWG, CW-2, CP, CP-2, CL, DW, MC, RPT, CB.
- Typicals: Z1 master, Z2 classroom (8'-0"), Z3 gym (10'-0", SAG-1200), Z4 two-sided (bottom 7'-0"), Z5 IP clock, Z6 repeater, Z7 2-wire run, Z8 bell tie-in to a PCM2000 (18/2 U3 from relay zone 1).
- Clock Schedule with totals: faces by size, double mounts, guards, masters, repeaters, converter boxes, CAT6 drops, PoE watts.
- Checks: one master, antenna outside a rack, gym guard, pole clock ADA height, two drops for two faces, converter load and runs, wireless reach (150 ft estimate, measured on the plan when it has a scale), one maker, bells note, PoE budget.

## Open questions for Isaiah (one line each, recommendation built in)

1. Settled 2026-10-02 from Tomar's own figures: a LENS IP head end takes two RECT-37 before an expansion. Nothing needed from Isaiah.
2. Wired Stoppers are tagged LDS so they never share LDB's numbers; say if you want them on LDB.
3. New speakers default to V11 (Nyquist amp zone on existing wire); say if most jobs are new IP speakers (V7) instead.
4. Clock wire takes Y1/Y2 because W and Z read as typical families; say if EDC has its own code.

## Used in the app (1440 wide, then 390)

`scripts/systems-walk.mjs` on a throwaway jobs root: a school job with a LENS IP head end, 3 LDB buttons and 6 ST-E strobes, then an EXP and a 2-button box; a PA, an AMP feeding zones "1, 2" and six speakers in "1 Halls"; a master clock, three CW, a CWG in the gym and a CP. 16 checks, 0 failures. Screenshots: `docs/ui/build-v4/systems/`.

- Before the expansion, `plot check` fails the job: "LENS-1-01 carries 5.7 A on its 4 A Altronix AL400ULXB2 (143%). Add a LENS expansion (EXP) for the extra strobes." plus the reset warning. With the EXP and a button box it passes with no battery warning (5.6 Ah needed of 9 Ah). (Figures as of the 2026-10-02 fix; the first run showed 8 A and a battery warning from two guesses.)
- Dropping an exterior strobe from the Blocks panel (search "exterior strobe", arm the tile, click the plan) gives ST-E-1-07 with Type X6 and S1.
- Issue lists the LENS, paging and clock lines beside the set's own warnings (`03-issue.png`). `plot job issue` prints the 12-sheet PDF: plan with the new symbols, the three risers, the X, V and Z detail sheets.
- The Add a Sheet card seeds the LENS IP, paging and clock risers (`04-riser-*.png`); the Schedules panel opens the LENS, zone, amplifier and clock schedules (`05-schedule-*.png`). Phone width: no sideways scroll.
- Found and fixed while using it: a strobe's default cable listed the expansion trigger too (two cables per strobe); the clock card counted its totals rows as clocks; riser link labels stacked on a box that fans out.

## Tests

`npx tsc --noEmit` clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 198 files, 2443 tests passed, 3 skipped; after merging the branch, 204 files, 2481 passed. New: `test/systems-lens.test.ts`, `systems-paging.test.ts`, `systems-clock.test.ts`. `npm run test:walk`: 97 steps, 0 failures. `npm run site:build`: built.
