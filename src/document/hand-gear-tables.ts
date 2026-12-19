import { boxPart, type HandBox, type HandLayout } from "./hand-gear.ts";
import type { HandPart } from "./hand-parts.ts";

/**
 * The tables of a layout he draws himself, read from what he placed
 * (BUILD-PLAN slice 18): the key (one line per part, with how many), the
 * current table the electrician sizes circuits from, and one Rack Power
 * table per rack. Plot's own wall pages sum the same way (draw-tables.ts):
 * a rack with a UPS shows in the current table as its UPS, carrying what the
 * rack behind it draws, not the UPS's own nameplate.
 */

export type KeyEntry = { readonly key: number; readonly part: HandPart; readonly count: number; readonly byOthers: boolean; readonly text: string };
export type AmpRow = { readonly name: string; readonly amps?: number; readonly words?: string };
export type AmpTable = { readonly title: string; readonly rows: readonly AmpRow[]; readonly totalLabel: string; readonly total: number; readonly allKnown: boolean };

export type HandTables = {
  readonly key: readonly KeyEntry[];
  /** Key number of each box, by box id; plywood and trough have none. */
  readonly keyOf: ReadonlyMap<string, number>;
  readonly current: AmpTable | null;
  readonly racks: readonly AmpTable[];
};

const keyed = (p: HandPart) => p.role !== "plywood" && p.role !== "trough";
const nameOf = (b: HandBox, p: HandPart) => `${b.tag || p.label}, ${p.partNumber || p.label}`;
const row = (name: string, p: HandPart): AmpRow | null => (p.amps !== undefined ? { name, amps: p.amps } : p.power ? { name, words: p.power } : null);

function ampTable(title: string, rows: AmpRow[], totalLabel: string): AmpTable {
  const allKnown = rows.every((r) => r.amps !== undefined);
  return { title, rows, totalLabel: allKnown ? totalLabel : "Total of published currents", total: rows.reduce((s, r) => s + (r.amps ?? 0), 0), allKnown };
}

export function handTables(layout: HandLayout): HandTables {
  const parts = new Map(layout.boxes.map((b) => [b.id, boxPart(b)] as const));
  const entries = new Map<string, { key: number; part: HandPart; count: number; byOthers: boolean }>();
  const keyOf = new Map<string, number>();
  for (const b of layout.boxes) {
    const p = parts.get(b.id);
    if (!p || !keyed(p)) continue;
    const at = `${p.id}|${b.byOthers ? 1 : 0}`;
    const hit = entries.get(at) ?? { key: entries.size + 1, part: p, count: 0, byOthers: Boolean(b.byOthers) };
    hit.count += 1;
    entries.set(at, hit);
    keyOf.set(b.id, hit.key);
  }
  const key = [...entries.values()].map((e) => {
    const words = [e.part.maker, e.part.description || e.part.label, e.part.partNumber].filter(Boolean).join(", ");
    // An existing rack's description already ends "(by others)"; say it once.
    const tail = e.byOthers && !/\(by others\)\s*$/i.test(words) ? " (by others)" : "";
    return { ...e, text: `${e.count > 1 ? `(${e.count}) ` : ""}${words}${tail}` };
  });
  const current: AmpRow[] = [];
  const racks: AmpTable[] = [];
  for (const b of layout.boxes) {
    const p = parts.get(b.id);
    if (!p || b.rack) continue;
    if (p.role !== "rack") {
      const r = row(nameOf(b, p), p);
      if (r) current.push(r);
      continue;
    }
    const inside = layout.boxes.filter((one) => one.rack?.box === b.id);
    const ups = inside.find((one) => parts.get(one.id)?.ups);
    const powered = inside.flatMap((one) => (one === ups ? [] : [row(nameOf(one, parts.get(one.id)!), parts.get(one.id)!)].filter((r): r is AmpRow => r !== null)));
    const name = b.tag || p.label;
    if (powered.length) racks.push(ampTable(`Rack Power, ${name} (120 VAC)`, powered, ups ? "Total on the UPS" : "Total"));
    // The UPS takes what the rack behind it draws; with no UPS each box plugs in on its own.
    if (ups) current.push({ name: `${ups.tag || "UPS"}, ${parts.get(ups.id)!.partNumber} (feeds ${name})`, amps: powered.reduce((s, r) => s + (r.amps ?? 0), 0) });
    else current.push(...powered);
  }
  return { key, keyOf, current: current.length ? ampTable("Current (120 VAC)", current, "Total") : null, racks };
}

export const ampsText = (n: number) => `${n.toFixed(2)} A`;
