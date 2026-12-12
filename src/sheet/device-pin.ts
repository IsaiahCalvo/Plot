import type { Block, Device, DevicePin } from "../document/device.ts";
import type { Point } from "../document/geom.ts";
import { drawnSymbol, parseSymbolKey, type SymbolHost } from "../document/plan-symbols.ts";
import { boxStops, circleStops, nounFor, ringStops, type PinStop } from "../document/pin-snap.ts";
import { symbolBody } from "./figures.ts";

/**
 * Visio's pin on a Device (ShapeSheet PinX, PinY, LocPinX, LocPinY). The pin
 * is kept in the symbol's own square before it turns, so it rides with the
 * Device as it moves, turns and grows. A Device made of several shapes, like
 * a camera's lens circle and view cone, offers each shape's own points: the
 * pin snaps to "Center of circle" as it does in Visio.
 */

type Placed = Device & { readonly placement: Extract<Device["placement"], { kind: "placed" }> };

export type PinFrame = { readonly cx: number; readonly cy: number; readonly widthIn: number; readonly heightIn: number; readonly size: number; readonly turnDeg: number };

export const CENTER: DevicePin = { fx: 0.5, fy: 0.5 };

/** The symbol's square (the 24-unit drawing fits the Device's box), its middle and its turn. */
export function pinFrame(device: Placed, turnDeg: number): PinFrame {
  const p = device.placement;
  return { cx: p.xIn, cy: p.yIn, widthIn: p.widthIn, heightIn: p.heightIn, size: Math.min(p.widthIn, p.heightIn), turnDeg };
}

function turn(dx: number, dy: number, deg: number): { x: number; y: number } {
  if (!deg) return { x: dx, y: dy };
  const a = (deg * Math.PI) / 180;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}

/** A pin's spot on the paper. */
export function pinToPaper(frame: PinFrame, pin: DevicePin): Point {
  const v = turn((pin.fx - 0.5) * frame.size, (pin.fy - 0.5) * frame.size, frame.turnDeg);
  return { xIn: frame.cx + v.x, yIn: frame.cy + v.y };
}

/** The pin that sits on this spot of the paper. */
export function paperToPin(frame: PinFrame, point: Point): DevicePin {
  const v = turn(point.xIn - frame.cx, point.yIn - frame.cy, -frame.turnDeg);
  const size = frame.size > 1e-9 ? frame.size : 1;
  const round = (n: number): number => Math.round(n * 1e6) / 1e6;
  return { fx: round(0.5 + v.x / size), fy: round(0.5 + v.y / size) };
}

type FigureStop = { readonly fx: number; readonly fy: number; readonly kind: PinStop["kind"]; readonly label: string; readonly rank: number };

const figureCache = new Map<string, readonly FigureStop[]>();

const num = (tag: string, name: string): number | null => {
  const hit = new RegExp(`\\s${name}="([-0-9.]+)"`).exec(tag);
  return hit ? Number(hit[1]) : null;
};

/** The points a symbol's own drawing offers, in its 24-unit box as fractions. */
export function figureStops(body: string): readonly FigureStop[] {
  const hit = figureCache.get(body);
  if (hit) return hit;
  const out: FigureStop[] = [];
  const at = (x: number, y: number) => ({ xIn: x / 24, yIn: y / 24 });
  const push = (stops: readonly PinStop[]) => stops.forEach((s) => out.push({ fx: s.point.xIn, fy: s.point.yIn, kind: s.kind, label: s.label, rank: s.rank }));
  for (const tag of body.match(/<circle\b[^>]*>/g) ?? []) {
    const cx = num(tag, "cx");
    const cy = num(tag, "cy");
    if (cx !== null && cy !== null) push(circleStops(at(cx, cy)));
  }
  for (const tag of body.match(/<rect\b[^>]*>/g) ?? []) {
    const x = num(tag, "x") ?? 0;
    const y = num(tag, "y") ?? 0;
    const w = num(tag, "width");
    const h = num(tag, "height");
    if (w !== null && h !== null) push(ringStops([at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)], "rectangle"));
  }
  for (const tag of body.match(/<path\b[^>]*>/g) ?? []) {
    const d = /\sd="([^"]*)"/.exec(tag)?.[1] ?? "";
    // Letters, hatching and waves are many strokes: they offer nothing to turn about.
    if ((d.match(/M/g) ?? []).length !== 1) continue;
    const points = pathPoints(d).map((p) => at(p.x, p.y));
    if (points.length < 2) continue;
    if (/Z/i.test(d)) push(ringStops(points, nounFor(points.length)));
    else push(points.flatMap((p, i) => (i === 0 || i === points.length - 1 ? [{ point: p, kind: "corner" as const, label: "End of line", rank: 1 }] : [])));
  }
  figureCache.set(body, out);
  return out;
}

