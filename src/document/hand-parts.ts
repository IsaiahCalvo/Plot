import { GEAR, RACK_GEAR_KINDS, WALL_PARTS, type Equipment, type GearKind } from "./wall-fields/catalog.ts";
import * as P from "./panel-layout/catalog.ts";

/**
 * The Equipment Stencil of a layout he draws himself (BUILD-PLAN slice 18,
 * wall-layouts.md and panel-layouts.md "From scratch"): every catalog box at
 * its real size, grouped by kind, and any part number he types. A wall
 * layout offers plywood, the trough, racks, rack gear and wall boxes; a
 * panel layout offers enclosures, boards, supplies and batteries. The sizes,
 * makers and amps are the same records Plot's own wall and panel pages read.
 */

export type HandKind = "wall" | "panel";
export const HAND_KINDS: readonly HandKind[] = ["wall", "panel"];

/** How a part sits: plywood and trough are the wall itself; rack gear snaps to a rack's U rows. */
export type PartRole = "plywood" | "trough" | "rack" | "rackGear" | "box";

export type HandPart = {
  readonly id: string;
  readonly role: PartRole;
  readonly group: string;
  /** Tag series: "UPS" numbers UPS-1, UPS-2. Blank: no tag (plywood, a cable manager). */
  readonly prefix: string;
  readonly label: string;
  readonly maker: string;
  readonly description: string;
  readonly partNumber: string;
  /** Inches: height, width, depth. */
  readonly size: { readonly h: number; readonly w: number; readonly d: number };
  readonly units?: number;
  readonly amps?: number;
  readonly power?: string;
  /** A UPS: the rack behind it draws through it. */
  readonly ups?: true;
  readonly typed?: true;
};

/** A part number he typed that the catalog lacks. Rack units make it rack gear; else width and height, inches. */
export type HandTyped = {
  readonly partNumber: string;
  readonly maker?: string;
  readonly description?: string;
  readonly widthIn?: number;
  readonly heightIn?: number;
  readonly units?: number;
  readonly amps?: number;
};
export type PartRef = { readonly id: string } | HandTyped;

export const TYPED_PART_LIMITS = { part: 80, maker: 40, description: 60, minIn: 0.5, maxIn: 120, maxUnits: 12, maxAmps: 80 } as const;

const PREFIX: Partial<Record<GearKind, string>> = {
  rack: "RACK", patchPanel: "PP", networkSwitch: "SW", fiberEnclosure: "FE", pdu: "PDU", ups: "UPS", nvr: "NVR", gateway: "GW",
  controller: "ACP", lockPower: "LPS", alarmPanel: "AP", unified: "ACP", pagingHead: "PA", lensHead: "LENS", masterClock: "MC", kvm: "KVM", console: "LCD", workstation: "WS",
};

function fromGear(eq: Equipment, group: string): HandPart {
  const role: PartRole = eq.kind === "rack" ? "rack" : RACK_GEAR_KINDS.has(eq.kind) ? "rackGear" : "box";
  return {
    id: eq.id, role, group, prefix: PREFIX[eq.kind] ?? "", label: eq.label, maker: eq.maker, description: eq.description,
    partNumber: eq.partNumber, size: eq.size, ...(eq.units !== undefined ? { units: eq.units } : {}),
    ...(eq.amps !== undefined ? { amps: eq.amps } : {}), ...(eq.power ? { power: eq.power } : {}), ...(eq.kind === "ups" ? { ups: true as const } : {}),
  };
}

function fromProduct(p: P.Product & { partNumber?: string }, group: string, prefix: string, id = p.model): HandPart {
  return {
    id, role: "box", group, prefix, label: p.model || p.description, maker: p.maker, description: p.description, partNumber: p.partNumber ?? p.model,
    size: { h: p.h, w: p.w, d: p.d ?? 0 }, ...(p.inputAmps !== undefined ? { amps: p.inputAmps } : {}),
  };
}

const wallSide = (id: keyof typeof WALL_PARTS, role: PartRole): HandPart => {
  const w = WALL_PARTS[id];
  return { id: w.id, role, group: "Wall", prefix: "", label: w.label, maker: "", description: w.description, partNumber: "", size: w.size };
};

const gear = Object.values(GEAR);
const ENCLOSURES = [P.ALTRONIX_TROVE, P.LSP_E8M, P.AMAG_CAB3A, P.AMAG_CAB4A, P.AMAG_CAB5, P.ALTRONIX_TROVE1_KIT];
const BOARDS = [P.MERCURY_LP1502, P.MERCURY_MP1502, P.MERCURY_MR52, P.IPRO_LP1502, P.IPRO_MP1502, P.IPRO_MR52, P.AMAG_4DBC, P.AMAG_8DBC, P.AMAG_4DC, P.AMAG_8DC, P.AMAG_AC84];
const SUPPLIES = [P.ALTRONIX_LOCK, P.ALTRONIX_BOARD, P.LSP_FPO250, P.LSP_FPO150];
const BATTERIES: [P.Battery, string][] = [[P.BATTERY_4AH, "ACC-BAT-4AH"], [P.BATTERY_18AH, "ACC-BAT-18AH"], [P.BATTERY_7AH, "BAT-7AH"], [P.BATTERY_6AH, "BAT-6AH"]];

