import { deviceDetailArt } from "./figures-device-details.ts";

import type { PlanSymbolId } from "../document/plan-symbols.ts";
import { arcPath, at, box, dot, f, hatchCircle, hatchRect, letters, line, ring, shape, waves, type Pen } from "./figures-kit.ts";
import { CAMERA_LENSES } from "../document/typical-gen/camera-lens.ts";
import { CROSS, HANDHOLE_OCTAGON } from "./figures-line.ts";

/**
 * The EDC set: the symbols EDC's own Visio designs use, redrawn clean
 * (Isaiah's gallery, 2026-10-02). Bright, color-coded per model, so they read
 * on a Google Earth aerial. A camera is a lens circle with its view cone
 * flaring up the page; the model picks the color. Kinds EDC has no symbol for
 * use the LENS and clock drawings, else the Line set (figures.ts).
 */

const BLACK: Pen = { ink: "#000000", w: 1 };
const pen = (ink: string, w = 1): Pen => ({ ink, w });

/**
 * A fixed camera's cone color, one per model: EDC color-codes its cameras by
 * model so each reads apart on an aerial. Their Visio gallery gives CD53
 * yellow, CM42 green, CD63-E purple and CD43 teal; it also drew CD43-E in
 * CD63-E's purple, and Plot had grouped kin models (CD52, CD62 yellow; CD63
 * teal). Isaiah, 2026-10-20: every model gets its own symbol. So the gallery's
 * four keep theirs and every other model gets its own from Sasha Trubetskoy's
 * 20 distinct colors (red is the bullet's, grey the Line set's, so they are
 * left out). Bullets, PTZs, multisensors and fisheyes keep EDC's own shapes.
 * Trubetskoy's green comes last: i-PRO's fourteenth dome (the U line, blind test 2 job 04) needed one more color.
 * His purple comes after it: Axis's fifteenth fixed camera, the M3085-V (KAL-612 fixes 122), needed one more, and i-PRO's fifteenth, the WV-S2552L (fixes 136), takes it too.
 * His teal comes after it: Axis's sixteenth, the M4216-LV (fixes 140), needed one more.
 * His white comes last, a plain cone in its black outline: Axis's seventeenth, the P3267-LVE (fixes 145), needed one more.
 * His list then runs out (its yellow is the gallery's, its grey the Line set's, its black the outline), so Kenneth Kelly's
 * colors of most contrast give three more, light blue, buff and purplish red: Axis's M3086-V, P3277-LV and P3287-LVE
 * (KAL-612 fixes 173, blind test 11 job 01).
 */
const CONE_COLORS = [
  "#ffff00", "#2e8b9a", "#9b59d6", "#92d050",
  "#4363d8", "#f58231", "#42d4f4", "#f032e6", "#bfef45", "#fabed4", "#dcbeff", "#9a6324", "#fffac8", "#800000", "#aaffc3", "#808000", "#ffd8b1", "#000075", "#3cb44b", "#911eb4", "#469990", "#ffffff", "#a1caf1", "#c2b280", "#b3446c",
] as const;
/** Where the colors after the gallery's four and CD63's blue start: the ones another maker's cameras take. */
const OTHERS_FROM = 5;

/** Verkada's models: the gallery's four first, then the rest of the line, current models before older ones. */
const VERKADA_CONES = ["CD53", "CD43", "CD63-E", "CM42", "CD63", "CD43-E", "CM42-S", "CD53-E", "CD52", "CD62", "CM41", "CM41-E", "CD42", "CD52-E", "CD62-E", "CD42-E"];

/**
 * Every other maker's fixed cameras in the catalog, in catalog order. They
 * skip the Verkada colors an EDC job is most likely to hold beside them.
 */
const OTHER_CONES = [
  ["P3265-LV", "P3265-LVE", "P3245-LV", "P3245-V", "P3245-LVE", "P3247-LVE", "M3045-V", "M3065-V", "M3075-V", "Q8414-LVS", "F2105-RE", "F1035-E", "FA1105", "P9106-V", "M3085-V", "M4216-LV", "P3267-LVE", "M3086-V", "P3277-LV", "P3287-LVE"],
  ["WV-S22500-V3L", "WV-S25500-V3LN", "WV-S35402-F2L", "WV-S22500-F3L", "WV-S25500-F3L", "WV-S25700-V2LN", "WV-U31401-F2L", "WV-U2540LA", "WV-S2236LA", "WV-S2536LNA", "WV-S32402-F2L", "WV-U22750-F3L", "WV-U2140LA", "WV-U25501-F3L", "WV-S2552L"],
  ["XND-C6083RV", "QNV-C8083R", "QNV-C8011R", "QNV-C9011R", "QNV-6082R1"],
  ["4.0C-H6A-D1", "6.0C-H6A-DO1-IR"],
];

