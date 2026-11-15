import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A loudspeaker on a pole (bleacher or field light pole), seen from the side at 1:24 (Crosby field, hub job 104
 * gap 1; drawn as a wall up to a ceiling before). The pole with a break (its height is the job's, in the notes),
 * the speaker on its U-bracket held to the pole by two stainless bands, a weatherproof box lower on the pole, the
 * speaker cable from the box up to the speaker's input with a drip loop, and the cable on down the pole to grade.
 */

type Co = Callout & { dy?: number };
const S = 1 / 24;
const bi = { bold: true, italic: true } as const;

export function poleView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const spk = parts.find((p) => p.kind === "speaker") ?? parts.find((p) => p.kind !== "mountKit" && p.kind !== "junctionBox");
  const box = parts.find((p) => p !== spk && (p.kind === "mountKit" || p.kind === "junctionBox"));
  const cx = x0 + 1.2;
  const poleW = 8 * S;
  const poleTop = top + pt(24);
  const poleL = cx - poleW / 2;
  const poleR = cx + poleW / 2;
  const breakY = poleTop + 2.0;
  const grade = breakY + 0.9;
  const gap = pt(2.5);
  out.push({ t: "text", x: cx, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  for (const [a, b] of [[poleTop, breakY - gap], [breakY + gap, grade]] as const) {
    out.push({ t: "line", x1: poleL, y1: a, x2: poleL, y2: b, w: WEIGHT.box, tag: "pole" }, { t: "line", x1: poleR, y1: a, x2: poleR, y2: b, w: WEIGHT.box, tag: "pole" });
  }
  out.push({ t: "line", x1: poleL, y1: poleTop, x2: poleR, y2: poleTop, w: WEIGHT.box, tag: "pole" });
  for (const y of [breakY - gap, breakY + gap]) out.push({ t: "line", x1: poleL - 6 * S, y1: y + pt(1), x2: poleR + 6 * S, y2: y - pt(1), w: WEIGHT.thin, tag: "breakMark" });
  // Grade: a line with hatch under it.
  out.push({ t: "line", x1: cx - 0.7, y1: grade, x2: cx + 0.7, y2: grade, w: WEIGHT.box, tag: "grade" });
  for (let x = cx - 0.64; x < cx + 0.7; x += 0.12) out.push({ t: "line", x1: x, y1: grade, x2: x - 0.08, y2: grade + 0.08, w: WEIGHT.thin, tag: "grade" });
  out.push({ t: "text", x: cx + 0.7, y: grade - pt(3), s: "Grade", size: TEXT.body, anchor: "end", ...bi, tag: "gradeLabel" });
  out.push({ t: "text", x: poleL - pt(3), y: breakY - 0.3, s: "Pole", size: TEXT.body, anchor: "end", ...bi, tag: "poleLabel" });
  if (!spk) return { prims: out, w: 2.6, h: grade - top + pt(10) };
  // Two stainless bands round the pole, the U-bracket's plate between them, its arm out to the speaker's side.
  const bandA = poleTop + 0.3;
  const bandB = bandA + 9 * S;
  for (const y of [bandA, bandB]) out.push({ t: "rect", x: poleL - 0.5 * S, y: y - 0.4 * S, w: poleW + 1 * S, h: 0.8 * S, sw: WEIGHT.thin, fill: "#fff", tag: "band" });
  const plateX = poleR;
  out.push({ t: "rect", x: plateX, y: bandA - 1 * S, w: 0.6 * S, h: bandB - bandA + 2 * S, sw: WEIGHT.thin, fill: "#fff", tag: "bracket" });
  const d = spk.size.d * S;
  const h = spk.size.h * S;
  const left = plateX + 4 * S;
  const spkTop = (bandA + bandB) / 2 - h / 2;
  const armY = spkTop + h / 2;
  out.push({ t: "rect", x: plateX + 0.6 * S, y: armY - 0.5 * S, w: left - plateX - 0.6 * S, h: 1 * S, sw: WEIGHT.thin, fill: "#fff", tag: "bracket" });
  // The speaker from the side, grille to the right (toward the seats), its input on its back.
  out.push({ t: "rect", x: left, y: spkTop, w: d, h, sw: WEIGHT.box, fill: "#fff", tag: `part:${spk.id}` });
  out.push({ t: "line", x1: left + d - pt(1.6), y1: spkTop, x2: left + d - pt(1.6), y2: spkTop + h, w: WEIGHT.thin, tag: `part:${spk.id}` });
  // The weatherproof box on the pole's face under the speaker, the cable up to the input with a drip loop under it.
  const boxW = (box?.size.w ?? 4) * S;
  const boxH = (box?.size.h ?? 4.5) * S;
  const boxTop = spkTop + h + 0.55;
  const boxL = poleR;
  out.push({ t: "rect", x: boxL, y: boxTop, w: Math.max(boxW, 3 * S), h: Math.max(boxH, 4 * S), sw: WEIGHT.box, fill: "#fff", tag: box ? `part:${box.id}` : "box" });
  const inX = left + 1.2 * S;
  const inY = spkTop + h - 0.6 * S;
  out.push({ t: "rect", x: inX - 0.6 * S, y: inY, w: 1.2 * S, h: 0.6 * S, sw: WEIGHT.thin, fill: "#fff", tag: "speakerInput" });
  const outX = boxL + Math.max(boxW, 3 * S) / 2;
  const loopY = inY + 0.32;
  out.push({ t: "path", segs: [["M", outX, boxTop], ["L", outX, loopY], ["C", outX, loopY + 0.12, inX, loopY + 0.12, inX, loopY], ["L", inX, inY + 0.6 * S]], w: WEIGHT.box, tag: "fieldCable" });
  // The run on down the pole's face to grade.
  const runX = poleR + 0.6 * S;
  const boxBot = boxTop + Math.max(boxH, 4 * S);
  out.push({ t: "line", x1: runX, y1: boxBot, x2: runX, y2: breakY - gap, w: WEIGHT.box, tag: "fieldCable" });
  out.push({ t: "line", x1: runX, y1: breakY + gap, x2: runX, y2: grade, w: WEIGHT.box, tag: "fieldCable" });
  callouts.push({ lines: ["Stainless Steel Banding (2)", "round the Pole"], target: [poleL - 0.5 * S, bandA], side: -1, end: "arrow", dy: -pt(4) });
  callouts.push({ lines: ["U-Bracket (supplied),", "aim at the seats"], target: [(plateX + left) / 2, armY - 0.5 * S], side: 1, end: "arrow", dy: -pt(18) });
  callouts.push({ lines: ["Drip Loop into the", "Speaker Input"], target: [(outX + inX) / 2, loopY + 0.09], side: 1, end: "arrow", dy: pt(4) });
  if (box) callouts.push({ lines: [box.label || "Weatherproof Box"], target: [boxL + Math.max(boxW, 3 * S), boxTop + boxH / 2], side: 1, end: "arrow", dy: pt(10) });
  if (ctx.cableCallout?.length) callouts.push({ lines: ctx.cableCallout, target: [runX, breakY + 0.45], side: -1, end: "tap", dy: pt(10) });
  const k = keys.get(spk.id);
  if (k) out.push(...keyAt(left + d / 2, spkTop + h / 2, k));
  const bk = box ? keys.get(box.id) : undefined;
  if (box && bk) out.push(...keyAt(boxL + Math.max(boxW, 3 * S) / 2, boxTop + Math.max(boxH, 4 * S) / 2, bk, pt(16), pt(10)));
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), left + d + 0.35, pt(11.5)));
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0), poleL - 0.45, pt(11.5)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
