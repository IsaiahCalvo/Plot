import type { AvLine, CableSpec, Conductor, PartSpec, TypicalSpec } from "../types.ts";

/** Shared bits of the LENS (X) and clock (Z) typicals. */

export const LENS_LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
export const ROOM = { ceilingIn: 108, plenumIn: 24 } as const;

export const wires = (...colors: string[]): Conductor[] => colors.map((color) => ({ color, to: [] }));

/** A cable by its conductor colours; `spares` are cut and left in the box. */
export function cable(id: string, code: string, colors: readonly string[], extra: Partial<CableSpec> = {}, spares: readonly string[] = []): CableSpec {
  return { id, code, conductors: colors.map((color) => (spares.includes(color) ? { color, to: [], spare: true } : { color, to: [] })), ...extra };
}

/**
 * The cabinet's field terminal strip: field cables land on its field-side
 * screws (1, 2 ...) and short wires in the cabinet leave its cabinet-side
 * screws (1', 2' ...) for each board, as on EDC's LENS cabinets (barrier
 * strips beside the DIN rail, lens-demo-wall.md 2.6). Each position joins its
 * two screws inside the strip.
 */
export function fieldStrip(id: string, count: number, within = "CAB", words = "Field Terminal Strip"): PartSpec {
  const n = Array.from({ length: count }, (_, i) => String(i + 1));
  return {
    id, kind: "other", role: "passThrough", label: words, nameLines: [words], productId: "Barrier terminal strip (in the cabinet)",
    keyed: false, size: { w: 1 + 0.5 * count, h: 1, d: 1 }, mount: { heightIn: 40, ref: "floor" }, slot: "backboard", face: "both",
    terminals: [...n.map((name) => ({ name })), ...n.map((name, i) => ({ name: `${name}'`, text: `${name}'`, ...(i ? {} : { blockStart: true }) }))],
    factoryWiring: n.map((name) => ({ from: name, to: `${name}'`, note: "Strip position" })),
    within,
  };
}

/**
 * Each conductor's landings from the lines that draw it, the device end
 * first, so the library, the terminal editor and the checker see them.
 */
export function landed(spec: TypicalSpec): TypicalSpec {
  const cables = spec.cables.map((c) => {
    const ls = (spec.avLines ?? []).filter((l) => l.cable === c.id);
    if (!ls.length || !c.conductors.length) return c;
    const conductors = c.conductors.map((k, i) => ({
      ...k,
      to: ls.flatMap((l) => [...l.drops, ...(l.from ? [l.from] : [])].filter((st) => st.lands[i]).map((st) => ({ part: st.part, terminal: st.lands[i]! }))),
    }));
    return { ...c, conductors };
  });
  return { ...spec, cables };
}

/** A jumper on one board (Gnd to In1−), drawn as a short link under its screws. */
export const jump = (a: string, at: string, b: string, bt: string) => ({ a: { part: a, terminal: at }, b: { part: b, terminal: bt } });

/** "No power at rest" on a device a relay switches on: meant so on every LENS output. */
export const switchedOn = (part: string, terminal: string, words: string) => ({
  key: `unpowered-at-rest:T:${part}:${terminal}`,
  why: `${words} is off until LENS closes the relay on a lockdown; that is the design (lens-design.md 7).`,
});

/** A short wire inside the cabinet, from the field strip to a board. */
export const inner = (id: string, colors: readonly string[]): CableSpec => cable(id, "", colors, { tickText: "In Cabinet", inRack: true });

type Route = readonly [part: string, terminal: string] | null;

/**
 * A field cable that lands on the cabinet's terminal strip, and the wires in
 * the cabinet from the strip to each board, one line per board. `routes[i]`
 * is where conductor i goes in the cabinet; null leaves it on the strip.
 */
export function stripRun(input: {
  readonly strip: string;
  readonly cable: CableSpec;
  readonly device: { readonly part: string; readonly lands: readonly (string | null)[] };
  readonly routes: readonly Route[];
  readonly first?: number;
}): { cables: CableSpec[]; avLines: AvLine[] } {
  const first = input.first ?? 1;
  const colors = input.cable.conductors.map((c) => c.color);
  const lands = input.cable.conductors.map((c, i) => (c.spare ? null : String(first + i)));
  const cables: CableSpec[] = [input.cable];
  const avLines: AvLine[] = [{ cable: input.cable.id, from: { part: input.strip, lands }, drops: [{ part: input.device.part, lands: [...input.device.lands] }] }];
  const parts = [...new Set(input.routes.filter((r): r is NonNullable<Route> => !!r).map((r) => r[0]))];
  parts.forEach((part, n) => {
    const idx = input.routes.map((r, i) => (r && r[0] === part ? i : -1)).filter((i) => i >= 0);
    // No "-<n>" suffix: the undrawn-conductor report folds those into the parent cable.
    const id = `${input.cable.id}in${n + 1}`;
    cables.push(inner(id, idx.map((i) => colors[i]!)));
    avLines.push({ cable: id, from: { part: input.strip, lands: idx.map((i) => `${first + i}'`) }, drops: [{ part, lands: idx.map((i) => input.routes[i]![1]) }] });
  });
  return { cables, avLines };
}

/** In-cabinet wire from one board to another (fused 12 V to a relay common). */
export function boardWire(id: string, colors: readonly string[], from: readonly [string, readonly string[]], to: readonly [string, readonly string[]]): { cable: CableSpec; line: AvLine } {
  return { cable: inner(id, colors), line: { cable: id, from: { part: from[0], lands: [...from[1]] }, drops: [{ part: to[0], lands: [...to[1]] }] } };
}
