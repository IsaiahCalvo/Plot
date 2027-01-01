import type { Point } from "../document/geom.ts";
import type { SnapHit } from "../document/snap.ts";
import { straightQuotes } from "../document/dimension-format.ts";
import { formatFeetInches, PX_PER_IN } from "./camera.ts";
import { liveViewportTurn, planDeltaToScreen } from "./viewport-camera.ts";

/**
 * Rayon's on-canvas feedback, measured in docs/research/rayon-live-study.md
 * section 6: blue crosshairs on the draft ends, blue length and angle pills
 * along the segment, violet snap glyphs. Everything here is interface, not
 * drawing: sizes are screen pixels turned into the paper's user units, so the
 * camera paints them the same size at every zoom. Colors live in draw.css.
 */

const FLOOR_ZOOM = 0.02;

/** A screen-pixel length in the overlay's user units (inch * 96). */
export function px(screenPx: number, zoom: number): number {
  return screenPx / Math.max(zoom, FLOOR_ZOOM);
}

function at(point: Point): { x: number; y: number } {
  return { x: point.xIn * PX_PER_IN, y: point.yIn * PX_PER_IN };
}

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

/** A mark of a set size on screen, round one point: desk.ts scales it about that point in each frame of a zoom. */
export function sized({ x, y }: { x: number; y: number }, zoom: number): string {
  return `data-drawn-at="${n(zoom)}" style="transform-origin:${n(x)}px ${n(y)}px"`;
}

/** A line this many screen pixels thick, with its dashes, at every zoom (`--screen-px`, desk.css). */
export function screenLine(widthPx: number, dash: readonly number[] = []): string {
  const size = (k: number): string => `calc(${k} * var(--screen-px))`;
  return `style="stroke-width:${size(widthPx)}${dash.length ? `;stroke-dasharray:${dash.map(size).join(" ")}` : ""}"`;
}

/** The small blue `+` Rayon puts on the start point and under the cursor. */
export function crossSvg(point: Point, zoom: number, armPx = 7): string {
  const { x, y } = at(point);
  const arm = px(armPx, zoom);
  const w = px(1, zoom);
  return `<path class="draft-cross" ${sized({ x, y }, zoom)} stroke-width="${n(w)}" d="M${n(x - arm)} ${n(y)} H${n(x + arm)} M${n(x)} ${n(y - arm)} V${n(y + arm)}" />`;
}

/**
 * The snap glyph, about 10 screen px, drawn as an outline. Rayon's legend:
 * endpoint square, midpoint triangle, center circled X, intersection X,
 * perpendicular foot, nearest hourglass.
 */
export function snapGlyphSvg(hit: SnapHit, zoom: number): string {
  // A white halo under a 2px violet mark, so the snap reads on top of a
  // Device symbol or a dark plan line and nothing snaps unseen.
  const halo = glyphSvg(hit, zoom, `class="snap-glyph-halo" ${sized(at(hit.point), zoom)} stroke-width="${n(px(4.5, zoom))}"`);
  return halo + glyphSvg(hit, zoom, `class="snap-glyph" ${sized(at(hit.point), zoom)} data-snap-kind="${hit.kind}" stroke-width="${n(px(2, zoom))}"`);
}

