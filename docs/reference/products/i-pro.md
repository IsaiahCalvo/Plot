# i-PRO (formerly Panasonic security)

EDC is an i-PRO Sakura Elite Partner. i-PRO cameras are standard IP cameras. They record to an NVR or VMS (i-PRO WJ-NX recorders, or Milestone, which EDC also sells). Each camera needs one Cat6 drop. Most also take 12 VDC and have a small alarm I/O block, so a camera can drive a strobe or take a door contact.

Researched 2026-09-30 from i-PRO US product pages. i-PRO sells hundreds of SKUs; these are one current model per form factor, picked from the 2025 global lineup. Which exact models EDC stocks is not published.

## How to read an i-PRO model number (from the lineup sheet)

`WV-S22500-V3L`: S = Standard series (X = AI "eXtraordinary", U = Utility). First digit = type (1 box/bullet, 2 dome, 3 compact dome, 4 fisheye, 6 PTZ, 8 multi-sensor). Second digit = environment (1 indoor, 2 indoor vandal, 4 outdoor, 5 outdoor vandal, 7 outdoor rugged). Third digit = resolution (3 = 2 MP, 5 = 5 MP, 6 = 6 MP, 7 = 4K). After the dash: F fixed or V varifocal lens, then zoom. Suffix L = IR, N = Clear Sight coating, G = smoked dome, 1 = black.

## Products

| Model | What it is | Size | Mounting and brackets | Power | Rating |
|---|---|---|---|---|---|
| WV-S22500-V3L | Indoor vandal dome, 5 MP, 3.1× varifocal, IR | Ø 129.5 mm × 102.5 mm H (5.1 × 4.0 in) | Ceiling or wall. Brackets: WV-QWL500-W wall, WV-QPL500-W pole, WV-QJB500-W junction box adapter, WV-QEM100-W embedded (recessed), WV-QCN500-W corner, WV-QCL100/101-W ceiling pendant, WV-Q105A | PoE 802.3af, 11.5 W, Class 0. Or 12 VDC 1.0 A | IK10. UL 62368-1. Plenum (UL 2043) not listed |
| WV-S25500-V3LN | Outdoor vandal dome, 5 MP, 3.1×, IR | Ø 154 mm × 105 mm H (6-1/16 × 4-1/8 in) | Ceiling or wall. Adds WV-QWL506-W wall, WV-QJB501/504-W junction box adapters, WV-QEM500-W embedded, PPRM35AW parapet | PoE 802.3af, 11.5 W, Class 0. Or 12 VDC 1.0 A | IP66, IK10 |
| WV-S15500-V3LN | Outdoor bullet, 5 MP, 3.1×, IR | Ø 133 × 133 H × 383 D mm (5.25 × 5.25 × 15.3 in) | Wall or ceiling (built-in base). Brackets: WV-QPL500-W pole, WV-QCN500-W corner, WV-Q105A | PoE 802.3af, 11.5 W, Class 0. Or 12 VDC 1.0 A | IP66, NEMA 4X, IK10 |
| WV-S35402-F2L | Outdoor compact dome, 4 MP, fixed 2.4 mm, IR | 109 W × 53 H × 119 D mm | Ceiling or wall. Single-gang box adapter **WV-QAT502-W**. Junction box adapter WV-QJB502A-W | PoE 802.3af only, 8.6 W, Class 0 | IP66, NEMA 4X, IK10 |
| WV-S4556L | Outdoor fisheye 360°, IR | Ø 154 × 60.3 mm H with attachment plate; Ø 164 × 96.3 mm with base bracket | Ceiling or wall. WV-QJB500/504-W junction box, WV-QCL102-W, WV-QLR100-W | PoE 802.3af, 12.5 W, Class 0. Or 12 VDC 1.03 A | IP66, NEMA 4X, IK10 |
| WV-S8544L | Outdoor multi-sensor, 4 × 6 MP, IR | Ø 300 × 90 mm H with attachment plate | Wall, ceiling, pendant, pole, parapet. WV-QJB503-W junction box, WV-QSR503-W pendant family | PoE+ 802.3at, 25.4 W, Class 4 | IP66/IP67, NEMA 4X, IK10 |
| WV-X66300-Z3S | Outdoor AI PTZ, 2 MP, 30×, salt resistant | Ø 167 × 205 mm H | Wall WV-QWL501S-W, ceiling WV-QCL501S-W, pole, corner, parapet | PoE++ Class 6, 37.8 W (PoE+ Class 4 17.3 W reduced mode) | IP66, NEMA 4X, IK10 |

Not all current i-PRO domes take a single-gang box directly. The compact dome lists a gang box adapter. For the others, i-PRO lists a "junction box adapter" (WV-QJB5xx-W) without naming the box size on the product page.

## Terminals

The spec pages print the external I/O like this (WV-S25500-V3LN wording):

- `ALARM IN 1` (alarm input 1 / black & white input / auto time adjustment input)
- `ALARM IN 2` (alarm input 2 / `ALARM OUT`)
- `ALARM IN 3` (alarm input 3 / `AUX OUT`)
- Audio in: Ø3.5 mm stereo mini jack (mic or line). Audio out: Ø3.5 mm mini jack, mono.
- Network: RJ45 (PoE in).
- 12 VDC: a separate power terminal block ships on the camera (accessory list in the WV-S22500-V3L install guide).

The bullet (WV-S15500-V3LN) prints just `ALARM IN 1`, `ALARM IN 2`, `ALARM IN 3`. The compact dome (WV-S35402-F2L) has no I/O and no audio out.

The ground pin label on the I/O block, and wire gauge for it, are **not published** on the product pages. The only install guide found online (WV-S22500-V3L) is the Japanese edition. The English guide sits on the i-PRO documentation database behind the product page.

End-of-line resistors: not used. The alarm inputs are plain dry contact inputs.

Mounting height: **not published** by i-PRO.

## Cable

i-PRO names only the connectors. The cable choices below are common practice, not i-PRO's words.

- Cat6 to a PoE switch port. PoE++ switch or injector for the PTZ.
- Optional 18/2 to the 12 VDC block when not on PoE.
- Optional small multi-conductor (e.g. 22/4) to the I/O block for alarm in/out.

Sources: [WV-S22500-V3L](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s22500-v3l), [WV-S25500-V3LN](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s25500-v3ln), [WV-S15500-V3LN](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s15500-v3ln), [WV-S35402-F2L](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s35402-f2l), [WV-S4556L](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s4556l), [WV-S8544L](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-s8544l), [WV-X66300-Z3S](https://i-pro.com/products_and_solutions/en/surveillance/products/wv-x66300-z3s), [Camera lineup (global)](https://i-pro.com/products_and_solutions/en/media/documentation_file/camera-lineup-global), [WV-S22500-V3L install guide, Japanese](https://partner.connect.panasonic.com/sites/default/files/CS/PCO/Product%20Documents/Basic%20Docs/PGQP3468-SC_WV-S22500-V3L.pdf).
