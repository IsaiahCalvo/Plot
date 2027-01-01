import { boxLabel } from "./box-label.ts";
import { TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, cableTick, dashedBox, labelBox, labelBoxHeight } from "./symbols.ts";
import { Pen, type WiringOut } from "./wiring.ts";
import { BOX_SIZE, boxKind, connector, drawBox, hasBottomJack } from "./camera-boxes.ts";
import { drawSides } from "./camera-wiring-sides.ts";
import { bubble } from "./door-view.ts";
import { keyNumbers } from "./parts.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "./types.ts";

/**
 * Chain wiring diagram for camera typicals, as Schneider draws them: one home
 * run from the top (destination words, label box, code tag), then each part
 * the cable passes through in a column (telecom outlet, surge protector,
 * media converter, main unit), joined by patch cords with a plug at each
 * end and a code tag, down to the camera; dashed enclosures around what sits
 * in a box; side branches for a ground wire, a power supply and a sensor.
 */

export interface Stage {
  part: PartSpec;
  box: Box;
  kind: ReturnType<typeof boxKind>;
  /** The cable that arrives from above (none for the first stage). */
  feed?: CableSpec;
}

const HOME_WRAP = pt(34);
/** Link lengths, box bottom to next box top: inside one enclosure, and across a boundary. */
const LINK = pt(90);
const LINK_CROSS = pt(112.5);

/** The parts of the main chain, home run first. Side parts (sensor, power supply) are left out. */
export function chainOf(spec: TypicalSpec): { home: CableSpec; stages: PartSpec[]; feeds: CableSpec[] } {
  const home = spec.cables.find((c) => c.home && !c.from && c.plugTo);
  if (!home) throw new Error(`Typical ${spec.code}: a chain needs a home run that plugs into a part`);
  const part = (id: string) => spec.parts.find((p) => p.id === id)!;
  const side = (p: PartSpec) => p.kind === "sensorUnit" || p.kind === "powerSupply";
  const stages = [part(home.plugTo!)];
  const feeds: CableSpec[] = [];
  for (;;) {
    const cur = stages[stages.length - 1]!;
    const next = spec.cables.find((c) => c.from === cur.id && c.plugTo && !c.home && !side(part(c.plugTo)) && !stages.some((s) => s.id === c.plugTo));
    if (!next) break;
    stages.push(part(next.plugTo!));
    feeds.push(next);
  }
  return { home, stages, feeds };
}