function glyphSvg(hit: SnapHit, zoom: number, own: string): string {
  const { x, y } = at(hit.point);
  const r = px(6, zoom);
  if (hit.kind === "endpoint") {
    return `<rect ${own} x="${n(x - r)}" y="${n(y - r)}" width="${n(r * 2)}" height="${n(r * 2)}" />`;
  }
  if (hit.kind === "midpoint") {
    const h = r * 1.15;
    return `<path ${own} d="M${n(x)} ${n(y - h)} L${n(x + h)} ${n(y + h * 0.75)} L${n(x - h)} ${n(y + h * 0.75)} Z" />`;
  }
  if (hit.kind === "center") {
    const k = r * 0.62;
    return `<g ${own}><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" /><path d="M${n(x - k)} ${n(y - k)} L${n(x + k)} ${n(y + k)} M${n(x + k)} ${n(y - k)} L${n(x - k)} ${n(y + k)}" /></g>`;
  }
  if (hit.kind === "intersection") {
    return `<path ${own} d="M${n(x - r)} ${n(y - r)} L${n(x + r)} ${n(y + r)} M${n(x + r)} ${n(y - r)} L${n(x - r)} ${n(y + r)}" />`;
  }
  // Apparent intersection: AutoCAD's mark, an X in a box (the X alone is a real Intersection).
  if (hit.kind === "apparent") {
    const k = r * 0.6;
    return `<g ${own}><rect x="${n(x - r)}" y="${n(y - r)}" width="${n(r * 2)}" height="${n(r * 2)}" /><path d="M${n(x - k)} ${n(y - k)} L${n(x + k)} ${n(y + k)} M${n(x + k)} ${n(y - k)} L${n(x - k)} ${n(y + k)}" /></g>`;
  }
  // AutoCAD's marks: Quadrant a diamond; Tangent a circle under a line, with three dots while it waits (deferred).
  if (hit.kind === "quadrant") {
    return `<path ${own} d="M${n(x)} ${n(y - r)} L${n(x + r)} ${n(y)} L${n(x)} ${n(y + r)} L${n(x - r)} ${n(y)} Z" />`;
  }
  if (hit.kind === "tangent") {
    const k = r * 0.7;
    const dots = hit.tangentTo ? [1.6, 2.1, 2.6].map((step) => `M${n(x + r * step)} ${n(y + k)} h${n(px(0.01, zoom))}`).join(" ") : "";
    return `<g ${own}><circle cx="${n(x)}" cy="${n(y + r - k)}" r="${n(k)}" /><path d="M${n(x - r)} ${n(y + r - 2 * k)} H${n(x + r)} ${dots}" stroke-linecap="round" /></g>`;
  }
  // Geometric center: a circle round a plus, set apart from Center's circled X.
  if (hit.kind === "gcenter") {
    const k = r * 0.55;
    return `<g ${own}><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" /><path d="M${n(x - k)} ${n(y)} H${n(x + k)} M${n(x)} ${n(y - k)} V${n(y + k)}" /></g>`;
  }
  // Extension and Parallel are guides; their marks (a plus with a dotted run, a pair of slants) explain the menu rows.
  if (hit.kind === "extension") {
    const k = r * 0.45;
    return `<g ${own}><path d="M${n(x - r)} ${n(y)} h${n(k * 2)} M${n(x - r + k)} ${n(y - k)} v${n(k * 2)}" /><path d="M${n(x - r + k * 2.6)} ${n(y)} H${n(x + r)}" stroke-dasharray="${n(px(1.5, zoom))} ${n(px(1.5, zoom))}" /></g>`;
  }
  if (hit.kind === "parallel") {
    const k = r * 0.45;
    return `<path ${own} d="M${n(x - k - r * 0.5)} ${n(y + r)} L${n(x - k + r * 0.5)} ${n(y - r)} M${n(x + k - r * 0.5)} ${n(y + r)} L${n(x + k + r * 0.5)} ${n(y - r)}" />`;
  }
  if (hit.kind === "perpendicular") {
    return `<path ${own} d="M${n(x - r)} ${n(y - r)} V${n(y + r)} H${n(x + r)} M${n(x - r)} ${n(y)} H${n(x)} V${n(y + r)}" />`;
  }
  return `<path ${own} d="M${n(x - r)} ${n(y - r)} H${n(x + r)} L${n(x - r)} ${n(y + r)} H${n(x + r)} Z" />`;
}

