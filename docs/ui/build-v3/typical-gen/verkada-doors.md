# Verkada door typicals (A6, A7, A8, B5)

Built 2026-10-02. The ClickUp survey ranked a Verkada wired door as EDC's top gap (`docs/reference/edc-project-gaps.md`, gap 1). These are library typicals, drawn by the generator in the same style as the other door typicals, with a Verkada AD34 reader on a Verkada AC12, AC42 or AC62.

| Code | Library id | Door | Code file |
|---|---|---|---|
| A6 | `lib-door-a6` | Verkada reader, electric strike (fail secure), door contact, REX motion sensor | `presets/door-verkada.ts` |
| A7 | `lib-door-a7` | Verkada reader, electrified mortise lock with built-in REX, hinge, door contact. No REX device | `presets/door-verkada.ts` |
| A8 | `lib-door-a8` | Verkada reader, electric strike, door contact. No REX at all | `presets/door-verkada.ts` |
| B5 | `lib-door-b5` | Verkada reader, maglock (fail safe), REX motion sensor and push button, wired the safe way, as B4 | `presets/door-verkada-maglock.ts` |

Shared parts and cables: `presets/door-verkada-parts.ts`. Library rows: `src/document/typicals-builtin-verkada.ts`. Tests: `test/verkada-doors.test.ts`. App walk: `scripts/verkada-doors-walk.mjs`. Review renders: `review/a6-verkada-whole-plot.png` and the other three, listed in `review/manifest.json`.

## Sources

Fetched 2026-10-02 from docs.verkada.com and help.verkada.com (kept out of the repo).

- **AC12 install guide** V1.2 (2025-09-22), `docs.verkada.com/docs/access-control-ac12-quick-start-guide.pdf`.
- **AC42 install guide**, `docs.verkada.com/docs/access-control-ac42-quick-start-guide.pdf`.
- **AC62 install guide**, `docs.verkada.com/docs/access-control-ac62-quick-start-guide.pdf`.
- **AD34 datasheet**, `docs.verkada.com/docs/ad34-door-reader-datasheet.pdf`.
- **Wire a Door to an Access Controller**, `help.verkada.com/access-control/installation/wire-a-door-to-a-verkada-access-controller`.
- **Recommended Wires for Access Controllers** and **Supervised Wiring**, the two help pages under it.
- The AD31 and AD33 datasheets and quick start guides, and an AC43 datasheet, were refused (HTTP 403). The help page gives the AD31, AD32 and AD33 colours.

## Every termination and its source

Controller side. The words are as Verkada prints them on the door port. The far end of each home run is listed in the typical's Door Operation notes ("Verkada Controller Terminations") and in the circuit trace ("Access Control Panel NO + → L4 Red → Electric Strike +").

| Cable | Conductor | Controller terminal | Role at the controller | Source |
|---|---|---|---|---|
| L1 | White | `A` (RS-485 block) | signal | AC12 guide p.7 (port drawing "Reader 1: + - A B") and p.20 ("WHITE = A"); AC42 guide p.15 |
| L1 | Green | `B` | signal | AC12 guide p.20 ("GREEN = B") |
| L1 | Red | `+` | source+ (12 V, 250 mA) | AC12 guide p.4 and p.20 ("RED = 12V Power Positive"); help page step 3 |
| L1 | Black | `-` | source- | AC12 guide p.20 |
| L3 | Red | `DPI` | signal (DPI expected normally closed) | AC12 guide p.7 and p.21; AC42 guide p.16; AC62 guide p.18 |
| L3 | Black | `GND` beside DPI | signal return | AC12 guide p.3 ("short each input to its adjacent GND port") |
| L4 | Red | `NO` (fail secure: A6, A7, A8) | source+ through the wet relay | AC12 guide p.19 ("LOCK (+) positive goes into NO"); AC42 guide p.14; AC62 guide p.16 |
| L4 | Red | `NC` (fail safe: B5 maglock) | source+ through the wet relay | AC12 guide p.19 ("LOCK (+) positive goes into NC") |
| L4 | Black | `COM` | source- | AC12 guide p.19 ("LOCK (-) negative and ground wire goes into COM") |
| L2 | White | `REX1` | signal (REX expected normally open) | AC12 guide p.7 and p.21; AC42 guide p.16 |
| L2 | Green | `GND` beside REX1 | signal return | AC12 guide p.3 |
| L2 | Red | `12V+` in the AUX block (AC42, AC62); `Out +` on the AC12's top `12V` header (A6, A9, B5) | source+ (100 mA on the AC12, off on plain 802.3af PoE) | help page step 4, "Powered REX"; AC42 guide p.18; AC62 guide p.20; AC12 guide p.4, p.5, p.7 |
| L2 | Black | `12V-` in the AUX block; AC12 `Out -` | source- | same |