/**
 * Plot's default pin for a symbol when its Block sets none: a camera turns
 * about its lens, the one circle its symbol has (ruling 2026-10-07). Every
 * other symbol turns about its middle, as one Visio group does.
 */
export function symbolDefaultPin(symbolId: string, body: string): DevicePin | null {
  if (!symbolId.startsWith("camera")) return null;
  const circles = figureStops(body).filter((stop) => stop.label === "Center of circle");
  return circles.length === 1 ? { fx: circles[0]!.fx, fy: circles[0]!.fy } : null;
}

export type DevicePinInfo = {
  readonly frame: PinFrame;
  /** Where it turns about now: his own pin, else the Block's, else Plot's default. */
  readonly pin: DevicePin;
  /** The pin a double-click puts back: the Block's, else Plot's default. */
  readonly home: DevicePin;
  readonly point: Point;
  readonly body: string;
};

/** Everything the pin needs for one placed Device; null for a Device not on paper. */
export function devicePinInfo(host: SymbolHost, device: Device): DevicePinInfo | null {
  if (device.placement.kind !== "placed") return null;
  const placed = device as Placed;
  const drawn = drawnSymbol(host, device);
  const block: Block | undefined = host.stencil.blocks.find((item) => item.id === device.blockId);
  const body = drawn ? symbolBody(drawn.key, drawn.style) : "";
  const frame = pinFrame(placed, drawn?.turnDeg ?? 0);
  const home = block?.pin ?? (drawn ? symbolDefaultPin(parseSymbolKey(drawn.key).id, body) : null) ?? CENTER;
  const pin = device.pin ?? home;
  return { frame, pin, home, point: pinToPaper(frame, pin), body };
}

/** The points a lone Device offers its pin: each shape in its symbol, then the whole symbol's box. */
export function deviceStops(info: DevicePinInfo): PinStop[] {
  const { frame } = info;
  const own = figureStops(info.body).map((stop) => ({ ...stop, point: pinToPaper(frame, { fx: stop.fx, fy: stop.fy }) }));
  // The box round the whole symbol, turned with it: Visio's group box.
  const hw = frame.widthIn / 2 / frame.size;
  const hh = frame.heightIn / 2 / frame.size;
  const box = boxStops({ xIn: 0.5 - hw, yIn: 0.5 - hh, widthIn: hw * 2, heightIn: hh * 2 }, "group").map((stop) => ({
    ...stop,
    point: pinToPaper(frame, { fx: stop.point.xIn, fy: stop.point.yIn }),
  }));
  return [...own.map(({ fx: _x, fy: _y, ...stop }) => stop), ...box];
}

/** The corners of an absolute M, L, H, V and A path (an arc gives its end). */
export function pathPoints(d: string): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, args] of d.matchAll(/([MLHVAZ])([^MLHVAZ]*)/gi)) {
    const n = (args ?? "").trim().split(/[ ,]+/).filter(Boolean).map(Number);
    if (cmd === "M" || cmd === "L") [x, y] = [n[0] ?? x, n[1] ?? y];
    else if (cmd === "H") x = n[0] ?? x;
    else if (cmd === "V") y = n[0] ?? y;
    else if (cmd === "A") [x, y] = [n[5] ?? x, n[6] ?? y];
    else continue;
    out.push({ x, y });
  }
  return out;
}
