import { TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { BOX_SIZE, drawBox } from "./camera-boxes.ts";
import { cableTick } from "./symbols.ts";
import type { Pen } from "./wiring.ts";
import type { Stage } from "./camera-wiring.ts";
import type { PartSpec, TypicalSpec } from "./types.ts";

/**
 * Side branches of the chain diagram: the ground wire off a surge protector's
 * lug ("To Ground (Max Resistance 25 Ohms)", Rock Center Q2, Galaxy N6), a
 * power supply left of a main unit (550 Madison R1, Rock Center O1) and a
 * sensor right of it (Rock Center O1 "Lens", Galaxy O1 "Sensor Unit").
 */

/** Words written downward along a wire end, one column per line (like the home run words). */
function endWords(x: number, y: number, s: string): Prim[] {
  const lines = wrap(s, TEXT.body, pt(60));
  return lines.map((l, k) => ({ t: "text", x: x + pt(1.8) + k * pt(6), y: y + pt(3) + textWidth(l, TEXT.body), s: l, size: TEXT.body, rot: -90, tag: "branchEnd" }));
}

export function drawSides(spec: TypicalSpec, laid: Stage[], pen: Pen): { bottom: number; boxes: { id: string; box: Box }[]; branches: { id: string; box: Box }[] } {
  const boxes: { id: string; box: Box }[] = [];
  /** Ground runs with their words, by the part they leave (an enclosure around that part holds them too). */
  const branches: { id: string; box: Box }[] = [];
  let bottom = 0;
  const part = (id: string) => spec.parts.find((p) => p.id === id);
  for (const st of laid) {
    const b = st.box;
    // Ground wire: a cable from this part to an off-sheet destination.
    for (const g of spec.cables.filter((c) => c.from === st.part.id && c.home && !c.plugTo)) {
      const gx = b.x + b.w - pt(9);
      const gy = b.y + pt(16);
      const tick = g.tickText ?? g.code;
      const run = textWidth(tick, TEXT.body) + pt(18);
      const up = b.y - pt(13.5);
      pen.path(g.id, [[gx, gy - pt(3)], [gx, up], [gx + run, up], [gx + run, b.y + pt(22)]], WEIGHT.box);
      pen.prims.push(...cableTick(gx, b.y - pt(5), tick, 1));
      pen.prims.push(...endWords(gx + run, b.y + pt(22), g.home!));
      const nLines = wrap(g.home!, TEXT.body, pt(60)).length;
      branches.push({ id: st.part.id, box: { x: gx, y: up, w: run + pt(4) + nLines * pt(6), h: b.y + pt(22) - up } });
      bottom = Math.max(bottom, b.y + pt(30) + Math.max(...wrap(g.home!, TEXT.body, pt(60)).map((l) => textWidth(l, TEXT.body))));
    }
    // Power supply on the left, sensor on the right, of a main unit.
    for (const c of spec.cables.filter((k) => (k.from === st.part.id || k.plugTo === st.part.id) && laid.every((s) => s.part.id !== (k.from === st.part.id ? k.plugTo : k.from)))) {
      const otherId = c.from === st.part.id ? c.plugTo : c.from;
      const other = otherId ? part(otherId) : undefined;
      if (!other || (other.kind !== "powerSupply" && other.kind !== "sensorUnit")) continue;
      const sz = BOX_SIZE.side;
      const left = other.kind === "powerSupply";
      // The supply's cable enters its side; the sensor's comes down into its top.
      const sb: Box = { x: left ? b.x - pt(63) - sz.w : b.x + b.w + pt(63), y: b.y + pt(left ? 9 : 27), w: sz.w, h: sz.h };
      const d = drawBox(other, left ? "unit" : "end", sb);
      // A power supply has no data jack: drop the jack square drawBox gives a unit.
      pen.prims.push(...(left ? d.prims.filter((p) => !(p.t === "rect" && p.tag === undefined)) : d.prims));
      boxes.push({ id: other.id, box: sb });
      bottom = Math.max(bottom, d.bottom);
      const y = b.y + pt(18);
      if (left) pen.path(c.id, [[sb.x + sb.w, y], [b.x, y]], WEIGHT.cable);
      else pen.path(c.id, [[b.x + b.w, y], [sb.x + sb.w / 2, y], [sb.x + sb.w / 2, sb.y]], WEIGHT.cable);
      const tx = left ? (sb.x + sb.w + b.x) / 2 : (b.x + b.w + sb.x + sb.w / 2) / 2;
      if (c.tickText) pen.prims.push({ t: "text", x: tx, y: y - pt(3), s: c.tickText, size: TEXT.body, anchor: "middle", tag: "branchCode" });
      // Power from off-sheet into the supply ("120V (by others)", "Incoming 12VDC (By Others)").
      for (const h of spec.cables.filter((k) => k.home && k.plugTo === other.id)) {
        const hx = sb.x + sb.w / 2;
        pen.seg(h.id, hx, sb.y, hx, sb.y - pt(40), WEIGHT.box);
        wrap(h.home!, TEXT.body, pt(40)).forEach((l, k) => pen.prims.push({ t: "text", x: hx + pt(2.02) + k * pt(6), y: sb.y - pt(43.4), s: l, size: TEXT.body, rot: -90, tag: "home" }));
      }
    }
  }
  return { bottom, boxes, branches };
}

export type { PartSpec };