Device side.

| Part | Terminal (as printed) | Lead | Role | Source |
|---|---|---|---|---|
| Verkada AD34 | `+12V` | Red | power+ | AD34 datasheet p.2, wiring table ("+12V IN") |
| Verkada AD34 | `GND` | Black | power- | AD34 datasheet p.2 |
| Verkada AD34 | `RS485-A` | White | signal | AD34 datasheet p.2 |
| Verkada AD34 | `RS485-B` | Green | signal | AD34 datasheet p.2 |
| Electric strike | `+`, `-` | Red, Black | power+, power- | as A5 (`ELECTRIC_STRIKE`, component primer) |
| Mortise lock with REX | `Lock +`, `Lock -`, `REX NO`, `REX C`, `REX NC` | Red, Black, White, Black, Red | power+, power-, relayNO, relayC, relayNC | as A1 (SE-011 SEC-L01) |
| Maglock (Securitron M62) | `Lock +`, `Lock -` | Red, Black | power+, power- | `maglock()`, Securitron PN 500-10420 §5.3 |
| Door contact | `C`, `NC` (A6, A8, B5); `NO`, `C` (A7, as A1) | | relayC, relayNC / relayNO | as A5 and A1 |
| REX motion sensor (Bosch DS160) | relay 1 and 2 `NC`, `C`, `NO`; `12-30VAC/VDC (+)` and `(-)` | | relay roles by contact set, power+, power- | as B4 and G1 (Bosch guide F01U252567-01) |
| Push button, form Z | `NO 1`, `NO 2`, `NC 1`, `NC 2` | White, White, Red, Red | relayNO, relayNC | as B4 |

The AD34 also has a Silver drain lead. Verkada says to join it to the cable's shield drain and ground the shield at one end (Recommended Wires page; AC12 guide p.25). It is not a circuit conductor, so the drawing leaves it off.

## Decisions

