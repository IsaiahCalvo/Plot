/**
 * Lens facts for the cameras in `camera-catalog.ts`, vendor-neutral, for view
 * cones (docs/spec/v2/view-cones.md). Keyed the way a camera typical part
 * names its product (`productId`, "Maker Model"), so a Verkada camera and an
 * i-PRO one with the same optics draw the same cone.
 *
 * Numbers are the makers' published horizontal angle of view and maximum
 * horizontal resolution; each row's source is in view-cones.md. Verkada
 * publishes two angles, before and after lens distortion correction (LDC);
 * Plot keeps the lens angle (before LDC), the number every other maker
 * prints. A model with no published figure is left out, never guessed.
 */

/**
 * - `single`: one lens, one cone.
 * - `heads`: `sensors` separate heads, one cone each, at `hfovDeg` per head.
 * - `panorama`: one stitched image across `hfovDeg` (180 or 360), `hPixels` wide.
 * - `fisheye`: a full circle; `hPixels` is the image circle's diameter, `hfovDeg` the lens angle (180 to 194).
 */
export type LensLayout = "single" | "heads" | "panorama" | "fisheye";

export interface CameraLens {
  /** Horizontal angle of view in degrees: one value for a fixed lens, [wide, tele] for a varifocal one. */
  readonly hfovDeg: number | readonly [number, number];
  /** Horizontal pixels: per head, the stitched width for a panorama, the image circle for a fisheye. */
  readonly hPixels: number;
  readonly layout: LensLayout;
  /** Heads on a multi-sensor camera. One when absent. */
  readonly sensors?: number;
}

const fixed = (hfovDeg: number, hPixels: number): CameraLens => ({ hfovDeg, hPixels, layout: "single" });
const zoom = (wide: number, tele: number, hPixels: number): CameraLens => ({ hfovDeg: [wide, tele], hPixels, layout: "single" });
const heads = (sensors: number, hfovDeg: CameraLens["hfovDeg"], hPixels: number): CameraLens => ({ hfovDeg, hPixels, layout: "heads", sensors });
const panorama = (hfovDeg: number, hPixels: number, sensors = 1): CameraLens => ({ hfovDeg, hPixels, layout: "panorama", sensors });
const fisheye = (hfovDeg: number, circlePx: number): CameraLens => ({ hfovDeg, hPixels: circlePx, layout: "fisheye" });

