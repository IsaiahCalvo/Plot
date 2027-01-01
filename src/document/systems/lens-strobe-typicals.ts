import type { CableType } from "../cable-types.ts";
import type { Device } from "../device.ts";
import { withTypicalChoice } from "../device-links.ts";
import { builtinTypicalsLibrary } from "../typicals-builtin.ts";
import { copyLibraryTypical, libraryIdOf } from "../typicals-library.ts";
import type { Typical } from "../typicals.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { lensPlan, type LensPlan } from "./lens-power.ts";
import { lensDevices } from "./lens-roles.ts";

/**
 * A LENS IP head-end strobe Typical draws the strobe on the head end's relay (X5 interior, X13 exterior); an
 * expansion one on the ACM8 (X14 interior, X6 exterior). A strobe Plot lands on the other kind of supply prints the
 * wrong picture (Frankford, hub job 140 gap 5), so each strobe takes the Typical that matches where it lands.
 */
export const STROBE_SWAP: Readonly<Record<string, { readonly exp: boolean; readonly other: string; readonly otherId: string }>> = {
  "lib-lens-x5": { exp: false, other: "X14", otherId: "lib-lens-x14" },
  "lib-lens-x13": { exp: false, other: "X6", otherId: "lib-lens-x6" },
  "lib-lens-x14": { exp: true, other: "X5", otherId: "lib-lens-x5" },
  "lib-lens-x6": { exp: true, other: "X13", otherId: "lib-lens-x13" },
};

export type StrobeSwap = {
  /** The library code that matches where the strobe lands: "X14". */
  readonly code: string;
  /** Its library id: "lib-lens-x14". */
  readonly libraryId: string;
  readonly onExp: boolean;
  readonly strobes: Device[];
};

/**
 * The strobes whose LENS Typical draws the other supply, grouped by the Typical they should take. A LENS-2's
 * strobes (X11) and strobes on a Typical of the job's own are left alone. `only` limits it to those Devices.
 */
export function strobeTypicalSwaps(host: SystemHost, only?: ReadonlySet<string>, plan?: LensPlan): StrobeSwap[] {
  const power = plan ?? lensPlan(lensDevices(host));
  const out = new Map<string, StrobeSwap>();
  for (const load of power.loads) {
    if (load.supply.role === "head2") continue;
    const onExp = load.supply.role === "exp";
    for (const s of load.strobes) {
      if (only && !only.has(s.id)) continue;
      const typical: Typical | undefined = typicalOfDevice(host, s);
      const swap = typical?.library ? STROBE_SWAP[typical.library.id] : undefined;
      if (!swap || swap.exp === onExp) continue;
      const group = out.get(swap.other) ?? { code: swap.other, libraryId: swap.otherId, onExp, strobes: [] };
      group.strobes.push(s);
      out.set(swap.other, group);
    }
  }
  return [...out.values()];
}

/**
 * Each strobe set to the Typical that matches where it lands: the job's copy of X14 (or X5, X13, X6), else the
 * library's copied in. The same host comes back when every strobe already matches.
 */
export function withStrobeTypicalsMatched<T extends SystemHost>(host: T, only?: ReadonlySet<string>, newId: () => string = () => `typical-${crypto.randomUUID()}`): T {
  const swaps = strobeTypicalSwaps(host, only);
  if (!swaps.length) return host;
  let typicals: readonly Typical[] = host.typicals;
  let cableTypes: readonly CableType[] = host.cableTypes;
  const choice = new Map<string, string>();
  const lib = builtinTypicalsLibrary();
  for (const swap of swaps) {
    let target = typicals.find((t) => t.library?.id === swap.libraryId);
    if (!target) {
      const source = lib.typicals.find((t) => libraryIdOf(t) === swap.libraryId);
      if (!source) continue;
      const copied = copyLibraryTypical({ typicals, cableTypes }, source, lib.cableTypes, newId());
      typicals = [...typicals, copied.typical];
      cableTypes = copied.cableTypes;
      target = copied.typical;
    }
    for (const s of swap.strobes) choice.set(s.id, target.id);
  }
  const devices = host.devices.map((d) => (choice.has(d.id) ? withTypicalChoice(d, { kind: "ref", typicalId: choice.get(d.id)! }) : d));
  return { ...host, typicals, cableTypes, devices };
}

const STROBE_BLOCKS = new Set(["block-st-i", "block-st-e"]);

/**
 * A strobe just dropped that follows its Block's Typical takes the one for where it lands, so a new LENS job's
 * strobes start on X5 or X13 at the head end and X14 or X6 on an expansion (Great Meadows, hub job 163 gap 4:
 * job check asked to swap 28 of them by hand).
 */
export function withDroppedStrobeMatched<T extends SystemHost>(before: T, after: T): T {
  const had = new Set(before.devices.map((d) => d.id));
  const fresh = newStrobesOnDefault(after, had);
  if (!fresh.size) return after;
  const matched = withStrobeTypicalsMatched(after, fresh);
  // The Block's default came in with this drop and no Device uses it now: take it out again, so the job keeps only
  // the Typicals it uses and prints no detail nobody needs.
  const known = new Set(before.typicals.map((t) => t.id));
  const blocks = new Map(matched.stencil.blocks.map((b) => [b.id, b]));
  const uses = (id: string) => matched.devices.some((d) => (d.typical?.kind === "ref" ? d.typical.typicalId === id : !d.typical && blocks.get(d.blockId)?.defaultTypicalId === id));
  const unused = new Set(matched.typicals.filter((t) => !known.has(t.id) && !uses(t.id)).map((t) => t.id));
  if (!unused.size) return matched;
  const stencil = { ...matched.stencil, blocks: matched.stencil.blocks.map((b) => (b.defaultTypicalId && unused.has(b.defaultTypicalId) ? (before.stencil.blocks.find((o) => o.id === b.id) ?? b) : b)) };
  return { ...matched, stencil, typicals: matched.typicals.filter((t) => !unused.has(t.id)) };
}

/** New strobes on their Block's Typical (no link, or a link to the Block's default): none was picked by hand. */
export function newStrobesOnDefault(host: SystemHost, had: ReadonlySet<string>): Set<string> {
  const onDefault = (d: Device) => !d.typical || (d.typical.kind === "ref" && d.typical.typicalId === host.stencil.blocks.find((b) => b.id === d.blockId)?.defaultTypicalId);
  return new Set(host.devices.filter((d) => !had.has(d.id) && STROBE_BLOCKS.has(d.blockId) && onDefault(d)).map((d) => d.id));
}