const otherColor = (index: number): string => CONE_COLORS[OTHERS_FROM + (index % (CONE_COLORS.length - OTHERS_FROM))]!;

const CAMERA_COLOR: Readonly<Record<string, string>> = Object.fromEntries([
  ...VERKADA_CONES.map((model, index) => [model, CONE_COLORS[index]!]),
  ...OTHER_CONES.flatMap((models) => models.map((model, index) => [model, otherColor(index)])),
]);
/** The pin color of an indoor speaker on EDC's paging surveys. */
const SPEAKER_BLUE = "#5098f0";
const INSIDE = "#2e8b9a";
const OUTSIDE = "#f08080";

/** A model the catalog does not know still gets its own color, the same one every time. */
function colorOfName(model: string): string {
  let hash = 0;
  for (const char of model) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return otherColor(hash);
}

export function edcCameraColor(model: string, exterior: boolean): string {
  if (!model) return exterior ? OUTSIDE : INSIDE;
  return CAMERA_COLOR[model] ?? colorOfName(model);
}

/** The lens circle at the back and the cone flaring forward. */
function cone(color: string, spread = 6.5, reach = 4.5, back = 17.5): string {
  return `${shape(BLACK, `M12 ${f(back)} L${f(12 - spread)} ${f(reach)} H${f(12 + spread)} Z`, color)}${ring(BLACK, 12, back, 2.8, color)}`;
}

function grid(n: number): string {
  const step = 12 / n;
  const d = Array.from({ length: n - 1 }, (_, i) => `M${f(6 + step * (i + 1))} 6 V18 M6 ${f(6 + step * (i + 1))} H18`).join(" ");
  return `${box(pen("#000000", 1.4), 6, 6, 12, 12, "#ffffff")}${line(pen("#000000", 1.4), d)}`;
}

function labelBox(word: string, color: string): string {
  const w = Math.max(12, word.length * 4.8 + 4);
  return `${box(pen("#1d5e2a", 0.9), 12 - w / 2, 6.5, w, 11, color)}${letters(BLACK, word, 12, 12, 5, 1.1)}`;
}

/** EDC's WilsonPro amplifier: white letters on navy. */
function navyBox(word: string): string {
  const w = Math.max(12, word.length * 4.8 + 4);
  return `${box(pen("#0f1f4d", 1), 12 - w / 2, 6.5, w, 11, "#1f3864")}${letters(pen("#ffffff", 1.1), word, 12, 12, 5, 1.1)}`;
}

function target(color: string): string {
  return `${ring(pen(color, 2.4), 12, 12, 7.4, "#ffffff")}${ring(pen(color, 2), 12, 12, 4.2, "#ffffff")}${dot(12, 12, 1.8, color)}`;
}

/** A fisheye: its lens says so, else its model starts CF; no model reads as one. */
function isFisheye(model: string): boolean {
  if (!model) return true;
  const key = Object.keys(CAMERA_LENSES).find((name) => name.endsWith(` ${model}`));
  return key ? CAMERA_LENSES[key]!.layout === "fisheye" : /^CF|fish/i.test(model);
}

/** EDC's multisensor: an orange square with its diagonals and the lens in the middle. */
function multisensor(): string {
  return `${box(pen("#000000", 1.2), 4.5, 4.5, 15, 15, "#f4b183")}${line(pen("#000000", 0.9), "M4.5 4.5 L19.5 19.5 M19.5 4.5 L4.5 19.5")}${ring(pen("#c55a11", 1.2), 12, 12, 3, "#e46c0a")}`;
}