const WALL_LIST: HandPart[] = [
  wallSide("PLY", "plywood"), wallSide("PLY44", "plywood"), wallSide("TROUGH", "trough"),
  ...gear.filter((eq) => eq.kind === "rack").map((eq) => fromGear(eq, "Racks")),
  ...gear.filter((eq) => RACK_GEAR_KINDS.has(eq.kind)).map((eq) => fromGear(eq, "Rack gear")),
  ...gear.filter((eq) => eq.kind !== "rack" && !RACK_GEAR_KINDS.has(eq.kind)).map((eq) => fromGear(eq, "Wall boxes")),
  ...ENCLOSURES.slice(0, 2).map((p) => fromProduct(p, "Wall boxes", "ACP")),
];

const PANEL_LIST: HandPart[] = [
  ...ENCLOSURES.map((p) => fromProduct(p, "Enclosures", "ENC")),
  ...BOARDS.map((p) => fromProduct(p, "Boards", "BD")),
  ...SUPPLIES.map((p) => fromProduct(p, "Power supplies", "PS")),
  ...BATTERIES.map(([p, id]) => ({ ...fromProduct(p, "Batteries", "BAT", id), label: id, partNumber: p.model || id })),
];

/** The groups each layout's Stencil shows, in order. */
export const STENCIL_GROUPS: Readonly<Record<HandKind, readonly string[]>> = {
  wall: ["Wall", "Racks", "Rack gear", "Wall boxes"],
  panel: ["Enclosures", "Boards", "Power supplies", "Batteries"],
};

const BY_ID = new Map<string, HandPart>();
for (const part of [...WALL_LIST, ...PANEL_LIST]) if (!BY_ID.has(part.id)) BY_ID.set(part.id, part);

/** The catalog parts one layout offers, in Stencil order. */
export function stencilParts(kind: HandKind): readonly HandPart[] {
  return kind === "wall" ? WALL_LIST : PANEL_LIST;
}

export const isTyped = (ref: PartRef): ref is HandTyped => !("id" in ref);

/** A typed part as a part: rack units make it rack gear, 19 in wide; else his inches, a foot square when blank. */
export function typedPart(t: HandTyped): HandPart {
  const rack = t.units !== undefined;
  const size = rack ? { h: t.units! * 1.75, w: 19, d: 12 } : { h: t.heightIn ?? 12, w: t.widthIn ?? 12, d: 0 };
  return {
    id: `typed:${t.partNumber}`, role: rack ? "rackGear" : "box", group: "Your parts", prefix: "EQ", label: t.description || t.partNumber,
    maker: t.maker ?? "", description: t.description ?? "", partNumber: t.partNumber, size, typed: true,
    ...(rack ? { units: t.units } : {}), ...(t.amps !== undefined ? { amps: t.amps } : {}),
  };
}

/** The part a box holds; undefined for a catalog id Plot no longer has. */
export function partOf(ref: PartRef): HandPart | undefined {
  return isTyped(ref) ? typedPart(ref) : BY_ID.get(ref.id);
}

/** A catalog part by its id ("UPS3000") or part number ("SMT3000RM2U"), any case. */
export function findPart(text: string): HandPart | undefined {
  const want = text.trim().toLowerCase();
  if (!want) return undefined;
  const all = [...BY_ID.values()];
  return all.find((p) => p.id.toLowerCase() === want) ?? all.find((p) => p.partNumber.toLowerCase() === want);
}

/** Is this a part number Plot can keep? Anything else is refused in plain words. */
export function typedProblem(t: HandTyped): string | null {
  const L = TYPED_PART_LIMITS;
  if (typeof t.partNumber !== "string" || !t.partNumber.trim()) return "Type the part number.";
  if (t.partNumber.length > L.part) return `Keep the part number under ${L.part} letters.`;
  if ((t.maker?.length ?? 0) > L.maker) return `Keep the maker under ${L.maker} letters.`;
  if ((t.description?.length ?? 0) > L.description) return `Keep what it is under ${L.description} letters.`;
  const inch = (n: number | undefined) => n === undefined || (Number.isFinite(n) && n >= L.minIn && n <= L.maxIn);
  if (!inch(t.widthIn) || !inch(t.heightIn)) return `Width and height take ${L.minIn} to ${L.maxIn} inches.`;
  if (t.units !== undefined && !(Number.isInteger(t.units) && t.units >= 1 && t.units <= L.maxUnits)) return `Rack units take a whole number from 1 to ${L.maxUnits}.`;
  if (t.amps !== undefined && !(Number.isFinite(t.amps) && t.amps >= 0 && t.amps <= L.maxAmps)) return `Amps take 0 to ${L.maxAmps}.`;
  return null;
}

/** A typed part with blanks dropped and words tidied. */
export function cleanTyped(t: HandTyped): HandTyped {
  const words = (s: string | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;
  const out: Record<string, unknown> = { partNumber: t.partNumber.trim(), maker: words(t.maker), description: words(t.description), widthIn: t.widthIn, heightIn: t.heightIn, units: t.units, amps: t.amps };
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key];
  return out as HandTyped;
}
