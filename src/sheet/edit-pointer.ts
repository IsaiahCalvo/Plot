import { picksOn } from "../document/edit-shared.ts";
import { tangentTarget } from "../document/curve-actions.ts";
import type { Shape } from "../document/shapes.ts";
import type { Point } from "../document/geom.ts";
import { canOffset } from "../document/edit-offset.ts";
import { PX_PER_IN } from "./camera.ts";
import { liveViewportTurn } from "./viewport-camera.ts";
import { turnedMarquee } from "../document/select.ts";
import { parseTypedLength, px } from "./canvas-feedback.ts";
import {
  currentItems, editDesk, finishPicking, paintPreview, repaint, say, scaleOf, send, sendVerb, setPicks, snapped, syncEditCommand, type EditDesk,
} from "./edit-command.ts";
import { planFor } from "./edit-commit.ts";
import { clickPick, dragPick, itemAt, shapeAt } from "./edit-pick.ts";
import { editOverlay, paintEditOverlay } from "./edit-preview.ts";
import { isEditTool, type EditTool } from "./edit-spec.ts";
import { paintMinimap } from "./minimap.ts";
import { paintSelectionBar } from "./selection-bar.ts";
import { editSession, modeOf, numberArg, rawArg } from "./edit-state.ts";

/**
 * The pointer side of an edit command. It listens on the Viewport in the
 * capture phase, so while an edit tool is armed the desk's own pick, marquee
 * and move gestures stand aside.
 */

const DRAG_PX = 5;
const OFFSET_ASK = "Click a Line, Polyline, Rectangle, Circle or Arc";
const TWO_POINT: readonly EditTool[] = ["move", "copy", "stretch", "rotate", "scale", "mirror", "array", "polar"];
const WORD: Partial<Record<EditTool, string>> = {
  move: "Moved", copy: "Copied", stretch: "Stretched", rotate: "Rotated", scale: "Scaled", mirror: "Mirrored", array: "Array made", polar: "Polar array made",
};

