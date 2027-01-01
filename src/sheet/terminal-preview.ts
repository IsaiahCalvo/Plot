import { TEXT, WEIGHT, pt, type Prim } from "../document/typical-gen/geometry.ts";
import { SE } from "../document/typical-gen/se011.ts";
import { drawingToSvg, primToSvg } from "../document/typical-gen/svg.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { wiringDiagram } from "../document/typical-gen/wiring.ts";
import { drawDevice, deviceBoxHeight } from "../document/typical-gen/wiring-devices.ts";
import { pinOffsets, type DeviceSlot } from "../document/typical-gen/wiring-layout.ts";
import { terminalText } from "../document/typical-wiring.ts";
import { traceLayers, type TraceTarget } from "./terminal-trace.ts";

/**
 * The terminal editor's live picture, drawn by the typical generator itself
 * on every edit: the part's box with every terminal (the symbol a KiCad pin
 * table edits), each landed conductor coming down onto its terminal, and the
 * loose ones (not landed, spare, or on a terminal that is gone) hanging to
 * the left. Over it sit hit targets: a terminal to drag along the box, and a
 * wire end to drag onto a terminal. Paper inches, like every generated drawing.
 */

export type Wire = { cable: string; code: string; index: number; color: string; state: "landed" | "spare" | "none" | "missing" };

const WIRE_H = 0.62;
const LOOSE_GAP = pt(13.5);
const esc = (s: string): string => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** Cables the editor lists for a part: any that lands on it, or has a conductor landed nowhere yet. */
export function cablesFor(spec: TypicalSpec, partId: string): TypicalSpec["cables"] {
  return spec.cables.filter((c) => !c.plugTo && c.conductors.some((k) => k.to.some((r) => r.part === partId) || (k.to.length === 0 && !k.spare)));
}

export function wiresFor(spec: TypicalSpec, part: PartSpec): { landed: Map<string, Wire[]>; loose: Wire[] } {
  const landed = new Map<string, Wire[]>();
  const loose: Wire[] = [];
  for (const cable of cablesFor(spec, part.id)) {
    cable.conductors.forEach((k, index) => {
      const base = { cable: cable.id, code: cable.code, index, color: k.color };
      const here = k.to.find((r) => r.part === part.id);
      if (here && part.terminals.some((t) => t.name === here.terminal)) {
        landed.set(here.terminal, [...(landed.get(here.terminal) ?? []), { ...base, state: "landed" }]);
      } else if (here) loose.push({ ...base, state: "missing" });
      else if (k.to.length === 0) loose.push({ ...base, state: k.spare ? "spare" : "none" });
    });
  }
  return { landed, loose };
}

function slotOf(part: PartSpec, left: number): DeviceSlot {
  const offs = pinOffsets(part, part.terminals);
  const span = offs.length ? offs[offs.length - 1]! : 0;
  const pad = part.terminals.some((t) => !t.lead) ? SE.padScrew : SE.padLead;
  const w = Math.max(span + 2 * pad, pt(27));
  const pins = new Map<string, number>();
  part.terminals.forEach((t, i) => pins.set(t.name, left + w / 2 - span / 2 + offs[i]!));
  return { part, terminals: part.terminals, box: { x: left, y: 0, w, h: 0 }, pins };
}

/** Words up the wire, starting just over its end handle (reads bottom to top, as SE-011's colors do). */
function sideways(x: number, y: number, s: string): Prim {
  return { t: "text", x: x - pt(1.2), y, s, size: TEXT.body, rot: -90, anchor: "start", font: "arial", halo: true };
}

