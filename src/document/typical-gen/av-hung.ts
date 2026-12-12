import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A loudspeaker hung from the building structure (a gym, a hall with open
 * steel), seen from the side at 1:24: the steel beam or joist in section with
 * beam clamps on its bottom flange, two suspension cables down to the
 * cabinet's top rigging points, a broken run between them (the hang length is
 * the job's, written in the notes), a safety cable from its own clamp, and the
 * speaker cable in along the steel on J-hooks with a drip loop into the
 * cabinet's rear input. Heights are in the notes, as the other AV views put them.
 */

type Co = Callout & { dy?: number };
const S = 1 / 24;
const bi = { bold: true, italic: true } as const;

export function hungView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const spk = parts.find((p) => p.kind === "speaker") ?? parts.find((p) => !p.art);
  const rig = parts.find((p) => p.art === "rigging");
  const cx = x0 + 1.35;
  const beamTop = top + pt(30);
  // Steel in section: a W12 beam, 6-1/2 in flanges, 12 in deep.
  const fw = 6.5 * S;
  const bd = 12 * S;
  const tf = 0.6 * S;
  const beamBot = beamTop + bd;
  const beamFill = "#f2f2f2";
  out.push({ t: "text", x: cx, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "text", x: cx + fw / 2 + pt(3), y: beamTop + pt(3), s: "Building Structure", size: TEXT.body, ...bi, tag: "structureLabel" });
  out.push(
    { t: "rect", x: cx - fw / 2, y: beamTop, w: fw, h: tf, sw: WEIGHT.box, fill: beamFill, tag: "beam" },
    { t: "rect", x: cx - 0.2 * S, y: beamTop + tf, w: 0.4 * S, h: bd - 2 * tf, sw: WEIGHT.box, fill: beamFill, tag: "beam" },
    { t: "rect", x: cx - fw / 2, y: beamBot - tf, w: fw, h: tf, sw: WEIGHT.box, fill: beamFill, tag: "beam" },
  );
  if (!spk) return { prims: out, w: 2.7, h: beamBot - top };
  const d = spk.size.d * S;
  const h = spk.size.h * S;
  const boxTop = beamBot + 1.05;
  const left = cx - d / 2;
  // The cabinet from the side, its grille face to the right (toward the room), its rear input on the left.
  out.push({ t: "rect", x: left, y: boxTop, w: d, h, sw: WEIGHT.box, fill: "#fff", tag: `part:${spk.id}` });
  out.push({ t: "line", x1: left + d - pt(1.6), y1: boxTop, x2: left + d - pt(1.6), y2: boxTop + h, w: WEIGHT.thin, tag: `part:${spk.id}` });
  // Three beam clamps on the bottom flange: two suspension cables splayed to the cabinet's outer rigging
  // points, and the safety cable, slack, straight down to a point of its own between them.
  const clampH = 1.5 * S;
  const clamp = (x: number) => out.push({ t: "rect", x: x - 0.6 * S, y: beamBot, w: 1.2 * S, h: clampH, sw: WEIGHT.box, fill: "#fff", tag: "beamClamp" });
  const cA = cx - 2.4 * S;
  const cB = cx + 2.4 * S;
  const pA = left + 2.5 * S;
  const pB = left + d - 2.5 * S;
  [cA, cx, cB].forEach(clamp);
  const y0 = beamBot + clampH;
  const yEye = boxTop - 1.4 * S;
  const breakY = beamBot + 0.5;
  const gap = pt(2);
  const at = (a: number, b: number, y: number) => a + (b - a) * ((y - y0) / (yEye - y0));
  for (const [a, b] of [[cA, pA], [cB, pB]] as const) {
    out.push({ t: "line", x1: a, y1: y0, x2: at(a, b, breakY - gap), y2: breakY - gap, w: WEIGHT.box, tag: "suspensionCable" });
    out.push({ t: "line", x1: at(a, b, breakY + gap), y1: breakY + gap, x2: b, y2: yEye, w: WEIGHT.box, tag: "suspensionCable" });
  }
  // Safety: straight down, with a little slack under the break.
  out.push({ t: "line", x1: cx, y1: y0, x2: cx, y2: breakY - gap, w: WEIGHT.thin, dash: [pt(3), pt(1.5)], tag: "safetyCable" });
  out.push({ t: "path", segs: [["M", cx, breakY + gap], ["C", cx + 0.06, breakY + 0.25, cx + 0.06, yEye - 0.2, cx, yEye]], w: WEIGHT.thin, dash: [pt(3), pt(1.5)], tag: "safetyCable" });
  out.push({ t: "text", x: cx + 0.08, y: yEye - pt(3), s: "Safety", size: TEXT.body, rot: -90, halo: true, tag: "safetyLabel" });
  for (const x of [pA, cx, pB]) out.push({ t: "circle", cx: x, cy: boxTop - 0.7 * S, r: 0.7 * S, sw: WEIGHT.thin, tag: "eyebolt" });
  // The break line across the three cables: the hang length is the job's.
  for (const y of [breakY - gap, breakY + gap]) out.push({ t: "line", x1: cA - 5 * S, y1: y + pt(1), x2: cB + 5 * S, y2: y - pt(1), w: WEIGHT.thin, tag: "breakMark" });
  // Speaker cable in from the left on a J-hook, down past the cabinet's back, a drip loop, up into the rear input.
  const run = beamBot + 3 * S;
  const inY = boxTop + h * 0.32;
  const dropX = left - 0.26;
  const loopY = inY + 0.3;
  const cableX0 = x0 + 0.1;
  out.push({ t: "path", segs: [["M", cableX0, run], ["L", dropX, run], ["L", dropX, loopY - 0.06], ["C", dropX, loopY + 0.08, left - 0.06, loopY + 0.08, left - 0.06, loopY - 0.06], ["L", left - 0.06, inY + 0.06], ["C", left - 0.06, inY, left - 0.04, inY, left - 1 * S, inY]], w: WEIGHT.box, tag: "fieldCable" });
  out.push({ t: "rect", x: left - 1 * S, y: inY - 1 * S, w: 1 * S, h: 2 * S, sw: WEIGHT.thin, fill: "#fff", tag: "speakerInput" });
  // The J-hook hangs on its own rod from the structure, clear of the beam.
  const hx = dropX - 0.14;
  out.push({ t: "line", x1: hx, y1: beamTop, x2: hx, y2: run + 0.6 * S, w: WEIGHT.thin, tag: "jhook" });
  out.push({ t: "poly", pts: [[hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
  // Words: the hardware on the right, the cable on the left.
  callouts.push({ lines: ["Beam Clamps"], target: [cB + 0.6 * S, beamBot + clampH / 2], side: 1, end: "arrow", dy: -pt(6) });
  callouts.push({ lines: ["Suspension Cables, length", "to suit (rated hardware)"], target: [at(cB, pB, beamBot + 0.8), beamBot + 0.8], side: 1, end: "arrow", dy: pt(2) });
  callouts.push({ lines: ["Forged Shoulder Eyebolts", "in the M10 rigging points"], target: [pB + 0.7 * S, boxTop - 0.9 * S], side: 1, end: "arrow", dy: pt(10) });
  if (ctx.cableCallout?.length) callouts.push({ lines: ctx.cableCallout, target: [hx - 0.18, run], side: -1, end: "tap", dy: pt(10) });
  callouts.push({ lines: ["Drip Loop into the", "Rear Input (NL4 or", "Barrier Strip)"], target: [(dropX + left - 0.06) / 2, loopY + 0.045], side: -1, end: "arrow", dy: pt(10) });
  const k = keys.get(spk.id);
  if (k) out.push(...keyAt(left + d / 2, boxTop + h * 0.62, k));
  if (rig && keys.has(rig.id)) out.push(...keyAt(at(cA, pA, beamBot + 0.85), beamBot + 0.85, keys.get(rig.id)!, -pt(10), pt(2)));
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), cB + 0.75, pt(11.5)));
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0), hx - 0.4, pt(11.5)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
