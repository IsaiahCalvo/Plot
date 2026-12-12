import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A pendant speaker (JBL Control 65P/T, Atlas FAP, Bogen PD) hung under an open ceiling, seen from the side at 1:12
 * (Riverdale board room, hub job 108 gap 8; drawn as a tile ceiling before). From the top: the structure with its
 * anchor, the one suspension cable of the maker's hanging kit with a break (the drop is the job's, written in the
 * notes), a safety cable from its own anchor, the round can with its grille at the bottom, and the speaker cable in
 * along the structure on J-hooks and down beside the suspension cable into the can's top entry.
 */

type Co = Callout & { dy?: number };
const S = 1 / 12;
const bi = { bold: true, italic: true } as const;

export function pendantView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const spk = parts.find((p) => p.kind === "speaker") ?? parts.find((p) => !p.art);
  const cx = x0 + 1.35;
  const deckY = top + pt(30);
  out.push({ t: "text", x: cx, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  // The structure: a deck line with hatch above, the label on it.
  const deckL = cx - 1.1;
  const deckR = cx + 0.9;
  out.push({ t: "line", x1: deckL, y1: deckY, x2: deckR, y2: deckY, w: WEIGHT.box, tag: "structure" });
  for (let x = deckL + 0.08; x < deckR; x += 0.12) out.push({ t: "line", x1: x, y1: deckY, x2: x + 0.08, y2: deckY - 0.08, w: WEIGHT.thin, tag: "structure" });
  out.push({ t: "text", x: deckR - pt(2), y: deckY - pt(9), s: "Building Structure", size: TEXT.body, anchor: "end", ...bi, tag: "structureLabel" });
  if (!spk) return { prims: out, w: 2.7, h: deckY - top + pt(4) };
  const w = spk.size.w * S;
  const h = spk.size.h * S;
  const canTop = deckY + 1.1;
  const left = cx - w / 2;
  // The can: straight sides, a rounded top shoulder, the grille across the bottom.
  const r = Math.min(w / 4, 1.2 * S);
  out.push({ t: "path", segs: [["M", left, canTop + h], ["L", left, canTop + r], ["C", left, canTop, left, canTop, left + r, canTop], ["L", left + w - r, canTop], ["C", left + w, canTop, left + w, canTop, left + w, canTop + r], ["L", left + w, canTop + h], ["Z"]], w: WEIGHT.box, fill: "#fff", tag: `part:${spk.id}` });
  const grilleH = Math.min(h * 0.12, 1.5 * S);
  out.push({ t: "rect", x: left, y: canTop + h - grilleH, w, h: grilleH, sw: WEIGHT.thin, fill: "#fff", tag: `part:${spk.id}` });
  for (let x = left + 0.04; x < left + w - 0.02; x += 0.05) out.push({ t: "line", x1: x, y1: canTop + h - grilleH, x2: x, y2: canTop + h, w: WEIGHT.thin, tag: "grille" });
  // One anchor and the kit's suspension cable to the can's top eye; the safety cable from its own anchor, slack.
  const anchor = (x: number, tag: string) => out.push({ t: "rect", x: x - 0.6 * S, y: deckY, w: 1.2 * S, h: 0.8 * S, sw: WEIGHT.box, fill: "#fff", tag });
  const sx = cx - 0.25 * S;
  const safeX = cx + 2.6 * S;
  anchor(sx, "anchor");
  anchor(safeX, "safetyAnchor");
  const y0 = deckY + 0.8 * S;
  const eyeY = canTop - 0.5 * S;
  out.push({ t: "circle", cx: sx, cy: eyeY, r: 0.5 * S, sw: WEIGHT.thin, tag: "eyebolt" });
  const breakY = deckY + 0.5;
  const gap = pt(2);
  out.push({ t: "line", x1: sx, y1: y0, x2: sx, y2: breakY - gap, w: WEIGHT.box, tag: "suspensionCable" });
  out.push({ t: "line", x1: sx, y1: breakY + gap, x2: sx, y2: eyeY - 0.5 * S, w: WEIGHT.box, tag: "suspensionCable" });
  out.push({ t: "line", x1: safeX, y1: y0, x2: safeX, y2: breakY - gap, w: WEIGHT.thin, dash: [pt(3), pt(1.5)], tag: "safetyCable" });
  out.push({ t: "path", segs: [["M", safeX, breakY + gap], ["C", safeX + 0.08, breakY + 0.25, left + w - 0.05, canTop - 0.25, left + w - 1 * S, canTop]], w: WEIGHT.thin, dash: [pt(3), pt(1.5)], tag: "safetyCable" });
  for (const y of [breakY - gap, breakY + gap]) out.push({ t: "line", x1: cx - 6 * S, y1: y + pt(1), x2: safeX + 3 * S, y2: y - pt(1), w: WEIGHT.thin, tag: "breakMark" });
  // Speaker cable: in from the left on a J-hook under the structure, down beside the suspension cable into the top entry.
  const run = deckY + 3 * S;
  const entryX = cx - 1.6 * S;
  const hx = cx - 0.75;
  out.push({ t: "path", segs: [["M", x0 + 0.1, run], ["L", entryX - 0.1, run], ["C", entryX, run, entryX, run, entryX, run + 0.1], ["L", entryX, breakY - gap]], w: WEIGHT.box, tag: "fieldCable" });
  out.push({ t: "line", x1: entryX, y1: breakY + gap, x2: entryX, y2: canTop, w: WEIGHT.box, tag: "fieldCable" });
  out.push({ t: "rect", x: entryX - 0.5 * S, y: canTop - 0.6 * S, w: 1 * S, h: 0.6 * S, sw: WEIGHT.thin, fill: "#fff", tag: "speakerInput" });
  out.push({ t: "line", x1: hx, y1: deckY, x2: hx, y2: run + 0.6 * S, w: WEIGHT.thin, tag: "jhook" });
  out.push({ t: "poly", pts: [[hx, run + 0.6 * S], [hx - 0.8 * S, run + 0.6 * S], [hx - 0.8 * S, run - 0.2 * S]], w: WEIGHT.thin, tag: "jhook" });
  callouts.push({ lines: ["Hanging Kit Suspension Cable,", "length to suit (supplied)"], target: [sx, breakY + 0.25], side: 1, end: "arrow", dy: -pt(4) });
  callouts.push({ lines: ["Safety Cable to Structure"], target: [safeX, breakY - 0.18], side: 1, end: "arrow", dy: -pt(10) });
  if (ctx.cableCallout?.length) callouts.push({ lines: ctx.cableCallout, target: [hx - 0.18, run], side: -1, end: "tap", dy: pt(6) });
  callouts.push({ lines: ["Speaker Cable into", "the Top Entry"], target: [entryX, canTop - 0.3], side: -1, end: "arrow", dy: pt(10) });
  const k = keys.get(spk.id);
  if (k) out.push(...keyAt(cx, canTop + h * 0.45, k));
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), safeX + 0.55, pt(11.5)));
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0), hx - 0.4, pt(11.5)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