export const CAMERA_LENSES: Readonly<Record<string, CameraLens>> = {
  // Axis: axis.com product pages (technical specifications).
  "Axis P3265-LV": zoom(100, 36, 1920),
  "Axis P3265-LVE": zoom(100, 36, 1920),
  "Axis P3245-LV": zoom(100, 36, 1920),
  "Axis P3245-V": zoom(100, 36, 1920),
  "Axis P3245-LVE": zoom(100, 36, 1920),
  "Axis P3247-LVE": zoom(104, 40, 2592),
  // P3267-LVE: 3-8 mm varifocal, 104° to 40° across, 2592 px (Axis datasheet 487409, read 2026-12-02).
  "Axis P3267-LVE": zoom(104, 40, 2592),
  "Axis M3045-V": fixed(106, 1920),
  "Axis M3065-V": fixed(102, 1920),
  "Axis M3075-V": fixed(102, 1920),
  // M3085-V: 3.1 mm, 102° by 55°, 1920 x 1080 (Axis datasheet T10180059 M32.2, read 2026-12-01).
  "Axis M3085-V": fixed(102, 1920),
  // M4216-LV: 3-6 mm varifocal, 100° to 45° across, 2304 px (Axis datasheet T10170907 M36.2, read 2026-12-02).
  "Axis M4216-LV": zoom(100, 45, 2304),
  "Axis M3068-P": fisheye(185, 2880),
  "Axis P3807-PVE": panorama(180, 4320, 4),
  "Axis P3827-PVE": panorama(180, 3712, 4),
  // P3727-PLE: four varifocal 2 MP heads (3-6 mm, 96° to 49° each), each turned on its own: four views, not one stitched
  // 360° picture (Axis datasheet T10165527 M29.2, read 2026-12-08). Drawn as one 360° disc, a corner camera aimed with
  // --outward still showed a full circle over the roof (KAL-612 blind test 11 job 04, gap 7).
  "Axis P3727-PLE": heads(4, [96, 49], 1920),
  // P4705-PLVE: two varifocal 2 MP heads (3.3-8.1 mm, 107° to 39° each), each panned, tilted and turned on its own, not
  // one stitched view (Axis datasheet T10178523 M25.2, read 2026-12-02).
  "Axis P4705-PLVE": heads(2, [107, 39], 1920),
  // P3737-PLE: four varifocal 5 MP heads, 99° to 37° each at 2592 px (Axis datasheet T10191133 M17.2, read 2026-12-02).
  "Axis P3737-PLE": heads(4, [99, 37], 2592),
  "Axis P1445-LE": zoom(110, 38, 1920),
  // The district's Axis cameras (KAL-612 fixes 173; Worcester NCC bid 8734-M7, Addendum 1 p.10-11, and DLMS bid 8589-M6
  // p.5), from Axis datasheets read 2026-12-08: M3086-V 2.4 mm fixed, 130°, 2688 px (T10180096 M29.2); P3277-LV and
  // P3287-LVE 3-8.5 mm, 104° to 34°, 2592 px (T10214441, T10214434); P4707-PLVE two heads 3.3-8.1 mm, 98° to 36°,
  // 2592 px each (T10178522 M21.2); P3748-PLVE four heads 3.18-7.42 mm, 103° to 41°, 3840 px each, 360° on a ceiling
  // and 270° on a corner (T10209475 M14.2); Q1808-LE 12-48 mm, 90° to 21°, 3712 px (T10193975 M17.2); Q4809-PVE four
  // sensors stitched into 180°, 10240 px (T10197090 M15.2); P3818-PVE three sensors stitched into 180°, 5120 px
  // (T10162909 M30.2).
  "Axis M3086-V": fixed(130, 2688),
  "Axis P3277-LV": zoom(104, 34, 2592),
  "Axis P3287-LVE": zoom(104, 34, 2592),
  "Axis P4707-PLVE": heads(2, [98, 36], 2592),
  "Axis P3748-PLVE": heads(4, [103, 41], 3840),
  "Axis Q1808-LE": zoom(90, 21, 3712),
  "Axis Q4809-PVE": panorama(180, 10240, 4),
  "Axis P3818-PVE": panorama(180, 5120, 3),
  "Axis Q8414-LVS": zoom(105, 49, 1280),
  // M3057-PLVE Mk II: 183 degrees, 2016 x 2016 360 degree overview; P9106-V: 130 degrees, 2016 x 1512 (Axis datasheets, read 2026-11-26).
  "Axis M3057-PLVE": fisheye(183, 2016),
  "Axis P9106-V": fixed(130, 2016),
  "Axis F2105-RE": fixed(108, 1920),
  "Axis FA1105": fixed(111, 1920),
  // Axis F1035-E: fisheye sensor unit; the image circle's size is not published. Left blank.
  // Verkada: verkada.com camera pages, lens angle before LDC.
  "Verkada CD43": fixed(101, 2688),
  // CD43-E datasheet p.2: the CD43's lens and sensor, 101° across, 2688 x 1944.
  "Verkada CD43-E": fixed(101, 2688),
  "Verkada CD63-E": zoom(109, 49, 3840),
  "Verkada CM42": fixed(95, 2592),
  "Verkada CM42-S": fixed(99, 2592),
  "Verkada CF83-E": fisheye(180, 3520),
  // Kent Place's CF81-E: 12MP on a 4056 x 3040 sensor, 175° across after dewarping (Verkada Fisheye Series data sheet, read 2026-11-14).
  "Verkada CF81-E": fisheye(175, 3040),
  "Verkada CB53-E": zoom(109, 38, 2688),
  "Verkada CH53-E": heads(4, [105, 39], 2592),
  "Verkada CY53-E": heads(2, [103, 40], 2592),
  // The rest of the Verkada line: each datasheet's Field of view, before LDC (read 2026-10-03).
  "Verkada CD53": zoom(109, 39, 2688),
  "Verkada CD63": zoom(109, 49, 3840),
  "Verkada CB63-E": zoom(110, 50, 3840),
  "Verkada CH63-E": heads(4, [112, 42], 3856),
  "Verkada CY63-E": heads(2, [115, 44], 3856),
  // Read 2026-11-03 (CH52-E page and datasheet, CB62-E datasheet, CD53-E page): lens angle before LDC.
  "Verkada CH52-E": heads(4, [89, 37], 2688),
  "Verkada CB62-E": zoom(107, 43, 3840),
  // CB62-TE-F datasheet: 8-20 mm, horizontal 42° to 17° after LDC, 4K (Perth Amboy Marina, hub job 79).
  "Verkada CB62-TE": zoom(42, 17, 3840),
  // CB52-E-F datasheet p.2 (read 2026-11-14; the CB52-E with FIPS firmware): 2.8-8 mm, horizontal 99° to 41° before LDC, 2688 x 1944.
  "Verkada CB52-E": zoom(99, 41, 2688),
  "Verkada CB52-E-F": zoom(99, 41, 2688),
  "Verkada CD53-E": zoom(109, 39, 2688),
  "Verkada CD52-E": zoom(105, 38, 2688),
  "Verkada CM41-E": fixed(97, 2688),
  // CP63-E datasheet p.2 (32x zoom, 6.5-212 mm); CB63-TE datasheet p.2 (15-50 mm telephoto, LPR).
  "Verkada CP63-E": zoom(64, 2, 3840),
  // CP52-E-F datasheet p.2 (read 2026-11-14): 28x zoom, 5.2-148.15 mm, horizontal 55° to 2°, 2688 x 1944.
  "Verkada CP52-E": zoom(55, 2, 2688),
  "Verkada CP52-E-F": zoom(55, 2, 2688),
  "Verkada CB63-TE": zoom(48, 13, 3840),
  "Verkada CB63-512TE-HW": zoom(48, 13, 3840),
  // CR63-E datasheet p.2 (read 2026-11-10): 5.9-13.3 mm, horizontal 109° to 49° before LDC, 3840 x 2160.
  "Verkada CR63-E": zoom(109, 49, 3840),
  // i-PRO: i-pro.com product pages, 16:9 mode; matches i-PRO's Visio stencil.
  "i-PRO WV-S22500-V3L": zoom(105, 33, 3072),
  "i-PRO WV-S25500-V3LN": zoom(103, 33, 3072),
  "i-PRO WV-S35402-F2L": fixed(121, 2688),
  "i-PRO WV-S15500-V3LN": zoom(106, 34, 3072),
  "i-PRO WV-S4556L": fisheye(186, 2192),
  "i-PRO WV-S8544L": heads(4, [100, 43], 2688),
  "i-PRO WV-S22500-F3L": fixed(95, 3072),
  "i-PRO WV-S4176A": fisheye(183, 2992),
  "i-PRO WV-S8543": heads(3, [100, 43], 2688),
  // Wildwood (hub job 71): the S25500-F3L is 3.2 mm fixed, 95° across in 16:9 (data sheet R8); the S4576L the S4176A's 12MP fisheye.
  "i-PRO WV-S25500-F3L": fixed(95, 3072),
  "i-PRO WV-S4576L": fisheye(183, 2992),
  // Covenant House (hub job 70): the S8563L's three 3.1 mm heads are 108° across at 3328 px; the S85702's two 3.1 mm heads 104° at 3840 px.
  "i-PRO WV-S4576LA": fisheye(183, 2992),
  // KAL-670: the S32402-F2L's 2.4 mm lens is 121° across in 16:9 and 4:3, 2688 px (data sheet R4), as the S35402-F2L.
  "i-PRO WV-S32402-F2L": fixed(121, 2688),
  // The 2026 4K line (hub job 102), 16:9: S25700-V2LN 4.3-8.6 mm 101° to 52°; S15700-V2LN 104° to 53°; S15701-Z3L 4.5-135 mm
  // 62° to 2.5°; S8574L four 3.1 mm heads at 108°, all 3840 px.
  "i-PRO WV-S25700-V2LN": zoom(101, 52, 3840),
  "i-PRO WV-S15700-V2LN": zoom(104, 53, 3840),
  "i-PRO WV-S15701-Z3L": zoom(62, 2.5, 3840),
  "i-PRO WV-S8574L": heads(4, 108, 3840),
  "i-PRO WV-S8563L": heads(3, 108, 3328),
  "i-PRO WV-S85702-F3L": heads(2, 104, 3840),
  "i-PRO WV-S85702-F3L1": heads(2, 104, 3840),
  // i-PRO datasheets (OneKey Omega, hub job 85): U31401-F2L 128° (16:9, 2688); U2540LA 100°; U85402-V2L two heads,
  // 100° to 43°; U65301-Z1 10x, 62° to 6.7° (1080p); S1536LA 117° to 37° (2048 x 1536).
  "i-PRO WV-U31401-F2L": fixed(128, 2688),
  "i-PRO WV-U2540LA": fixed(100, 2688),
  "i-PRO WV-U85402-V2L": heads(2, [100, 43], 2688),
  "i-PRO WV-U65301-Z1": zoom(62, 6.7, 1920),
  "i-PRO WV-S1536LA": zoom(117, 37, 2048),
  // Hub job 133: the U22750-F3L's angle is not published here; 105 deg is the U22350-F3L's at 3.2 mm (16:9), the same body.
  "i-PRO WV-U22750-F3L": fixed(105, 3840),
  "i-PRO WV-S66700-Z3": zoom(62, 2.5, 3840),
  // KAL-606 gap 159-1 (i-PRO data sheets, 16:9): S2236LA 114° to 36°, S2536LNA 113° to 36°, both 2.9-9 mm at 1920;
  // S4556LA the S4556L's 186° fisheye; X66700-Z3S the S66700-Z3's 30x lens.
  "i-PRO WV-S2236LA": zoom(114, 36, 1920),
  "i-PRO WV-S2536LNA": zoom(113, 36, 1920),
  // Fixes 136: S2552L 2.9-9 mm, 103° to 33° (16:9 and 4:3 alike), 3072 px across (WV-S2552L data sheet R3).
  "i-PRO WV-S2552L": zoom(103, 33, 3072),
  "i-PRO WV-S4556LA": fisheye(186, 2192),
  "i-PRO WV-X66700-Z3S": zoom(62, 2.5, 3840),
  "i-PRO WV-X15302-Z1L": zoom(62, 6.6, 1920),
  // Blind test 2, job 04: i-PRO data sheets (16:9 figures). U2140LA 100 deg at 2688 px; U25501-F3L 96 deg and the
  // U15501-V3L 102 to 28 deg, both 2560 x 1440 in 16:9.
  "i-PRO WV-U2140LA": fixed(100, 2688),
  "i-PRO WV-U25501-F3L": fixed(96, 2560),
  "i-PRO WV-U15501-V3L": zoom(102, 28, 2560),
  // Hanwha: hanwhavision.com and its datasheets.
  "Hanwha XND-C6083RV": zoom(119.5, 27.9, 1920),
  "Hanwha PNM-9080VQ": heads(4, [119.5, 27.9], 1920),
  // The PNM-7000VD takes a lens module per head; Schneider's typical fits the 6 mm SLA-2M6000D.
  "Hanwha PNM-7000VD": heads(2, 50.4, 1920),
  // Luxfer (hub job 47), read 2026-11-14 on hanwhavision.com product pages and the PNM-7082RVD datasheet.
  "Hanwha QNV-C8083R": zoom(95, 29, 2592),
  // OneKey Mt Vernon's QNV-C9011R: 3.0 mm fixed, 108° across at 3840 px (hanwhavision.com product page, read 2026-11-14).
  "Hanwha QNV-C9011R": fixed(108, 3840),
  // Lake Parsippany FD (hub job 80): QNV-C8011R 3.0 mm, 100° at 2592 px; QNV-6082R1 3.2 to 10 mm, 109° to 33° at 1920 px;
  // QNF-C9010 185° on a 3008 px circle (hanwhavision.com product pages, read 2026-11-14).
  "Hanwha QNV-C8011R": fixed(100, 2592),
  "Hanwha QNV-6082R1": zoom(109, 33, 1920),
  "Hanwha QNF-C9010": fisheye(185, 3008),
  // Its 25x PTZ, 5 to 125 mm, 57.42° to 2.71° at 3840 px, and its 4K LPR bullet, 4.5 to 10 mm, 101.4° to 45.5° (same pages).
  "Hanwha XNP-C9253R": zoom(57.42, 2.71, 3840),
  "Hanwha PNO-A9081RLP": zoom(101.4, 45.5, 3840),
  "Hanwha XNF-8010RV": fisheye(192, 2048),
  "Hanwha XNF-8010R": fisheye(192, 2048),
  "Hanwha PNM-7082RVD": heads(2, [107, 56], 1920),
  "Hanwha PNM-C16083RVQ": heads(4, [100, 53], 2592),
  // Avigilon (KAL-612 blind test 7, fixes 111; datasheets read 2026-12-01), 16:9 where both are printed. H6A dome 4.4-9.3 mm:
  // 111° to 47° at 2688 px (4MP), 109° to 47° at 3328 px (6MP). H5A dual head 3.35-7.0 mm: 91° to 43° a head, 2048 px (3MP)
  // or 2592 px (5MP). H5A multisensor 3.3-5.7 mm: 97° to 53° a head at 1920 px (3MP), 106° to 58° at 2560 px (5MP). H5A
  // fisheye 1.4 mm: 180° on a 2048 x 2048 sensor.
  "Avigilon 4.0C-H6A-D1": zoom(111, 47, 2688),
  "Avigilon 6.0C-H6A-DO1-IR": zoom(109, 47, 3328),
  "Avigilon 6.0C-H5DH-DO1-IR": heads(2, [91, 43], 2048),
  "Avigilon 10.0C-H5DH-DO1-IR": heads(2, [91, 43], 2592),
  "Avigilon 9.0C-H5A-3MH": heads(3, [97, 53], 1920),
  "Avigilon 15.0C-H5A-3MH": heads(3, [106, 58], 2560),
  "Avigilon 12C-H5A-4MH": heads(4, [97, 53], 1920),
  "Avigilon 20C-H5A-4MH": heads(4, [106, 58], 2560),
  "Avigilon 8.0C-H5A-FE-DO1": fisheye(180, 2048),
  // Pelco Optera 270 (spec sheet C4015, rev. 8-07-18): four 2048 px imagers stitched into one 270° view. Every mount of
  // the 270 shares the optics: in-ceiling (I), surface (S) and pendant (P), indoor or environmental (E).
  ...Object.fromEntries(["1I", "1EI", "1S", "1ES", "1P", "1EP"].map((mount) => [`Pelco IMM12027-${mount}`, panorama(270, 4 * 2048, 4)])),
};