/** PTZ: a green arrow sweeping round the lens. */
function panArrow(): string {
  const [hx, hy] = at(12, 13, 8, 40);
  const [ax, ay] = at(hx, hy, 3.2, 40 - 90);
  const [bx, by] = at(hx, hy, 3.2, 40 + 90);
  const [tx, ty] = at(12, 13, 8, 75);
  return `${line(pen("#00a650", 3), arcPath(12, 13, 8, 70, 40 + 360 - 50))}${shape(pen("#00a650", 0.5), `M${f(ax)} ${f(ay)} L${f(tx)} ${f(ty)} L${f(bx)} ${f(by)} Z`, "#00a650")}`;
}

export function edcArt(id: PlanSymbolId, exterior: boolean, model: string): string | null {
  const detail = deviceDetailArt(id, exterior ? "#ffffff" : id.startsWith("camera") ? edcCameraColor(model, exterior) : "#b7dcff");
  if (detail) return detail;

  switch (id) {
    case "camera":
      if (/varifocal/i.test(model)) return `${shape(BLACK, "M12 17.5 L5.5 4.5 H18.5 Z", "#ffffff")}${hatchRect(5.5, 4.5, 13, 13, 1.6, OUTSIDE)}${ring(BLACK, 12, 17.5, 2.8, "#ffffff")}`;
      return cone(edcCameraColor(model, exterior));
    case "cameraBullet":
      // A long, narrow red wedge.
      return cone("#ff0000", 3.2, 2.5, 19);
    case "cameraDual":
      // Two red cones at an angle off one lens.
      return `${shape(BLACK, "M12 17 L4 6.5 L9.4 4.4 Z", "#ff0000")}${shape(BLACK, "M12 17 L14.6 4.4 L20 6.5 Z", "#ff0000")}${ring(BLACK, 12, 17, 2.8, "#ff0000")}`;
    case "camera360":
      if (isFisheye(model)) return `${ring(BLACK, 12, 12, 8, "#ffffff", 1.6)}${hatchCircle(12, 12, 8, 1.4, "#7a4fb5")}${ring(BLACK, 12, 12, 3.2, "#8064a2")}`;
      return multisensor();
    case "camera180":
    case "camera270":
      return multisensor();
    case "cameraPtz":
      return `${panArrow()}${cone("#8fd9a8", 4.5, 6, 15)}`;
    case "door":
      return `${box(pen("#ff6666", 1.1), 3.5, 7.5, 17, 9, "#ffffff")}${hatchRect(3.5, 7.5, 17, 9, 1.3, "#ff6666", 0.35)}`;
    case "contact":
      return `${box(pen("#2fbf5b", 1.1), 4.5, 8, 15, 8, "#ffffff")}${hatchRect(4.5, 8, 15, 8, 1.3, "#2fbf5b", 0.35)}`;
    case "intercom":
      return `${box(pen("#8c8c3c", 1), 7.5, 4, 9, 16, "#ffff00")}${line(pen("#000000", 1.5), "M12 7.5 V16.5")}`;
    case "cardReader":
      if (/^AD3/i.test(model)) return grid(2);
      return shape(pen("#0b4f8a", 0.8), "M10 4.5 H14 V10 H19.5 V14 H14 V19.5 H10 V14 H4.5 V10 H10 Z", "#1f78c8");
    case "keypad":
      return grid(3);
    case "rex":
      return `${ring(pen("#a30000", 0.8), 12, 12, 8, "#ff0000")}${letters(pen("#ffffff", 0.8), "EXIT", 12, 12, 3.4, 0.8)}`;
    case "button":
      return `${box(pen("#000000", 1.6), 4.5, 4.5, 15, 15, "#ffffff")}${line(pen("#000000", 1.3), "M7.5 16 H16.5 M9.5 16 V9 H14.5 V16")}`;
    case "wirelessLock":
      return `${shape(BLACK, "M11 20 L8.5 12 H15.5 L13 20 Z", "#ff0000")}${line(pen("#ff0000", 1.1), `${arcPath(12, 12.5, 3, -50, 50)} ${arcPath(12, 12.5, 5.4, -50, 50)} ${arcPath(12, 12.5, 7.8, -50, 50)}`)}`;
    case "wap":
      return `${ring(pen("#ff0000", 1.2), 12, 12, 8, "#ffffff")}${waves(pen("#000000", 1.5), 12, 11, 5.4)}`;
    case "dataOutlet":
      return shape(pen("#0b4f8a", 0.8), "M12 4.5 L19.8 18.5 H4.2 Z", "#1f78c8");
    case "illuminator":
      // An IR illuminator lettered IR in a box, as the drawings name it in words beside its camera ("P3818-PVE with IR
      // Illuminator", blind test 11 job 04 p.5); no cone, so it never reads as a camera (KAL-612 fixes 173).
      return labelBox("IR", "#ffd6d6");
    case "cameraPole":
      // The NCS pole in plan: a circle with a solid center.
      return `${ring(BLACK, 12, 12, 7.5, "#ffffff")}${dot(12, 12, 3, "#000000")}`;
    case "handhole":
      // EDC's Hillsdale design: a red octagon, "Ground Hand-Hole Conduit Junction Box to be installed by GC".
      return shape(BLACK, HANDHOLE_OCTAGON, "#ff0000");
    case "gateway":
      return `${ring(pen("#000000", 1.2), 12, 12, 8, "#ffffff")}${waves(pen("#000000", 1.5), 12, 11, 5.4)}`;
    case "pim":
      return labelBox("PIM", "#ff8c1a");
    case "switch":
      // A switch box reads SW, as Schneider's legend boxes the gear; "IDF" named the room, not the switch.
      return labelBox(/^[A-Z]{2,4}$/.test(model) ? model : "SW", "#22e04a");
    case "acp":
      return labelBox("ACP", "#22e04a");
    case "equipment":
      return labelBox(/^[A-Z]{2,4}$/.test(model) ? model : "AMP", "#22e04a");
    case "airSensor":
      return target(/^SV/i.test(model) ? "#ff0000" : "#1f6fb5");
    case "horn":
      // EDC's horn pin is red on its paging surveys (Watchung); yellow outside, as the Visio gallery fills it. The arcs show where it throws.
      return `${shape(BLACK, "M10.3 21 V17 L5 10 H19 L13.7 17 V21 Z", exterior ? "#ffff00" : "#f0504f", 1.2)}${line(pen("#000000", 1.2), "M7.2 7.2 C9.4 5.2 14.6 5.2 16.8 7.2 M9.2 4.2 C10.8 3 13.2 3 14.8 4.2")}`;
    case "speaker":
      // A horn: filled yellow outside; inside, the blue EDC's paging surveys pin a speaker in (Watchung, 2025-06-27).
      // The flare curves out from a wide neck, so it never reads as a camera's pointed cone.
      return `${shape(BLACK, "M10 16.5 C9.6 11.5 6.8 7.4 4 4.5 H20 C17.2 7.4 14.4 11.5 14 16.5 Z", exterior ? "#ffff00" : SPEAKER_BLUE, 1.2)}${ring(pen("#000000", 1.2), 12, 18.4, 2.4, "#ffffff")}`;
    // Intrusion alarm (Davion, 2026-11-02): alarm red, so it reads apart from access control's blue and green.
    case "alarmPanel":
      return labelBox(/^[A-Z]{2,4}$/.test(model) ? model : "BP", "#ff8080");
    case "siren":
      // The BZ32 is round: a red disc with a white flash.
      return `${ring(pen("#7f0000", 1), 12, 12, 8, exterior ? "#ff0000" : "#ff6666")}${shape(pen("#ffffff", 0.5), "M13.4 6.6 L8.8 12.6 H11.8 L10.4 17.4 L15.2 11.2 H12.2 Z", "#ffffff")}`;
    case "alarmContact":
      // A monitor point letters its Block's code in the box ("MP") where a door contact letters A (fix 170).
      return `${box(pen("#d62828", 1.1), 4.5, 8, 15, 8, "#ffffff")}${hatchRect(4.5, 8, 15, 8, 1.3, "#d62828", 0.35)}${/^[A-Z]{2,4}$/.test(model) ? letters(pen("#7f0000", 0.9), model, 12, 12, model.length > 2 ? 3.4 : 4.2, 0.9) : letters(pen("#7f0000", 0.9), "A", 12, 12, 4.6, 0.9)}`;
    case "alarmMotion":
      return `${box(pen("#7f0000", 1.2), 4.5, 6, 15, 12.5, exterior ? "#ffffff" : "#ffd6d6")}${line(pen("#d62828", 1.2), "M4.5 6 L12 18.5 L19.5 6 M4.5 13 L12 18.5 L19.5 13")}`;
    case "alarmGlass":
      // A glass break detector as a security legend draws it: a round detector with a crack across, on its base
      // (Galaxy office floors, Package 2 Rev 4 p4), in the alarm's red so it reads apart from the motion box. Always
      // indoors, so one fill.
      return `${shape(pen("#7f0000", 1.1), "M9 15.4 L7.4 20 H16.6 L15 15.4 Z", "#ffd6d6")}${ring(pen("#7f0000", 1.2), 12, 10, 6, "#ffd6d6")}${line(pen("#d62828", 1.2), "M6.2 9.4 L9.2 8 L11 10.8 L13.4 8.4 L15.2 11 L17.8 9.8")}`;
    // Monitoring at a desk (Davion gap 7), drawn to the makers' proportions in plan-view elevation.
    case "deskStation":
      // Apple's 11-inch iPad (ACCX-TBL-3), 9.79 x 7.07 in, landscape on its stand: the intercom's yellow screen.
      return `${box(pen("#000000", 1.2), 4, 4.5, 16, 11.6, "#ffff00")}${box(pen("#8c8c3c", 0.6), 5.4, 5.9, 13.2, 8.8, "#fffbe0")}${shape(pen("#000000", 1), "M10 16.1 L9 19.5 H15 L14 16.1 Z", "#ffffff")}`;
    case "viewingStation":
      // A 16:9 monitor on its foot, the VX52 (3.9 x 3.9 x 1.4 in) beside it: the cameras' teal.
      return `${box(pen("#000000", 1.2), 2.5, 4, 19, 10.7, "#ffffff")}${box(pen("#2e8b9a", 0.6), 3.8, 5.3, 16.4, 8.1, INSIDE)}${line(pen("#000000", 1.2), "M12 14.7 V17.6 M8.5 17.6 H15.5")}${box(pen("#000000", 1), 17, 16.4, 4.2, 4.2, "#d9d9d9")}`;
    // Kinds the Line set had alone (2026-11-03): both sets now draw every device.
    case "motion":
      // Schneider's diamond with its two lenses, in a warm yellow beside access control's blue.
      return `${shape(pen("#7f6000", 1.2), "M12 4.5 L19 12 L12 19.5 L5 12 Z", exterior ? "#ffffff" : "#ffd966")}${line(pen("#7f6000", 1.1), "M9.2 7.5 V16.5 M14.8 7.5 V16.5")}`;
    case "hub":
      // The alarm hub in the intrusion alarm's red.
      return `${ring(pen("#7f0000", 1.2), 12, 12, 7.8, exterior ? "#ffffff" : "#ff8080")}${letters(pen("#7f0000", 1.3), "H", 12, 12, 7, 1.3)}`;
    case "lock":
      // The electronic lock in the card reader's blue, its mortise coil in white.
      return `${box(pen("#0b4f8a", 1.2), 5.5, 5.5, 13, 13, "#1f78c8")}${line(pen("#ffffff", 1.2), "M8.2 7.8 V16.6 H15.8 V7.8")}${line(pen("#ffffff", 1), `${arcPath(10, 15.4, 1.1, 270, 90)} ${arcPath(12, 15.4, 1.1, 270, 90)} ${arcPath(14, 15.4, 1.1, 270, 90)}`)}`;
    // A cellular booster as EDC's WilsonPro legend draws it (Black Horse Pike, job 169 gap 5): the amplifier a navy
    // box with its code, a ceiling dome a blue cross, a low-profile dome a purple one, a wall panel a blue triangle.
    // A white dot marks an antenna cross apart from the card reader's; the panel's navy bar is its wall.
    case "booster":
      return navyBox(/^[A-Z]{2,4}$/.test(model) ? model : "BDA");
    case "antennaDome":
      return `${shape(pen("#0b4f8a", 0.8), CROSS, "#2e75b6")}${dot(12, 12, 1.5, "#ffffff")}`;
    case "antennaLowProfile":
      return `${shape(pen("#3f1a5e", 0.8), CROSS, "#7030a0")}${dot(12, 12, 1.5, "#ffffff")}`;
    case "antennaPanel":
      return `${shape(pen("#0b4f8a", 0.8), "M12 5 L18.4 17.2 H5.6 Z", "#2e75b6")}${line(pen("#1f3864", 2.4), "M3.6 19.4 H20.4")}`;
    default:
      // No EDC symbol: figures.ts uses the shared drawing, else the Line one.
      return null;
  }
}
