# Wireless lock door (C2) and vape sensor (M5)

Built 2026-10-02 from the ClickUp gap list (`docs/reference/edc-project-gaps.md`, gaps 8 and 10).

| Code | Library id | What | Code file |
|---|---|---|---|
| C2 | `lib-door-c2` | Schlage AD-400 wireless lock on a Schlage PIM400-485, wired to a Verkada AC12 (Reader 1) or AC42 (Door 1) over RS-485 | `presets/door-wireless-pim.ts` |
| M5 | `lib-misc-m5` | Verkada SV23 vape and air quality sensor on the ceiling, lay-in tile and gypsum board, one CAT6 (A1) PoE run | `presets/sensor-vape.ts`, views `sensor-section.ts`, column `sensor-detail.ts` |

Library rows: `typicals-builtin-verkada.ts` (C2), `typicals-builtin-sensors.ts` (M5). Test: `test/wireless-lock-vape.test.ts`; both also run in the library loop of `test/circuit/builtin-circuits.test.ts`. Review renders: `review/lib-c2-wireless-lock-pim-plot.png` and `review/lib-m5-vape-sensor-plot.png`, listed in `review/manifest.json` (`scripts/typical-gen/review-wireless-vape.mjs`). App walk: `scripts/wireless-lock-vape-walk.mjs`.

## Why these models

- **Lock.** EDC's survey names "Allegion AD-400 wireless + PIM400-485" and "AC12 as the RS-485 host for PIMs" (`edc-project-types-2.md`); the 79-door middle school has 53 AD-400s on 18 PIM400-485s. Schlage LE and NDE also appear, but they talk to an ENGAGE gateway, not a PIM, so they need their own typical. The AD-400 is still Schlage's current PIM lock.
- **Sensor.** EDC installs the Verkada SV23 most (one per marked restroom on the six-school job); SV25 adds sound and installs the same way; HALO is priced as an alternate. The SV11 is end of sale.

## Sources

Fetched 2026-10-02 into the session scratchpad (`scratchpad/schlage/`, `scratchpad/vape/`), not the repo.

- **PIM400-485 user guide** 24303034 (Schlage, `commercial.schlage.com/.../PIM400-485-LBManual.pdf`). p.3: indoor, near the controller, NEMA enclosure. p.4: board words "+ POWER -", "RDA– TDA– RDB+ TDB+ GND", 2|4 wire jumpers. p.5: power input not polarized; within 200 ft of each lock with walls, 1000 ft line of sight; same floor; 1 in from metal; antenna upright. p.6: 12 or 24 VDC at 250 mA; wires never through the top. p.8: power 18 AWG 2 conductor to 1000 ft; RS-485 24 AWG shielded 2 or 4 conductor to 4000 ft. p.9: "Draws 250mA max", jumpers in for 2-wire, shielded twisted pair. p.10: the 2-wire diagram (A-, B+, +, −, shield).
- **PIM400-485 data sheet** 104447. p.1: up to 16 locks per PIM. p.2: 6.3 x 3.2 x 2.2 in, 9.5 to 26 VDC, 250 mA, ranges.
- **AD-400 data sheet** 104446. p.1: reader, REX, request-to-enter, door position switch and tamper in the lock. p.2: 4AA, 8AA, 12 or 24 VDC; up to 2 years on 4AA; 200 ft range; RS-485 to the host via PIM400.
- **AD-400 / AD-401 user guide** 104387. p.3: battery or external power; inside lever always lets you out. p.8: linking to a PIM400-485. p.12: AA batteries, low battery warning a month ahead. p.13: battery fail modes (fail as-is by default); external supply 250 mA at 12 or 24 VDC, never with batteries. p.14: lock and PIM within 200 ft and on one floor.
- **AD Series cylindrical install** 102104 (P518-195). p.2 step 3: install the door position switch; p.5 step 14: "If DPS, trim and connect white DPS wires".
- **Verkada, Schlage AD Series Wireless Lock Setup** (`help.verkada.com/access-control/installation/wiring-best-practices-for-third-party-wireless-locks/ad-series-wireless-lock-setup`). AC12: Reader 1 RS-485; AC42: Door 1; "+ > 12 VDC +, - > 12 VDC -, A > TDA -, B > RDB +"; the AC62 takes no wireless locks; up to 4 PIMs per controller, each powered on its own (AC12: outside supply for each added PIM); data daisy-chained; DPI and REX on by default.
- **Verkada, Third-Party Wireless Locks** (same section). Shield at the panel only; Belden 9841 or 9842; one reader port powers one device; no star wiring, no T-taps; never daisy-chain power from a door port.
- **Verkada SV21/SV23/SV25 install guide** V1.0 (`docs.verkada.com/docs/sensors-sv21-sv23-sv25-quick-start-guide.pdf`). p.3: in the box, three M4 x 50 mm machine screws with wing nuts and washers, four wall screws with anchors, T10 tool; shielded Cat5 or Cat6. p.4: mount plate hole patterns (wall; single-gang, European and 3.5" round box; 4" round box). p.5: ports, PoE and RS-485. p.8: vape on the ceiling, 8 to 9 ft at most; one per two stalls. pp.9 and 11: ceiling mount, cable through the surface, T10 security screw.
- **Verkada air quality sensors overview** (`docs.verkada.com/docs/air-quality-sensors-overview.pdf`). p.1: "PoE-only connection". p.11: SV23-HW, SV25-HW, ACC-SV-MOUNT-1 reinforced mount.
- **Verkada help**: Installation Guidelines for Sensors (3 ft from vents and walls, no direct sun, solid non-metal surface, wall mount not for vape); Air Quality Sensor Power Requirements (802.3af, SV23 3 W).
- **Refused**: the SV23 and SV25 data sheets (HTTP 403). The SV23 size, 6.69 x 6.67 x 1.88 in, is from a search result quoting Verkada's data sheet.

