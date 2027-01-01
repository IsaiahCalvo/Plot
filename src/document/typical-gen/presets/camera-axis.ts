import type { TypicalSpec } from "../types.ts";
import { CAMERA_N1 } from "./camera-n1.ts";
import { RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { COL_N2, COL_O1 } from "./camera-columbia.ts";
import { swapDevices } from "./camera-swap.ts";
import { EDC_R27 } from "./camera-library.ts";
import { AXIS_DISTRICT_CAMERAS } from "./camera-axis-district.ts";

/**
 * Axis cameras in Plot's library (KAL-612 blind test set 6, fixes 91): the models Schneider's NYC shop drawings use,
 * each on the closest Schneider detail with only the devices swapped, as the EDC library lines are
 * (camera-library.ts). Galaxy's fit-out buys the P3245-LV on the ceiling and on a pendant and one M3057-PLVE (job 02,
 * SEC-N01/N02); its office floors the P3245-LV and P3247-LVE (job 03, camera schedule p32-36); 550 Madison the M3045-V,
 * P3245-LVE and P1445-LE (job 04, camera schedule p65); the MTA garage bid the P9106-V in its elevator cabs (job 01,
 * SE-000). Mounts are the ones each camera's Axis datasheet names (docs/reference/products/axis.md).
 */

// N50: AXIS P3245-LV datasheet (ds_p3245lv_t10130286_en_2111): the bracket in the box takes the ceiling or a junction box;
// the recessed mount for the dome is AXIS TP3201. Schneider's Galaxy core and shell N1 keys a TP3202 for the same camera;
// the maker's own sheet wins (rule-evidence-audit.md, owner's call).
export const AXIS_N50 = swapDevices(CAMERA_N1, "N50", "Axis P3245-LV Fixed Dome – Recessed or Surface Ceiling", { CAM: "P3245-LV", MK: "TP3201" });

/**
 * N51: the P3245-LV hung below an open ceiling, as Galaxy's studios hang theirs from the light grid (job 02, SEC-N01
 * notes 2 and 3; 26 pendant cameras). AXIS T94K01D is the pendant kit the P3245-LV datasheet names; AXIS T91B50, the
 * telescopic ceiling mount T94K01D lists, sets the pipe from 1 m to 2 m (39 in to 79 in) and is made for "ceilings with
 * lighting or ventilation pipes, so cameras can hang beneath" them (axis.com T91B50 page, read 2026-11-26). Built on R27,
 * Schneider's pendant section with Plot's camera cable (A1, C-yy-zz, junction box, patch cord), with the Axis parts back.
 */
const PIPE = "Extension Pipe, 1.5\" NPS, only where the camera hangs more than 2 m (79\") below the mount";
const N51_BASE = swapDevices(EDC_R27, "N51", "Axis P3245-LV Fixed Dome – Pendant, Open Ceiling", { CAM: "P3245-LV", MK1: "T91B50", MK3: "T94K01D" }, { MK2: PIPE });
const N51_PIPE = ["1.5\" Threaded Pipe", "Telescopic pipe, 1 m to 2 m", "(39\" to 79\"), set on site"];
export const AXIS_N51: TypicalSpec = {
  ...N51_BASE,
  context: N51_BASE.context.kind === "ceiling" ? { ...N51_BASE.context, views: N51_BASE.context.views?.map((view) => ({ ...view, conduit: N51_PIPE })) } : N51_BASE.context,
  sceneCopy: (N51_BASE.sceneCopy ?? []).map((copy) => (copy.text && 90 in copy.text ? { ...copy, text: { ...copy.text, 90: N51_PIPE[1]!, 91: N51_PIPE[2]! } } : copy)),
};

// Outdoor domes on a wall, in Rock Center's Q2 (P3265-LVE) with its Ditek surge protector, as N9 hangs i-PRO's.
export const AXIS_N52 = swapDevices(RC_Q2, "N52", "Axis P3245-LVE Outdoor Dome – Exterior Wall", { CAM: "P3245-LVE" });
export const AXIS_N53 = swapDevices(RC_Q2, "N53", "Axis P3247-LVE Outdoor Dome – Exterior Wall", { CAM: "P3247-LVE" });
// N47: the P3267-LVE on an outside wall, in the same Q2 detail as N53 (KAL-612 fixes 145). Fox Lane MS's paging and
// intercom set puts one on an outside wall, 10 ft above grade, on CAT 6 to the nearest IDF (blind test set 9 job 01,
// drawings p.3 key note 6 and p.4). Its bracket takes a wall or a junction box (Axis datasheet 487409).
export const AXIS_N47 = swapDevices(RC_Q2, "N47", "Axis P3267-LVE Outdoor Dome – Exterior Wall", { CAM: "P3267-LVE" });
// The small M3045-V dome on the ceiling, in Columbia's N2, as N7 hangs Verkada's mini dome.
export const AXIS_N54 = swapDevices(COL_N2, "N54", "Axis M3045-V Mini Dome – Surface Ceiling", { CAM: "M3045-V" });
// N55: the M3085-V wide view mini dome on the ceiling, in Columbia's N2, as N54 hangs the M3045-V. Schneider's Galaxy
// camera schedule hangs it on the ceiling, Indoor, on the same detail as its P3245-LV domes (blind test 7 job 01, SEC-N02
// p.27-28: ten over the servery counters and coffee bar). Its bracket comes in the box (Axis datasheet T10180059).
export const AXIS_N55 = swapDevices(COL_N2, "N55", "Axis M3085-V Wide View Dome – Surface Ceiling", { CAM: "M3085-V" });
// N46: the M4216-LV varifocal dome on the ceiling, in Columbia's N2, as N55 hangs the M3085-V. Fox Lane HS's security plan
// (blind test set 8 job 01, E9.02) hangs 21 in its corridors and gym wing. Its datasheet (T10170907) lists the T94C01M
// J-box plate and the TM3207 and T94C01L recessed mounts as options; the base screws to the ceiling or a box.
export const AXIS_N46 = swapDevices(COL_N2, "N46", "Axis M4216-LV Varifocal Dome – Surface Ceiling", { CAM: "M4216-LV" });
// P20: the M3057-PLVE fisheye on the ceiling, in Rock Center's R1, as P1 hangs Verkada's fisheye. Its bracket comes in
// the box (Axis datasheet 470380).
export const AXIS_P20 = swapDevices(RC_R1, "P20", "Axis M3057-PLVE 360 Fisheye – Surface Ceiling", { CAM: "M3057-PLVE" });
// Q20: the P1445-LE bullet on a wall, in Rock Center's Q2, as Q5 hangs Verkada's bullet.
export const AXIS_Q20 = swapDevices(RC_Q2, "Q20", "Axis P1445-LE Bullet – Exterior Wall", { CAM: "P1445-LE" });

/**
 * O5: the P9106-V in an elevator cab's corner, on PoE over the travel cable's coax, in Columbia's O1 (an Axis elevator
 * camera with a media converter at each end of the coax). NVT Phybridge's NV-ECLK-PLS-XKIT is one EC-Base in the machine
 * room, one EC-Link+ in the cab and a 55 V 60 W supply; the EC-Link+ gives the camera up to 30 W PoE+ over RG59, RG6 or
 * RG11 up to 4,000 ft (NV-ECLK-PLS spec sheet). The MTA garage estimate buys "NVT Phybridge / NV-ECLK-PLS-XKIT 1-Port EC
 * Extender Kit" for its two elevator cameras (job 01, estimate item 2 lines 1 to 6), and the P9106-V datasheet lists Axis
 * PoE-over-coax converters for it. The kit is keyed once, on the machine room end.
 */
export const AXIS_O5 = swapDevices(COL_O1, "O5", "Axis P9106-V Elevator Corner Camera – PoE over Coax", { CAM: "P9106-V" }, {
  S1: "NVT Phybridge, EC Extender Kit (EC-Base, EC-Link+, 55 V supply), NV-ECLK-PLS-XKIT",
  S2: "EC-Link+ Adapter (in the kit)",
});

/**
 * R50 and R51: the Axis multi-head cameras on a ceiling (KAL-612 fixes 130; blind test 8 job 01: Fox Lane HS's security
 * plan E9.02 hangs seven P3737-PLE four-lens cameras over its cafeterias and commons and four P4705-PLVE two-lens cameras
 * at corridor corners, and Plot offered only single-lens Axis Typicals). Both sit on Rock Center's R1, Schneider's
 * P4705-PLVE on a ceiling: each datasheet's mounting bracket takes a ceiling junction box (T10191133, T10178523). The lens
 * figures (camera-lens.ts) draw one cone a head.
 */
export const AXIS_R50 = swapDevices(RC_R1, "R50", "Axis P3737-PLE Four-Lens – Surface Ceiling", { CAM: "P3737-PLE" });
export const AXIS_R51 = swapDevices(RC_R1, "R51", "Axis P4705-PLVE Two-Lens – Surface Ceiling", { CAM: "P4705-PLVE" });

/** The Axis camera Typicals in Plot's library. */
export const AXIS_CAMERAS: readonly TypicalSpec[] = [AXIS_N50, AXIS_N51, AXIS_N52, AXIS_N53, AXIS_N47, AXIS_N54, AXIS_N55, AXIS_N46, AXIS_P20, AXIS_Q20, AXIS_O5, AXIS_R50, AXIS_R51, ...AXIS_DISTRICT_CAMERAS];
