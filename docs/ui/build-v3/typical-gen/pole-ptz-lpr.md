# Pole, PTZ and LPR camera typicals (N12, N13, Q3, S1, S2)

Built 2026-10-02. The ClickUp survey ranks outdoor pole, PTZ and license-plate cameras as EDC's number 3 gap (`docs/reference/edc-project-gaps.md`). These are EDC library camera typicals, in `EDC_CAMERAS` with the others.

| Code | Title | How it is built |
|---|---|---|
| N12 | Verkada Outdoor Dome – Pole, Outdoor CAT6 | Generated from Columbia O2's inputs: CD63-E, pendant cap, arm, pole mount; data outlet, Ditek surge protector and ground in a NEMA 4X weatherproof box; home run A7 |
| N13 | Verkada Outdoor Dome – Pole, Fiber | N12 on a long run: fiber N1 (LC into the SFP) to an Altronix NetWaySP4BTWPX outdoor PoE switch on the PMK2 pole kit (Isaiah, 2026-10-02; it has its own power supply, 120VAC by the electrician). The NetWay is its own outdoor box: no NEMA pole box round it; the surge protector and ground sit inside it (2026-10-02) |
| Q3 | Verkada License Plate Camera – Pole | CB63-TE on the pole mount at 9'-0"; A7, surge and ground as N12; Verkada's LPR aiming rules as notes |
| S1 | Verkada PTZ – Pole | Columbia O2 (SEC-O02, page 68) with only the devices swapped: CP63-E on its own pendant cap, ACC-MNT-XLARM-1 large arm, ACC-MNT-POLE-1 |
| S2 | Verkada PTZ – Wall Arm | Rock Center P3 (SE-011, page 97) with only the devices swapped: CP63-E, its pendant cap, the large arm |

Code: `src/document/typical-gen/presets/camera-pole-ptz-lpr.ts` (`swapDevices` moved to `presets/camera-swap.ts`). Tests: `test/pole-ptz-lpr.test.ts`; the circuit test (`test/circuit/builtin-circuits.test.ts`) runs all five. Review: `review/lib-*-plot.png`, listed in `review/manifest.json` from `scripts/typical-gen/review-pole-ptz-lpr.mjs`; S1 and S2 stand beside the Schneider page they copy.

**Changed after the EDC library audit (2026-10-02, `audit/edc-library-fixes.md`):** S1 and S2 draw the PTZ stack joined at Verkada's sizes (pole mount and XLARM traced from Verkada's accessories catalog, pp.13 and 15), with a PoE note. N12, N13 and Q3 draw the NEMA 4X pole box with its bubble, Columbia O2's pole break and bubbles on the keyed wiring parts. N13's F1 shows both conductors. Q3 dimensions its 9'-0" height.

## The Schneider check

All four Schneider sets were searched for pole, PTZ and LPR details (PyMuPDF text search of every page). Only **Columbia Site O, page 68, Camera Type O2 "Exterior Fixed Dome Pole Camera"** is a pole detail. No set has a PTZ or LPR detail; the PTZ appears only as a legend symbol ("PTZ Dome Camera") on Galaxy and 550 Madison. So:

- S1 is O2 one-to-one, with only the devices swapped. Verkada's PTZ stack (pendant cap, large arm, pole mount) is the same three pieces as O2's (pendant kit, wall mount, back box).
- N6 (from earlier) is already O2 with a CD63-E dome and stays the one-to-one copy. N12 and N13 are generated, because the lifted O2 prints "A1" and cannot carry the outdoor code A7 or a fiber chain.
- Q3 has no Schneider page; it uses N12's construction.

## New parts and data

- `CAMERAS`: CP63-E (PTZ, Ø 10.08 in, 13.23 in tall without its cap, 802.3bt Type 3) and CB63-TE (telephoto bullet, L 11.85 in, Ø 3.94 in, 802.3at).
- `MOUNTS`: the CP63-E pendant cap (included with the camera, 2.75 in) and ACC-MNT-XLARM-1.
- Art (`camera-shape-set.ts`): drawn from Verkada's published sizes; Verkada publishes no vector drawing for these. A new `ptz()` shape.
- Lens data (`camera-lens.ts`, rows in `docs/spec/v2/view-cones.md`): CP63-E 64° to 2°, 3840 px; CB63-TE 48° to 13°, 3840 px.
- Cable code A7: CAT6, outdoor and direct burial (`cable-types.ts`, `docs/spec/v2/cable-codes.md`).
- Generator: a power supply can feed a chain part over a two-conductor cable (`Side.feeds`), sits in the pole box (`Side.within`) and is drawn right of a media converter; an LC fiber plug; a bullet with no arm fixes straight to a pole mount in the pole view.

## Circuit roles

| Part | Terminal | Role |
|---|---|---|
| Camera (CD63-E, CB63-TE, CP63-E) | PoE | data |
| Data outlet | In, Out | data |
| Surge protector (Ditek DTK-MRJPOE) | OUT, IN | data |
| Surge protector | GND | ground |
| Media converter | SFP, PoE Out | data |
| Media converter | DC+, DC- | power+, power- |
| Power supply | 120VAC | mains (cord, by others) |
| Power supply | +V, -V | source+, source- |

