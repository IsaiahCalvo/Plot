import { bindHoverHalo } from "./mark-halo.ts";
import { picksOn } from "../document/edit-shared.ts";
import { overrideRefuses, spendSnapOverride, takeFromBase, throughFrom, throughMid, trackingActive, trackingDistance, endTracking, typedPointFilter } from "./snap-override.ts";
import { tangentTarget } from "../document/curve-actions.ts";
import type { Shape } from "../document/shapes.ts";
import type { Point } from "../document/geom.ts";
import { isEllipse } from "../document/ellipse.ts";
import { canOffset, offsetRefusal } from "../document/edit-offset.ts";
import { PX_PER_IN } from "./camera.ts";
import { liveViewportTurn } from "./viewport-camera.ts";
import { turnedMarquee } from "../document/select.ts";
import { flipMode, marqueeMode } from "../document/drawing-geometry.ts";
import { pickBoxClass, pickDash, watchFlip } from "./marquee-flip.ts";
import { formatLength, parseTypedLength, parseTypedPoint, px } from "./canvas-feedback.ts";
import { lengthOf } from "../document/edit-lengthen.ts";
import {
  currentItems, editDesk, finishPicking, paintPreview, repaint, say, scaleOf, send, sendVerb, setPicks, snapped, syncEditCommand, type EditDesk,
  lastEditSnap,
} from "./edit-command.ts";
import { arrayRefusal, planFor } from "./edit-commit.ts";
import { clickPick, dragPick, itemAt, shapeAt } from "./edit-pick.ts";
import { editOverlay, paintEditOverlay } from "./edit-preview.ts";
import { isEditTool, type EditTool } from "./edit-spec.ts";
import { paintMinimap } from "./minimap.ts";
import { paintSelectionBar } from "./selection-bar.ts";
import { editSession, endEdit, modeOf, numberArg, rawArg, setArg, type EditSession } from "./edit-state.ts";
import { lassoClick } from "./select-options.ts";
import { nextFill, paintForTool } from "../document/tool-settings.ts";
import { toolSettings } from "./tool-settings-client.ts";
import { armTool, cameraApi } from "../shell/contracts.ts";
import { cropPlanTo } from "./crop-plan.ts";
import { commitPathArray, pathArrayClick } from "./path-array-ui.ts";
import type { PickItem } from "../document/select.ts";
import { screenMatrix } from "./screen-matrix.ts";
import { unlessTwoFingers } from "./two-fingers.ts";

/**
 * The pointer side of an edit command. It listens on the Viewport in the
 * capture phase, so while an edit tool is armed the desk's own pick, marquee
 * and move gestures stand aside.
 */

const DRAG_PX = 5;
const OFFSET_ASK = "Click a Line, Wall, Polyline, Rectangle, Circle, Ellipse or Arc";
const TWO_POINT: readonly EditTool[] = ["move", "copy", "stretch", "rotate", "scale", "mirror", "array", "polar"];
const WORD: Partial<Record<EditTool, string>> = {
  move: "Moved", copy: "Copied", stretch: "Stretched", rotate: "Rotated", scale: "Scaled", mirror: "Mirrored", array: "Array made", polar: "Polar array made",
};

