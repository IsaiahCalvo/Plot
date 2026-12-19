import type { Point } from "../document/geom.ts";
import { picksOn } from "../document/edit-shared.ts";
import { chainOn, pathSpots, pathStations, pickAnchor, type PathEnds } from "../document/edit-path-array.ts";
import { alongOf, chainLength, spotAt } from "../document/path-chain.ts";
import { translation } from "../document/edit-transform.ts";
import type { EditVerb } from "../document/edit-verbs.ts";
import { PX_PER_IN } from "./camera.ts";
import { crossSvg, formatLength, parseTypedLength, px } from "./canvas-feedback.ts";
import { currentItems, editDesk, repaint, say, scaleOf, sendVerb, type EditDesk } from "./edit-command.ts";
import { ghostSvg, paintEditOverlay, editOverlay } from "./edit-preview.ts";
import { shapeAt } from "./edit-pick.ts";
import { editSession, modeOf, numberArg, rawArg } from "./edit-state.ts";
import { pathwayUnderPointer } from "./pathway-drag.ts";

/**
 * Path array on the desk: pick Blocks, click a path, type a count or a
 * spacing, Enter. The preview shows where each Block lands and the message
 * line says how many and how far apart, so he sees the layout before it
 * commits. The model is edit-path-array.ts.
 */

const ASK_PATH = "Click a Line, Polyline, Arc, Circle or Pathway";

/** The verb the typed values and the clicked path make, or why they don't make one. */
export function pathArrayVerb(d: EditDesk): { verb: EditVerb } | { error: string } | null {
  const s = editSession();
  if (!s?.path) return null;
  const items = currentItems().filter((item) => item.kind === "device");
  if (items.length === 0) return { error: "Pick a Block to place along the path" };
  const ends = modeOf("pathends") as PathEnds;
  const base = { verb: "pathArray" as const, items, path: { kind: s.path.kind, id: s.path.id }, ends, ...(s.path.reverse ? { reverse: true } : {}) };
  if (modeOf("patharray") === "spacing") {
    const raw = rawArg("spacing");
    if (raw === "") return { error: "Type a spacing, like 20'" };
    const spacingIn = parseTypedLength(raw, scaleOf(d.sheet));
    if (spacingIn === null || !(spacingIn > 0)) return { error: "Type a spacing above 0, like 20' or 20'-6\"" };
    return { verb: { ...base, spacingIn } };
  }
  const count = numberArg("count");
  if (!Number.isInteger(count) || count < 1) return { error: "Type a whole count, like 6" };
  return { verb: { ...base, count } };
}

/** A click picks the path; the end it is nearer is where the tags start. */
export function pathArrayClick(d: EditDesk, point: Point): void {
  const s = editSession()!;
  const shape = shapeAt(d.sheet, point, d.zoom());
  const route = shape ? null : pathwayUnderPointer(d.sheet, point, d.zoom());
  const ref = shape ? { kind: "shape" as const, id: shape.id } : route ? { kind: "pathway" as const, id: route.id } : null;
  let chain = null;
  try {
    chain = ref ? chainOn(d.sheet, ref) : null;
  } catch {
    chain = null;
  }
  if (!ref || !chain) {
    say(ASK_PATH, "error");
    return;
  }
  const reverse = !chain.closed && alongOf(chain, point) > chainLength(chain) / 2;
  s.path = { ...ref, reverse };
  lastWord = "";
  s.active = modeOf("patharray") === "spacing" ? "spacing" : "count";
  repaint();
}

/** Enter or Done. */
export function commitPathArray(): boolean {
  const d = editDesk();
  const s = editSession();
  if (!d || !s || s.tool !== "patharray") return false;
  if (!s.path) {
    say(ASK_PATH, "error");
    return true;
  }
  const plan = pathArrayVerb(d);
  if (!plan) return false;
  if ("error" in plan) {
    say(plan.error, "error");
    return true;
  }
  const verb = plan.verb;
  const many = verb.verb === "pathArray" ? pathSpotsOf(d, verb)?.length ?? 0 : 0;
  sendVerb(verb, `Placed ${many} along the path`);
  return true;
}

function pathSpotsOf(d: EditDesk, verb: EditVerb): Point[] | null {
  if (verb.verb !== "pathArray") return null;
  try {
    return pathSpots(d.sheet, verb.path, verb);
  } catch {
    return null;
  }
}

let lastWord = "";

/** The path, the ghosts where the Blocks land, and a bigger cross where the tags start. */
export function paintPathArray(d: EditDesk): void {
  const s = editSession();
  const overlay = editOverlay(d.desk, d.sheet);
  const zoom = d.zoom();
  if (!s?.path) {
    paintEditOverlay(overlay, "", "", zoom);
    return;
  }
  const plan = pathArrayVerb(d);
  let line = "";
  try {
    const chain = chainOn(d.sheet, s.path, s.path.reverse);
    const len = chainLength(chain);
    const steps = Math.max(2, Math.ceil(len * 8));
    const pts = Array.from({ length: steps + 1 }, (_, i) => spotAt(chain, (len * i) / steps)!.point);
    line = `<path class="edit-band" fill="none" stroke-width="${px(2, zoom)}" d="${pts.map((p, i) => `${i ? "L" : "M"}${p.xIn * PX_PER_IN} ${p.yIn * PX_PER_IN}`).join("")}" />`;
  } catch {
    line = "";
  }
  if (!plan || "error" in plan) {
    paintEditOverlay(overlay, "", line, zoom);
    tell(plan && "error" in plan ? plan.error : "");
    return;
  }
  const spots = pathSpotsOf(d, plan.verb) ?? [];
  const picks = picksOn(d.sheet, d.document.devices, currentItems().filter((item) => item.kind === "device"));
  const anchor = pickAnchor(picks.devices);
  const ghosts = anchor ? ghostSvg({ shapes: [], devices: picks.devices }, spots.map((p) => translation(p.xIn - anchor.xIn, p.yIn - anchor.yIn))) : "";
  const marks = spots.map((p, i) => crossSvg(p, zoom, i === 0 ? 12 : 5)).join("");
  paintEditOverlay(overlay, ghosts, line + marks, zoom);
  tell(summary(d, plan.verb, spots));
}

function summary(d: EditDesk, verb: EditVerb, spots: readonly Point[]): string {
  if (spots.length === 0 || verb.verb !== "pathArray") return "That count or spacing doesn't fit this path";
  const word = spots.length === 1 ? "1 Block" : `${spots.length} Blocks`;
  if (spots.length < 2) return `${word} · Enter places it`;
  const chain = chainOn(d.sheet, verb.path);
  const at = pathStations(chainLength(chain), chain.closed, verb);
  return `${word}, ${formatLength(at[1]! - at[0]!, scaleOf(d.sheet))} apart · Enter places them`;
}

function tell(text: string): void {
  if (text === lastWord) return;
  lastWord = text;
  if (text) say(text);
}
