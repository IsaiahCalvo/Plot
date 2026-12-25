import { regularWidthIn } from "./print-text.ts";
import { spotToConfirm, type Device } from "./device.ts";
import { STATUS_MARK, statusMarkRing, statusMarkWidthIn, statusOf } from "./device-status.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { figureOperators, screened, type FigureLook } from "./print-figures.ts";
import type { SymbolKey, SymbolStyle } from "./plan-symbols.ts";

/**
 * A Device's status on the issued plan (device-status.ts), after the CAD
 * phase look: existing screened with an "E" tag, demolition screened and
 * dashed with an X through it, a relocation solid at its new spot with an
 * "R" tag, its old spot screened and dashed, and a dashed leader with an
 * arrowhead from the old spot to the new. New prints as it always has.
 */

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

/** The status mark's ring: its paper size, and the gray existing work prints in. */
export const STATUS_MARK_IN = 0.18;
/** The status letter's type, canvas points. */
export const STATUS_LETTER_PT = 10;
const MARK_INK = "#000000";
const LINE_IN = 0.008;

/** How the figure itself prints. */
export function lookOf(device: Device): FigureLook {
  const status = statusOf(device);
  if (status === "existing" || status === "future") return { screen: true };
  if (status === "remove") return { screen: true, dashed: true };
  return {};
}

/** The old spot, dashed and screened, and its leader to the new: drawn under the Devices. */
export function drawMovedFrom(page: PdfPageBuilder, device: Placed, view: { x: number; y: number }, drawn: { key: SymbolKey; style: SymbolStyle; turnDeg: number } | null, black: boolean): void {
  const from = device.movedFrom;
  if (statusOf(device) !== "relocate" || !from) return;
  const p = device.placement;
  const fx = view.x + from.xIn;
  const fy = view.y + from.yIn;
  if (drawn) page.raw(figureOperators(drawn.key, fx, fy, p.widthIn, p.heightIn, black ? "black" : "own", drawn.turnDeg, drawn.style, { screen: true, dashed: true }));
  const tx = view.x + p.xIn;
  const ty = view.y + p.yIn;
  const length = Math.hypot(tx - fx, ty - fy);
  const gap = Math.max(p.widthIn, p.heightIn) * 0.6;
  if (length <= gap * 2) return;
  const ux = (tx - fx) / length;
  const uy = (ty - fy) / length;
  const x0 = fx + ux * gap;
  const y0 = fy + uy * gap;
  const x1 = tx - ux * gap;
  const y1 = ty - uy * gap;
  page.strokeRgb(screened(MARK_INK)).lineWidthIn(LINE_IN).dashIn([0.06, 0.04]).lineIn(x0, y0, x1, y1).dashIn([]);
  const head = 0.07;
  page.fillRgb(screened(MARK_INK)).pathIn({ xIn: x1, yIn: y1 }, [
    { kind: "L", to: { xIn: x1 - ux * head - uy * head * 0.45, yIn: y1 - uy * head + ux * head * 0.45 } },
    { kind: "L", to: { xIn: x1 - ux * head + uy * head * 0.45, yIn: y1 - uy * head - ux * head * 0.45 } },
  ], "f");
}

/**
 * The real spot's dot and its leader, on paper. The first were a 0.035 in dot and a hairline: on a speckled scan
 * the dot read as dirt and the line as a stray stroke through a name (hub, Hazlet, 2026-11-10). The dot is now a
 * plain mark and the leader is near a bubble leader's weight, run to the symbol's edge.
 */
export const SPOT_DOT_IN = 0.07;
export const SPOT_LEADER_IN = 0.012;
/** How far from the symbol's middle the leader stops, as a share of its smaller side: at its edge, not short of it. */
export const SPOT_REACH = 0.42;

/**
 * A symbol moved off its Device's real spot (`Device.symbolAt`; `spotAt` on the drawn Device): a dot on the spot and a leader from it to
 * the symbol, as a tag's leader runs to its Device. Drawn under the Devices.
 */