All five pass the circuit checker with no exceptions: the converter is fed, nothing shorts, no conductor floats.

## Sources (Verkada, fetched 2026-10-02 to the session scratchpad, not the repo)

- **ACC-MNT-POLE-1 install guide** (`docs.verkada.com/docs/verkada-acc-mnt-pole-1-install-guide.pdf`): p.2 small straps for poles 1.9–4.2 in, large straps 3.3–7.0 in; p.3 hole patterns (1 CD/CF and Verkada mounts, 2 CB series, 5 ACC-MNT-XLARM-1); p.4 small pole under 3.2 in; p.5 large pole over 3.2 in.
- **ACC-MNT-XLARM-1 install guide** (`verkada-acc-mnt-xlarm-1-install-guide.pdf`): p.3 cable through the wall or a 3/4 in NPT conduit fitting at the base; p.4 fixes to hole pattern 1 of the pole or corner mount; p.5 the pendant cap screws onto its 1.5 in NPT thread.
- **CP63-E datasheet** (`video-security-cp63-e-datasheet.pdf`): p.2 field of view 64° to 2°, 4K (3840 x 2160), 802.3bt Type 3, 48 W with IR, 51 W extended temperature; p.3 Ø 10.08 in, 15.98 in with pendant cap, 13.23 in without, pendant cap included, IP66, IK10; p.6 accessories ACC-MNT-CORNER-1, ACC-MNT-POLE-1, ACC-MNT-XLARM-1, ACC-POE-90W-NA injector.
- **CP52-E install guide** V1.8 (`Verkada_CP52-E_PTZ_Install_Guide.pdf`), the PTZ guide Verkada publishes (the CP63-E guide was refused, HTTP 403): p.3 mount 8 to 10 ft above the ground on an arm, PoE++ (802.3bt) injector; p.5 to p.8 pendant cap on the arm, cable through the cap's rubber plug with 1 to 4 in of slack; p.9 grounding to NEC (NFPA 70).
- **CB63-TE datasheet** (`video-security-cb63-te-datasheet.pdf`): p.1 LPR at up to 80 mph over three lanes, mount plate and junction box adapter included; p.2 15–50 mm, 48° to 13°, 802.3at, 23 W with IR; p.3 L 11.85 in, Ø 3.94 in, IP66/67, IK10.
- **User guide for LPR** (`license-plate-recognition-guide.pdf`): p.2 bullet and remote cameras are the only LPR models, telephoto for long range; p.5 context camera, external IR; p.9 telephoto plates within 115 ft (35 m), up to 164 ft; upright, not rotated; under 30° to the plate, 45° in parking lots, 15° on highways; avoid facing east or west along the horizon; p.11 region of interest and context camera; p.12 aim at rear plates at intersections.
- **Configure License Plate Recognition** help page (`help.verkada.com/verkada-cameras/analytics/vehicle-analytics/configure-license-plate-recognition`): CB53-E/TE and CB63-E/TE: keep the camera 8 to 10 ft above the ground; avoid overhangs that reflect the IR; up to three lanes at 80 mph.
- **Use Verkada Cameras over Fiber** help page: runs over 328 ft (100 m) use fiber to a media converter with PoE out, or a PoE injector when it has none.
- **Camera Mount Matrix** help page: ACC-MNT-XLARM-1 is for the PTZ series and fits the pole mount; the pole mount takes dome, bullet, mini, fisheye and two-camera multisensor.
- **Camera Power Requirements** help page: CP63-E 48 W, 34 W without IR, 51 W extended; CB63-TE 23 W.
- Grounding and surge: Verkada publishes no rule for pole cameras (the help center's own answer says so; it lists a surge protector as "recommended" only on solar poles). The surge protector, its 14 AWG ground and 25 ohm limit are Columbia O2's.

## Questions for Isaiah

1. Is a PTZ code of S right (S1 pole, S2 wall arm)? I recommend S, since Schneider's camera families stop at R and no EDC typical family uses S.
2. Should N6, the one-to-one copy of Columbia's pole, keep "A1" now that outdoor CAT6 is A7? I recommend keeping N6 as the exact copy and using N12 for real pole jobs.
3. Where does the pole ground go: a ground rod at the pole base, or the pole itself bonded to the building ground? I recommend "To Pole Ground (by others)" as drawn, with the electrician bonding the pole.
4. Which media converter and power supply does EDC put in the pole box? I recommend naming them once you pick a stock part, and keeping "by others" until then.
5. Fiber code: multimode N1 or single mode N2 by default? I recommend N1, and switching to N2 on runs over about 1,800 ft.
6. The PTZ needs 802.3bt power: does EDC use a 90 W PoE switch port or Verkada's ACC-POE-90W-NA injector? I recommend saying so in a note on S1 and S2.
7. Should a pole box also get a surge protector at the building end, as Columbia's callout says? I recommend yes for copper runs, drawn as a second box only when you want it.
8. Is the LPR camera at 9'-0" on the pole right for EDC's gates and lots? I recommend 9'-0", inside Verkada's 8 to 10 ft, and a dimension on the view later.
9. Should the PTZ pendant cap carry a part number? I recommend leaving it as "included with Camera", since Verkada sells none.