/** The lens for a typical part's `productId` ("Axis P3265-LV"), or null when Plot has none. */
export function lensForProduct(productId: string | null | undefined): CameraLens | null {
  if (!productId) return null;
  return CAMERA_LENSES[productId.trim()] ?? CAMERA_LENSES[modelOfStorageSku(productId)] ?? null;
}

/**
 * The lens for a Model typed on a Device ("QNV-C8083R", "Hanwha QNV-C8083R", "CB52-512E-HW"): the table's row whose
 * model matches, whatever maker it was typed with, or null. The BOM buys a typed Model, so the cone draws it too.
 */
export function lensForModel(model: string | null | undefined): CameraLens | null {
  const text = (model ?? "").trim();
  if (!text) return null;
  const direct = lensForProduct(text);
  if (direct) return direct;
  const want = modelOfStorageSku(text.split(/\s+/).pop()!).toUpperCase();
  const key = Object.keys(CAMERA_LENSES).find((name) => name.split(" ").pop()!.toUpperCase() === want);
  return key ? CAMERA_LENSES[key]! : null;
}

/**
 * The camera model inside a Verkada order SKU: "Verkada CD63-512E-HW" is a CD63-E with 512 GB on board,
 * "CB62-2TBTE-HW" a CB62-TE, "CM42-256-HW" a CM42 (Verkada's price list: model, storage, E for outdoor,
 * then -HW). A Typical row that carries the full SKU, so the BOM buys the right storage, is still that
 * camera: Camden's and Englewood's Camera Schedules read "No lens figures" (Nov 9 audit). Anything else
 * comes back as given.
 */
export function modelOfStorageSku(productId: string): string {
  const text = productId.trim();
  const hit = /^(.*?\b[A-Z]{2}\d{2})-(?:\d{2,4}|\dTB)([A-Z]{0,2})(?:-HW)?$/i.exec(text);
  if (!hit) return text.replace(/-HW$/i, "");
  return hit[2] ? `${hit[1]}-${hit[2].toUpperCase()}` : hit[1]!;
}

/** Widest and narrowest angle. A fixed lens gives the same number twice. */
export function lensRange(lens: CameraLens): { wide: number; tele: number } {
  if (typeof lens.hfovDeg === "number") return { wide: lens.hfovDeg, tele: lens.hfovDeg };
  return { wide: Math.max(...lens.hfovDeg), tele: Math.min(...lens.hfovDeg) };
}

/** Only a single-lens or multi-head varifocal camera zooms; a panorama and a fisheye do not. */
export function lensZooms(lens: CameraLens): boolean {
  const { wide, tele } = lensRange(lens);
  return (lens.layout === "single" || lens.layout === "heads") && wide - tele > 0.05;
}
