import type { PartSpec } from "./types.ts";

/**
 * Cameras, mounts and in-line parts the camera typicals use: Schneider's Axis
 * and Hanwha parts from Rock Center, 550 Madison, Columbia and Galaxy, and
 * EDC's lines (Verkada, i-PRO, Hanwha). `art` names the line art
 * (symbols/camera-art.ts lifted from Axis's PDFs, or camera-shape-set.ts
 * drawn from the published size). Sizes are inches (w x h x d, h = drop).
 */

export type CameraForm = "dome" | "miniDome" | "bullet" | "fisheye" | "multiSensor" | "dualLens" | "panoramic" | "corner" | "modular" | "ptz";

export interface Product {
  maker: string;
  model: string;
  /** Words between maker and model in a key line: "Axis, Fixed Camera, P3265-LV". */
  what: string;
  art?: string;
  size: { w: number; h: number; d: number };
  form?: CameraForm;
  exterior?: boolean;
  /** PoE class or power, from the maker's datasheet. */
  power?: string;
  role?: PartSpec["mountRole"];
}

const cam = (maker: string, model: string, what: string, art: string, w: number, h: number, form: CameraForm, power: string, exterior = false): Product => ({ maker, model, what, art, size: { w, h, d: w }, form, power, exterior });
const mnt = (maker: string, model: string, what: string, art: string, role: PartSpec["mountRole"], w: number, h: number): Product => ({ maker, model, what, art, role, size: { w, h, d: w } });

