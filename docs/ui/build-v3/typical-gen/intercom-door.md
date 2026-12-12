# Main-entrance intercom door (A9)

> **Rewired 2026-10-02 (ruling in `docs/spec/v2/typicals-decisions.md`):** the TD53 is now the door's own controller, as its install guide p.20 wires it. The contact is on IN 1 and the REX on IN 2. Relay 1 triggers a lock power supply, which powers the strike. Nothing runs to an access control panel. The reader-mode wiring below is the history.

Built 2026-10-02. The ClickUp survey ranked the main-entrance video intercom door as EDC's number 2 gap (`docs/reference/edc-project-gaps.md`, gap 2). A9 is a library typical in the style of A6: a Verkada TD53 video intercom with its built-in reader, beside a door on a Verkada AC12, AC42 or AC62.

| Code | Library id | Door | Code file |
|---|---|---|---|
| A9 | `lib-door-a9` | Verkada TD53 intercom with built-in reader, electric strike (fail secure), door contact, REX motion sensor; the intercom paired to the door, no release wire | `presets/door-verkada-intercom.ts` |

**Changed after the EDC library audit (2026-10-02, `audit/edc-library-fixes.md`):** E1 and the AUX-input release are gone, because a relay pair on the unsecured side lets anyone who takes the intercom off the wall open the door. The intercom's door mode is "Paired to a Verkada door", so a call answered in Command unlocks through the controller (help page "Configure Second-Generation Video Intercoms", Unlock). The REX sensor runs on the 12V AUX output. The default cables are L and A1. The rows about E1 below are history.

Library row: `src/document/typicals-builtin-verkada.ts`. Test: `test/intercom-door.test.ts`. App walk: `scripts/intercom-door-walk.mjs`, screenshots in `intercom-walk/`. Review render: `review/a9-verkada-intercom-whole-plot.png`, listed in `review/manifest.json`.

## Why the TD53

The TD53 is Verkada's current video intercom with a built-in reader (the TD52 is the older model, the TD63 is the TD53 with a keypad). EDC's jobs name the TD53 and TD63 (`edc-project-types-2.md`). The TD63 has the same terminal block, so A9 covers it with a part number change.

## Sources

Fetched 2026-10-02 into the session scratchpad, not the repo.

- **TD53 datasheet** (0926), `docs.verkada.com/docs/td53-video-intercom-datasheet.pdf`. p.1: flush on a double-gang box. p.2: PoE 802.3af (802.3at for the extended temperature range), 9.0 x 4.7 x 1.3 in, 3 dry inputs, 2 dry relays 30 VDC 1 A, 1 RS-485, flush mount plate and surface mount box included, and "Connect directly to TD53 intercom or to standalone Verkada access controller via RS-485 and/or network connection". p.4: the terminal block.
- **Wire a Second-Generation Video Intercom**, `help.verkada.com/intercom/configuration/wire-a-video-intercom`. TD53/TD63 tab: PoE or PoE+ switch port required; outputs include Door Unlock and OSDP; inputs 1 to 3 share one GND. TD52 tab: the relay is dry and cannot power a device.
- **Configure Intercoms as Wireless Readers**, `help.verkada.com/intercom/configuration/configure-intercoms-as-wireless-readers`. The TD53-HW can pair to a wired Verkada door over the network with no RS-485; an intercom already wired by RS-485 "will continue to work as expected in a wired configuration".
- **Configure a Video Intercom as a 1-Door AC**, `help.verkada.com/intercom/configuration/configure-a-video-intercom-as-a-1-door-ac`. The TD33, TD53 and TD63 all have a built-in reader.
- **Unlock from 3rd-Party Intercom or Button**, `help.verkada.com/access-control/configuration/unlock-a-door-from-a-3rd-party-intercom-system-or-button`. The intercom's NO output goes to the controller's AUX input IN1; Command sets the AUX input to unlock a door.
- **AC42 install guide**, `docs.verkada.com/docs/access-control-ac42-quick-start-guide.pdf`, p.18. AUX input block `12V+ 12V- IN GND IN GND` (inputs 1 and 2), normally open by default, and the "Example AUX 3rd Party Intercom Wiring Diagram": intercom relay NO to IN 1, COM to GND.
- **AC12 install guide** V1.2, `docs.verkada.com/docs/access-control-ac12-quick-start-guide.pdf`. p.7 port map; p.24: one AUX input, normally open by default, "you can connect devices such as intercoms".
- The A6 door parts keep the sources in `verkada-doors.md` (AC12 guide pp.3, 7, 19 to 21; AD34 and the DS160 guide).
- **TD53 quick start guide** (`td53-video-intercom-quick-start-guide.pdf`) was refused (HTTP 403).