/** Degrees, counter-clockwise from east with y up, the way a drafter reads it. */
export function bearingDeg(a: Point, b: Point): number {
  const deg = (Math.atan2(-(b.yIn - a.yIn), b.xIn - a.xIn) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function formatAngle(deg: number): string {
  const tenth = Math.round(deg * 10) / 10;
  return `${tenth % 1 === 0 ? tenth.toFixed(0) : tenth.toFixed(1)}°`;
}

/**
 * A length on the paper, said the way the sheet measures it: feet and inches
 * once the Underlay has a Drawing Scale, paper inches until then.
 */
export function formatLength(paperIn: number, paperInPerWorldIn: number | null): string {
  if (paperInPerWorldIn && paperInPerWorldIn > 0) {
    return formatFeetInches(paperIn / paperInPerWorldIn);
  }
  return `${paperIn.toFixed(2)}"`;
}

/**
 * What he types in the Distance pill, as paper inches. On a Sheet with a
 * Drawing Scale he types the real length: a bare number is feet, and `12'6"`,
 * `12' 6`, `6"` and `12.5'` all read the way a tape does. With no scale the
 * number is paper inches. Null when it is not a length.
 */
export function parseTypedLength(text: string, paperInPerWorldIn: number | null): number | null {
  const raw = straightQuotes(text.trim()).replace(/\s+/g, " ");
  if (!raw) {
    return null;
  }
  const scaled = Boolean(paperInPerWorldIn && paperInPerWorldIn > 0);
  // Inches may carry a fraction, as Plot writes them back: 21'-4 1/8" (round 7 review).
  const tape = /^(?:(\d+(?:\.\d+)?)\s*(?:'|ft)\s*-?\s*)?(?:(\d+(?:\.\d+)?)?\s*(?:(\d+)\/(\d+))?\s*(?:"|in)?)?$/i.exec(raw);
  let worldIn: number | null = null;
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const value = Number(raw);
    worldIn = scaled ? value * 12 : value;
  } else if (tape && (tape[1] !== undefined || tape[2] !== undefined || tape[3] !== undefined)) {
    const fraction = tape[3] !== undefined && Number(tape[4]) > 0 ? Number(tape[3]) / Number(tape[4]) : 0;
    worldIn = Number(tape[1] ?? 0) * 12 + Number(tape[2] ?? 0) + fraction;
  }
  if (worldIn === null || !Number.isFinite(worldIn) || worldIn <= 0) {
    return null;
  }
  return scaled ? worldIn * paperInPerWorldIn! : worldIn;
}

/** A typed length that may be zero or carry a leading minus, for one part of a coordinate. */
export function parseSignedLength(text: string, paperInPerWorldIn: number | null): number | null {
  const raw = text.trim();
  const negative = raw.startsWith("-");
  const body = negative ? raw.slice(1).trim() : raw;
  if (/^0*(?:\.0*)?$/.test(body) && body !== "") return 0;
  const value = parseTypedLength(body, paperInPerWorldIn);
  return value === null ? null : negative ? -value : value;
}

export type TypedPoint = { readonly kind: "relative"; readonly dx: number; readonly dy: number } | { readonly kind: "absolute" };

/**
 * A point typed as AutoCAD reads it with Dynamic Input on (Autodesk Help, "Coordinate Entry with
 * Dynamic Input"; "About Entering 2D Polar Coordinates"): for a next point, `x,y` and `@x,y` are
 * relative to the last point, `distance<angle` and `@distance<angle` are polar from it (degrees,
 * counterclockwise from the X axis, a minus sign clockwise), and `#` asks for an absolute point.
 * `dx`, `dy` are paper inches with y up, as a drafter reads them. Null when it is not a point.
 */
export function parseTypedPoint(text: string, paperInPerWorldIn: number | null): TypedPoint | null {
  const raw = straightQuotes(text.trim());
  if (raw.startsWith("#")) return /[,<]/.test(raw) ? { kind: "absolute" } : null;
  const body = raw.startsWith("@") ? raw.slice(1) : raw;
  const polar = /^([^<,]+)<\s*(-?\d+(?:\.\d+)?)\s*°?$/.exec(body);
  if (polar) {
    const dist = parseSignedLength(polar[1]!, paperInPerWorldIn);
    const deg = Number(polar[2]);
    if (dist === null || !Number.isFinite(deg)) return null;
    const rad = (deg * Math.PI) / 180;
    return { kind: "relative", dx: dist * Math.cos(rad), dy: dist * Math.sin(rad) };
  }
  const parts = body.split(",");
  if (parts.length !== 2) return null;
  const dx = parseSignedLength(parts[0]!, paperInPerWorldIn);
  const dy = parseSignedLength(parts[1]!, paperInPerWorldIn);
  return dx === null || dy === null ? null : { kind: "relative", dx, dy };
}

/**
 * One blue pill, centered on `center`, turned to `turnDeg` (screen degrees, y
 * down) but never upside down. White 10.5 px text, 16 px tall.
 */
export function pillSvg(center: { x: number; y: number }, text: string, turnDeg: number, zoom: number): string {
  // Upright on the screen: a turned view turns the plan under the pill.
  const view = liveViewportTurn();
  let turn = ((((turnDeg + view) % 360) + 540) % 360) - 180;
  if (turn > 90) {
    turn -= 180;
  } else if (turn < -90) {
    turn += 180;
  }
  turn -= view;
  const h = px(16, zoom);
  const w = px(Math.max(28, text.length * 6.2 + 14), zoom);
  const font = px(10.5, zoom);
  return `<g ${sized(center, zoom)}><g class="draft-pill" transform="translate(${n(center.x)} ${n(center.y)}) rotate(${n(turn)})"><rect x="${n(-w / 2)}" y="${n(-h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}" /><text x="0" y="${n(font * 0.36)}" font-size="${n(font)}" text-anchor="middle">${text}</text></g></g>`;
}

/**
 * Rayon's segment readout: the length pill at the middle, pushed off to one
 * side, and the angle pill beside the start point on the other side.
 */
export function segmentPillsSvg(a: Point, b: Point, zoom: number, scale: number | null): string {
  const lengthIn = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  if (lengthIn * PX_PER_IN * Math.max(zoom, FLOOR_ZOOM) < 6) {
    return "";
  }
  const A = at(a);
  const B = at(b);
  const turn = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI;
  const ux = (B.x - A.x) / (lengthIn * PX_PER_IN);
  const uy = (B.y - A.y) / (lengthIn * PX_PER_IN);
  // The normal that points up the screen, so the length reads above the line.
  let nx = uy;
  let ny = -ux;
  const up = planDeltaToScreen(nx, ny);
  if (up.dy > 1e-9 || (Math.abs(up.dy) <= 1e-9 && up.dx < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const off = px(14, zoom);
  const mid = { x: (A.x + B.x) / 2 + nx * off, y: (A.y + B.y) / 2 + ny * off };
  const back = px(22, zoom);
  const angleAt = { x: A.x - ux * back - nx * off, y: A.y - uy * back - ny * off };
  return (
    pillSvg(mid, formatLength(lengthIn, scale), turn, zoom) + pillSvg(angleAt, formatAngle(bearingDeg(a, b)), 0, zoom)
  );
}

/**
 * One side of a turned Rectangle: its length along the side, on the face away
 * from `inside` (the box's middle), with no bearing: the turn is the building's.
 */
export function sidePillSvg(a: Point, b: Point, inside: Point, zoom: number, scale: number | null): string {
  const lengthIn = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  if (lengthIn * PX_PER_IN * Math.max(zoom, FLOOR_ZOOM) < 6) {
    return "";
  }
  const A = at(a);
  const B = at(b);
  const C = at(inside);
  const ux = (B.x - A.x) / (lengthIn * PX_PER_IN);
  const uy = (B.y - A.y) / (lengthIn * PX_PER_IN);
  let nx = uy;
  let ny = -ux;
  const mx = (A.x + B.x) / 2;
  const my = (A.y + B.y) / 2;
  if ((C.x - mx) * nx + (C.y - my) * ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  let turn = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI;
  // Words never read upside down.
  if (turn > 90) turn -= 180;
  if (turn <= -90) turn += 180;
  const off = px(14, zoom);
  return pillSvg({ x: mx + nx * off, y: my + ny * off }, formatLength(lengthIn, scale), turn, zoom);
}

/** Rectangle readout: width under the bottom edge, height beside the left edge. */
export function boxPillsSvg(a: Point, b: Point, zoom: number, scale: number | null): string {
  const x0 = Math.min(a.xIn, b.xIn) * PX_PER_IN;
  const x1 = Math.max(a.xIn, b.xIn) * PX_PER_IN;
  const y0 = Math.min(a.yIn, b.yIn) * PX_PER_IN;
  const y1 = Math.max(a.yIn, b.yIn) * PX_PER_IN;
  const off = px(14, zoom);
  const wIn = (x1 - x0) / PX_PER_IN;
  const hIn = (y1 - y0) / PX_PER_IN;
  const floor = 6 / PX_PER_IN / Math.max(zoom, FLOOR_ZOOM);
  const width = wIn > floor ? pillSvg({ x: (x0 + x1) / 2, y: y1 + off }, formatLength(wIn, scale), 0, zoom) : "";
  const height = hIn > floor ? pillSvg({ x: x0 - off, y: (y0 + y1) / 2 }, formatLength(hIn, scale), -90, zoom) : "";
  return width + height;
}

/**
 * Enter in the Angle field places the point, as Enter in Distance does (2, Tab, 90, Enter used to do
 * nothing). A blank length takes the keys first: an angle alone places no point.
 */
export function enterFromAngle(angle: HTMLInputElement | null, distance: HTMLInputElement | null): void {
  angle?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !distance) return;
    event.preventDefault();
    event.stopPropagation();
    distance.focus();
    // The same key, handed on to Distance.
    if (distance.value.trim() !== "") distance.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, bubbles: true, cancelable: true }));
  });
}