export const CAMERAS: Record<string, Product> = {
  // Axis (Schneider's typicals). Power: Axis datasheets.
  "P3265-LV": cam("Axis", "P3265-LV", "Fixed Camera", "axisP3265LV", 5.86, 4.07, "dome", "PoE Class 3"),
  "P3265-LVE": cam("Axis", "P3265-LVE", "Fixed Camera", "axisP3265LVE", 7.23, 6.14, "dome", "PoE Class 3", true),
  "P3245-LV": cam("Axis", "P3245-LV", "Fixed Camera", "axisP3245LV", 5.86, 4.06, "dome", "PoE Class 3"),
  "P3245-V": cam("Axis", "P3245-V", "Fixed Dome Network Camera", "axisP3245V", 5.86, 4.06, "dome", "PoE Class 3"),
  "P3245-LVE": cam("Axis", "P3245-LVE", "Fixed Camera", "axisP3245LVE", 7.23, 6.14, "dome", "PoE Class 3", true),
  "P3247-LVE": cam("Axis", "P3247-LVE", "Fixed Camera", "axisP3247LVE", 7.24, 6.15, "dome", "PoE Class 3", true),
  // P3267-LVE: 5 MP outdoor dome with IR, 3-8 mm, 104° to 40°, 2592 x 1944; 802.3af/at Type 1 Class 3 (6.4 W typical,
  // 12.1 W max); IP66, NEMA 4X, IK10, -40 to 50 °C; Ø 149 x 107 mm without its weathershield, the P3247-LVE's housing
  // (Axis datasheet 487409, read 2026-12-02). Fox Lane MS's paging and intercom set has the EC put one on an outside wall
  // and run CAT 6 to the nearest IDF (blind test set 9 job 01, drawings p.3 key note 6 and p.4).
  "P3267-LVE": cam("Axis", "P3267-LVE", "Fixed Camera", "axisP3247LVE", 7.24, 6.15, "dome", "PoE Class 3", true),
  "M3045-V": cam("Axis", "M3045-V", "Fixed Dome Network Camera", "axisM3045V", 3.98, 2.2, "miniDome", "PoE Class 1"),
  "M3065-V": cam("Axis", "M3065-V", "Fixed Dome Network Camera", "axisM3065V", 3.98, 2.2, "miniDome", "PoE Class 2"),
  "M3075-V": cam("Axis", "M3075-V", "Elevator Camera", "axisM3075V", 3.98, 2.2, "miniDome", "PoE Class 2"),
  // M3085-V: indoor mini dome, 1080p, 3.1 mm fixed lens, 102° wide; 802.3af/at Type 1 Class 2 (3.6 W typical, 4.2 W max),
  // IP42, IK08, 0 to 45 °C (Axis datasheet T10180059 M32.2, read 2026-12-01); Ø 101 x 56 mm (B&H listing of the Axis part).
  // Schneider's Galaxy fit-out hangs ten over the servery counters and coffee bar (blind test 7 job 01, SEC-N02 p.27-28).
  "M3085-V": cam("Axis", "M3085-V", "Fixed Dome Network Camera", "axisM3065V", 3.98, 2.2, "miniDome", "PoE Class 2"),
  // M4216-LV: varifocal 4 MP dome with IR, 3-6 mm, 100° to 45°, 2304 x 1728; 802.3af/at Type 1 Class 3 (5 W typical,
  // 9.7 W max); IP42, IK08, 0 to 45 °C; Ø 121 x 71 mm, 375 g (Axis datasheet T10170907/EN/M36.2/202609, read 2026-12-02).
  // Fox Lane HS's security plan E9.02 hangs 21 in its corridors and gym wing (blind test set 8 job 01). Drawn with the
  // M3065-V's dome art at its own size.
  "M4216-LV": cam("Axis", "M4216-LV", "Dome Camera", "axisM3065V", 4.76, 2.8, "dome", "PoE Class 3"),
  "M3068-P": cam("Axis", "M3068-P", "Fixed 360 degree Camera", "axisM3068P", 3.98, 1.92, "fisheye", "PoE Class 2"),
  "P3807-PVE": cam("Axis", "P3807-PVE", "180 degree Camera", "axisP3807PVE", 8.15, 8.59, "panoramic", "PoE Class 4", true),
  "P3827-PVE": cam("Axis", "P3827-PVE", "180 degree Camera", "axisP3827PVE", 8.13, 8.7, "panoramic", "PoE Class 4", true),
  "P3727-PLE": cam("Axis", "P3727-PLE", "Fixed Camera", "axisP3727PLE", 10.03, 3.61, "multiSensor", "PoE Class 4", true),
  "P4705-PLVE": cam("Axis", "P4705-PLVE", "Fixed Camera", "axisP4705PLVE", 8.2, 4.98, "dualLens", "PoE Class 3", true),
  // P3737-PLE: four varifocal 5 MP heads (3.2-8.1 mm, 99° to 37° a head), each moved and turned on its own: 360° on a
  // ceiling, 270° on a corner; 802.3at Type 2 Class 4 (23.3 W max with IR), IP66/IP67, IK09, 2 kg (Axis datasheet
  // T10191133 M17.2, read 2026-12-02). The datasheet's size is a drawing whose figures Plot could not read, so it draws at
  // the P3727-PLE's size and art, the four-head Axis it follows. Fox Lane HS's bid hangs seven over its cafeterias and
  // commons (blind test 8 job 01, E9.02).
  "P3737-PLE": cam("Axis", "P3737-PLE", "Panoramic Camera", "axisP3727PLE", 10.03, 3.61, "multiSensor", "PoE Class 4", true),
  "P1445-LE": cam("Axis", "P1445-LE", "Fixed Bullet Network Camera", "axisP1445LEstanding", 10.51, 5.94, "bullet", "PoE Class 3", true),
  // The Worcester district's Axis cameras (KAL-612 fixes 173): the seven its NCC bid buys by part number (8734-M7,
  // Addendum 1 p.10-11) and the P3818-PVE its DLMS bid pairs with an IR illuminator (8589-M6 p.5). Power and sizes from
  // Axis datasheets read 2026-12-08 (camera-lens.ts names each). Where a datasheet prints its size only as a drawing Plot
  // could not read, the camera draws at the size and art of the Axis model of the same housing Plot has a drawing of:
  // M3086-V as the M3085-V; P3277-LV as the P3265-LV; P3287-LVE as the P3247-LVE; P3748-PLVE as the P3727-PLE;
  // Q1808-LE as the P1445-LE; Q4809-PVE as the P3827-PVE. The P4707-PLVE is the P4705-PLVE's housing (88 x 133 x 208 mm
  // both); the P3818-PVE is Ø 195 x 170 mm.
  "M3086-V": cam("Axis", "M3086-V", "Mini Dome Camera", "axisM3065V", 3.98, 2.2, "miniDome", "PoE Class 2, 4.2 W max"),
  "P3277-LV": cam("Axis", "P3277-LV", "Dome Camera", "axisP3265LV", 5.86, 4.07, "dome", "PoE Class 3, 12.6 W max"),
  "P3287-LVE": cam("Axis", "P3287-LVE", "Outdoor Dome Camera", "axisP3247LVE", 7.24, 6.15, "dome", "PoE Class 3, 12.6 W max", true),
  "P4707-PLVE": cam("Axis", "P4707-PLVE", "Dual Lens Camera", "axisP4705PLVE", 8.2, 4.98, "dualLens", "802.3at Class 4, 17.5 W max", true),
  "P3748-PLVE": cam("Axis", "P3748-PLVE", "Panoramic Camera", "axisP3727PLE", 10.03, 3.61, "multiSensor", "802.3at Class 4, 23.6 W max", true),
  "Q1808-LE": cam("Axis", "Q1808-LE", "Bullet Camera", "axisP1445LEstanding", 10.51, 5.94, "bullet", "802.3at Class 4, 25.5 W max", true),
  "Q4809-PVE": cam("Axis", "Q4809-PVE", "Panoramic Camera", "axisP3827PVE", 8.13, 8.7, "panoramic", "802.3at Class 4, 19.1 W max", true),
  "P3818-PVE": cam("Axis", "P3818-PVE", "Panoramic Camera", "axisP3827PVE", 7.68, 6.69, "panoramic", "802.3at Class 4, 18 W max", true),
  "Q8414-LVS": cam("Axis", "Q8414-LVS", "Vandal Resistant Fixed Dome Network Camera", "axisQ8414LVS", 8.56, 8.21, "corner", "PoE Class 3"),
  // M3057-PLVE Mk II: 360 degree fisheye, H 66 x Ø 149 mm, 802.3af/at Type 1 Class 3 (8.0 W typical, 11.9 W max), IP66,
  // IK10 (Axis datasheet 470380, read 2026-11-26). Galaxy's fit-out puts one in a corridor (blind test set 6 job 02,
  // SEC-N02). Drawn with the M3068-P's art, the Axis fisheye Plot has a drawing of.
  "M3057-PLVE": cam("Axis", "M3057-PLVE", "360 degree Fisheye Camera", "axisM3068P", 5.87, 2.6, "fisheye", "PoE Class 3", true),
  // P9106-V: elevator corner camera, 92 H x 146 W x 122 D mm, 802.3af/at Type 1 Class 1 (2.8 W typical, 3.2 W max),
  // IP66, IK10, corner mount on two or three surfaces; works with PoE-over-coax converters (Axis datasheet, read
  // 2026-11-26). The MTA garage bid buys two for its elevator cabs (blind test set 6 job 01, drawings SE-000, SE-102).
  // Drawn with the Q8414-LVS's art, the Axis corner camera Plot has a drawing of.
  "P9106-V": cam("Axis", "P9106-V", "Elevator Corner Camera", "axisQ8414LVS", 5.75, 3.62, "corner", "PoE Class 1"),
  // Axis split (modular) cameras: sensor, main unit.
  "F2105-RE": cam("Axis", "F2105-RE", "Sensor Unit", "axisF2105RE", 1.17, 2.49, "modular", "from the main unit"),
  "F1035-E": cam("Axis", "F1035-E", "Fisheye Sensor Unit", "axisF1035E", 1.17, 2.36, "modular", "from the main unit"),
  "FA1105": cam("Axis", "FA1105", "Fixed Modular Sensor Network Camera", "axisFA1105", 0.79, 1.15, "modular", "from the main unit"),
  // Verkada (EDC). Power: Verkada camera power requirements page.
  CD43: cam("Verkada", "CD43", "Fixed Dome Camera", "vkCD43", 6.1, 4.29, "dome", "802.3af (802.3at with IR)"),
  // CD43-E: the CD43's outdoor sibling, Ø 6.10 in, H 4.39 in with mount plate, 4.11 in without; 802.3at with IR
  // and below 16 °F; IK10, IP66/IP67 (CD43-E datasheet p.2-3, docs.verkada.com, read 2026-11-02).
  "CD43-E": cam("Verkada", "CD43-E", "Outdoor Dome Camera", "vkCD43E", 6.1, 4.39, "dome", "802.3at (802.3af without IR)", true),
  "CD63-E": cam("Verkada", "CD63-E", "Outdoor Dome Camera", "vkCD63E", 6.1, 4.39, "dome", "802.3at", true),
  CM42: cam("Verkada", "CM42", "Mini Dome Camera", "vkCM42", 4.9, 2.8, "miniDome", "802.3af"),
  "CM42-S": cam("Verkada", "CM42-S", "Split Camera Sensor", "vkCM42Ssensor", 1.43, 1.87, "modular", "802.3af at the main unit"),
  "CF83-E": cam("Verkada", "CF83-E", "Fisheye Camera", "vkCF83E", 6.1, 3.0, "fisheye", "802.3at", true),
  "CB53-E": cam("Verkada", "CB53-E", "Bullet Camera", "vkCB53E", 11.85, 3.94, "bullet", "802.3at", true),
  "CH53-E": cam("Verkada", "CH53-E", "Multisensor Camera", "vkCH53E", 10.32, 4.61, "multiSensor", "802.3bt Type 3", true),
  "CY53-E": cam("Verkada", "CY53-E", "Dual-Sensor Camera", "vkCY53E", 9.96, 4.53, "dualLens", "802.3at", true),
  // The rest of EDC's Verkada line (Blocks panel, 2026-10-03), from each datasheet (docs.verkada.com, read 2026-10-03).
  // Each one shares its sibling's housing, so it draws with that art.
  CD53: cam("Verkada", "CD53", "Fixed Dome Camera", "vkCD43", 6.1, 4.29, "dome", "802.3af (802.3at with IR)"),
  CD63: cam("Verkada", "CD63", "Fixed Dome Camera", "vkCD63E", 6.1, 4.39, "dome", "802.3at"),
  "CB63-E": cam("Verkada", "CB63-E", "Bullet Camera", "vkCB53E", 11.85, 3.94, "bullet", "802.3at", true),
  "CH63-E": cam("Verkada", "CH63-E", "Multisensor Camera", "vkCH53E", 10.32, 4.61, "multiSensor", "802.3bt Type 3", true),
  "CY63-E": cam("Verkada", "CY63-E", "Dual-Sensor Camera", "vkCY53E", 9.96, 4.53, "dualLens", "802.3at", true),
  // ClickUp rebuilds (2026-11-03): Saint James's CH52-E, YMCA Camp Mason's CB62-E and Varisco's CD53-E (verkada.com camera pages and
  // datasheets, read 2026-11-03). CH52-E: Ø 275 x 118 mm with its mount plate, 802.3bt Type 3 with IR (27.7 W; 38.7 W in extended
  // temperature), 802.3at without. CB62-E: L 254 mm, Ø 85 mm, 802.3at with IR (14.9 W), 802.3af without. CD53-E: the CD43-E's
  // housing, Ø 155 x 111.4 mm with its mount plate, 802.3at with IR (16.8 W), 802.3af without.
  "CH52-E": cam("Verkada", "CH52-E", "Multisensor Camera", "vkCH52E", 10.82, 4.65, "multiSensor", "802.3bt Type 3 (802.3at without IR)", true),
  // CB52-E (CB52-E-F datasheet, docs.verkada.com, read 2026-11-14): L 10.00 in, Ø 3.35 in, the CB62-E's body; 802.3at with IR.
  "CB52-E": cam("Verkada", "CB52-E", "Bullet Camera", "vkCB62E", 10.0, 3.35, "bullet", "802.3at (802.3af without IR)", true),
  "CB62-E": cam("Verkada", "CB62-E", "Bullet Camera", "vkCB62E", 10.0, 3.35, "bullet", "802.3at (802.3af without IR)", true),
  // CB62-TE (CB62-TE-F datasheet, docs.verkada.com, read 2026-11-14): the CB62-E's body, L 10.00 in, Ø 3.35 in, 8-20 mm (Perth Amboy, hub job 79).
  "CB62-TE": cam("Verkada", "CB62-TE", "Telephoto Bullet Camera", "vkCB62E", 10.0, 3.35, "bullet", "802.3at (802.3af without IR)", true),
  // CD52-E (Kent Place): the older 5 MP outdoor dome, 6.1 x 4.5 in, 802.3at (CDW's CD52-E-F page, Verkada's spec, read 2026-11-03).
  "CD52-E": cam("Verkada", "CD52-E", "Outdoor Dome Camera", "vkCD63E", 6.1, 4.5, "dome", "802.3at", true),
  // CM41-E (Cape May): outdoor mini dome, Ø 121 x 72 mm, fixed 2.8 mm, 802.3af (CM41-E page, read 2026-11-03).
  "CM41-E": cam("Verkada", "CM41-E", "Outdoor Mini Dome Camera", "vkCM41E", 4.78, 2.83, "miniDome", "802.3af", true),
  "CD53-E": cam("Verkada", "CD53-E", "Outdoor Dome Camera", "vkCD43E", 6.1, 4.39, "dome", "802.3at (802.3af without IR)", true),
  // Pole, PTZ and LPR (docs/ui/build-v3/typical-gen/pole-ptz-lpr.md). Sizes and power: CP63-E datasheet p.2-3, CB63-TE datasheet p.2-3.
  // CP52-E (CP52-E-F datasheet, docs.verkada.com, read 2026-11-14): Ø 10.08 in, H 13.23 in without the pendant cap, the
  // CP63-E's housing, so its drawing; 802.3bt Type 3, 42.3 W with IR (44 W extended temperature), 802.3at 23.3 W without IR.
  "CP52-E": cam("Verkada", "CP52-E", "PTZ Camera", "vkCP63E", 10.08, 13.23, "ptz", "802.3bt Type 3 (44 W)", true),
  "CP63-E": cam("Verkada", "CP63-E", "PTZ Camera", "vkCP63E", 10.08, 13.23, "ptz", "802.3bt Type 3 (51 W)", true),
  "CB63-TE": cam("Verkada", "CB63-TE", "Telephoto Bullet Camera (LPR)", "vkCB63TE", 11.85, 3.94, "bullet", "802.3at (23 W)", true),
  // The CB63-TE with 512 GB on board, as Haledon's ALPR design (job 88) buys it: the same body.
  "CB63-512TE-HW": cam("Verkada", "CB63-512TE-HW", "Telephoto Bullet Camera (LPR), 512 GB", "vkCB63TE", 11.85, 3.94, "bullet", "802.3at (23 W)", true),
  // i-PRO (EDC).
  "WV-S22500-V3L": cam("i-PRO", "WV-S22500-V3L", "Indoor Dome Camera", "iproS22500", 5.1, 4.04, "dome", "802.3af Class 0, 11.5 W"),
  "WV-S25500-V3LN": cam("i-PRO", "WV-S25500-V3LN", "Outdoor Dome Camera", "iproS25500", 6.06, 4.13, "dome", "802.3af Class 0, 11.5 W", true),
  "WV-S35402-F2L": cam("i-PRO", "WV-S35402-F2L", "Compact Dome Camera", "iproS35402", 4.29, 2.09, "miniDome", "802.3af Class 0, 8.6 W", true),
  "WV-S15500-V3LN": cam("i-PRO", "WV-S15500-V3LN", "Outdoor Bullet Camera", "iproS15500", 15.08, 5.24, "bullet", "802.3af Class 0, 11.5 W", true),
  "WV-S4556L": cam("i-PRO", "WV-S4556L", "360 degree Fisheye Camera", "iproS4556", 6.06, 2.37, "fisheye", "802.3af Class 0, 12.5 W", true),
  "WV-S8544L": cam("i-PRO", "WV-S8544L", "Multi-Sensor Camera", "iproS8544", 11.81, 3.54, "multiSensor", "802.3at Class 4, 25.4 W", true),
  // Calvary Old Bridge (ClickUp rebuild, 2026-11-03): the F3L is the V3L's housing with a fixed 3.2 mm lens, Ø 129.5 x 102.5 mm, 802.3af Class 0, 10.6 W;
  // the S8543 is the three-head S85 multi-sensor, Ø 300 x 90 mm with its attachment plate, 802.3at Class 4, 17.3 W (i-PRO product pages, read 2026-11-03).
  "WV-S22500-F3L": cam("i-PRO", "WV-S22500-F3L", "Indoor Dome Camera", "iproS22500F", 5.1, 4.04, "dome", "802.3af Class 0, 10.6 W"),
  "WV-S8543": cam("i-PRO", "WV-S8543", "Multi-Sensor Camera", "iproS8543", 11.81, 3.54, "multiSensor", "802.3at Class 4, 17.3 W", true),
  // Calvary Old Bridge: the indoor 12MP fisheye, Ø 150 x 49.5 mm, 802.3af Class 0, 8.6 W (WV-S4176A datasheet, read 2026-11-03).
  "WV-S4176A": cam("i-PRO", "WV-S4176A", "12MP Indoor 360 degree Fisheye Camera", "iproS4176A", 5.91, 1.95, "fisheye", "802.3af Class 0, 8.6 W"),
  // Wildwood (hub job 71). The S4576L is the S4556L's outdoor housing with a 12MP sensor: Ø 154 x 60.3 mm on its attachment
  // plate, 802.3af Class 0, 12.95 W (WV-S4576L family pages, i-pro.com, read 2026-11-14), so it takes the S4556L drawing.
  "WV-S4576L": cam("i-PRO", "WV-S4576L", "12MP Outdoor 360 degree Fisheye Camera", "iproS4556", 6.06, 2.37, "fisheye", "802.3af Class 0, 12.95 W", true),
  // The S25500-F3L is the S25500-V3LN's housing with a fixed 3.2 mm lens: Ø 154 x 105 mm, 802.3af Class 0, 10.6 W (WV-S25500-F3L data sheet R8, 2026-02).
  "WV-S25500-F3L": cam("i-PRO", "WV-S25500-F3L", "Outdoor Dome Camera", "iproS25500", 6.06, 4.13, "dome", "802.3af Class 0, 10.6 W", true),
  // Covenant House (hub job 70), from i-PRO's data sheets (read 2026-11-14). The S4576LA is the S4576L with the AI engine:
  // Ø 154 x 60.3 mm, 802.3af Class 0, 12.95 W (WV-S4576LA Letter R9). The S8563L is the three-head 6MP S85 multi-sensor in the
  // S8544L's housing: Ø 300 x 90 mm, 802.3at Class 4, 25.4 W (WV-S8563L US R8). The S85702-F3L is the two-head 4K multi-directional
  // camera: 150 W x 105 H mm on its plate, 802.3at Class 4, 18.9 W (WV-S85702-F3L1 US R9; F3L white, F3L1 black). No drawing of its
  // own is published here, so it takes the S25500 dome drawing, which is near its size.
  "WV-S4576LA": cam("i-PRO", "WV-S4576LA", "12MP Outdoor 360 degree Fisheye Camera with AI", "iproS4556", 6.06, 2.37, "fisheye", "802.3af Class 0, 12.95 W", true),
  "WV-S8563L": cam("i-PRO", "WV-S8563L", "3 x 6MP Multi-Sensor Camera", "iproS8544", 11.81, 3.54, "multiSensor", "802.3at Class 4, 25.4 W", true),
  "WV-S85702-F3L": cam("i-PRO", "WV-S85702-F3L", "2 x 4K Multi-Directional Camera", "iproS25500", 5.91, 4.13, "dualLens", "802.3at Class 4, 18.9 W", true),
  // A camera the owner furnishes, model not known (Schweid & Sons, hub job 101: EDC cables and terminates, the owner hangs his
  // own cameras). Drawn as a plain fixed dome at the Axis P3245-V's size, the most common small dome; nothing is bought for it.
  // A fisheye or a bullet with no maker yet (Arbor Terrace, hub job 165 gap 2: Eagle Eye's fisheyes and bullet typed on
  // the generic C printed as an interior mini-dome). Drawn at the Axis M3068-P's and P1445-LE's size; nothing is named.
  FISHEYE: cam("", "", "Fisheye Camera", "axisM3068P", 3.98, 1.92, "fisheye", "PoE, per the camera picked"),
  BULLET: cam("", "", "Bullet Camera", "axisP1445LEstanding", 10.51, 5.94, "bullet", "PoE, per the camera picked", true),
  OFE: cam("", "OFE", "Camera, Owner Furnished, Model by Owner", "axisP3245V", 5.86, 4.06, "dome", "PoE, per the owner's camera"),
  // The 2026 i-PRO 4K line (North Plainfield DPW, hub job 102). S25700-V2LN: Ø154 x 105 mm, 802.3af Class 0, 11.5 W (WV-S25700-V2LN
  // Letter R9, 2026-03): the S25500-V3LN's housing. S15700-V2LN: Ø133 x 383 mm, 802.3af Class 2, 3.8 W (as a reseller's copy of the
  // data sheet gives it; the X15700-V2L in the same body says 802.3at Class 4, 14 W, so check the PoE budget against the data
  // sheet). S15701-Z3L: Ø168 x 403 mm with its sunshade in, 802.3at Class 4, 24.8 W (i-pro.com product page, read 2026-11-14); no
  // drawing of its own here, so it takes the S15500 bullet drawing. S8574L: four 4K heads, Ø300 x 90 mm, 802.3at Class 4, 25.4 W.
  "WV-S25700-V2LN": cam("i-PRO", "WV-S25700-V2LN", "4K Outdoor Dome Camera", "iproS25500", 6.06, 4.13, "dome", "802.3af Class 0, 11.5 W", true),
  "WV-S15700-V2LN": cam("i-PRO", "WV-S15700-V2LN", "4K Outdoor Bullet Camera", "iproS15500", 15.08, 5.24, "bullet", "802.3af Class 2, 3.8 W", true),
  "WV-S15701-Z3L": cam("i-PRO", "WV-S15701-Z3L", "4K Outdoor Bullet Camera, 30x Zoom", "iproS15500", 15.87, 6.61, "bullet", "802.3at Class 4, 24.8 W", true),
  "WV-S8574L": cam("i-PRO", "WV-S8574L", "4 x 4K Multi-Sensor Camera", "iproS8544", 11.81, 3.54, "multiSensor", "802.3at Class 4, 25.4 W", true),
  // i-PRO's U line (OneKey Omega, hub job 85; i-PRO datasheets read 2026-11-14): U31401-F2L Ø104 x 51 mm, 802.3af
  // Class 2 5.3 W; U2540LA Ø109 x 62 mm, 802.3af; U85402-V2L 250 x 150 x 105 mm, 802.3at; U65301-Z1 Ø165 x 139 mm,
  // 802.3af/at or 12 VDC; S1536LA Ø133 x 383 mm. Drawn with the nearest i-PRO art of the same shape.
  "WV-U31401-F2L": cam("i-PRO", "WV-U31401-F2L", "4MP Indoor Compact Dome Camera", "iproS35402", 4.09, 2.0, "miniDome", "802.3af Class 2, 5.3 W"),
  "WV-U2540LA": cam("i-PRO", "WV-U2540LA", "4MP Outdoor Dome Camera", "iproS35402", 4.29, 2.44, "miniDome", "802.3af", true),
  "WV-U85402-V2L": cam("i-PRO", "WV-U85402-V2L", "2 x 4MP Multi-Directional Camera", "iproS25500", 5.91, 4.13, "dualLens", "802.3at", true),
  "WV-U65301-Z1": cam("i-PRO", "WV-U65301-Z1", "2MP 10x PTZ Camera", "vkCP63E", 6.5, 5.47, "ptz", "802.3at (802.3af or 12 VDC)", true),
  "WV-S1536LA": cam("i-PRO", "WV-S1536LA", "3MP Outdoor Bullet Camera with AI", "iproS15500", 15.09, 5.25, "bullet", "PoE or 12 VDC, 8.5 W", true),
  // OneKey Highland (hub job 133 gap 1). U22750-F3L: 4K indoor dome, 3.2 mm, 802.3af Class 0; i-PRO lists it with the
  // U22350-F3L (Ø109 x 62 mm), so it is drawn at that size. S66700-Z3: 4K 30x PTZ, 4.5-135 mm, Ø167 x 205 mm, 802.3bt
  // Class 6, 37.8 W (WV-S66700-Z3 Letter R12, 2025-09). X15302-Z1L: 2MP LPR bullet, 4.7-47 mm, Ø168 x 403 mm, 802.3at
  // Class 4 24.8 W or 12 VDC 15.6 W (WV-X15302-Z1L data sheet); it takes the S15500 bullet drawing.
  "WV-U22750-F3L": cam("i-PRO", "WV-U22750-F3L", "4K Indoor Dome Camera", "iproS35402", 4.29, 2.44, "miniDome", "802.3af Class 0"),
  "WV-S66700-Z3": cam("i-PRO", "WV-S66700-Z3", "4K 30x PTZ Camera", "vkCP63E", 6.57, 8.07, "ptz", "802.3bt Class 6, 37.8 W", true),
  // KAL-606 gap 159-1, from i-PRO's data sheets (read 2026-11-15). S2236LA: 2MP indoor dome, 2.9-9 mm, Ø129.5 x 102.5 mm,
  // 802.3af Class 0, 8.7 W (WV-S2236LA Letter R11), the S22500's body. S2536LNA: 2MP outdoor dome, Ø154 x 105 mm, 802.3af
  // Class 0, 9.1 W, the S25500's body. S4556LA: the S4556L with the AI engine, Ø154 x 60.3 mm, 802.3af Class 0, 12.5 W.
  // X66700-Z3S: the salt-resistant 4K 30x PTZ, Ø167 x 205 mm, 802.3bt Class 6, 37.8 W, the S66700-Z3's body.
  "WV-S2236LA": cam("i-PRO", "WV-S2236LA", "2MP Indoor Dome Camera", "iproS22500", 5.1, 4.04, "dome", "802.3af Class 0, 8.7 W"),
  "WV-S2536LNA": cam("i-PRO", "WV-S2536LNA", "2MP Outdoor Dome Camera", "iproS25500", 6.06, 4.13, "dome", "802.3af Class 0, 9.1 W", true),
  // KAL-612 fixes 136 (set 8 job 03): S2552L, 5MP vandal resistant outdoor dome, Ø154 x 103 mm on its attachment plate,
  // 802.3af Class 0, 12.5 W (WV-S2552L US data sheet R3, 2024-07-12), the S25500's body.
  "WV-S2552L": cam("i-PRO", "WV-S2552L", "5MP Vandal Resistant Outdoor Dome Camera", "iproS25500", 6.06, 4.06, "dome", "802.3af Class 0, 12.5 W", true),
  "WV-S4556LA": cam("i-PRO", "WV-S4556LA", "5MP Outdoor 360 degree Fisheye Camera with AI", "iproS4556", 6.06, 2.37, "fisheye", "802.3af Class 0, 12.5 W", true),
  "WV-X66700-Z3S": cam("i-PRO", "WV-X66700-Z3S", "4K 30x PTZ Camera, Salt Resistant", "vkCP63E", 6.57, 8.07, "ptz", "802.3bt Class 6, 37.8 W", true),
  "WV-X15302-Z1L": cam("i-PRO", "WV-X15302-Z1L", "2MP 10x License Plate Bullet Camera", "iproS15500", 15.87, 6.61, "bullet", "802.3at Class 4, 24.8 W (or 12 VDC)", true),
  // Drinq Linq (blind test 2, job 04 gap 3): the U line EDC's i-PRO calculator buys, from i-PRO's own data sheets (read
  // 2026-11-23). U2140LA: 4MP indoor dome, 3.2 mm, 100 deg (16:9), Ø109 x 62 mm, 802.3af Class 2, 5.3 W (WV-U2140LA US
  // spec, Nov 2022). U25501-F3L: 5MP outdoor IR dome, 3.2 mm, 96 deg, Ø109 x 62 mm, IP66 IK10, 802.3af Class 0, 9.6 W
  // (WV-U25501-F3L Letter R2, 2025-12). U15501-V3L: 5MP outdoor IR bullet, 3.2-10.2 mm, 102 to 28 deg, 112.5 x 112.5 x
  // 298.5 mm, IP66 IK10, 802.3af Class 0, 9.6 W (WV-U15501-V3L A4, Oct 2025). Drawn with the nearest i-PRO art.
  "WV-U2140LA": cam("i-PRO", "WV-U2140LA", "4MP Indoor Dome Camera", "iproS35402", 4.29, 2.44, "miniDome", "802.3af Class 2, 5.3 W"),
  "WV-U25501-F3L": cam("i-PRO", "WV-U25501-F3L", "5MP Outdoor IR Dome Camera", "iproS35402", 4.29, 2.44, "miniDome", "802.3af Class 0, 9.6 W", true),
  "WV-U15501-V3L": cam("i-PRO", "WV-U15501-V3L", "5MP Outdoor IR Bullet Camera, 3.2x Zoom", "iproS15500", 11.75, 4.43, "bullet", "802.3af Class 0, 9.6 W", true),
  "WV-S85702-F3L1": cam("i-PRO", "WV-S85702-F3L1", "2 x 4K Multi-Directional Camera, black", "iproS25500", 5.91, 4.13, "dualLens", "802.3at Class 4, 18.9 W", true),
  // KAL-670, Del Campo Foods (blind test 03): the S32402-F2L is the S35402-F2L's body made for indoors: 109 W x 53 H mm,
  // 2.4 mm fixed lens, 802.3af Class 0, 8.6 W, built-in microphone, IK10, 0 to +40 C (WV-S32402-F2L i-PRO US data sheet
  // R4, 2024-07-22). EDC's i-PRO calculator (2025-06-23) sells it as "4MP INDOOR VANDAL DOME" on a WV-QJB502A-W.
  "WV-S32402-F2L": cam("i-PRO", "WV-S32402-F2L", "4MP Indoor Compact Dome Camera", "iproS35402", 4.29, 2.09, "miniDome", "802.3af Class 0, 8.6 W"),
  // Hanwha.
  "XND-C6083RV": cam("Hanwha", "XND-C6083RV", "Indoor Dome Camera", "hwXNDC6083RV", 6.3, 4.65, "dome", "802.3af Class 3, 12.95 W"),
  "PNM-9080VQ": cam("Hanwha", "PNM-9080VQ", "Multi-Sensor Fixed Dome Network Camera", "hwPNM9080VQ", 12.4, 4.6, "multiSensor", "PoE+ (802.3at)", true),
  // Luxfer (hub job 47), hanwhavision.com product pages (read 2026-11-14). No drawing of their own here, so each takes the
  // nearest Hanwha (or, for the fisheye, i-PRO) drawing: QNV-C8083R ø140 x 110.2 mm, 802.3af Class 3, 12.95 W; XNF-8010RV
  // ø146 x 65.8 mm, Class 3, 12.95 W; PNM-7082RVD 215 x 135 x 93.2 mm, 802.3at Class 4, 17 W; PNM-C16083RVQ ø250 x 114.2 mm,
  // 802.3at Class 4, 25.5 W (802.3bt for IR at full power).
  "QNV-C8083R": cam("Hanwha", "QNV-C8083R", "5MP Outdoor Dome Camera", "hwXNDC6083RV", 5.51, 4.34, "dome", "802.3af Class 3, 12.95 W", true),
  "XNF-8010RV": cam("Hanwha", "XNF-8010RV", "6MP Outdoor Fisheye Camera", "iproS4556", 5.75, 2.59, "fisheye", "802.3af Class 3, 12.95 W", true),
  "PNM-7082RVD": cam("Hanwha", "PNM-7082RVD", "2 x 2MP Multi-Directional Camera", "hwPNM7000VD", 8.46, 3.67, "dualLens", "802.3at Class 4, 17 W", true),
  "PNM-C16083RVQ": cam("Hanwha", "PNM-C16083RVQ", "4 x 5MP Multi-Sensor Camera", "hwPNM9080VQ", 9.84, 4.5, "multiSensor", "802.3at Class 4, 25.5 W", true),
  // Lake Parsippany FD (hub job 80), hanwhavision.com product pages (read 2026-11-14): QNV-C8011R ø110 x 77 mm, 802.3af Class 3,
  // 8.5 W; QNV-6082R1 ø137 x 106.1 mm, Class 3, 7.7 W; QNF-C9010 indoor fisheye ø99 x 52 mm, Class 3, 7.3 W. Nearest drawings.
  "QNV-C8011R": cam("Hanwha", "QNV-C8011R", "5MP Outdoor Mini Dome Camera", "hwXNDC6083RV", 4.33, 3.03, "miniDome", "802.3af Class 3, 8.5 W", true),
  "QNV-C9011R": cam("Hanwha", "QNV-C9011R", "4K Outdoor Mini Dome Camera", "hwXNDC6083RV", 4.33, 3.03, "miniDome", "802.3af Class 3, 8.5 W", true),
  "QNV-6082R1": cam("Hanwha", "QNV-6082R1", "2MP Outdoor Dome Camera", "hwXNDC6083RV", 5.39, 4.18, "dome", "802.3af Class 3, 7.7 W", true),
  "QNF-C9010": cam("Hanwha", "QNF-C9010", "Indoor Fisheye Camera", "iproS4176A", 3.9, 2.05, "fisheye", "802.3af Class 3, 7.3 W"),
  "PNM-7000VD": cam("Hanwha", "PNM-7000VD", "Multi-Directional Fixed Dome Network Camera", "hwPNM7000VD", 6.3, 3.2, "dualLens", "PoE (802.3af)"),
  // Avigilon (KAL-612 blind test 7, fixes 111): the models the St. Joseph Public Schools bid names for camera types CM1 to
  // CM9 (spec unit prices 6 to 8). Sizes and power from Avigilon's datasheets (read 2026-12-01): H6A dome Ø182 x 132 mm
  // surface, 802.3af Class 3 or 802.3at (25 W with IR, 18 W without); H5A dual head 218 x 118 x 82 mm direct surface,
  // 802.3af Class 3, 13 W; H5A multisensor 304 x 114 mm surface, 802.3at, 25.5 W (camera only: it takes an adapter and a
  // dome cover); H5A fisheye Ø145.5 x 62 mm, 802.3af Class 3, 11 W. Drawn with the nearest drawings Plot has.
  "4.0C-H6A-D1": cam("Avigilon", "4.0C-H6A-D1", "4MP Indoor Dome Camera", "hwXNDC6083RV", 7.17, 5.2, "dome", "802.3at Class 4, 18 W"),
  "6.0C-H6A-DO1-IR": cam("Avigilon", "6.0C-H6A-DO1-IR", "6MP Outdoor IR Dome Camera", "hwXNDC6083RV", 7.17, 5.2, "dome", "802.3at Class 4, 25 W", true),
  "6.0C-H5DH-DO1-IR": cam("Avigilon", "6.0C-H5DH-DO1-IR", "2 x 3MP Dual Head Camera", "hwPNM7000VD", 8.58, 3.23, "dualLens", "802.3af Class 3, 13 W", true),
  "10.0C-H5DH-DO1-IR": cam("Avigilon", "10.0C-H5DH-DO1-IR", "2 x 5MP Dual Head Camera", "hwPNM7000VD", 8.58, 3.23, "dualLens", "802.3af Class 3, 13 W", true),
  "9.0C-H5A-3MH": cam("Avigilon", "9.0C-H5A-3MH", "3 x 3MP Multisensor Camera", "iproS8544", 11.97, 4.49, "multiSensor", "802.3at, 25.5 W", true),
  "15.0C-H5A-3MH": cam("Avigilon", "15.0C-H5A-3MH", "3 x 5MP Multisensor Camera", "iproS8544", 11.97, 4.49, "multiSensor", "802.3at, 25.5 W", true),
  "12C-H5A-4MH": cam("Avigilon", "12C-H5A-4MH", "4 x 3MP Multisensor Camera", "iproS8544", 11.97, 4.49, "multiSensor", "802.3at, 25.5 W", true),
  "20C-H5A-4MH": cam("Avigilon", "20C-H5A-4MH", "4 x 5MP Multisensor Camera", "iproS8544", 11.97, 4.49, "multiSensor", "802.3at, 25.5 W", true),
  "8.0C-H5A-FE-DO1": cam("Avigilon", "8.0C-H5A-FE-DO1", "8MP Outdoor Fisheye Camera", "iproS4176A", 5.73, 2.44, "fisheye", "802.3af Class 3, 11 W", true),
  // Pelco Optera 270 (Pelco spec sheet C4015, rev. 8-07-18): four 3 MP imagers (2048 x 1536 each) behind 2.7 mm lenses, one
  // stitched 270° by 73° view; 802.3at Class 4, 17 W, 23 W with the heater; IK10; E models IP66, NEMA 4X, -40 to 50 °C.
  // 1EI is the environmental in-ceiling model (1.5 kg), 1EP the environmental pendant (1.7 kg). The sheet's size drawing
  // has no labels Plot could read, so both draw at the Hanwha PNM-9080VQ's size and art, the nearest four-imager dome Plot
  // has a drawing of. The DEP Waterfowl bid buys one 1EI and three 1EP for its building corners (blind test 8 job 04, spec
  // 16852 2.03 and 2.04).
  "IMM12027-1EI": cam("Pelco", "IMM12027-1EI", "Optera 270 In-Ceiling Camera", "hwPNM9080VQ", 12.4, 4.6, "panoramic", "802.3at Class 4, 23 W with heater", true),
  "IMM12027-1EP": cam("Pelco", "IMM12027-1EP", "Optera 270 Pendant Camera", "hwPNM9080VQ", 12.4, 4.6, "panoramic", "802.3at Class 4, 23 W with heater", true),
};