## Every termination and its source

Intercom side, words as the TD53 datasheet prints them (p.4).

| Cable | Conductor | Intercom terminal | Role | Controller end | Source |
|---|---|---|---|---|---|
| A1 | CAT 6 cord | PoE port (RJ45) | data | To PoE Switch (By Others) | Datasheet p.2 and p.4; wiring help page |
| E1 | Red | Relay 1 `NO` | relayNO | `AUX IN 1` (AC12: `AUX`) | AC42 guide p.18; AC12 guide p.24; 3rd-party unlock page |
| E1 | Black | Relay 1 `COM` | relayC | `GND` beside AUX IN 1 | AC42 guide p.18 |
| L1 | White | `RS-485 A-` | signal | `A` (reader block) | Datasheet p.2 and p.4; AC12 guide p.20 |
| L1 | Green | `RS-485 B+` | signal | `B` | same |
| L1 | Red, Black | spare, cut and capped in the box | | | The TD53 is powered by PoE, so it takes no reader power |

Door side: exactly A6 (`verkada-doors.md`). L4 Red `NO`, Black `COM` (strike wet, fail secure). L3 Red `DPI`, Black `GND`. L2 White `REX1`, Green `GND`, Red `+` and Black `-` from an unused reader port to power the DS160.

Every other TD53 terminal (Relay 1 NC, Relay 2, IN1 to IN3, GND) has its role in the part and is left off the drawing because nothing lands on it.

## Decisions

- **Cables.** The default cable list is L (composite: L1, L2, L3, L4), A1 and E1. CAT 6 is always A1 (`cable-codes.md`). E1 (22/2) is the code for door relays and dry outputs. L1 is the four-conductor RS-485 reader cable, per Isaiah's rule, with Red and Black spare.
- **Two ways to release the door.** The built-in reader reaches the controller on L1, so a card read unlocks the door as any reader would. A call answered in Command closes the intercom's Relay 1, which closes the controller's AUX input, set in Command to unlock this door. Verkada also pairs the two over the network; the wires keep both working with no network pairing.
- **Height.** Verkada publishes no height. ADA puts operable parts at 48 in max (308.2.1, 309.3), so the top of the intercom is at 48 in AFF and its center at 43.5 in. The elevation dimensions it.
- **Back box.** Flush on a double-gang back box, by others. The key list and the note say so, and that the surface box ships with the unit.
- **Drawing.** A home run plugged straight into a device (no outlet in the box) is new: `drawPlugged` in `wiring.ts` draws it down through the junction box to a plug on the device top. The intercom box keeps room on its right for the plug, so the A1 column crosses nothing.

## Checks

- Circuit checker: passes with no exceptions, all 32 switch states (`test/intercom-door.test.ts`, and the library loop in `test/circuit/builtin-circuits.test.ts`).
- Generator: no height conflicts, no moves, no wire crossings.
- App walk (`scripts/intercom-door-walk.mjs`, throwaway `PLOT_JOBS_ROOT`, 11 of 11 pass): A9 copied in; the circuit pane says no faults. Clicked E1 Red ("Access Control Panel AUX IN 1 → E1 Red → Video Intercom Relay 1 NO"), L1 White ("Access Control Panel A → L1 White → Video Intercom RS-485 A-"), L4 Red ("Access Control Panel NO + → L4 Red → Electric Strike +") and L2 White (REX1 to the motion sensor's relay 1 NO). The A1 home run shows "To PoE Switch". Put on door CR-1-01: the bubble reads `L,A1,E1` and `A9`, and A9 prints on sheet L01. On a 390 px phone, E1 Black traces to Relay 1 COM and the dialog fits.

## Questions for Isaiah

1. I recommend the code A9 for this door; say if you want intercom doors in their own family, like Schneider's K intercom typicals.
2. I recommend keeping the hard-wired door release from the intercom's relay to the controller's AUX input, even though Verkada can pair them over the network, so the release does not depend on that pairing.
3. I recommend wiring the built-in reader to the controller on L1 rather than pairing it as a wireless reader, because it then works the same way as every other reader on the job.
4. Schneider put his intercom's door release on D1 (18/4); I recommend E1 (22/2), since the relay only needs two conductors.
5. I recommend the top of the intercom at 48 inches, which puts its camera lower than the 57 to 59 inches Aiphone uses, unless a school wants the camera higher.
6. I recommend showing the TD53 flush on a double-gang back box, and noting the included surface box for walls with no box.
7. I recommend using the TD63 (keypad) as a part number swap on A9 rather than a separate typical, since its terminals are the same.