/** Enter or Done. True when it did something; false means there was nothing to commit. */
export function commitTyped(useFallback = true): boolean {
  const d = editDesk();
  const s = editSession();
  if (!d || !s) return false;
  if (s.picking) {
    if (currentItems().length === 0) return false;
    finishPicking();
    return true;
  }
  // .x or .y typed at a point prompt: AutoCAD's point filters, for the next click.
  if (TWO_POINT.includes(s.tool) && typedPointFilter(rawArg("distance"))) {
    setArg("distance", "");
    s.typed = (s.typed ?? []).filter((k) => k !== "distance");
    repaint();
    return true;
  }
  if (TWO_POINT.includes(s.tool) && trackingActive()) {
    // TRACKING: a distance adds a point square from the last; Enter with nothing typed ends it there,
    // and the command takes that point as typed (a zero offset from it).
    const typed = rawArg("distance");
    if (typed !== "") {
      const len = parseTypedLength(typed, scaleOf(d.sheet));
      if (len !== null && trackingDistance(len, s.cursor)) {
        setArg("distance", "");
        s.typed = (s.typed ?? []).filter((k) => k !== "distance");
      }
      repaint();
      return true;
    }
    if (!endTracking()) {
      repaint();
      return true;
    }
    if (s.points.length === 0) {
      // The base point: placed as a click there.
      const at = takeFromBase();
      if (at) pointTool(d, at);
      return true;
    }
    setArg("distance", "@0,0");
  }
  const base = s.points[0];
  if (base && TWO_POINT.includes(s.tool)) {
    // A pill he typed in but Plot cannot read keeps the command open and says so, never moves by 0.
    const distance = rawArg("distance");
    // A typed point (x,y  @x,y  distance<angle) from the base point; # asks for an absolute one, and Plot keeps no origin.
    const point = /[,<@#]/.test(distance) ? parseTypedPoint(distance, scaleOf(d.sheet)) : null;
    if (/[,<@#]/.test(distance) && point?.kind !== "relative") {
      say(point ? "Type a point from the base point: x,y or distance<angle" : "Type x,y or distance<angle, from the base point", "error");
      return true;
    }
    const typedLength = distance === "" || point ? null : parseTypedLength(distance, scaleOf(d.sheet));
    if (distance !== "" && !point && (typedLength === null || !(typedLength > 0))) {
      say("Type a distance above 0, like 2 or 1/2", "error");
      return true;
    }
    const angle = rawArg("angle");
    if (angle !== "" && !Number.isFinite(Number(angle))) {
      say("Type an angle in degrees, like 90", "error");
      return true;
    }
    const grid = s.tool === "array" ? arrayRefusal(scaleOf(d.sheet)) : null;
    if (grid) {
      say(grid, "error");
      return true;
    }
    const items = currentItems();
    const plan = planFor({ tool: s.tool, items, picks: picksOn(d.sheet, d.document.devices, items), base, cursor: s.cursor, scale: scaleOf(d.sheet), useFallback });
    if (!plan) {
      say(s.tool === "scale" ? "Type a scale factor above 0" : s.tool === "array" && Math.round(numberArg("rows")) !== 1 ? (modeOf("array") === "distribute" ? "Pick the far corner of the grid, or type the gaps" : "Pick the corner of the next cell, or type the gaps") : s.tool === "array" || s.tool === "polar" ? "Count runs from 2 to 100" : "Type a value in the pill, or click a point", "error");
      return true;
    }
    // FROM's offset was read into the plan: its base is spent.
    takeFromBase();
    if (s.grip && (s.gripCopy || s.ctrl)) {
      gripCopy(s, plan, base, items);
      return true;
    }
    if (s.tool === "copy") {
      // AutoCAD's COPY repeats (COPYMODE 0, its default): each copy goes from the same base
      // point and the same originals, until Enter or Esc ends it.
      const ok = sendVerb(plan.verb, WORD.copy!, false);
      const next = editSession();
      if (ok && next) {
        next.points = [base];
        next.copies = (next.copies ?? 0) + 1;
        setPicks(items);
      }
      return true;
    }
    sendVerb(plan.verb, WORD[s.tool] ?? "Done");
    return true;
  }
  if (s.tool === "join" || s.tool === "explode") {
    sendVerb({ verb: s.tool, items: currentItems() }, s.tool === "join" ? "Joined" : "Exploded");
    return true;
  }
  if (s.tool === "patharray") return commitPathArray();
  return false;
}

/**
 * A grip copy (Autodesk, "About Making Multiple Copies With Grips"): the originals stay, the copy is
 * left, and the mode waits for the next one from the same grip, until Enter, Space or Esc. The
 * first copy's offset or angle is kept for Ctrl's offset and rotation snap.
 */
function gripCopy(s: EditSession, plan: NonNullable<ReturnType<typeof planFor>>, base: Point, items: readonly PickItem[]): void {
  const verb = plan.verb;
  const step = verb.verb === "copy" || verb.verb === "stretch" ? { dx: verb.dxIn, dy: verb.dyIn } : verb.verb === "rotate" ? { deg: verb.deg } : null;
  const ok = sendVerb(verb, "Copied", false);
  const next = editSession();
  if (!ok || !next) return;
  next.points = [base];
  next.cursor = base;
  next.copies = (next.copies ?? 0) + 1;
  next.gripCopy = true;
  if (!next.gripStep && step) next.gripStep = step;
  setPicks(items);
  repaint();
}

/** Ctrl after the first grip copy: the point lands on a whole number of steps from the grip (offset snap, rotation snap). */
export function gripSnap(s: EditSession, point: Point, ctrl: boolean): Point {
  const base = s.points[0];
  const step = s.gripStep;
  if (!ctrl || !s.grip || !base || !step) return point;
  if ("deg" in step) {
    if (Math.abs(step.deg) < 1e-6) return point;
    // The model turns clockwise; the screen bearing runs the other way.
    const unit = -step.deg;
    const r = Math.hypot(point.xIn - base.xIn, point.yIn - base.yIn);
    const at = (Math.atan2(-(point.yIn - base.yIn), point.xIn - base.xIn) * 180) / Math.PI;
    const k = Math.round(at / unit) || 1;
    const rad = (k * unit * Math.PI) / 180;
    return { xIn: base.xIn + Math.cos(rad) * r, yIn: base.yIn - Math.sin(rad) * r };
  }
  const len2 = step.dx * step.dx + step.dy * step.dy;
  if (len2 < 1e-9) return point;
  const k = Math.max(1, Math.round(((point.xIn - base.xIn) * step.dx + (point.yIn - base.yIn) * step.dy) / len2));
  return { xIn: base.xIn + k * step.dx, yIn: base.yIn + k * step.dy };
}

/** Where the first corner of a Zoom window was pressed, for a drag. */
let zoomDown: { x: number; y: number } | null = null;

/**
 * AutoCAD's ZOOM Window: the area between the two corners fills the view. The corners are on the
 * Sheet, so a wheel turn between them still zooms to what he framed.
 */
/** Zoom window and Crop plan both take a window: two clicks, or one drag. */
function isWindowTool(tool: string): boolean {
  return tool === "zoomwindow" || tool === "cropplan";
}

function windowTo(d: EditDesk, a: Point, b: Point): void {
  if (editSession()?.tool === "cropplan") cropPlanTo(a, b);
  else zoomWindowTo(d, a, b);
}

function zoomWindowTo(d: EditDesk, a: Point, b: Point): void {
  const s = editSession();
  const ctm = screenMatrix(editOverlay(d.desk, d.sheet));
  if (!s || !ctm) return;
  const client = (p: Point) => new DOMPoint(p.xIn * PX_PER_IN, p.yIn * PX_PER_IN).matrixTransform(ctm);
  const [p, q] = [client(a), client(b)];
  const box = { left: Math.min(p.x, q.x), top: Math.min(p.y, q.y), right: Math.max(p.x, q.x), bottom: Math.max(p.y, q.y) };
  if (box.right - box.left < DRAG_PX || box.bottom - box.top < DRAG_PX) {
    s.points = [];
    s.cursor = null;
    say("Pick two corners apart to frame the area");
    repaint();
    return;
  }
  endEdit();
  paintEditOverlay(editOverlay(d.desk, d.sheet), "", "", d.zoom());
  cameraApi.peek()?.zoomToClientBox(box, { fill: 1, window: true });
  armTool.peek()?.("select");
}

/**
 * LENGTHEN: with nothing typed a click reports the length, as AutoCAD's first pick does; with a
 * Change (Delta, below 0 shortens), a Percent or a Total, the end nearest the click moves.
 */
function lengthenClick(d: EditDesk, shape: Shape, point: Point): void {
  const scale = scaleOf(d.sheet);
  const length = lengthOf(shape.geom);
  if (length === null) {
    say(shape.geom.kind === "polyline" || shape.geom.kind === "rectangle" || shape.geom.kind === "circle" || isEllipse(shape.geom) ? "Lengthen leaves closed Annotations alone" : "Click a Line, an open Polyline or an Arc", "error");
    return;
  }
  const mode = modeOf("lengthen") === "percent" ? "percent" : modeOf("lengthen") === "total" ? "total" : "delta";
  const raw = rawArg(mode === "delta" ? "change" : mode).trim();
  const words = (paperIn: number): string => formatLength(paperIn, scale);
  if (raw === "") {
    say(`Length ${words(length)}`);
    return;
  }
  let value: number | null;
  if (mode === "percent") value = Number(raw.replace(/%$/, ""));
  else {
    const minus = raw.startsWith("-");
    const size = parseTypedLength(minus ? raw.slice(1) : raw, scale);
    value = size === null ? null : minus ? -size : size;
  }
  if (value === null || !Number.isFinite(value) || (mode !== "delta" && !(value > 0))) {
    say(mode === "percent" ? "Type a percent above 0, like 150" : "Type a length, like 2' or -6\"", "error");
    return;
  }
  sendVerb({ verb: "lengthen", shapeId: shape.id, point, mode, value }, "Lengthened", false);
}

/**
 * AutoCAD's BREAK (Autodesk Help, "To Break an Object"): "the point at which you select the object is
 * the first break point"; the next click is the second, anywhere (its nearest point on the Shape
 * counts). F takes a new first point; @ breaks at the first point with no gap.
 */
function breakClick(d: EditDesk, shape: Shape | null, point: Point): void {
  const s = editSession()!;
  const picked = s.shapes[0] && d.sheet.shapes.some((one) => one.id === s.shapes[0]) ? s.shapes[0] : null;
  if (!picked) {
    if (!shape) {
      say("Click a Line, Polyline, Rectangle, Circle, Arc or curve");
      return;
    }
    s.shapes = [shape.id];
    s.clicks = [point];
    s.cursor = point;
    repaint();
    return;
  }
  if (s.refirst) {
    s.refirst = false;
    s.clicks = [point];
    repaint();
    return;
  }
  sendVerb({ verb: "break", shapeId: picked, point: s.clicks?.[0] ?? point, second: point, mode: "gap" }, "Broke the Annotation", false);
}

/**
 * AutoCAD's ALIGN (Autodesk Help, "ALIGN (Command)"): "The first source and destination point pair
 * moves the selected objects"; the second pair "rotates" them, and "The distance between the first
 * and second destination points can be used to scale the selected objects by reference" when Scale
 * is on. Enter after the first pair only moves.
 */
function alignPoint(point: Point): void {
  const s = editSession()!;
  s.points.push(point);
  s.cursor = point;
  if (s.points.length < 4) {
    repaint();
    return;
  }
  commitAlign();
}

export function commitAlign(): boolean {
  const s = editSession();
  if (!s || s.tool !== "align") return false;
  const [a, b, c, d] = s.points;
  if (a && b && !c) {
    return sendVerb({ verb: "move", items: currentItems(), dxIn: b.xIn - a.xIn, dyIn: b.yIn - a.yIn }, "Aligned", true);
  }
  if (a && b && c && d) {
    const ok = sendVerb({ verb: "match", items: currentItems(), from: [a, c], to: [b, d], scale: modeOf("alignscale") === "yes" }, "Aligned", true);
    if (!ok) {
      s.points = [];
      repaint();
    }
    return ok;
  }
  return false;
}

/** Break with two points: @ (AutoCAD's "@0,0") breaks at the first point; F takes a new first point. */
export function breakKey(key: string): boolean {
  const s = editSession();
  const d = editDesk();
  if (!s || !d || s.tool !== "break" || modeOf("break") !== "gap" || !s.shapes[0]) return false;
  if (key === "@") {
    const first = s.clicks?.[0];
    if (first) sendVerb({ verb: "break", shapeId: s.shapes[0], point: first, second: first, mode: "gap" }, "Split the Annotation", false);
    return true;
  }
  if (key === "f" || key === "F") {
    s.refirst = true;
    repaint();
    return true;
  }
  return false;
}

/** Fillet and Chamfer take two Lines, or two sides of one Polyline or Rectangle; Fillet takes Arcs and Circles too. */
const CORNER_KINDS: ReadonlySet<string> = new Set(["line", "polyline", "rectangle"]);
const FILLET_KINDS: ReadonlySet<string> = new Set(["line", "polyline", "rectangle", "arc", "circle"]);
const CORNER_ASK = "Click a Line or a side of a Polyline";
const FILLET_ASK = "Click a Line, Arc, Circle or a side of a Polyline";
const WHOLE_ASK = "Click a Polyline or a Rectangle";
const TOUCH_ASK = "Click a Line, Polyline side, Arc or Circle";

/** AutoCAD's CIRCLE TTR and TTT: each click picks a Shape the Circle touches, and where. */
function tangentClick(d: EditDesk, tool: "ttr" | "ttt", shape: Shape | null, point: Point): void {
  const s = editSession()!;
  if (!shape || !tangentTarget(shape, point)) {
    say(TOUCH_ASK);
    return;
  }
  s.shapes = [...s.shapes, shape.id];
  s.clicks = [...(s.clicks ?? []), point];
  if (s.shapes.length < (tool === "ttr" ? 2 : 3)) {
    repaint();
    return;
  }
  const picks = s.shapes.map((shapeId, i) => ({ shapeId, at: s.clicks![i]! }));
  const radius = tool === "ttr" ? (lengthArg("radius", scaleOf(d.sheet)) ?? 0.25) : undefined;
  // It is a Circle, so it draws in the look Circle drew in last.
  const { stroke } = paintForTool(toolSettings(), "circle");
  send({ type: "drawTangentCircle", sheetId: d.sheet.id, picks, stroke, ...nextFill(toolSettings(), "circle"), ...(radius !== undefined ? { radiusIn: radius } : {}) }, "Circle drawn", true);
}

function lengthArg(key: "distance" | "radius" | "length", scale: number | null): number | null {
  const raw = rawArg(key);
  if (raw === "") return key === "distance" ? null : numberArg(key);
  // A typed 0 is AutoCAD's sharp corner for Fillet and Chamfer; it read as nothing and drew the 0.25 default.
  if (key !== "length" && /^0*\.?0*\s*("|in|'|ft)?$/i.test(raw) && /0/.test(raw)) return 0;
  return parseTypedLength(raw, scale);
}

function clickTool(d: EditDesk, tool: EditTool, point: Point): void {
  const s = editSession()!;
  const shape = shapeAt(d.sheet, point, d.zoom());
  const scale = scaleOf(d.sheet);
  if (tool === "offset" && s.shapes.length === 1) {
    // AutoCAD's OFFSET: the second click is the side; a typed distance sets how far, else the click does.
    const typed = lengthArg("distance", scale);
    send({ type: "offsetLine", sheetId: d.sheet.id, shapeId: s.shapes[0]!, through: point, ...(typed !== null ? { distanceIn: typed } : {}) }, "Offset", false);
    return;
  }
  if (tool === "ttr" || tool === "ttt") {
    tangentClick(d, tool, shape, point);
    return;
  }
  if (tool === "break" && modeOf("break") === "gap") {
    breakClick(d, shape, point);
    return;
  }
  const whole = (tool === "fillet" || tool === "chamfer") && modeOf("corners") === "polyline";
  if (!shape) {
    say(tool === "offset" ? OFFSET_ASK : whole ? WHOLE_ASK : tool === "fillet" ? FILLET_ASK : tool === "chamfer" ? CORNER_ASK : "Click an Annotation");
    return;
  }
  if (whole) {
    if (shape.geom.kind !== "polyline" && shape.geom.kind !== "rectangle") {
      say(WHOLE_ASK);
      return;
    }
    const size = lengthArg(tool === "fillet" ? "radius" : "distance", scale) ?? 0.25;
    const action = tool === "fillet"
      ? { type: "filletPolyline" as const, sheetId: d.sheet.id, shapeId: shape.id, radiusIn: size }
      : { type: "chamferPolyline" as const, sheetId: d.sheet.id, shapeId: shape.id, distanceIn: size };
    send(action, tool === "fillet" ? "Fillet" : "Chamfer", true);
    return;
  }
  if (tool === "offset") {
    if (!canOffset(shape)) {
      say(offsetRefusal(shape.geom.kind));
      return;
    }
    s.shapes = [shape.id];
    repaint();
    return;
  }
  if (tool === "matchprop") {
    // The first click is the source; every click after it takes the source's properties.
    const source = s.shapes[0];
    if (!source || !d.sheet.shapes.some((one) => one.id === source)) {
      s.shapes = [shape.id];
      repaint();
      return;
    }
    if (shape.id === source) return;
    sendVerb({ verb: "matchProps", shapeId: shape.id, sourceId: source }, "Matched properties", false);
    const next = editSession();
    if (next) next.shapes = [source];
    repaint();
    return;
  }
  if (tool === "lengthen") {
    lengthenClick(d, shape, point);
    return;
  }
  if (tool === "extend") sendVerb({ verb: "extend", shapeId: shape.id, point }, "Extended", false);
  else if (tool === "break") sendVerb({ verb: "break", shapeId: shape.id, point, mode: modeOf("break") === "crossings" ? "crossings" : "point" }, "Split the Annotation", false);
  else if (tool === "divide") {
    const byLength = modeOf("divide") === "length";
    const size = byLength ? lengthArg("length", scale) : null;
    sendVerb({ verb: "divide", shapeId: shape.id, ...(byLength ? { distanceIn: size ?? NaN } : { count: numberArg("count") }) }, "Divided", false);
  } else if (!(tool === "fillet" ? FILLET_KINDS : CORNER_KINDS).has(shape.geom.kind)) {
    say(tool === "fillet" ? FILLET_ASK : CORNER_ASK);
  } else if (s.shapes.length === 0) {
    s.shapes = [shape.id];
    s.clicks = [point];
    repaint();
  } else if (s.shapes[0] !== shape.id || shape.geom.kind !== "line") {
    // A second click on the same Polyline or Rectangle is its other side: AutoCAD fillets that corner (sweep 6).
    const size = lengthArg(tool === "fillet" ? "radius" : "distance", scale) ?? 0.25;
    // Each Line keeps the part he clicked, as in AutoCAD.
    const at = { firstAt: s.clicks?.[0] ?? point, secondAt: point };
    const action = tool === "fillet"
      ? { type: "filletLines" as const, sheetId: d.sheet.id, firstId: s.shapes[0]!, secondId: shape.id, radiusIn: size, ...at }
      : { type: "chamferLines" as const, sheetId: d.sheet.id, firstId: s.shapes[0]!, secondId: shape.id, distanceIn: size, ...at };
    send(action, tool === "fillet" ? "Fillet" : "Chamfer", true);
  }
}

function pointTool(d: EditDesk, point: Point): void {
  const s = editSession()!;
  if (!TWO_POINT.includes(s.tool)) return;
  if (s.grip && s.gripRebase) {
    // The new base point: the grip's points still move, from here (AutoCAD's Base point option).
    s.gripRebase = false;
    s.points = [point];
    s.cursor = point;
    s.gripStep = undefined;
    repaint();
    return;
  }
  s.points.push(point);
  s.cursor = point;
  if (s.points.length === 1) {
    s.active = s.tool === "rotate" ? "angle" : s.tool === "scale" ? "factor" : s.tool === "polar" ? "count" : s.tool === "array" ? "count" : s.tool === "mirror" ? null : "distance";
    repaint();
    return;
  }
  s.points.pop();
  if (!commitTyped(false)) repaint();
}

export function bindEditCommand(input: EditDesk & { tool: string }): void {
  syncEditCommand(input, input.tool);
  paintMinimap();
  paintSelectionBar();
  input.desk.addEventListener("scroll", () => { paintMinimap(); paintSelectionBar(); }, { passive: true });
  bindHoverHalo(input.desk);
  if (!isEditTool(input.tool)) return;
  const vp = input.viewport;
  let press: { x: number; y: number; at: Point } | null = null;
  /** Space swapped Window and Crossing during this box. */
  let flipped = false;
  const paintPressBox = (from: Point, to: Point): void => {
    const z = input.zoom();
    const turn = liveViewportTurn();
    // A turned view: the box is square to the screen, so on the plan it is turned.
    const turned = turn ? turnedMarquee(turn, from, to) : null;
    const mode = flipMode(turned ? turned.mode : marqueeMode(from.xIn, to.xIn), flipped);
    const look = `class="edit-marquee ${pickBoxClass(mode)}" stroke-width="${px(1, z)}"${mode === "crossing" ? ` stroke-dasharray="${pickDash(mode, z)}"` : ""}`;
    const shape = turned
      ? `<polygon ${look} points="${turned.quad.map((p) => `${p.xIn * PX_PER_IN},${p.yIn * PX_PER_IN}`).join(" ")}" />`
      : `<rect ${look} x="${Math.min(from.xIn, to.xIn) * PX_PER_IN}" y="${Math.min(from.yIn, to.yIn) * PX_PER_IN}" width="${Math.abs(to.xIn - from.xIn) * PX_PER_IN}" height="${Math.abs(to.yIn - from.yIn) * PX_PER_IN}" />`;
    paintEditOverlay(editOverlay(input.desk, input.sheet), "", shape, z);
  };
  vp.addEventListener("pointerdown", (event) => {
    const now = editSession();
    if (!now || event.button !== 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // A finger's point waits until it is alone: two fingers zoom and set none. A pick follows the finger from the start.
    if (now.picking) setsPoint(event);
    else unlessTwoFingers(event, () => setsPoint(event));
  }, true);
  const setsPoint = (event: PointerEvent): void => {
    const s = editSession();
    if (!s || !vp.isConnected) return;
    const raw = input.pointFromEvent(event);
    if (isWindowTool(s.tool)) {
      const first = s.points[0];
      if (first) windowTo(input, first, raw);
      else {
        s.points = [raw];
        s.cursor = raw;
        zoomDown = { x: event.clientX, y: event.clientY };
        repaint();
      }
      return;
    }
    if (s.picking && s.lasso) {
      lassoClick(raw);
      return;
    }
    if (s.picking) {
      press = { x: event.clientX, y: event.clientY, at: raw };
      flipped = false;
      let last = raw;
      const follow = (move: PointerEvent): void => void (last = input.pointFromEvent(move));
      vp.addEventListener("pointermove", follow, true);
      for (const over of ["pointerup", "pointercancel"]) window.addEventListener(over, () => vp.removeEventListener("pointermove", follow, true), { once: true });
      watchFlip(() => {
        flipped = !flipped;
        if (press) paintPressBox(press.at, last);
      });
      vp.setPointerCapture?.(event.pointerId);
      return;
    }
    s.ctrl = event.ctrlKey || event.metaKey;
    // Break's second point takes object snaps, as AutoCAD's does; the first is the pick itself.
    const takesSnap = s.tool === "align" || TWO_POINT.includes(s.tool) || (s.tool === "break" && s.shapes.length > 0);
    const clicked = takesSnap ? snapped(raw, event.shiftKey) : raw;
    // A single snap (END, MID...) that found nothing of its kind leaves the point unplaced.
    if (takesSnap && overrideRefuses(lastEditSnap())) return;
    // TT's point, FROM's base and M2P's first point are clicks that place nothing yet.
    const via = takesSnap ? throughFrom(clicked) : clicked;
    const at = via && takesSnap ? throughMid(via) : via;
    if (takesSnap) spendSnapOverride();
    if (!at) {
      repaint();
      return;
    }
    if (s.tool === "align") alignPoint(at);
    else if (TWO_POINT.includes(s.tool)) pointTool(input, gripSnap(s, at, s.ctrl));
    else if (s.tool === "patharray") pathArrayClick(input, at);
    else clickTool(input, s.tool, at);
  };
  vp.addEventListener("pointermove", (event) => {
    const s = editSession();
    if (!s) return;
    const raw = input.pointFromEvent(event);
    if (isWindowTool(s.tool)) {
      if (s.points[0]) {
        s.cursor = raw;
        paintPreview();
      }
      return;
    }
    if (s.picking && s.lasso) {
      s.cursor = raw;
      paintPreview();
      return;
    }
    if (press) {
      paintPressBox(press.at, raw);
      return;
    }
    // Offset's side: a ghost of the copy follows the pointer (D#9), as AutoCAD's does.
    if (s.tool === "offset" && s.shapes.length === 1) {
      s.cursor = raw;
      paintPreview();
      return;
    }
    // Before the base point too, so resting on a snap point acquires it for tracking.
    if (!s.picking && (s.points.length > 0 || TWO_POINT.includes(s.tool) || s.tool === "align" || (s.tool === "break" && s.shapes.length > 0))) {
      s.cursor = gripSnap(s, snapped(raw, event.shiftKey), event.ctrlKey || event.metaKey);
      s.aim = raw;
      paintPreview();
    }
  }, true);
  // A second finger, or a press the system took: nothing is picked, and the box goes.
  vp.addEventListener("pointercancel", () => {
    zoomDown = null;
    if (!press) return;
    press = null;
    repaint();
  }, true);
  vp.addEventListener("pointerup", (event) => {
    const s = editSession();
    if (s && isWindowTool(s.tool)) {
      // A drag is the window too: let go for the opposite corner.
      const down = zoomDown;
      zoomDown = null;
      const first = s.points[0];
      if (first && down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_PX) windowTo(input, first, input.pointFromEvent(event));
      return;
    }
    if (s?.gripHeld && !press) {
      // Still holding the grip's button from the drag: a release away from where Space was pressed places it.
      const held = s.gripHeld;
      s.gripHeld = null;
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > DRAG_PX && TWO_POINT.includes(s.tool)) {
        event.stopImmediatePropagation();
        s.ctrl = event.ctrlKey || event.metaKey;
        pointTool(input, gripSnap(s, snapped(input.pointFromEvent(event), event.shiftKey), s.ctrl));
      }
      return;
    }
    if (!s || !press) return;
    event.stopImmediatePropagation();
    const start = press;
    press = null;
    const raw = input.pointFromEvent(event);
    const current = currentItems();
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_PX) {
      // Stretch keeps the last window: the points inside it are the ones that move (AutoCAD STRETCH).
      if (s.tool === "stretch") {
        const turn = liveViewportTurn();
        s.window = turn ? turnedMarquee(turn, start.at, raw).quad : [start.at, { xIn: raw.xIn, yIn: start.at.yIn }, raw, { xIn: start.at.xIn, yIn: raw.yIn }];
      }
      setPicks(dragPick(input.document, input.sheet, current, start.at, raw, flipped));
      return;
    }
    const item = itemAt(input.document, input.sheet, raw, input.zoom());
    if (item && s.tool === "stretch") {
      // Picked on its own: it moves whole ("selected individually ... are moved rather than stretched").
      const had = (s.whole ?? []).some((one) => one.kind === item.kind && one.id === item.id);
      s.whole = had ? (s.whole ?? []).filter((one) => !(one.kind === item.kind && one.id === item.id)) : [...(s.whole ?? []), item];
    }
    if (item) setPicks(clickPick(input.document, input.sheet, current, item));
    else paintPreview();
  }, true);
}
