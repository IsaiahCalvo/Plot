import { deviceDetailArt } from "./figures-device-details.ts";

import type { PlanSymbolId } from "../document/plan-symbols.ts";
import { arcPath, at, box, dot, f, letters, line, ring, shape, waves, type Pen } from "./figures-kit.ts";

/**
 * The Line set: NCS plan symbols redrawn after Verkada's Bluebeam tool set,
 * for black-and-white plans (docs/ui/build-v4/PLAN-SYMBOLS.md). The access
 * devices, door contact, motion sensor, gateway and speaker follow EDC's own
 * Visio shapes (the Favorites stencil and Standard Visio Template) and, where
 * EDC has none, Schneider's SE-011 legend (docs/reference/shop-symbols.md). Black line
 * work; the body is filled grey inside and left white outside. Each points
 * up the page at 0°, so a Rotation or a camera heading turns it.
 */

export const LINE_INK = "#141414";
export const LINE_FILL = "#bfbfbf";
export const LINE_OPEN = "#ffffff";

const PEN: Pen = { ink: LINE_INK, w: 1.4 };

/** The camera: a body with the lens flaring out of its front, as Bluebeam draws it. */
function cameraBody(body: string, top: number, long = false): string {
  const bottom = long ? 21.5 : 20;
  return `${box(PEN, 9, top, 6, bottom - top, body)}${shape(PEN, `M12 ${f(top)} L8.6 ${f(top - 4.4)} H15.4 Z`, body)}`;
}

/** The ring a multisensor sits on: half, three-quarter or whole, behind the lens. */
function sweep(span: 180 | 270 | 360): string {
  if (span === 360) return ring(PEN, 12, 14, 7, "none");
  if (span === 180) return line(PEN, `${arcPath(12, 14, 7, 270, 90)} Z`);
  const [x0, y0] = at(12, 14, 7, 225);
  return line(PEN, `M12 14 L${f(x0)} ${f(y0)} ${arcPath(12, 14, 7, 225, 135).replace(/^M[^A]*/, "")} Z`);
}

/** PTZ: a curved two-way arrow across the lens front. */
function panArrow(): string {
  const head = (deg: number, side: 1 | -1): string => {
    const [tx, ty] = at(12, 9, 7, deg);
    const [bx, by] = at(12, 9, 7, deg - side * 16);
    const [ax, ay] = at(bx, by, 1.5, deg - side * 16 + 90);
    const [cx, cy] = at(bx, by, 1.5, deg - side * 16 - 90);
    return shape({ ink: LINE_INK, w: 0.5 }, `M${f(tx)} ${f(ty)} L${f(ax)} ${f(ay)} L${f(cx)} ${f(cy)} Z`, LINE_INK);
  };
  return `${line(PEN, arcPath(12, 9, 7, -40, 40), 1.2)}${head(-50, -1)}${head(50, 1)}`;
}

/** A boxed code, as Bluebeam marks access devices ("R", "K"). */
function boxed(word: string, body: string): string {
  // A four-letter code ("RACK") shrinks its letters to keep the box inside the symbol.
  const h = Math.min(6.6, 17 / (word.length * 0.92 - 0.32));
  const w = Math.max(11, (word.length * 0.92 - 0.32) * h + 4);
  return `${box(PEN, 12 - w / 2, 6, w, 12, body)}${letters(PEN, word, 12, 12, h, 1.3)}`;
}

/** draw.io's octagon (mxBasic.js, Apache 2.0) in the 4 to 20 box: each corner cut 30% of the side. */
export const HANDHOLE_OCTAGON = "M8.8 4 H15.2 L20 8.8 V15.2 L15.2 20 H8.8 L4 15.2 V8.8 Z";

/** EDC's square: the card reader's cross, the push button, the wireless lock's dot all sit in it. */
const square = (body: string): string => box(PEN, 5.5, 5.5, 13, 13, body);

/** EDC's push button: a pressed key on its base, in the square. */
const pushButton = (body: string): string => `${square(body)}${line(PEN, "M8 15.6 H16 M9.6 15.6 V10.4 H14.4 V15.6", 1.2)}`;

/** Schneider's motion detector: a diamond with its two lenses. */
const diamond = (body: string): string => `${shape(PEN, "M12 4.5 L19 12 L12 19.5 L5 12 Z", body)}${line(PEN, "M9.2 7.5 V16.5 M14.8 7.5 V16.5", 1.1)}`;

/** A ceiling dome antenna's cross, and the low-profile dome's smaller one inside its reflector ring. */
export const CROSS = "M9.8 4 H14.2 V9.8 H20 V14.2 H14.2 V20 H9.8 V14.2 H4 V9.8 H9.8 Z";
export const SMALL_CROSS = "M10.6 6.4 H13.4 V10.6 H17.6 V13.4 H13.4 V17.6 H10.6 V13.4 H6.4 V10.6 H10.6 Z";