/** The part with its terminals and wires, as an SVG string with hit targets on top. */
export function devicePreviewSvg(spec: TypicalSpec, part: PartSpec): string {
  const { landed, loose } = wiresFor(spec, part);
  const left = 0.1 + loose.length * LOOSE_GAP + (loose.length ? pt(9) : 0);
  const slot = slotOf(part, left);
  const top = 0.12 + WIRE_H;
  const prims: Prim[] = drawDevice(slot, top);
  const hits: string[] = [];
  const endH = pt(8);
  for (const t of part.terminals) {
    const x = slot.pins.get(t.name)!;
    const wires = landed.get(t.name) ?? [];
    if (wires.length === 0) continue;
    // Two wires on one terminal share its line; their ends stack up it and one label names both.
    prims.push({ t: "line", x1: x, y1: 0.12, x2: x, y2: top, w: WEIGHT.wire });
    const stack = wires.length * (endH + pt(1.5));
    prims.push(sideways(x, top - stack - pt(2), wires.map((w) => `${w.color} ${w.code}`).join(" + ")));
    wires.forEach((w, k) => {
      const y = top - (k + 1) * (endH + pt(1.5)) + pt(0.5);
      hits.push(`<rect class="te-end${wires.length > 1 ? " is-twice" : ""}" data-te-wire="${esc(`${w.cable}#${w.index}`)}" x="${x - pt(2.25)}" y="${y}" width="${pt(4.5)}" height="${endH}" rx="${pt(1.5)}"><title>${esc(`${w.color} of ${w.code}: drag onto a terminal`)}</title></rect>`);
    });
  }
  loose.forEach((w, k) => {
    const x = 0.1 + k * LOOSE_GAP + pt(4);
    prims.push({ t: "line", x1: x, y1: 0.12, x2: x, y2: top - endH, w: WEIGHT.wire, dash: w.state === "spare" ? undefined : [3, 2] });
    const word = w.state === "spare" ? " spare" : "";
    prims.push(sideways(x, top - endH - pt(3), `${w.color} ${w.code}${word}`));
    hits.push(`<rect class="te-end is-loose" data-te-wire="${esc(`${w.cable}#${w.index}`)}" x="${x - pt(2.25)}" y="${top - endH - pt(1)}" width="${pt(4.5)}" height="${endH}" rx="${pt(1.5)}"><title>${esc(`${w.color} of ${w.code}: drag onto a terminal`)}</title></rect>`);
  });
  const h = deviceBoxHeight(slot);
  part.terminals.forEach((t, i) => {
    const x = slot.pins.get(t.name)!;
    hits.push(`<rect class="te-hit" data-te-term="${esc(t.name)}" data-te-index="${i}" x="${x - SE.pitch / 2}" y="${top - pt(1)}" width="${SE.pitch}" height="${h * 0.8}"><title>${esc(`${terminalText(t)}: drag along the box to move it`)}</title></rect>`);
  });
  if (part.terminals.length === 0) prims.push({ t: "text", x: left + slot.box.w / 2, y: top + h / 2, s: "No terminals", size: TEXT.body, anchor: "middle" });
  const width = slot.box.x + slot.box.w + 0.15;
  const height = top + h + SE.nameGap + 3 * SE.nameLine;
  const body = prims.map(primToSvg).join("");
  return `<svg class="te-svg" viewBox="0 0 ${width.toFixed(3)} ${height.toFixed(3)}" width="${Math.round(width * 260)}" data-te-svg role="img" aria-label="${esc(`${part.label}: ${part.terminals.map(terminalText).join(", ") || "no terminals"}`)}">
    <g class="te-ink" stroke-linecap="round" stroke-linejoin="round">${body}</g><g class="te-hits">${hits.join("")}</g></svg>`;
}

/** The whole wiring diagram, as the detail sheet will print it. Words when it cannot be drawn yet. */
export function wiringPreviewSvg(spec: TypicalSpec, trace: TraceTarget = null): string {
  const ids = new Set(spec.parts.map((p) => p.id));
  // A landing on a part that is gone would stop the generator: leave it out of the picture.
  const drawable: TypicalSpec = { ...spec, cables: spec.cables.map((c) => ({ ...c, conductors: c.conductors.map((k) => ({ ...k, to: k.to.filter((r) => ids.has(r.part)) })) })) };
  try {
    const out = wiringDiagram(drawable);
    const svg = drawingToSvg({ prims: out.prims, width: out.width, height: out.height, face: spec.font ?? "calibri" }, 120).replace("<svg ", '<svg class="te-svg te-whole" ');
    // The lit circuit sits on the white paper under the ink; the wire hit lines sit over everything.
    const { under, over } = traceLayers(spec, out, trace);
    const paper = svg.indexOf("/>", svg.indexOf("<rect")) + 2;
    const end = svg.lastIndexOf("</svg>");
    // Each part's box takes a double-click, under the wire hits: it opens that part's own terminals (Visio:
    // a double-click acts on the shape under it), where a double-click on the paper fits the picture.
    const named = new Map(spec.parts.map((p) => [p.id, p.label]));
    const parts = [...out.deviceBoxes, ...(out.homeBoxes ?? [])].filter((d) => named.has(d.id)).map(({ id, box }) =>
      `<rect x="${box.x.toFixed(4)}" y="${box.y.toFixed(4)}" width="${box.w.toFixed(4)}" height="${box.h.toFixed(4)}" data-te-part-hit="${esc(id)}"><title>${esc(`${named.get(id)}: double-click for its terminals`)}</title></rect>`).join("");
    return `${svg.slice(0, paper)}${under}${svg.slice(paper, end)}<g class="te-part-hits">${parts}</g>${over}</svg>`;
  } catch (error) {
    return `<p class="ty-hint">The diagram cannot be drawn yet: ${esc(error instanceof Error ? error.message : String(error))}</p>`;
  }
}