/** Enter or Done. True when it did something; false means there was nothing to commit. */
export function commitTyped(): boolean {
  const d = editDesk();
  const s = editSession();
  if (!d || !s) return false;
  if (s.picking) {
    if (currentItems().length === 0) return false;
    finishPicking();
    return true;
  }
  const base = s.points[0];
  if (base && TWO_POINT.includes(s.tool)) {
    // A pill he typed in but Plot cannot read keeps the command open and says so, never moves by 0.
    const distance = rawArg("distance");
    const typedLength = distance === "" ? null : parseTypedLength(distance, scaleOf(d.sheet));
    if (distance !== "" && (typedLength === null || !(typedLength > 0))) {
      say("Type a distance above 0, like 2 or 1/2", "error");
      return true;
    }
    const angle = rawArg("angle");
    if (angle !== "" && !Number.isFinite(Number(angle))) {
      say("Type an angle in degrees, like 90", "error");
      return true;
    }
    const items = currentItems();
    const plan = planFor({ tool: s.tool, items, picks: picksOn(d.sheet, d.document.devices, items), base, cursor: s.cursor, scale: scaleOf(d.sheet) });
    if (!plan) {
      say(s.tool === "scale" ? "Type a scale factor above 0" : s.tool === "array" || s.tool === "polar" ? "Count runs from 2 to 100" : "Type a value in the pill, or click a point", "error");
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
  send({ type: "drawTangentCircle", sheetId: d.sheet.id, picks, ...(radius !== undefined ? { radiusIn: radius } : {}) }, "Circle drawn", true);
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
  const whole = (tool === "fillet" || tool === "chamfer") && modeOf("corners") === "polyline";
  if (!shape) {
    say(tool === "offset" ? OFFSET_ASK : whole ? WHOLE_ASK : tool === "fillet" ? FILLET_ASK : tool === "chamfer" ? CORNER_ASK : "Click a Shape");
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
      say(OFFSET_ASK);
      return;
    }
    s.shapes = [shape.id];
    repaint();
    return;
  }
  if (tool === "extend") sendVerb({ verb: "extend", shapeId: shape.id, point }, "Extended", false);
  else if (tool === "break") sendVerb({ verb: "break", shapeId: shape.id, point, mode: modeOf("break") === "crossings" ? "crossings" : "point" }, "Split the Shape", false);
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
  s.points.push(point);
  s.cursor = point;
  if (s.points.length === 1) {
    s.active = s.tool === "rotate" ? "angle" : s.tool === "scale" ? "factor" : s.tool === "polar" ? "count" : s.tool === "array" ? "count" : s.tool === "mirror" ? null : "distance";
    repaint();
    return;
  }
  s.points.pop();
  if (!commitTyped()) repaint();
}

export function bindEditCommand(input: EditDesk & { tool: string }): void {
  syncEditCommand(input, input.tool);
  paintMinimap();
  paintSelectionBar();
  input.desk.addEventListener("scroll", () => { paintMinimap(); paintSelectionBar(); }, { passive: true });
  if (!isEditTool(input.tool)) return;
  const vp = input.viewport;
  let press: { x: number; y: number; at: Point } | null = null;
  vp.addEventListener("pointerdown", (event) => {
    const s = editSession();
    if (!s || event.button !== 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const raw = input.pointFromEvent(event);
    if (s.picking) {
      press = { x: event.clientX, y: event.clientY, at: raw };
      vp.setPointerCapture?.(event.pointerId);
      return;
    }
    if (TWO_POINT.includes(s.tool)) pointTool(input, snapped(raw, event.shiftKey));
    else clickTool(input, s.tool, raw);
  }, true);
  vp.addEventListener("pointermove", (event) => {
    const s = editSession();
    if (!s) return;
    const raw = input.pointFromEvent(event);
    if (press) {
      const box = { x: Math.min(press.at.xIn, raw.xIn), y: Math.min(press.at.yIn, raw.yIn), w: Math.abs(raw.xIn - press.at.xIn), h: Math.abs(raw.yIn - press.at.yIn) };
      const z = input.zoom();
      const turn = liveViewportTurn();
      if (turn) {
        // A turned view: the box is square to the screen, so on the plan it is turned.
        const turned = turnedMarquee(turn, press.at, raw);
        const dash = turned.mode === "crossing" ? `stroke-dasharray="${px(3, z)} ${px(3, z)}"` : "";
        const pts = turned.quad.map((p) => `${p.xIn * PX_PER_IN},${p.yIn * PX_PER_IN}`).join(" ");
        paintEditOverlay(editOverlay(input.desk, input.sheet), "", `<polygon class="edit-marquee ${dash ? "is-crossing" : ""}" stroke-width="${px(1, z)}" ${dash} points="${pts}" />`, z);
        return;
      }
      const crossing = raw.xIn < press.at.xIn;
      paintEditOverlay(editOverlay(input.desk, input.sheet), "", `<rect class="edit-marquee ${crossing ? "is-crossing" : ""}" stroke-width="${px(1, z)}" ${crossing ? `stroke-dasharray="${px(3, z)} ${px(3, z)}"` : ""} x="${box.x * PX_PER_IN}" y="${box.y * PX_PER_IN}" width="${box.w * PX_PER_IN}" height="${box.h * PX_PER_IN}" />`, z);
      return;
    }
    // Before the base point too, so resting on a snap point acquires it for tracking.
    if (!s.picking && (s.points.length > 0 || TWO_POINT.includes(s.tool))) {
      s.cursor = snapped(raw, event.shiftKey);
      s.aim = raw;
      paintPreview();
    }
  }, true);
  vp.addEventListener("pointerup", (event) => {
    const s = editSession();
    if (s?.gripHeld && !press) {
      // Still holding the grip's button from the drag: a release away from where Space was pressed places it.
      const held = s.gripHeld;
      s.gripHeld = null;
      if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > DRAG_PX && TWO_POINT.includes(s.tool)) {
        event.stopImmediatePropagation();
        pointTool(input, snapped(input.pointFromEvent(event), event.shiftKey));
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
      setPicks(dragPick(input.document, input.sheet, current, start.at, raw));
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
