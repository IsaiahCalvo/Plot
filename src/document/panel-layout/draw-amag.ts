import type { PanelBuild } from "./build.ts";
import { boardShows, Ink, PT, W } from "./draw-kit.ts";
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

const INSET = 0.5;
const GAP = 0.4;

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
  // Boards at real size in rows, left to right, the module on its controller.
  let bx = INSET, by = INSET, rowH = 0, right = 0;
  for (const b of build.boards.filter((one) => !one.product.module)) {
    if (bx > INSET && bx + b.product.w > enc.w - INSET) { bx = INSET; by += rowH + GAP; rowH = 0; }
    const left = x + bx * s;
    const top = y + by * s;
    ink.rect(left, top, b.product.w * s, b.product.h * s, W.box);
    ink.hit(left, top, b.product.w * s, b.product.h * s, `device:${build.panel.device.id}`, `Board ${b.position} on ${build.panel.tag}`, boardShows(build, b));
    ink.text(left + 0.08, top + 0.28, b.position, 13);
    ink.boxWords(left, top, b.product.w * s, 0.35, [boardName(build, b)], PT.part);
    ink.balloon(left + (b.product.w * s) / 2, top + b.product.h * s * 0.75, key.of(b.product));
    // A 4DBC or 4DC takes two I/O modules (build.ts amagModuleRoom): the second sits below the first.
    const mods = build.boards.filter((m) => m.product.module && m.position === b.position);
    for (const [i, mod] of mods.entries()) {
      const mx = left + (b.product.w - mod.product.w - 0.5) * s;
      const my = top + (1.2 + i * (mod.product.h + 0.4)) * s;
      ink.rect(mx, my, mod.product.w * s, mod.product.h * s, W.thin, { fill: "#ffffff" });
      ink.boxWords(mx, my, mod.product.w * s, mod.product.h * s * 0.6, [boardName(build, mod)], PT.small);
      ink.balloon(mx + (mod.product.w * s) / 2, my + mod.product.h * s * 0.78, key.of(mod.product), PT.small);
    }
    bx += b.product.w + GAP;
    rowH = Math.max(rowH, b.product.h);
    right = Math.max(right, bx);
  }
  // The AMAG supply and transformer: AMAG prints no size, so they are drawn dashed in the space left,
  // down the right when there is room, else along the bottom.
  const inside = [...build.supplies.filter((one) => !one.outside).map((one) => ({ tag: one.tag, p: one.product })), ...build.others.map((p) => ({ tag: "", p }))];
  const sideW = enc.w - INSET - right;
  const column = sideW >= 3.5;
  const bottom = by + rowH + GAP;
  const room = column ? enc.h - 2 * INSET : enc.h - INSET - bottom;
  const each = Math.max(1.5, (room - 0.75 * (inside.length - 1)) / Math.max(1, inside.length));
  let px = column ? right : INSET, py = column ? INSET : bottom;
  for (const part of inside) {
    const pw = column ? Math.min(part.p.w, sideW - 0.5) : Math.min(part.p.w, (enc.w - 2 * INSET) / inside.length - 0.75);
    const ph = Math.min(part.p.h, each);
    ink.rect(x + px * s, y + py * s, pw * s, ph * s, W.box, { dash: [3, 2] });
    ink.boxWords(x + px * s, y + py * s, pw * s, ph * s * 0.55, [part.tag, part.p.model].filter(Boolean), PT.small);
    ink.balloon(x + (px + pw / 2) * s, y + (py + ph * 0.78) * s, key.of(part.p), PT.small);
    if (column) py += ph + 0.75;
    else px += pw + 0.75;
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
