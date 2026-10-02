# Decision ledger, part 2: door cabling rules, cable codes, circuits

Statuses and sources as in part 1. Conductor counts below come from a probe that walked every built-in wiring (`builtinWirings()`, 453 cables) on `claude/gallant-brahmagupta-12ilw6` at ce87eed.

## Isaiah's door cabling rules (2026-10-01; chat #20, #46)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| W1 | REX cable has four conductors; Green/White carry REX; Red/Black power a REX that needs it, else cut and capped spare | chat #46, typicals-decisions | Replaced Schneider's two-conductor REX | Built | All 19 built-in L2 cables have 4 conductors |
| W2 | Spare conductors break out under the tag and stop short, with color words; Galaxy typicals add "Spare" | rulings | – | Built | B3 prints "Spare" twice, D2 once |
| W3 | Lock cable two conductors | chat #46 | Replaced SE-011's 18/4 L4 | Built | All 17 L4 cables have 2; `cable-types.ts` L4 = 18AWG 2C |
| W4 | Door contact cable two conductors | chat #46 | – | Built | All 20 L3 cables have 2 |
| W5 | Card reader six conductors (Wiegand, L5) or four (RS-485/OSDP, L1) | chat #20, #46 | – | Built | L1 always 4, L5 always 6 |
| W6 | Lock home run chosen per typical: "To Access Control Panel" (Verkada) or "To Lock Power Supply" (AMAG, Lenel, Genetec on Mercury; Altronix) | chat #46 | – | Built | `lock-home.ts`; Schneider and EDC A1–A5 doors go to the lock supply, Verkada A6–A9 and B5 to the panel; `setHome` in the terminal editor |
| W7 | B4 push button NO stays on L2 Green/White, not Red/Black | rulings, chat #46, #50 | – | Built | `door-separate.ts:135-138`; checker catches SE-011's version as a short |
| W8 | DS160 DIP note, one line under the DIP picture, on every DS160 typical (B4: 1,2,3,5,6,7 ON; G1: 1,3,7 ON) | rulings, chat #46 | – | **Differs** | B4, G1, A6, A9, B5 have it. A5 and library A5 use a DS160-class REX motion sensor (`door-strike.ts:37`) and print no DIP note |
| W9 | Each cable draws every conductor its code has | cable-code fixes 2026-10-02 | – | **Differs** | Galaxy D2's door operator output is D1 (18/4) drawn with 2 conductors (`door-galaxy-d2.ts:105`). G5's D1 got its White/Green spare; D2's did not |
| W10 | Every code on a typical is a row of `cable-codes.md` | cable-code fixes | – | Built | Only reproduction wording ("CAT6A Cables (By Others)") and wire names (GND, PWR) fall outside, as the source draws them |

## Cable codes (`docs/spec/v2/cable-codes.md`, 2026-10-01 and 2026-10-02)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| K1 | One table of codes for every system; a new job is seeded from it | cable-codes.md | – | Built | `cable-types.ts:37-73`; CLI `job new` lists A1 to U4 |
| K2 | CAT6 is always A1 in every system | chat #46 | – | Built | A1 = "Ethernet, Data (CAT 6)"; Schneider reproductions keep their own A1 for CAT 6A as drawn |
| K3 | CAT6A has its own code so a job can mix them: A4 | chat #46, open choice 1 | – | Built | A4 row; library W3, W4 |
| K4 | Outdoor and direct-burial CAT6: A7 | open choice 9 | – | Built | A7 row, N12 and Q3 |
| K5 | Composite door cables: L (OSDP) and LW (Wiegand) | open choice 2 | – | Built | L, LW rows |
| K6 | Lock cable 18 gauge; 16 gauge per job for long runs | open choice 3 | – | Built (default) | L4 18AWG 2C |
| K7 | Fiber strand count editable per job | open choice 5 | – | Built | `plot cable edit` |
| K8 | Cellular heliax J2; J1 only for 75 Ω kits | open choice 6 | – | Built | J2 row, M7 |
| K9 | Old jobs keep their own cable list; copying a library typical adds missing codes | old jobs, open choice 8 | – | Built | `test/cable-types*.ts` |
| K10 | U2 call-switch bus stays Cat5e unless EDC pulls CAT6 there | open choice 7 | – | Open (recommendation stands) | U2 row |
| K11 | Composite part numbers wait for the roll EDC stocks | open choice 4 | – | Open (needs Isaiah) | L, LW have no part number |

## Circuit tracing (chat #50; `docs/spec/v2/circuit-tracing.md`)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| X1 | Cables are pathways Plot can follow: supply, junction box, splice, hinge, device | chat #50 | – | Built | `src/document/circuit/`; trace view in the terminal editor |
| X2 | Catch shorts, unpowered devices, loose wires, wrong polarity | chat #50 | – | Built | `test/circuit/*`; every built-in passes with no exception |
| X3 | Checker words follow the writing rules | chat #51 | – | Built | `circuit/plain.ts`; headline plus "Show" steps |
| X4 | Never show a broken typical without saying so in the picture | AGENTS.md preferences | – | Built | Walk screenshots named `deliberate-mistake-…` |
| X5 | Plan-level circuits across sheets, power budgets, signal sense, mains | circuit-tracing "Left for later" | – | Not built (deferred by the doc) | – |
| X6 | Turnstile T1, siren V4 and REX-relay rest-state assumptions | circuit-tracing "Assumptions" | – | Open (needs Isaiah) | – |

## Typical-gen question lists (recommendations stand until Isaiah changes them)

| # | Recommendation | Source | Status | Evidence |
|---|---|---|---|---|
| Q1 | Intercom door A9; release on E1, not Schneider's D1 | `intercom-door.md` 1, 4 | Built | library A9 |
| Q2 | PTZ family S (S1 pole, S2 wall arm) | `pole-ptz-lpr.md` 1 | Built | Camera EDC library S1, S2 |
| Q3 | N6 stays the exact Columbia copy on A1; N12 for real poles on A7 | `pole-ptz-lpr.md` 2 | Built | probe: N12 on A7 |
| Q4 | Network family letters J, W, U; Leviton QuickPort; two-post rack | `network-typicals.md` 1, 6, 8 | Built | NET_J1–J3, W1–W4, U1–U2 |
| Q5 | Verkada doors A6, A7, A8, B5; REX motion on AUX 12 V | `verkada-doors.md` 2, 6 | Built | library A6–A8, B5 |
| Q6 | Vape sensor M5; intrusion M6 on VISTA-21iP; detectors on D4 | `wireless-lock-vape.md` 10, `intrusion-cellular.md` 1, 5 | Built | SENSOR_VAPE_M5, INTRUSION_M6 |
