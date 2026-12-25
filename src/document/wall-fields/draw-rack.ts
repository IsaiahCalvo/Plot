import { netRack } from "../typical-gen/net-rack.ts";
import { pt, shift, textWidth, TEXT, type Prim } from "../typical-gen/geometry.ts";
import { TYPE, WALL } from "../paper-tokens.ts";
import type { PartKind, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import type { GearKind } from "./catalog.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * The closet's rack elevation, drawn by the U1 rack's own drawer
 * (typical-gen/net-rack.ts): units numbered 1 at the bottom, each item a
 * labeled bar with its key bubble, the makers' faces when the vendor art is
 * loaded, plain bars when it is not. The parts come from the closet's gear,
 * so the bars are the drops the plan needs.
 */

const PART_KIND: Partial<Record<GearKind, PartKind>> = {
  rack: "rack", patchPanel: "patchPanel", networkSwitch: "networkSwitch", cableManager: "cableManager",
  fiberEnclosure: "fiberEnclosure", pdu: "pdu", ups: "ups",
};

function partOf(g: GearItem): PartSpec {
  const name = g.kind === "cableManager" ? g.label : g.tag ? `${g.tag}, ${g.label}` : g.label;
  const label = g.front ? `${name} — ${g.front}` : name;
  return {
    id: g.key, kind: PART_KIND[g.kind] ?? "other", label: g.ownerFurnished ? `${label} (owner furnished)` : g.byOthers ? `${label} (by others)` : label,
    productId: [g.maker, g.partNumber].filter(Boolean).join(" "), size: { w: g.size.w, h: g.size.h, d: g.size.d },
    mount: { heightIn: 0, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
    ...(g.rackU ? { rackU: g.rackU } : {}), ...(g.amps !== undefined ? { amps: g.amps } : {}), ...(g.art ? { art: g.art } : {}),
  };
}

/** Unit numbers in drawing points: body words print at TYPE.partLabel on a wall Sheet at full size (layout.ts WALL_MAX_SCALE). */
const RACK_UNIT_PT = (TEXT.body * WALL.rackUnit) / TYPE.partLabel;

export function rackPrims(gear: Pick<ClosetGear, "rack">, keyOf: (g: GearItem) => number | undefined): { prims: Prim[]; w: number; h: number } | null {
  const rack = gear.rack;
  if (!rack) return null;
  const frame = partOf(rack.frame);
  const parts = [frame, ...rack.items.map(partOf)];
  const keys = new Map<string, number>();
  for (const g of [rack.frame, ...rack.items]) {
    const k = keyOf(g);
    if (k !== undefined) keys.set(g.key, k);
  }
  const units = rack.frame.units ?? 45;
  // A wall rack he stands on the floor says so, where the scope sets it there for now (gear set --stand floor).
  const rackName = rack.frame.label.replace(/,?\s+\d+U$/i, "");
  const caption = `${rackName}${rack.frame.stand === "floor" ? ", on the Floor" : ""} - Front`;
  const spec = { code: "", title: "", parts, cables: [], context: { kind: "net", ceilingIn: 108, plenumIn: 24, views: [] } } as unknown as TypicalSpec;
  const mount = rack.onWall ? "rack4" : "rack2";
  const draw = (caption: string, parts: PartSpec[]) => {
    const out = netRack(spec, { mount, caption, units }, parts, keys, 0, 0);
    const kept = rack.onWall ? out.prims.filter((p) => p.tag !== "floor" && !(p.t === "text" && p.s === "Finished Floor")) : out.prims;
    const prims = kept.map((p): Prim => p.t === "text" && p.tag === "ru"
      ? { ...p, size: RACK_UNIT_PT, y: p.y + pt((RACK_UNIT_PT - p.size) * 0.35) }
      : p);
    const rails = prims.filter((p): p is Extract<Prim, { t: "rect" }> => p.t === "rect" && p.tag === "rail");
    const ticks = prims.filter((p): p is Extract<Prim, { t: "line" }> => p.t === "line" && p.tag === "ruTick");
    const leftRail = rails[0];
    const rightRail = rails[1];
    const mirror = leftRail && rightRail ? leftRail.x + rightRail.x + rightRail.w : (ticks[0]?.x2 ?? 0) * 2 + rack.frame.size.w / 16;
    const reflected = prims.flatMap((p): Prim[] => {
      if (p.t === "line" && p.tag === "ruTick") return [{ ...p, x1: mirror - p.x1, x2: mirror - p.x2 }];
      if (p.t === "text" && p.tag === "ru") return [{ ...p, x: mirror - p.x, anchor: p.anchor === "end" ? "start" : "middle", halo: true }];
      return [];
    });
    prims.push({
      t: "text", x: pt(18), y: out.h + pt(5),
      s: `Rack depth ${rack.frame.size.d} in. · Verify service clearance`,
      size: TEXT.body, tag: "rackClearance",
    });
    return {
      prims: [...prims, ...reflected],
      w: Math.max(out.w, ...prims.flatMap((p) => p.t === "text" ? [p.x + textWidth(p.s, p.size) + pt(12)] : [])),
      h: Math.max(out.h, ...prims.flatMap((p) => p.t === "text" ? [p.y + pt(5)] : [])),
    };
  };
  const front = draw(`${caption} · ${units}U`, parts);
  const rearGear = rack.items.filter((item) => item.rear?.trim());
  if (!rearGear.length) return front;

  // Rear descriptions name the back of the same equipment. Keep the assigned
  // units and keys, and omit front-face artwork from the rear view.
  const rear = draw(`${rackName} - Rear · ${units}U`, [
    { ...frame, art: undefined },
    ...rearGear.map((item) => ({
      ...partOf(item),
      art: undefined,
      label: [item.tag || item.label, item.partNumber].filter(Boolean).join(", "),
    })),
  ]);
  const rearX = front.w + pt(18);
  return { prims: [...front.prims, ...shift(rear.prims, rearX, 0)], w: rearX + rear.w, h: Math.max(front.h, rear.h) };
}