/**
 * IR illuminators (KAL-612 fixes 173): a camera detail draws and wires one where it would draw a camera, but it is not a
 * camera. The DLMS bid pairs each P3818-PVE with a "PoE IR-LED Illuminator" (8589-M6 p.1, p.3, p.5); the district buys
 * Axis, and AXIS T90D20 PoE IR-LED (01211-001) is Axis's PoE IR-LED illuminator: 850 nm, 10° lens with 35°, 60° and 80°
 * lenses in the box (144 m at 10°, 36 m at 80°), 802.3at Class 4, 20 W at full light, IP66, IK09, -50 to 50 °C,
 * 100 x 135 x 66 mm, 950 g (Axis datasheet T10116709 M3.3 and axis.com T90D20 page, read 2026-12-08).
 */
export const ILLUMINATORS: Record<string, Product> = {
  T90D20: { maker: "Axis", model: "T90D20", what: "PoE IR-LED Illuminator", art: "axisT90D20", size: { w: 5.31, h: 3.94, d: 2.6 }, power: "802.3at Class 4, 20 W max", exterior: true },
};

export const MOUNTS: Record<string, Product> = {
  TP3202: mnt("Axis", "TP3202", "Recessed Mount Kit", "axisTP3202", "recessed", 9.93, 5.93),
  TP3201: mnt("Axis", "TP3201", "Recessed Mount Kit", "axisTP3201", "recessed", 8.54, 5.43),
  "TQ3201-E": mnt("Axis", "TQ3201-E", "Recessed Mount Kit", "axisTQ3201E", "recessed", 9.53, 6.68),
  T94B05L: mnt("Axis", "T94B05L", "Recessed Mounting Hardware", "axisT94B05L", "recessed", 5.35, 5.33),
  T94M02L: mnt("Axis", "T94M02L", "Recessed Mounting Hardware", "axisT94M02L", "recessed", 9.29, 6.34),
  TM3201: mnt("Axis", "TM3201", "Recessed Mounting Hardware", "axisTM3201", "box", 5.11, 5.84),
  "TQ3101-E": mnt("Axis", "TQ3101-E", "Pendant Kit", "axisTQ3101E", "pendant", 12.87, 4.48),
  "TP3103-E": mnt("Axis", "TP3103-E", "Pendant Kit", "axisTP3103E", "pendant", 9.41, 3.12),
  T94T01D: mnt("Axis", "T94T01D", "Pendant Kit", "axisT94T01D", "pendant", 7.19, 3.72),
  T94B02D: mnt("Axis", "T94B02D", "Pendant Kit", "axisT94B02D", "pendant", 4.0, 1.86),
  T94N01D: mnt("Axis", "T94N01D", "Pendant Kit", "axisT94N01D", "pendant", 9.6, 1.96),
  T94V02D: mnt("Axis", "T94V02D", "Pendant Kit", "axisT94V02D", "pendant", 9.43, 5.41),
  T94K01D: mnt("Axis", "T94K01D", "Pendant Kit", "axisT94K01D", "pendant", 5.9, 2.4),
  T91E61: mnt("Axis", "T91E61", "Wall Mounting Hardware", "axisT91E61", "arm", 6.35, 4.72),
  T91H61: mnt("Axis", "T91H61", "Wall Mounting Hardware", "axisT91H61", "arm", 15.93, 8.48),
  T91D61: mnt("Axis", "T91D61", "Wall Mount", "axisT91D61", "arm", 6.3, 4.7),
  "TQ5001-E": mnt("Axis", "TQ5001-E", "Wall Mount Kit", "axisTQ5001E", "arm", 9, 6.5),
  T91A64: mnt("Axis", "T91A64", "Corner Kit", "axisT91A64", "bracket", 7.24, 7.48),
  // TP3108-E: the pendant kit for the P374x panoramic cameras, on a 1.5 in NPS bracket (T91H61) on a pole, parapet or
  // outer corner (axis.com TP3108-E page, 03233-001, read 2026-12-08); the NCC bid buys two with its two P3748-PLVE, as
  // "TP31018-E" (8734-M7 Addendum 1 p.11). No size is printed: drawn as the T94N01D, the P37 pendant kit.
  "TP3108-E": mnt("Axis", "TP3108-E", "Pendant Kit", "axisT94N01D", "pendant", 9.6, 1.96),
  T91B57: mnt("Axis", "T91B57", "Pole Mount", "axisT91B57", "bracket", 2.64, 8.44),
  T91B50: mnt("Axis", "T91B50", "Telescopic Ceiling Mount", "axisT91B50", "pipe", 6.15, 45.3),
  T94B02M: mnt("Axis", "T94B02M", "J-Box Adapter Plate", "axisT94B02M", "box", 4.3, 0.4),
  T94B01P: mnt("Axis", "T94B01P", "Conduit Back Box", "axisT94B01P", "box", 4.55, 1.34),
  T94S01P: mnt("Axis", "T94S01P", "Conduit Back Box", "axisT94S01P", "box", 6.18, 2.13),
  "TQ1601-E": mnt("Axis", "TQ1601-E", "Conduit Back Box", "axisTQ1601E", "box", 6.27, 1.97),
  // Parts with no picture in the views (lenses, brackets that come with the camera).
  "SLA-2M6000D": { maker: "Hanwha", model: "SLA-2M6000D", what: "Camera Lenses", role: "lens", size: { w: 1, h: 1, d: 1 } },
  F8212: { maker: "Axis", model: "F8212", what: "Mounting Bracket", role: "lens", size: { w: 1, h: 1, d: 1 } },
  F8235: { maker: "Axis", model: "F8235", what: "Fisheye Accessory", role: "lens", size: { w: 1, h: 1, d: 1 } },
  "FA-BRACKET": { maker: "Axis", model: "", what: "Mounting Bracket (included with Camera)", role: "lens", size: { w: 1, h: 1, d: 1 } },
  // Verkada.
  "ACC-MNT-REC-2": mnt("Verkada", "ACC-MNT-REC-2", "Recessed Ceiling Mount", "vkRec", "recessed", 8.3, 3.69),
  "ACC-MNT-PEND-1": mnt("Verkada", "ACC-MNT-PEND-1", "Pendant Cap Mount", "vkPend", "pendant", 6.1, 1.43),
  // ACC-MNT-8, "Pendant Cap Mounting Adapter Kit": the pendant cap Verkada sold before ACC-MNT-PEND-1, Ø 155 x 35 mm, 3/4 in female
  // and 1.5 in male NPT (Verkada's ACC-MNT-8 sheet, securityinformed.com copy, read 2026-11-10). Kent Place's order buys 26.
  "ACC-MNT-8": mnt("Verkada", "ACC-MNT-8", "Pendant Cap Mount", "vkMnt8", "pendant", 6.1, 1.4),
  "ACC-MNT-UPEND-1": mnt("Verkada", "ACC-MNT-UPEND-1", "Umbrella Pendant Cap Mount", "vkUPend", "pendant", 6.77, 2.65),
  "ACC-MNT-ARM-1": mnt("Verkada", "ACC-MNT-ARM-1", "Arm Mount", "vkArm", "arm", 9.3, 5.0),
  "ACC-MNT-CORNER-1": mnt("Verkada", "ACC-MNT-CORNER-1", "Corner Mount", "vkCorner", "bracket", 7.9, 7.5),
  // CY53-E on an arm: its own two-camera pendant cap (accessories catalog p.23; ACC-MNT-PEND-1 fits domes and fisheyes, p.16).
  "ACC-MNT-YPEND-1": mnt("Verkada", "ACC-MNT-YPEND-1", "Two-Camera Multisensor Pendant Cap Mount", "vkYPend", "pendant", 10.0, 2.6),
  "ACC-MNT-POLE-1": mnt("Verkada", "ACC-MNT-POLE-1", "Pole Mount", "vkPole", "bracket", 3.1, 7.7),
  // Bullet camera pole mount: straps for 1.9 to 3.2 in and 3.3 to 6.0 in poles, or threads onto 3/4 in conduit (install guide V1.1,
  // 2026-06-05). Its size is not published: drawn at the pole mount's.
  "ACC-CAM-MNT-CBPOLE-1": mnt("Verkada", "ACC-CAM-MNT-CBPOLE-1", "Bullet Camera Pole Mount", "vkPole", "bracket", 3.1, 7.7),
  "ACC-MNT-HREC-1": mnt("Verkada", "ACC-MNT-HREC-1", "Four-Camera Multisensor Recessed Ceiling Mount", "vkHRec", "recessed", 12.8, 4.4),
  // HPEND-1: Ø 262 x 53 mm (accessories catalog p.24).
  "ACC-MNT-HPEND-1": mnt("Verkada", "ACC-MNT-HPEND-1", "Four-Camera Multisensor Pendant Cap Mount", "vkHPend", "pendant", 10.3, 2.08),
  // CY53-E on a wall: its own junction box, 254 x 142 x 66 mm, camera face 1.8 in off the wall (accessories catalog p.22).
  "ACC-MNT-YJBOX-1": mnt("Verkada", "ACC-MNT-YJBOX-1", "Two-Camera Multisensor Junction Box Mount", "vkYJBox", "box", 10.0, 2.6),
  // CP63-E: the pendant cap ships with the camera (datasheet p.3); the large arm and pole mount are its listed accessories (p.6).
  "CP63-CAP": mnt("Verkada", "", "Pendant Cap (included with Camera)", "vkCP63Cap", "pendant", 6.0, 2.75),
  "ACC-MNT-XLARM-1": mnt("Verkada", "ACC-MNT-XLARM-1", "Large Arm Mount", "vkXLArm", "arm", 8.5, 7.2),
  "ACC-MNT-SJBOX-1": mnt("Verkada", "ACC-MNT-SJBOX-1", "Square Junction Box Mount", "vkSJBox", "box", 5.04, 1.57),
  "ACC-MNT-CJBOX-1": mnt("Verkada", "ACC-MNT-CJBOX-1", "Circle Junction Box Mount", "vkCJBox", "box", 6.1, 1.76),
  // Mini dome (CM42) mounts and the rest of Verkada's A&E mount drawings (extract-verkada-ae-mounts.py).
  "ACC-MNT-MREC-1": mnt("Verkada", "ACC-MNT-MREC-1", "Mini Recessed Ceiling Mount", "vkMRec", "recessed", 5.88, 4.77),
  "ACC-MNT-MPEND-1": mnt("Verkada", "ACC-MNT-MPEND-1", "Mini Pendant Cap Mount", "vkMPend", "pendant", 4.92, 1.34),
  "ACC-MNT-MJBOX-1": mnt("Verkada", "ACC-MNT-MJBOX-1", "Mini Junction Box Mount", "vkMJBox", "box", 5.04, 0.31),
  "ACC-MNT-LBRAC-1": mnt("Verkada", "ACC-MNT-LBRAC-1", "L-Bracket Mount", "vkLBrac", "bracket", 7.5, 5.04),
  "ACC-MNT-ANGLE-1": mnt("Verkada", "ACC-MNT-ANGLE-1", "Angle Mount", "vkAngle", "box", 6.14, 3.2),
  "ACC-MNT-CLIP-1": mnt("Verkada", "ACC-MNT-CLIP-1", "Ceiling Tile Clip", "vkClip", "recessed", 4.06, 0.52),
  // i-PRO.
  // The PTZ's 4-screw wall bracket (WV-U65301-Z1 datasheet's accessory list); drawn with the QWL500's art, no published size read.
  "WV-QWL506-W": mnt("i-PRO", "WV-QWL506-W", "4-Screw Wall Mount Bracket", "iproWallQWL", "arm", 8, 2.8),
  "WV-QWL500-W": mnt("i-PRO", "WV-QWL500-W", "Wall Mount Bracket", "iproWallQWL", "arm", 8, 2.8),
  // The S85 multi-sensor on a wall or corner: its 4-screw shroud bracket on the QWL501 wall bracket, and on a corner the QCN500 under both
  // (QCN500 operating instructions, method A: WV-QWL501 with its mount bracket; i-PRO's calculator buys all three per camera).
  "WV-QWL501-W": mnt("i-PRO", "WV-QWL501-W", "Wall Mount Bracket", "iproWallQWL501", "arm", 8, 2.8),
  "WV-QSR503-W": mnt("i-PRO", "WV-QSR503-W", "Shroud Mount Bracket", "iproShroudQSR503", "pendant", 11.81, 2),
  // OneKey Highland (hub job 133) and job 85: i-PRO's 4-screw mount bracket adapters, drawn with the QSR503's art (no size read).
  "WV-QSR506-W": mnt("i-PRO", "WV-QSR506-W", "4-Screw Mount Bracket", "iproShroudQSR503", "pendant", 11.81, 2),
  "WV-QSR501-W": mnt("i-PRO", "WV-QSR501-W", "4-Screw Mount Bracket", "iproShroudQSR503", "pendant", 11.81, 2),
  // The U85402-V2L on a pendant (blind test 2, job 04 gap 4; WV-U85402-V2L data sheet's accessory list): its shroud
  // bracket and the pendant bracket the drop pipe hangs from, drawn with the QSR503's art (no size read).
  "WV-QSR507F1-W": mnt("i-PRO", "WV-QSR507F1-W", "Shroud Bracket for Dual-Sensor Camera, ANSI Female Thread", "iproShroudQSR503", "pendant", 11.81, 2),
  "WV-QCL101-W": mnt("i-PRO", "WV-QCL101-W", "Pendant Mount Bracket", "iproShroudQSR503", "pendant", 11.81, 2),
  // The S85 multi-sensor's mount bracket with a 1-1/2 in. ANSI female thread, for a drop pipe from the QCL101-W (i-PRO's
  // WV-S8544L page lists both, read 2026-12-01); drawn with the QSR503's art, no size read.
  "WV-QSR503F1-W": mnt("i-PRO", "WV-QSR503F1-W", "Mount Bracket, ANSI Female Thread", "iproShroudQSR503", "pendant", 11.81, 2),
  "WV-QCN500-W": mnt("i-PRO", "WV-QCN500-W", "Corner Mount Bracket", "iproCornerQCN", "bracket", 3, 7),
  "WV-QPL500-W": mnt("i-PRO", "WV-QPL500-W", "Pole Mount Bracket", "iproPoleQPL", "bracket", 2.6, 8),
  "WV-QEM500-W": mnt("i-PRO", "WV-QEM500-W", "Embedded Mount Bracket", "iproEmbedQEM", "recessed", 8, 3.8),
  "WV-QJB500-W": mnt("i-PRO", "WV-QJB500-W", "Junction Box Adapter", "iproJbQJB", "box", 6, 1.4),
  // The S32 and S35 compact domes' base bracket: ø127 x 56.5 mm, 3/4 in NPSM conduit thread, ceiling or wall, onto a
  // two-gang or junction box (WV-QJB502A installation guide PGQP3711XA, 2023). Del Campo's calculator buys one per S32402.
  "WV-QJB502A-W": mnt("i-PRO", "WV-QJB502A-W", "Base Bracket", "iproBaseQJB502A", "box", 5, 2.22),
  // The S25 outdoor domes' base bracket under a ceiling, a truss or a wall face, for a cable that comes in by conduit or
  // has no room behind the surface (WV-QJB501 operating instructions PGQX2590ZAC1, control no. C0501; i-PRO's "New
  // Camera Brackets series" Ver. 2.00 lists it in the ceiling line-up). EDC's Del Campo calculator (2025-06-23) buys
  // seven, "BASE MOUNT BRACKET FOR OUTDOOR DOME", for its warehouse WV-S25500-V3LN domes. No size drawing read.
  "WV-QJB501-W": mnt("i-PRO", "WV-QJB501-W", "Base Bracket", "iproBaseQJB501", "box", 6.06, 1.4),
  // i-PRO's US mounts on EDC's calculators (Wildwood, hub job 71). PWM485W is the PS485W pendant shroud on the PWM40W wall
  // bracket, for the S25 domes; PACA4W is a corner adapter under the PWM40W or WV-QWL501-W (PWM485 and PACA4 installation
  // guides, i-pro.com, read 2026-11-14). Their sizes are not published in text, so each draws at its i-PRO equivalent's size.
  "PWM485W": mnt("i-PRO", "PWM485W", "Wall Mount and Pendant Shroud Kit", "iproShroudQSR503", "pendant", 8, 2.8),
  "PWM40W": mnt("i-PRO", "PWM40W", "Wall Mount Bracket", "iproWallQWL501", "arm", 8, 2.8),
  "PACA4W": mnt("i-PRO", "PACA4W", "Corner Mount Adapter", "iproCornerQCN", "bracket", 3, 7),
  // Hanwha.
  "SBP-329HM": mnt("Hanwha", "SBP-329HM", "Outdoor Mounting Cap", "hwCapSBP329HM", "pendant", 8.6, 2.4),
  "SBP-300HM6": mnt("Hanwha", "SBP-300HM6", "Pendant Kit", "hwPendSBP300HM6", "pendant", 5, 4),
  "SBP-300WM": mnt("Hanwha", "SBP-300WM", "Wall Mounting Hardware", "hwWallSBP300WM", "arm", 13, 3.6),
  "SBP-300WM1": mnt("Hanwha", "SBP-300WM1", "Wall Mounting Hardware", "hwWallSBP300WM", "arm", 13, 3.6),
  "SBP-300KM": mnt("Hanwha", "SBP-300KM", "Corner Mounting Hardware", "hwCornerSBP300KM", "bracket", 3.4, 9),
  "SBP-167HMW": mnt("Hanwha", "SBP-167HMW", "Hanging Mount", "hwHangSBP167HMW", "pendant", 5.6, 3.6),
  // Pelco's Optera mounts (spec sheet C4015): IMMBB0-EP, the environmental pendant back box; WMVE-SR, the environmental pendant wall mount; IMM-CM, the outer corner mount
  // under it; IMM-DF5, the kit that seats the camera in a DF5 ceiling enclosure. No sizes are printed, so each draws at its
  // Hanwha counterpart's size and art.
  // IMMBB0-EP: the environmental pendant back box, the 1EP's own housing top; the sheet sells it alone too.
  "IMMBB0-EP": mnt("Pelco", "IMMBB0-EP", "Pendant Back Box (included with Camera)", "hwCapSBP329HM", "pendant", 8.6, 2.4),
  "WMVE-SR": mnt("Pelco", "WMVE-SR", "Environmental Pendant Wall Mount", "hwWallSBP300WM", "arm", 13, 3.6),
  "IMM-CM": mnt("Pelco", "IMM-CM", "Corner Mount", "hwCornerSBP300KM", "bracket", 3.4, 9),
  "IMM-DF5": mnt("Pelco", "IMM-DF5", "In-Ceiling DF5 Mount Kit", "axisTP3201", "recessed", 8.54, 5.43),
  // Avigilon wall mounts, as each camera's datasheet names them (read 2026-12-01), drawn with i-PRO's arm and shroud art (no
  // drawing read): the H5A dual head hangs on CM-MT-WALL1 by its H5DH-MT-NPTA1 pendant adapter; the H5A multisensor on
  // WLMT-1001 by its H5AMH-AD-PEND1 pendant adapter, which takes a dome cover of its own.
  "CM-MT-WALL1": mnt("Avigilon", "CM-MT-WALL1", "Pendant Wall Mount", "iproWallQWL501", "arm", 8, 2.8),
  "H5DH-MT-NPTA1": mnt("Avigilon", "H5DH-MT-NPTA1", "Pendant NPT Adapter", "iproShroudQSR503", "pendant", 8.58, 2),
  "WLMT-1001": mnt("Avigilon", "WLMT-1001", "Wall Mount Arm", "iproWallQWL501", "arm", 8, 2.8),
  "H5AMH-AD-PEND1": mnt("Avigilon", "H5AMH-AD-PEND1", "Outdoor Pendant Adapter", "iproShroudQSR503", "pendant", 11.97, 2),
};
