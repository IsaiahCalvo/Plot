import { netRack } from "../typical-gen/net-rack.ts";
import { pt, TEXT, type Prim } from "../typical-gen/geometry.ts";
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

export function rackPrims(gear: ClosetGear, keyOf: (g: GearItem) => number | undefined): { prims: Prim[]; w: number; h: number } | null {
  const rack = gear.rack;
  if (!rack) return null;
  const parts = [partOf(rack.frame), ...rack.items.map(partOf)];
  const keys = new Map<string, number>();
  for (const g of [rack.frame, ...rack.items]) {
    const k = keyOf(g);
    if (k !== undefined) keys.set(g.key, k);
  }
  const units = rack.frame.units ?? 45;
  // A wall rack he stands on the floor says so, where the scope sets it there for now (gear set --stand floor).
  const caption = `${rack.frame.label}${rack.frame.stand === "floor" ? ", on the Floor" : ""} - Front`;
  const spec = { code: "", title: "", parts, cables: [], context: { kind: "net", ceilingIn: 108, plenumIn: 24, views: [] } } as unknown as TypicalSpec;
  const out = netRack(spec, { mount: rack.onWall ? "rack4" : "rack2", caption, units }, parts, keys, 0, 0);
  // A wall rack hangs on the plywood: its height stays, the floor line does not.
  const kept = rack.onWall ? out.prims.filter((p) => p.tag !== "floor" && !(p.t === "text" && p.s === "Finished Floor")) : out.prims;
  // Unit numbers at Schneider's G04 size, 5.04 pt where the body words print 6 (UI audit 22); a typical's rack keeps its own.
  const prims = kept.map((p): Prim => (p.t === "text" && p.tag === "ru" ? { ...p, size: RACK_UNIT_PT, y: p.y + pt((RACK_UNIT_PT - p.size) * 0.35) } : p));
  return { prims, w: out.w, h: out.h };
}