export function drawSpotLeader(page: PdfPageBuilder, device: Placed, view: { x: number; y: number }): void {
  const at = device.spotAt;
  if (!at) return;
  const p = device.placement;
  const cx = view.x + p.xIn;
  const cy = view.y + p.yIn;
  const sx = cx + at.dxIn;
  const sy = cy + at.dyIn;
  const length = Math.hypot(at.dxIn, at.dyIn);
  const reach = Math.min(p.widthIn, p.heightIn) * SPOT_REACH;
  page.fillRgb(MARK_INK).circleIn(sx, sy, SPOT_DOT_IN / 2, "f");
  if (length <= reach) return;
  const ux = -at.dxIn / length;
  const uy = -at.dyIn / length;
  page.strokeRgb(MARK_INK).lineWidthIn(SPOT_LEADER_IN).dashIn([]).lineIn(sx, sy, sx + ux * (length - reach), sy + uy * (length - reach));
}

/** The status mark at the symbol's top right, and a demolition X through the symbol: drawn over the Devices. */
export function drawStatusMark(page: PdfPageBuilder, device: Placed, view: { x: number; y: number }): void {
  const status = statusOf(device);
  const letter = STATUS_MARK[status];
  if (!letter) return;
  const p = device.placement;
  const cx = view.x + p.xIn;
  const cy = view.y + p.yIn;
  if (status === "remove") {
    const hw = p.widthIn * 0.45;
    const hh = p.heightIn * 0.45;
    page.strokeRgb(MARK_INK).lineWidthIn(LINE_IN * 1.5).dashIn([]).lineIn(cx - hw, cy - hh, cx + hw, cy + hh).lineIn(cx - hw, cy + hh, cx + hw, cy - hh);
    return;
  }
  const r = STATUS_MARK_IN / 2;
  // Just off the corner, so the larger mark covers little of the symbol.
  const mx = cx + p.widthIn / 2 + r * 0.3;
  const my = cy - p.heightIn / 2 - r * 0.3;
  // 4.6 pt on 11x17: no letter on a plan prints under 4.5 pt (CSM200 212.1D). It was 2.75 pt.
  const sizePt = STATUS_LETTER_PT;
  const lettersW = regularWidthIn(letter, sizePt);
  const w = statusMarkWidthIn(lettersW, STATUS_MARK_IN);
  // A longer mark grows away from the symbol: its near end stays where the ring's is.
  const midX = mx + (w - STATUS_MARK_IN) / 2;
  page.fillRgb("#ffffff").strokeRgb(MARK_INK).lineWidthIn(LINE_IN).dashIn([]);
  if (w > STATUS_MARK_IN) page.ringsIn([statusMarkRing(midX, my, w, STATUS_MARK_IN).map((point) => ({ xIn: point.x, yIn: point.y }))], "b*");
  else page.circleIn(mx, my, r, "b");
  page.textIn({ xIn: midX - lettersW / 2, yIn: my + (sizePt / 72) * 0.36, text: letter, sizePt, color: MARK_INK });
}

/** The mark of a Device whose spot nobody has confirmed (device.ts `spot`): a "?" in a ring off the symbol's top left. */
export const SPOT_MARK = "?";

/** The "?" ring off the symbol's top left corner, opposite the status mark, as a closet's verify in field prints. */
export function drawSpotMark(page: PdfPageBuilder, device: Placed, view: { x: number; y: number }): void {
  if (!spotToConfirm(device)) return;
  const p = device.placement;
  const r = STATUS_MARK_IN / 2;
  const mx = view.x + p.xIn - p.widthIn / 2 - r * 0.3;
  const my = view.y + p.yIn - p.heightIn / 2 - r * 0.3;
  page.fillRgb("#ffffff").strokeRgb(MARK_INK).lineWidthIn(LINE_IN).dashIn([]).circleIn(mx, my, r, "b");
  page.textIn({ xIn: mx - regularWidthIn(SPOT_MARK, STATUS_LETTER_PT) / 2, yIn: my + (STATUS_LETTER_PT / 72) * 0.36, text: SPOT_MARK, sizePt: STATUS_LETTER_PT, color: MARK_INK });
}