/** A ringed code ("H", "P", "S"). */
function ringed(word: string, body: string): string {
  return `${ring(PEN, 12, 12, 7.6, body)}${letters(PEN, word, 12, 12, 7, 1.3)}`;
}

export function lineArt(id: PlanSymbolId, exterior: boolean, model = ""): string | null {
  const body = exterior ? LINE_OPEN : LINE_FILL;
  const detail = deviceDetailArt(id, body);
  if (detail) return detail;

  switch (id) {
    case "camera":
      return cameraBody(body, 10);
    case "cameraBullet":
      return cameraBody(body, 8.5, true);
    case "cameraPtz":
      return `${cameraBody(body, 12.5)}${panArrow()}`;
    case "cameraDual":
      return `${box(PEN, 4.5, 13, 15, 7, body)}${shape(PEN, "M8 13 L5.2 7.6 H10.8 Z", body)}${shape(PEN, "M16 13 L13.2 7.6 H18.8 Z", body)}`;
    case "camera180":
      return `${sweep(180)}${cameraBody(body, 11)}`;
    case "camera270":
      return `${sweep(270)}${cameraBody(body, 11)}`;
    case "camera360":
      return `${sweep(360)}${cameraBody(body, 11)}`;
    case "airSensor": {
      // A ring cut in a three-by-three grid (Bluebeam's air quality sensor).
      const r = 7.8;
      const d = [-r / 3, r / 3].map((k) => {
        const half = Math.sqrt(r * r - k * k);
        return `M${f(12 + k)} ${f(12 - half)} V${f(12 + half)} M${f(12 - half)} ${f(12 + k)} H${f(12 + half)}`;
      });
      return `${ring(PEN, 12, 12, r, body)}${line(PEN, d.join(" "), 1.1)}`;
    }
    case "motion":
    case "rex":
      // Schneider's diamond; a REX is the same sensor marked X at its corner (figures.ts).
      return diamond(body);
    case "hub":
      return ringed("H", body);
    case "lockdown":
    case "button":
      // A panic button is EDC's push button marked P (Schneider's T).
      return pushButton(body);
    case "horn":
      // A horn: the driver, the bell flaring up the page and two sound arcs ahead of it, so a Rotation shows where it throws.
      return `${shape(PEN, "M10.3 21 V17 L5 10 H19 L13.7 17 V21 Z", body)}${line({ ink: LINE_INK, w: 1.2 }, "M7.2 7.2 C9.4 5.2 14.6 5.2 16.8 7.2 M9.2 4.2 C10.8 3 13.2 3 14.8 4.2")}`;
    case "speaker":
      // Schneider's loudspeaker: the driver box and its cone, opening up the page.
      return `${box(PEN, 9.5, 14, 5, 5, body)}${shape(PEN, "M9.5 14 L5.5 5 H18.5 L14.5 14 Z", body)}`;
    case "clock":
      return `${ring(PEN, 12, 12, 7.6, body)}${line(PEN, "M12 12 V6.6 M12 12 L15.6 13.8", 1.4)}${dot(12, 12, 0.9, LINE_INK)}`;
    case "strobe":
      // A box with a lightning flash.
      return `${box(PEN, 5, 5, 14, 14, body)}${shape({ ink: LINE_INK, w: 0.6 }, "M13.4 6.6 L8.8 12.6 H11.8 L10.4 17.4 L15.2 11.2 H12.2 Z", LINE_INK)}`;
    case "cardReader":
    case "keypad":
      // EDC's card reader, a square cut in four; a keypad is the same reader marked K.
      return `${square(body)}${line(PEN, "M12 5.5 V18.5 M5.5 12 H18.5", 1.4)}`;
    case "contact":
      // EDC's DPS (and Schneider's door position switch): two contacts facing in a ring.
      return `${ring(PEN, 12, 12, 6.8, body)}${line(PEN, "M5.2 12 H9.8 M9.8 8.6 V15.4 M14.2 8.6 V15.4 M14.2 12 H18.8", 1.3)}`;
    case "intercom":
      return boxed("IC", body);
    case "lock":
      // Schneider's electronic lock: a box with the mortise coil in a U.
      return `${square(body)}${line(PEN, "M8.2 7.8 V16.6 H15.8 V7.8", 1.2)}${line(PEN, `${arcPath(10, 15.4, 1.1, 270, 90)} ${arcPath(12, 15.4, 1.1, 270, 90)} ${arcPath(14, 15.4, 1.1, 270, 90)}`, 1)}`;
    case "wirelessLock":
      // EDC's wireless lock: the square with a dot low in it.
      return `${square(body)}${dot(12, 15.2, 1.5, LINE_INK)}`;
    case "pim":
      return `${box(PEN, 3, 7.5, 18, 9, LINE_OPEN)}${letters(PEN, "PIM", 12, 12, 5, 1.1)}`;
    case "wap":
      return `${ring(PEN, 12, 12, 8, body)}${waves(PEN, 12, 11, 5.4)}`;
    case "dataOutlet":
      // The telecom outlet's triangle, as NCS and the RCH outlet sets draw it.
      return shape(PEN, "M12 4.5 L19.8 18.5 H4.2 Z", body);
    case "deskStation":
      // An iPad on its stand (9.79 x 7.07 in, landscape), the screen inset.
      return `${box(PEN, 4, 4.5, 16, 11.6, body)}${box({ ink: LINE_INK, w: 0.6 }, 5.4, 5.9, 13.2, 8.8, LINE_OPEN)}${shape(PEN, "M10 16.1 L9 19.5 H15 L14 16.1 Z", LINE_OPEN)}`;
    case "viewingStation":
      // A 16:9 monitor on its foot and the small square VX52 beside it.
      return `${box(PEN, 2.5, 4, 19, 10.7, body)}${box({ ink: LINE_INK, w: 0.6 }, 3.8, 5.3, 16.4, 8.1, LINE_OPEN)}${line(PEN, "M12 14.7 V17.6 M8.5 17.6 H15.5", 1.4)}${box(PEN, 17, 16.4, 4.2, 4.2, LINE_FILL)}`;
    case "gateway":
      // Schneider's wireless lock gateway: Wi-Fi in a ring. The ring stays white and the arcs heavy: at print
      // size three thin arcs on the grey body ran into a faint blob (Manchester, look pass 4).
      return `${ring({ ink: LINE_INK, w: 1.6 }, 12, 12, 8.4, LINE_OPEN)}${line({ ink: LINE_INK, w: 1.4 }, `${arcPath(12, 16, 3.4, -45, 45)} ${arcPath(12, 16, 6.6, -45, 45)}`)}${dot(12, 16, 1.4, LINE_INK)}`;
    // Head-end boxes as Schneider letters them.
    case "acp":
      return boxed("ACP", LINE_OPEN);
    case "switch":
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "SW", LINE_OPEN);
    case "equipment":
      // An NVR, a server, a rack: Schneider's small box with its code (SE-011 pages 10, 15).
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "EQ", LINE_OPEN);
    // Intrusion alarm: boxed codes and a PIR fan, as security legends mark them.
    case "alarmPanel":
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "BP", LINE_OPEN);
    case "siren":
      return `${ring(PEN, 12, 12, 7.6, body)}${shape({ ink: LINE_INK, w: 0.6 }, "M13.4 6.6 L8.8 12.6 H11.8 L10.4 17.4 L15.2 11.2 H12.2 Z", LINE_INK)}`;
    case "alarmContact":
      // A monitor point prints its Block's code ("MP"): a boiler relay is no door contact (plan-symbols.ts isMonitorPointTypical).
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "DPC", body);
    case "alarmMotion":
      return `${box(PEN, 4.5, 6, 15, 12.5, body)}${line(PEN, "M4.5 6 L12 18.5 L19.5 6", 1.1)}${letters(PEN, "PIR", 12, 9.4, 3.4, 0.9)}`;
    case "alarmGlass":
      // Boxed GB, as an engineer's legend marks a glass break beside the circled MS (Begich MS, Coffman, legend p2).
      return boxed("GB", body);
    // A cellular booster (job 169 gap 5), after EDC's legend: the amplifier boxed with its code, a ceiling dome as a
    // cross, a low-profile dome as a smaller cross on its round reflector, a wall panel as a triangle off the wall
    // (the heavy bar is the wall it hangs on). One ink, so each kind reads apart by its shape alone.
    case "booster":
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "BDA", LINE_OPEN);
    case "antennaDome":
      return shape(PEN, CROSS, LINE_FILL);
    case "antennaLowProfile":
      return `${ring(PEN, 12, 12, 8.4, LINE_OPEN)}${shape({ ink: LINE_INK, w: 1.2 }, SMALL_CROSS, LINE_FILL)}`;
    case "antennaPanel":
      return `${shape(PEN, "M12 5 L18.4 17.2 H5.6 Z", LINE_FILL)}${line({ ink: LINE_INK, w: 2.4 }, "M3.6 19.4 H20.4")}`;
    case "illuminator":
      // Boxed IR, as an engineer's legend letters a device with no glyph of its own (KAL-612 fixes 173).
      return boxed("IR", body);
    case "cameraPole":
      // The NCS pole in plan: a circle with a solid center.
      return `${ring(PEN, 12, 12, 7.5, LINE_OPEN)}${dot(12, 12, 3, LINE_INK)}`;
    case "handhole":
      // The GC's ground hand-hole: draw.io's octagon (mxgraph.basic.octagon2, corners cut 30%), as EDC's Hillsdale legend
      // marks it, with HH in it so it reads apart from a stop sign on a black-and-white plan.
      return `${shape(PEN, HANDHOLE_OCTAGON, LINE_OPEN)}${letters(PEN, "HH", 12, 12, 5.4, 1.2)}`;
    default:
      return null;
  }
}