## Every terminal and its circuit role

| Part | Terminal (as printed) | Role | Wired to | Source |
|---|---|---|---|---|
| PIM400-485 | `POWER +` | power~ (input not polarized) | L6 Red, controller `+` (reader port, 250 mA) | PIM guide pp.4, 5, 9; Verkada setup page |
| PIM400-485 | `POWER -` | power~ | L6 Black, controller `-` | same |
| PIM400-485 | `TDA-` | signal | L6 White, controller `A` | Verkada setup page |
| PIM400-485 | `RDB+` | signal | L6 Green, controller `B` | Verkada setup page |
| PIM400-485 | `RDA-`, `TDB+` | signal | nothing (tied by the 2|4 jumpers) | PIM guide pp.4, 9 |
| PIM400-485 | `GND` | signal | nothing, as Verkada and Schlage p.10 draw it | PIM guide p.10 |
| AD-400 lock, door position switch | none | | no wires: batteries and radio; the DPS leads go to the lock board | AD-400 data sheet p.1; install p.5 |
| SV23 | `RJ45 (PoE)` | data | CAT6 patch cord from the outlet; A1 home run | install guide pp.5, 7 |
| SV23 | `RS-485` | signal | nothing: Verkada publishes no use | install guide p.5 |
| Telecom outlet | `Jack` | data | A1 and the patch cord | N1 |

## Decisions

- **C2 cable.** One L6 run, label `PIM-xx-yy`, "To Access Control Panel": one composite cable with a 22/2 shielded twisted pair for data and an 18/2 for power in one jacket, no part number ("18/2 + 22/2 twisted pair, shielded"). This matches Verkada's "2 wires for data and 2 wires for power" (Isaiah, 2026-10-02: one cable, not two; a G2 + E2 split made earlier that day was undone; it took its own code, L6, so card readers keep L1 and its Remee 725936). The PIM's 250 mA fills the AC12 reader port (250 mA), so the checker's overload test passes at exactly the limit.
- **No door contact, no REX device.** The AD-400 has both built in, so C2 shows the lock's own DPS option in the frame head and nothing else at the door.
- **The PIM shows in the wiring only** (`role: "remote"`). Two small shared fixes made that work: the door elevation leaves remote parts off (`door-elevation.ts`), and the terminal editor lists a remote part that has terminals (`typical-wiring-check.ts`). The walk found the second one: C2's PIM had no "Edit terminals" button.
- **Family letters.** C is Schneider's wireless-lock family (C1 is the Assa lock with no drawing), so the AD-400 is C2. M5 joins M4 (the Zigbee gateway) in Miscellaneous.
- **M5 views.** A new `sensor` context draws the tile and hard-lid sections in W1's way. I did not reuse the network files, which another agent is changing.
- **No relay.** Verkada documents no relay or dry contact on the SV2x, so M5 has no I/O cable; alerts come from Command.

## Checks

- Circuit checker: C2 and M5 pass with no exceptions; every terminal has a role.
- Generator: no height conflicts, no wire crossings, no undrawn conductors.
- `npx tsc -p tsconfig.json --noEmit`: clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 130 files, 1861 tests pass.
- App walk (throwaway `PLOT_JOBS_ROOT`, 13 of 13 pass): C2 and M5 copied in; both circuit panes say no faults. Clicked L6 Red ("Access Control Panel + → L6 Red → Panel Interface Module POWER +") and L6 White ("Access Control Panel A → L6 White → Panel Interface Module TDA-"). C2 on door CR-1-02 (bubble L6 / C2), M5 on MD-1-01 (bubble A1 / M5); C2 prints on L01 and M5 on a new Miscellaneous sheet M01. On a 390 px phone, L6 Green traces to RDB+ and the dialog fits.
- Known: C2's wiring has a long bare L6 run, because the wiring keeps the junction box's height even with no box.

## Questions for Isaiah

1. I recommend powering each PIM from the AC12 reader port it talks on, and adding an Altronix supply only for a second PIM on the same controller, as Verkada says.
2. I recommend using EDC's composite L6 cable for the PIM, but tell me if you pull Belden 9841 for the data, since Schlage asks for 24 AWG shielded pair.
3. I recommend leaving the PIM's GND open, as both Verkada's and Schlage's drawings do, unless your techs land it.
4. I recommend mounting the PIM on the IDF wall beside the controller, which the 200 ft range allows on most floors.
5. I recommend the cylindrical AD-400 with the multi-tech reader and the DPS option as the default, swapping to the mortise or exit trim per door.
6. I recommend a separate typical later for Schlage LE and NDE locks, because they use an ENGAGE gateway, not a PIM.
7. I recommend the SV23 as M5's sensor and swapping the part number to SV25 where a school wants sound.
8. I recommend leaving out the two-sensor PoE splitter (TPE-P521ES) until you confirm EDC still uses it.
9. I recommend checking the SV23's size on a real unit, because Verkada's data sheet would not download.
10. I recommend the code M5 for the vape sensor; say if you want a new family letter for environmental sensors.