export function chainWiring(spec: TypicalSpec): WiringOut {
  const pen = new Pen();
  const { home, stages, feeds } = chainOf(spec);
  const homeLines = wrap(home.home!, TEXT.body, HOME_WRAP);
  const homeH = Math.max(0.3, ...homeLines.map((s) => textWidth(s, TEXT.body) + 0.03));
  const cableTop = homeH + SE.homeTextGap;
  const labelH = labelBoxHeight(home.label ? [home.label] : []);
  const firstTop = cableTop + Math.max(SE.homeTop, SE.labelGap + labelH + SE.labelGap);
  const encl = (p: PartSpec) => p.within ?? "";
  // Lay the stages down the column.
  const laid: Stage[] = [];
  let y = firstTop + pt(54);
  stages.forEach((p, i) => {
    const kind = boxKind(p, false);
    const sz = BOX_SIZE[kind];
    if (i > 0) {
      const prev = laid[i - 1]!;
      // Two-part chains keep SE-011 N1's spacing; longer chains run tighter so the column fits the sheet.
      const tight = stages.length > 2;
      y = prev.box.y + prev.box.h + (encl(prev.part) !== encl(p) ? (tight ? pt(90) : LINK_CROSS) : tight ? pt(72) : LINK);
    }
    laid.push({ part: p, box: { x: -sz.w / 2, y, w: sz.w, h: sz.h }, kind, feed: i ? feeds[i - 1] : home });
  });
  // Home run: words, label box, code tag, into the first box (a plug unless it is an outlet).
  homeLines.forEach((s, k) => pen.prims.push({ t: "text", x: SE.homeTextDx + k * SE.homeLine, y: cableTop - SE.homeTextGap, s, size: TEXT.body, rot: -90, tag: "home" }));
  const labels: Prim[] = home.label ? labelBox(0, cableTop + SE.labelGap, home.label, labelH).prims : [];
  if (spec.labelLegend && home.label) {
    const n = spec.labelLegend.length;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: -(SE.labelW / 2 + pt(3.72)) - (n - 1 - i) * SE.legendLine, y: cableTop + SE.labelGap + labelH, s, size: TEXT.body, rot: -90, italic: true, font: "arial", tag: "legend" }),
    );
  }
  const first = laid[0]!;
  // A power home run (connector "none", Q10's 120VAC into the PoE injector) runs straight into the box, no plug.
  const homeConnector = home.endConnector ?? home.connector ?? "rj45";
  const plugIn = first.kind !== "outlet" && homeConnector !== "none";
  const homeEnd = plugIn ? first.box.y - pt(4.5) - PLUG.h : first.box.y;
  pen.seg(home.id, 0, cableTop, 0, homeEnd, WEIGHT.cable);
  if (plugIn) pen.prims.push(...connector(0, homeEnd + PLUG.h / 2, true, homeConnector));
  pen.prims.push(...cableTick(0, firstTop + SE.tagTop, home.code));
  // Links between boxes: plug under the upper box, cable, plug over the lower box, code tag.
  for (let i = 1; i < laid.length; i++) {
    const a = laid[i - 1]!;
    const b = laid[i]!;
    const c = b.feed!;
    const start = c.startConnector ?? c.connector ?? "rj45";
    const end = c.endConnector ?? c.connector ?? "rj45";
    const top = a.box.y + a.box.h + (hasBottomJack(a.kind) ? pt(4.5) : 0);
    const low = b.box.y - pt(4.5) - (end === "none" ? 0 : PLUG.h);
    if (start !== "none") pen.prims.push(...connector(0, top + PLUG.h / 2, false, start));
    pen.seg(c.id, 0, top + (start === "none" ? 0 : PLUG.h), 0, end === "none" ? b.box.y : low, WEIGHT.cable);
    if (end !== "none") pen.prims.push(...connector(0, low + PLUG.h / 2, true, end));
    pen.prims.push(...cableTick(0, b.box.y - pt(42.75), c.tickText ?? c.code));
  }
  let bottom = 0;
  const deviceBoxes: WiringOut["deviceBoxes"] = [];
  for (const st of laid) {
    const d = drawBox(st.part, st.kind, st.box, st === laid[laid.length - 1]);
    pen.prims.push(...d.prims);
    deviceBoxes.push({ id: st.part.id, box: st.box });
    bottom = Math.max(bottom, d.bottom);
  }
  const sides = drawSides(spec, laid, pen);
  bottom = Math.max(bottom, sides.bottom);
  deviceBoxes.push(...sides.boxes);
  // Every keyed part in the boxes carries its key bubble (Columbia O2 tags its surge protector "2"), so each key line tags something.
  // The camera's and the mounts' bubbles are on the elevation; an enclosure's is on the pole.
  const keys = keyNumbers(spec);
  for (const d of deviceBoxes) {
    const p = spec.parts.find((q) => q.id === d.id);
    const n = keys.get(d.id);
    if (!p || n === undefined || p.kind === "camera" || p.kind === "illuminator" || p.kind === "sensorUnit") continue;
    // Clear of the words in each box: a supply's terminals sit high, a converter's power terminals on its right.
    const at: [number, number] =
      p.kind === "powerSupply" ? [d.box.x + d.box.w / 2, d.box.y + d.box.h * 0.72] : p.kind === "mediaConverter" ? [d.box.x + pt(10), d.box.y + d.box.h / 2] : [d.box.x + d.box.w / 2, d.box.y + d.box.h / 2];
    pen.prims.push(...bubble(at[0], at[1], n));
  }
  const jb = drawEnclosures(spec, laid, [...sides.boxes, ...sides.branches], firstTop, pen);
  pen.prims.push(...labels);
  const xs = [...deviceBoxes.map((d) => d.box.x), ...(jb ? [jb.x] : [])];
  const xe = [...deviceBoxes.map((d) => d.box.x + d.box.w), ...(jb ? [jb.x + jb.w] : [])];
  // The detail lines the first box top up on SE-011's sheet line; with no box round the first part, the place a box would start stands in.
  const anchorBox = encl(first.part) ? jb : { x: -pt(112.5), y: firstTop, w: pt(225), h: 0 };
  return { prims: pen.prims, width: Math.max(...xe) - Math.min(...xs), height: bottom + pt(4), segments: pen.segments, deviceBoxes, junctionBox: anchorBox, resistors: [] };
}

/** Dashed boxes around the parts that sit in each enclosure; returns the first (the junction box). */
function drawEnclosures(spec: TypicalSpec, laid: Stage[], sides: { id: string; box: Box }[], firstTop: number, pen: Pen): Box | null {
  let firstBox: Box | null = null;
  for (const e of spec.parts.filter((p) => p.role === "enclosure")) {
    const members = laid.filter((s) => s.part.within === e.id);
    if (!members.length) continue;
    const boxes = [...members.map((m) => m.box), ...sides.filter((s) => spec.parts.find((p) => p.id === s.id)?.within === e.id || members.some((m) => m.part.id === s.id)).map((s) => s.box)];
    const head = members[0]!;
    const top = head === laid[0] ? firstTop : head.box.y - pt(36);
    const last = members[members.length - 1]!;
    const bottom = last.box.y + last.box.h + (hasBottomJack(last.kind) && last !== laid[laid.length - 1] && laid.length <= 2 ? pt(54) : pt(31.5));
    const x0 = Math.min(...boxes.map((b) => b.x)) - SE.jbPad;
    const x1 = Math.max(...boxes.map((b) => b.x + b.w)) + SE.jbPad;
    const w = Math.max(x1 - x0, pt(225));
    const box = { x: Math.min(x0, -w / 2), y: top, w: Math.max(w, x1 - Math.min(x0, -w / 2)), h: bottom - top };
    pen.prims.push(dashedBox(box.x, box.y, box.w, box.h));
    pen.prims.push({ t: "text", x: box.x - pt(3), y: box.y + box.h - pt(3.9), s: boxLabel(e), size: TEXT.body, rot: -90, tag: "jbLabel" });
    firstBox ??= box;
  }
  return firstBox;
}
