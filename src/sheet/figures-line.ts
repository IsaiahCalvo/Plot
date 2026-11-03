import type { PlanSymbolId } from "../document/plan-symbols.ts";
import { arcPath, at, box, dot, f, letters, line, ring, shape, waves, type Pen } from "./figures-kit.ts";

/**
 * The Line set: NCS plan symbols redrawn after Verkada's Bluebeam tool set,
 * for black-and-white plans (docs/ui/build-v4/PLAN-SYMBOLS.md). Black line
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
  const w = Math.max(11, word.length * 6 + 4);
  return `${box(PEN, 12 - w / 2, 6, w, 12, body)}${letters(PEN, word, 12, 12, 6.6, 1.3)}`;
}

/** A ringed code ("H", "P", "S"). */
function ringed(word: string, body: string): string {
  return `${ring(PEN, 12, 12, 7.6, body)}${letters(PEN, word, 12, 12, 7, 1.3)}`;
}

export function lineArt(id: PlanSymbolId, exterior: boolean, model = ""): string | null {
  const body = exterior ? LINE_OPEN : LINE_FILL;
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
      // A box with the detector's fan opening up the page.
      return `${box(PEN, 4.5, 6, 15, 12.5, body)}${line(PEN, "M4.5 6 L12 18.5 L19.5 6 M4.5 13 L12 18.5 L19.5 13", 1.1)}`;
    case "rex":
      return `${box(PEN, 4.5, 6, 15, 12.5, body)}${line(PEN, "M4.5 6 L12 18.5 L19.5 6", 1.1)}${letters(PEN, "RX", 12, 9.6, 4, 1)}`;
    case "hub":
      return ringed("H", body);
    case "lockdown":
      return ringed("P", body);
    case "button":
      return `${ring(PEN, 12, 12, 7.6, body)}${ring(PEN, 12, 12, 3.4, LINE_INK)}`;
    case "speaker":
      return ringed("S", body);
    case "clock":
      return `${ring(PEN, 12, 12, 7.6, body)}${line(PEN, "M12 12 V6.6 M12 12 L15.6 13.8", 1.4)}${dot(12, 12, 0.9, LINE_INK)}`;
    case "strobe":
      // A box with a lightning flash.
      return `${box(PEN, 5, 5, 14, 14, body)}${shape({ ink: LINE_INK, w: 0.6 }, "M13.4 6.6 L8.8 12.6 H11.8 L10.4 17.4 L15.2 11.2 H12.2 Z", LINE_INK)}`;
    case "cardReader":
      return boxed("R", body);
    case "keypad":
      return boxed("K", body);
    case "contact":
      return boxed("DC", body);
    case "intercom":
      return boxed("IC", body);
    case "wirelessLock":
      return `${boxed("R", body)}${line(PEN, `${arcPath(12, 6, 3, -50, 50)} ${arcPath(12, 6, 5.4, -50, 50)}`, 1)}`;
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
      // An antenna on a mast, as Verkada marks its gateways.
      return line(PEN, "M12 20 V7.5 M12 12.5 L7.5 4.5 M12 12.5 L16.5 4.5", 1.6);
    // Intrusion alarm: boxed codes and a PIR fan, as security legends mark them.
    case "alarmPanel":
      return boxed(/^[A-Z]{2,4}$/.test(model) ? model : "BP", LINE_OPEN);
    case "siren":
      return `${ring(PEN, 12, 12, 7.6, body)}${shape({ ink: LINE_INK, w: 0.6 }, "M13.4 6.6 L8.8 12.6 H11.8 L10.4 17.4 L15.2 11.2 H12.2 Z", LINE_INK)}`;
    case "alarmContact":
      return boxed("DPC", body);
    case "alarmMotion":
      return `${box(PEN, 4.5, 6, 15, 12.5, body)}${line(PEN, "M4.5 6 L12 18.5 L19.5 6", 1.1)}${letters(PEN, "PIR", 12, 9.4, 3.4, 0.9)}`;
    default:
      return null;
  }
}