- **Cable codes** follow `docs/spec/v2/cable-codes.md` and Isaiah's rules: L1 four-conductor RS-485 reader (the AD34 is RS-485, never Wiegand); L2 four-conductor REX; L3 two-conductor contact; L4 two-conductor lock. A6, A7 and B5 default to the composite L; B5 adds D1 and E1 in the box; A8 lists L1, L3 and L4 because it has no REX.
- **Lock home.** Verkada's controller powers the lock (wet), so every L4 says "To Access Control Panel" (Isaiah, 2026-10-01). The lock lands on the door relay: NO and COM for fail secure, NC and COM for fail safe.
- **REX power.** A6, A9 and B5 power the DS160 from the controller's 12 V output (Verkada's "Powered REX"): 12V+ and 12V− in the AUX block on the AC42 and AC62, the top header's 12V Out on the AC12, which is live only on PoE+, PoE++ or 12 VDC input (AC12 guide p.5; `audit/edc-library-fixes-2.md`), never the reader's own port, which the AD34 can use up alone (changed after `audit/edc-library-audit.md`; see `audit/edc-library-fixes.md`). In A7 the lock's own switch needs no power, so L2 Red/Black are cut and capped in the box (Isaiah's four-conductor rule).
- **A6 REX is a signal only.** Free egress is mechanical; relay 1 tells REX1 (DIP 1, 3, 7 ON, as G1).
- **B5 is B4's safe wiring.** The maglock's + runs through the motion sensor's relay 2 (NC) and the button's NC pole in the junction box, so either one drops the lock. That is Verkada's "wire the REX directly to the maglock" (AC12 guide p.23; AC42 guide p.17; AC62 guide p.19). The button's NO pole joins the REX pair (Green/White), never the sensor's power (Red/Black). The test proves that splicing it onto Red/Black, as SE-011 drew B4, is caught as a short. B5 keeps B4's DIP setting (1, 2, 3, 5, 6, 7 ON).
- **New data field.** `CableSpec.homeTerminals` names the panel terminal each conductor lands on, by colour. The circuit trace reads it, and `controllerTerminations()` writes the notes line from it. Saved jobs keep it (the wiring reader keeps unknown cable fields).
- **Drawn from wiring.** The four library rows use the generated drawing, so they print on the detail sheet as soon as a Device uses them.
- **Reader lead words.** The AD34 box prints each lead's Verkada name under its circle (Galaxy's `pinRow` style). The pin strip line is drawn only when the leads have pin numbers, so Galaxy's reader is unchanged.

## Checks

- Circuit checker: all four pass with no exceptions (`test/verkada-doors.test.ts`, and the library loop in `test/circuit/builtin-circuits.test.ts`). B5 is tried in all 32 switch states.
- Generator: no height conflicts. A6, A7 and A8 have no wire crossings. B5 has five, where the splice rows cross the in-box cables, the same five B4 has as SE-011 draws it.
- App walk (`scripts/verkada-doors-walk.mjs`, throwaway `PLOT_JOBS_ROOT`, 13 of 13 pass; screenshots in `verkada-walk/`): A6 copied in, put on door CR-1-01 (bubble shows A6), printed on L01. Clicked L4 Red ("Access Control Panel NO + → L4 Red → Electric Strike +"), L1 White ("Access Control Panel A → L1 White → Card Reader RS485-A") and L2 White (REX1 to relay 1 NO). On B5, L4 Red traces NC + through relay 2 NC, the button's NC pole and back to the maglock's +. A8 shows no L2. On a 390 px phone, A7's L2 White traces through the hinge to the lock's REX NO, and the dialog fits.
- Fixed on the way: a door Typical whose key list names a REX motion "sensor" with a part number made the Device panel show a camera View section ("Bosch DS160"). A door is never a camera now (`view-cone-resolve.ts`).

## Questions for Isaiah

1. Verkada says maglocks should and crash bars must use an outside power supply, so I recommend keeping B5 on the controller for maglocks under 700 mA and adding a dry variant with an Altronix supply for QEL crash bars.
2. Resolved by the EDC library audit: the REX motion sensor runs on the AUX 12 V output, which every controller has, not an unused reader port, which an AC42 or AC62 door lacks.
3. The input returns are not printed on the port, but Verkada's text calls them GND, so I recommend Plot keep "GND".
4. Verkada's 1k end-of-line supervision is optional, so I recommend leaving it off these typicals unless a spec asks for it.
5. A8 has no REX, so I recommend listing L1, L3 and L4 instead of the composite, unless EDC only stocks the composite roll.
6. I recommend the codes A6, A7, A8 and B5 as built; say if you want a different family letter for Verkada doors.
7. Done after the audit: B5's note wires the fire alarm to the AC42 or AC62 FAI, or puts the fire alarm relay (by others) in series with L4 Red on an AC12.
8. Verkada's strike drawing wires the REX across the lock relay so a REX also releases the strike; I recommend keeping A6's REX as a signal only, like A5, since egress is mechanical.
