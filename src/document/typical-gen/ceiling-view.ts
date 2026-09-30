import { TEXT, WEIGHT, textWidth, type Prim } from "./geometry.ts";
import { bubble } from "./door-view.ts";
import { keyNumbers } from "./parts.ts";
import type { CeilingContext, TypicalSpec } from "./types.ts";

/**
 * A ceiling section for ceiling devices (Schneider's "Recessed Ceiling
 * Mounted – Interior"): slab, plenum, finished ceiling, the device through
 * the tile, the outlet above it, patch cord and home cable with callouts.
 */

export const SECTION_SCALE = 1 / 24;

export interface SectionOut {
  prims: Prim[];
  width: number;
  height: number;
}

function callout(tx: number, ty: number, x: number, y: number, lines: string[], anchor: "start" | "end"): Prim[] {
  const out: Prim[] = [];
  const side = anchor === "start" ? 1 : -1;
  const knee = tx - side * 0.04;
  out.push({ t: "poly", pts: [[x, y], [knee, ty], [tx, ty]], w: WEIGHT.thin });
  lines.forEach((s, i) => out.push({ t: "text", x: tx + side * 0.02, y: ty + 0.02 + i * 0.075, s, size: TEXT.body, anchor }));
  return out;
}

export function ceilingSection(spec: TypicalSpec, ctx: CeilingContext, aff: Record<string, number>): SectionOut {
  const S = SECTION_SCALE;
  const keys = keyNumbers(spec);
  const out: Prim[] = [];
  const x0 = 0.05;
  const x1 = x0 + ctx.spanIn * S;
  const slabY = 0.3;
  const tileY = slabY + 0.06 + ctx.plenumIn * S;
  const tileH = Math.max(0.035, ctx.tileIn * S);
  const yOf = (a: number) => tileY - (a - ctx.ceilingIn) * S;
  out.push({ t: "text", x: (x0 + x1) / 2, y: 0.08, s: ctx.caption, size: TEXT.body, anchor: "middle", bold: true });
  // Slab with hatch.
  out.push({ t: "rect", x: x0, y: slabY, w: x1 - x0, h: 0.06, sw: WEIGHT.box, tag: "slab" });
  for (let hx = x0 + 0.02; hx < x1 + 0.06; hx += 0.05) {
    const a = Math.max(x0, hx - 0.06);
    out.push({ t: "line", x1: a, y1: slabY + 0.06 - (a - (hx - 0.06)), x2: Math.min(hx, x1), y2: slabY + (hx - Math.min(hx, x1)), w: WEIGHT.thin });
  }
  out.push({ t: "text", x: x0, y: slabY - 0.04, s: "Ceiling Slab", size: TEXT.body, bold: true, italic: true });
  const cam = spec.parts.find((p) => p.slot === "ceiling" && p.kind === "camera");
  const camX = x0 + (x1 - x0) * 0.42;
  const r = cam ? (cam.size.w / 2) * S * 1.5 : 0.1;
  const gap = cam ? r * 1.25 : 0;
  // Finished ceiling tile, broken where the device passes.
  for (const [a, b] of [[x0, camX - gap], [camX + gap, x1]] as const) {
    out.push({ t: "rect", x: a, y: tileY, w: b - a, h: tileH, sw: WEIGHT.box, fill: "#fff", tag: "tile" });
  }
  out.push({ t: "text", x: x0, y: tileY - 0.04, s: "Finished Ceiling", size: TEXT.body, bold: true, italic: true });
  if (cam) {
    const bodyH = cam.size.h * S * 0.9;
    out.push({ t: "rect", x: camX - r * 1.05, y: tileY - bodyH, w: r * 2.1, h: bodyH + tileH, sw: WEIGHT.box, fill: "#fff" });
    out.push({ t: "rect", x: camX - gap - 0.02, y: tileY + tileH, w: 2 * gap + 0.04, h: 0.025, sw: WEIGHT.box, fill: "#fff" });
    const dome: [number, number][] = [];
    for (let k = 0; k <= 16; k++) dome.push([camX + r * Math.cos((Math.PI * k) / 16), tileY + tileH + 0.025 + r * 0.9 * Math.sin((Math.PI * k) / 16)]);
    out.push({ t: "poly", pts: dome, w: WEIGHT.box, fill: "#fff" });
    if (keys.has(cam.id)) out.push(...bubble(camX, tileY + tileH + 0.025 + r * 0.45, keys.get(cam.id)!));
  }
  const kit = spec.parts.find((p) => p.kind === "mountKit");
  if (kit && cam) {
    const kw = (kit.size.w / 2) * S;
    const ky = tileY - cam.size.h * S * 0.9;
    const kw2 = Math.max(kw, r * 1.9);
    out.push({ t: "poly", pts: [[camX - kw2, tileY], [camX - kw2 * 0.8, ky - 0.02], [camX + kw2 * 0.8, ky - 0.02], [camX + kw2, tileY]], w: WEIGHT.box });
    // Threaded support rod up from the bracket.
    out.push({ t: "rect", x: camX - 0.012, y: ky - 0.16, w: 0.024, h: 0.14, sw: WEIGHT.box, fill: "#fff" });
    if (keys.has(kit.id)) out.push(...bubble(camX, tileY - 0.07, keys.get(kit.id)!));
  }
  const outlet = spec.parts.find((p) => p.role === "inEnclosure" || (p.slot === "aboveCeiling" && p.role !== "enclosure"));
  let right = x1;
  if (outlet) {
    const ox = camX + 0.75;
    const oy = yOf(aff[outlet.id] ?? ctx.ceilingIn + 6);
    out.push({ t: "rect", x: ox - 0.06, y: oy - 0.035, w: 0.12, h: 0.07, sw: WEIGHT.box, fill: "#fff" });
    // Patch cord: a loose curve from the outlet down into the camera.
    const cord: [number, number][] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const bx = (1 - t) * (1 - t) * (ox - 0.06) + 2 * t * (1 - t) * (camX + 0.05) + t * t * (camX + r * 0.3);
      const by = (1 - t) * (1 - t) * oy + 2 * t * (1 - t) * (oy - 0.05) + t * t * (tileY - cam!.size.h * S * 0.9);
      cord.push([bx, by]);
    }
    if (cam) out.push({ t: "poly", pts: cord, w: WEIGHT.thin, tag: "patchCord" });
    // Home cable: off to the right, loose, "thru J-hooks".
    const wav: [number, number][] = [];
    for (let k = 0; k <= 20; k++) wav.push([ox + 0.06 + k * 0.045, oy + Math.sin(k / 3) * 0.025 - k * 0.002]);
    out.push({ t: "poly", pts: wav, w: WEIGHT.thin, tag: "homeCable" });
    const home = spec.cables.find((c) => c.home);
    const patch = spec.cables.find((c) => c.from === outlet.id);
    out.push(...callout(ox + 0.18, oy - 0.36, ox, oy - 0.035, [outlet.label], "start"));
    if (patch && cam) out.push(...callout(camX - 0.1, oy - 0.3, cord[5]![0], cord[5]![1], [patch.tickText ?? patch.code], "end"));
    if (home && ctx.homeCallout) {
      const tx = ox + 0.45;
      out.push(...callout(tx, oy - 0.26, wav[6]![0], wav[6]![1], ctx.homeCallout, "start"));
      right = Math.max(right, tx + Math.max(...ctx.homeCallout.map((s) => textWidth(s, TEXT.body))) + 0.05);
    }
  }
  return { prims: out, width: right + 0.05, height: tileY + tileH + 0.1 + r + 0.1 };
}
