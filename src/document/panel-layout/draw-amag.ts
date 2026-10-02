import type { PanelBuild } from "./build.ts";
import { Ink, PT, W } from "./draw-kit.ts";
import type { Key } from "./draw-key.ts";
import { supplyBox } from "./draw-verkada.ts";
import { boardName } from "./names.ts";

/**
 * An AMAG panel as Schneider draws them at Columbia (SEC-H01 to H03): the
 * MN-CAB enclosure at real proportions with each board a plain rectangle at
 * its AMAG size, its tag on top and a key number, the AC8/4 module sitting
 * on the controller, the AMAG power supply and transformer, and the Altronix
 * lock supply in its own box beside it. No door pane, no terminal strip.
 */

type Zone = { x: number; y: number; w: number; h: number };

const INSET = 1;

export function drawAmag(ink: Ink, build: PanelBuild, key: Key, zone: Zone): number {
  const enc = build.enclosure!;
  const outside = build.supplies.filter((one) => one.outside);
  const outW = outside.reduce((sum, one) => sum + one.product.w + 4, 0);
  const s = Math.min(zone.w / (enc.w + outW), (zone.h - 0.6) / enc.h, 0.5);
  let x = zone.x + (zone.w - (enc.w + outW) * s) / 2;
  const y = zone.y + 0.5;
  ink.text(x + (enc.w * s) / 2, zone.y + 0.25, "Panel Layout", PT.head, { anchor: "middle", italic: true });
  ink.rect(x, y, enc.w * s, enc.h * s, W.frame);
  ink.balloon(x + 0.18, y + enc.h * s - 0.18, key.of(enc), PT.small);
  // Boards down the left at real size, the module on its controller.
  let by = INSET;
  for (const b of build.boards.filter((one) => !one.product.module)) {
    const bx = x + INSET * s;
    const top = y + by * s;
    ink.rect(bx, top, b.product.w * s, b.product.h * s, W.box);
    ink.boxWords(bx, top, b.product.w * s, 0.35, [boardName(build, b)], PT.part);
    ink.balloon(bx + (b.product.w * s) / 2, top + (b.product.h * s) * 0.7, key.of(b.product));
    const mod = build.boards.find((m) => m.product.module && m.position === b.position);
    if (mod) {
      const mx = bx + (b.product.w - mod.product.w - 0.5) * s;
      const my = top + 1.2 * s;
      ink.rect(mx, my, mod.product.w * s, mod.product.h * s, W.thin, { fill: "#ffffff" });
      ink.boxWords(mx, my, mod.product.w * s, mod.product.h * s * 0.6, [boardName(build, mod)], PT.small);
      ink.balloon(mx + (mod.product.w * s) / 2, my + mod.product.h * s * 0.78, key.of(mod.product), PT.small);
    }
    by += b.product.h + 0.75;
  }
  // The AMAG supply and transformer down the right; AMAG prints no size for either.
  let py = INSET;
  const inside = [...build.supplies.filter((one) => !one.outside).map((one) => ({ tag: one.tag, p: one.product })), ...build.others.map((p) => ({ tag: "", p }))];
  for (const part of inside) {
    const pw = Math.min(part.p.w, enc.w - 13);
    const px = x + (enc.w - INSET - pw) * s;
    ink.rect(px, y + py * s, pw * s, part.p.h * s, W.box, { dash: [3, 2] });
    ink.boxWords(px, y + py * s, pw * s, part.p.h * s * 0.55, [part.tag, part.p.model].filter(Boolean), PT.small);
    ink.balloon(px + (pw * s) / 2, y + (py + part.p.h * 0.75) * s, key.of(part.p), PT.small);
    py += part.p.h + 0.75;
  }
  ink.text(x + (enc.w * s) / 2, y + enc.h * s + 0.18, "Supply and transformer drawn dashed: AMAG prints no size for them.", PT.small, { anchor: "middle", italic: true });
  x += enc.w * s + 4 * s;
  for (const one of outside) {
    const w = one.product.w * s;
    const h = one.product.h * s;
    supplyBox(ink, key, build, one, x, y + enc.h * s - h, w, h);
    x += w + 4 * s;
  }
  return y + enc.h * s + 0.45;
}
