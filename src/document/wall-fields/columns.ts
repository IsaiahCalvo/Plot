import { TEXT, WEIGHT, pt, setBodyFace, shift, type Prim } from "../typical-gen/geometry.ts";
import { contentHash, inkBox, type GeneratedColumn } from "../typical-drawing.ts";
import { closetsOf, type Closet, type WallFieldHost } from "./closets.ts";
import { closetGear, type ClosetGear, type GearItem } from "./gear.ts";
import { wallPrims, sizeText } from "./draw-wall.ts";
import { rackPrims } from "./draw-rack.ts";
import { enclosureGear } from "./enclosure-gear.ts";
import { enclosurePrims } from "./draw-enclosure.ts";
import { amps, currentRows, injectorPowerRows, injectorsOnUps, keyLine, keyList, table, tagRanges, terminationRows, type Block } from "./draw-tables.ts";

/**
 * Each closet as the columns a G sheet prints (decision 8, one per room):
 * its wall layout and, when it has one, its rack elevation. An existing
 * closet nobody has surveyed prints one column instead (decision 1):
 * "Existing conditions, field verify", with only EDC's gear, its size and
 * its power, so the installer knows what has to fit. Key numbers are fixed
 * across the whole set, as Schneider keeps item 7 the CAT6 panel everywhere.
 */

export type WallColumnKind = "wall" | "rack" | "existing" | "enclosure";

export type WallColumn = {
  readonly id: string;
  readonly closetKey: string;
  readonly kind: WallColumnKind;
  readonly title: string;
  readonly column: GeneratedColumn;
};

export type WallFieldSet = { readonly gear: readonly ClosetGear[]; readonly columns: readonly WallColumn[] };

const TABLE_W = pt(230);
/** The narrowest a key or table may be when two share the width under a wide wall. */
const PAIR_MIN_W = pt(200);
const PAIR_GAP = pt(14);
const BLOCK_GAP = pt(12);
/** Paired, the gaps close up a little, so a two-plywood wall's column fits the Sheet at full size. */
const PAIR_TOP = pt(10);
const PAIR_BLOCK_GAP = pt(9);

type Make = (y: number, w: number) => Block | null;

/** Blocks one under the other from y, at x; returns the height used. */
function flow(out: Prim[], makes: readonly Make[], x: number, y0: number, w: number, gap = BLOCK_GAP): number {
  let y = y0;
  for (const make of makes) {
    const b = make(y, w);
    if (!b) continue;
    out.push(...shift(b.prims, x, 0));
    y += b.h + gap;
  }
  return y - y0;
}

/**
 * The drawing, then its key and tables under it in order. Under a drawing wide
 * enough for two (a two-plywood wall), they sit in two columns side by side,
 * split where the two heights come closest, so the column stays short enough
 * for the Sheet to print its words at 6 pt (UI audit 23: G02's wall printed 5.31 pt).
 */
function stack(drawing: Prim[], blocks: Make[]): Prim[] {
  const box = inkBox(drawing, "arial");
  const w = Math.max(TABLE_W, box.w);
  const out = [...drawing];
  const top = box.y + box.h + pt(14);
  const half = (w - PAIR_GAP) / 2;
  const present = blocks.filter((make) => make(0, half) !== null);
  if (half < PAIR_MIN_W || present.length < 2) {
    flow(out, blocks, box.x, top, w);
    return out;
  }
  const heights = present.map((make) => make(0, half)!.h + PAIR_BLOCK_GAP);
  const sum = (from: number, to: number) => heights.slice(from, to).reduce((s, h) => s + h, 0);
  let split = 1;
  for (let k = 2; k < present.length; k += 1) if (Math.max(sum(0, k), sum(k, present.length)) < Math.max(sum(0, split), sum(split, present.length))) split = k;
  const pairTop = box.y + box.h + PAIR_TOP;
  flow(out, present.slice(0, split), box.x, pairTop, half, PAIR_BLOCK_GAP);
  flow(out, present.slice(split), box.x + half + PAIR_GAP, pairTop, half, PAIR_BLOCK_GAP);
  return out;
}

function column(id: string, closet: Closet, kind: WallColumnKind, title: string, prims: Prim[]): WallColumn {
  const drawing = { width: 0, height: 0, prims, face: "arial" as const };
  // The hash is worked out when it is first read. A wall box drag builds every closet's columns on
  // each frame and draws one Sheet's: hashing them all was a third of the frame (drag audit, 2026-11-10).
  let hash: string | null = null;
  return {
    id,
    closetKey: closet.key,
    kind,
    title,
    column: {
      drawing,
      box: inkBox(prims, "arial"),
      get hash(): string {
        return (hash ??= contentHash(JSON.stringify(prims)));
      },
    },
  };
}

const keyBlock = (items: readonly GearItem[], keys: Map<string, number>) => (y: number, w: number) => {
  const seen = new Map<number, string>();
  for (const g of items) { const k = keys.get(g.id); if (k !== undefined && !seen.has(k)) seen.set(k, keyLine(g)); }
  return seen.size ? keyList([...seen].sort((a, b) => a[0] - b[0]).map(([key, text]) => ({ key, text })), 0, y, w) : null;
};

/** A speaker on no amplifier channel lands on no box: one plain row says so, as a door with no port says "No port". */
const noChannelRows = (gear: ClosetGear): [string, string][] =>
  gear.noChannel?.length ? [[`No amplifier channel: ${tagRanges(gear.noChannel.map((s) => s.tag))}`, String(gear.noChannel.length)]] : [];

const termBlock = (items: readonly GearItem[], extra: [string, string][] = []) => (y: number, w: number) => {
  const rows = [...terminationRows(items), ...extra];
  return rows.length ? table("Terminations", ["Box: Devices that land on it", "Runs"], rows, null, 0, y, w) : null;
};

function wallColumn(gear: ClosetGear, keys: Map<string, number>): Prim[] {
  const keyOf = (g: GearItem) => keys.get(g.id);
  const { rows, total } = currentRows(gear);
  const onUps = injectorsOnUps(gear);
  return stack(wallPrims(gear, keyOf), [
    keyBlock(gear.wall, keys),
    (y, w) => (rows.length ? table("Current (120 VAC)", ["Equipment", "Max. Amps"], rows, currentTotal(rows, total), 0, y, w) : null),
    // Injectors on the UPS print in the rack's tables with the cameras they feed; their camera cables land on the patch panel.
    termBlock(gear.wall.filter((g) => !onUps.includes(g)), noChannelRows(gear)),
  ]);
}

function rackColumn(gear: ClosetGear, keys: Map<string, number>): Prim[] | null {
  const drawn = rackPrims(gear, (g) => keys.get(g.id));
  if (!drawn || !gear.rack) return null;
  const powered = gear.rack.items.filter((g) => g.kind !== "ups" && (g.amps !== undefined || g.power));
  const injectors = injectorPowerRows(injectorsOnUps(gear));
  const total = powered.reduce((s, g) => s + (g.amps ?? 0), 0) + injectors.reduce((s, i) => s + i.amps, 0);
  const rows: [string, string][] = [...powered.map((g): [string, string] => [`${g.tag || g.label}, ${g.partNumber || g.label}`, g.amps !== undefined ? amps(g.amps) : g.power!]), ...injectors.map((i) => i.row)];
  return stack(drawn.prims, [
    keyBlock([gear.rack.frame, ...gear.rack.items], keys),
    (y, w) => (rows.length ? table("Rack Power (120 VAC)", ["Equipment", "Max. Amps"], rows, ["Total on the UPS", amps(total)], 0, y, w) : null),
    termBlock(gear.rack.items),
  ]);
}

/** A pole or outdoor enclosure: its elevation, its key, what each cable lands on, and its 120 VAC by the electrician. */
function enclosureColumn(gear: ClosetGear, keys: Map<string, number>): Prim[] {
  const { rows, total } = currentRows(gear);
  return stack(enclosurePrims(gear, (g) => keys.get(g.id)), [
    keyBlock(gear.wall, keys),
    // A NetWay publishes no current here: no total of nothing.
    (y, w) => (rows.length ? table("Current (120 VAC, by the electrician)", ["Equipment", "Max. Amps"], rows, rows.some((r) => / A$/.test(r[1])) ? ["Total of published currents", amps(total)] : null, 0, y, w) : null),
    termBlock(gear.wall),
  ]);
}

/**
 * The Current table's foot. No total when no row carries a current (every row reads "Existing" or
 * "On the UPS"): "Total of published currents 0.00 A" read as a measured zero (look pass 3, Hazlet, Fort Lee).
 */
function currentTotal(rows: readonly [string, string][], total: number): [string, string] | null {
  if (!rows.some((r) => / A$/.test(r[1]))) return null;
  return [rows.some((r) => !/ A$/.test(r[1])) ? "Total of published currents" : "Total", amps(total)];
}

/** True when an existing wall's page has something to list: gear to fit, a current, a key or a termination. */
function existingLists(gear: ClosetGear): boolean {
  return gear.wall.length > 0 || (gear.rack?.items.length ?? 0) > 0 || currentRows(gear).rows.length > 0 || noChannelRows(gear).length > 0;
}

function existingColumn(gear: ClosetGear, keys: Map<string, number>): Prim[] {
  const w = TABLE_W;
  // A customer reads this sheet: no tool's name on it, no note to ourselves, and no empty box where a drawing
  // would go (look pass 2, Nov 9, item 6: eight sets printed a dashed blank with "This wall or rack was not
  // surveyed"). The page says what the installer does, then lists what must fit. The reminder to survey the
  // wall is the Issue box's (issue-checks.ts, `wallNotSurveyed`).
  const words = ["Existing conditions, field verify", "Fit the equipment listed below."];
  const box: Prim[] = [];
  words.forEach((s, k) => box.push({ t: "text", x: 0, y: pt(9) + k * pt(11), s, size: k === 0 ? TEXT.name : TEXT.body, bold: k === 0, tag: "existingWords" }));
  const wallItems = gear.wall.filter((g) => g.kind !== "rack");
  const rackItems = gear.rack?.items ?? [];
  // Gear by others still needs room in the existing rack, so it is listed, marked so, never as EDC's (bughunt 14).
  const space = (items: readonly GearItem[], others: boolean): [string, string][] => {
    const units = items.reduce((s, g) => s + (g.units ?? 0), 0);
    const tags = items.filter((g) => g.tag).map((g) => g.tag).join(", ");
    return units ? [[`Rack space: ${units}U for ${tags}${others ? " (by others)" : ""}`, ""]] : [];
  };
  const fit: [string, string][] = [
    ...wallItems.map((g): [string, string] => [`${g.tag}, ${g.partNumber}, ${sizeText(g)}${g.byOthers ? " (by others)" : ""}`, g.amps !== undefined ? amps(g.amps) : g.power ?? ""]),
    ...space(rackItems.filter((g) => !g.byOthers), false),
    ...space(rackItems.filter((g) => g.byOthers), true),
  ];
  const { rows, total } = currentRows(gear);
  return stack(box, [
    (y) => (fit.length ? table("Equipment to fit", ["Equipment and size", "Max. Amps"], fit, null, 0, y, w) : null),
    (y) => (rows.length ? table("Current (120 VAC)", ["Equipment", "Max. Amps"], rows, currentTotal(rows, total), 0, y, w) : null),
    keyBlock([...gear.wall, ...rackItems], keys),
    termBlock([...gear.wall, ...rackItems], noChannelRows(gear)),
  ]);
}

let memo: { key: readonly unknown[]; set: WallFieldSet } | null = null;

/** Every column of the set, drawn. The last one is kept: the desk paints a G Sheet many times between edits. */
export function wallFieldSet(host: WallFieldHost): WallFieldSet {
  const key = [host.devices, host.typicals, host.cableTypes, host.closets, host.closetFloorRules, host.riser, host.stencil, host.sections, host.equipment, host.overrides];
  if (memo && memo.key.every((item, index) => item === key[index])) return memo.set;
  // Words are measured in the face they print in.
  const prev = setBodyFace("arial");
  try {
    const set = buildSet(host);
    memo = { key, set };
    return set;
  } finally {
    setBodyFace(prev);
  }
}

export type WallEntry = { readonly id: string; readonly kind: WallColumnKind; readonly title: string; readonly gear: ClosetGear };

/** One answer per Project: a pick asked again for every page that shows the Device (where-shown.ts). */
const planMemo = new WeakMap<WallFieldHost, { gear: ClosetGear[]; entries: WallEntry[] }>();

/** The columns the set needs, in order, without drawing them: cheap enough for every edit. */
export function wallFieldPlan(host: WallFieldHost): { gear: ClosetGear[]; entries: WallEntry[] } {
  const known = planMemo.get(host);
  if (known) return known;
  const plan = wallFieldPlanOf(host);
  planMemo.set(host, plan);
  return plan;
}

function wallFieldPlanOf(host: WallFieldHost): { gear: ClosetGear[]; entries: WallEntry[] } {
  // Section G starts once an ACP or switch on the plan names a closet; a plan with only field Devices has none yet.
  const closets = closetsOf(host).filter((c) => !c.implicit);
  // A pole or outdoor enclosure holds its own gear: the switch, a surge protector per cable, its power (enclosure-gear.ts).
  const gear = closets.map((c) => (c.enclosure ? enclosureGear(host, c) : closetGear(host, c, closets.length, closets)));
  const entries: WallEntry[] = [];
  for (const g of gear) {
    const c = g.closet;
    if (c.enclosure) {
      entries.push({ id: `${c.key}:enclosure`, kind: "enclosure", title: `${c.enclosure === "pole" ? "Pole Enclosure" : "Outdoor Enclosure"} ${c.name}`, gear: g });
      continue;
    }
    if (c.setting.wall === "existing") {
      // Nothing to fit, nothing to list: no page. A sheet with only "Fit the equipment listed below." is a blank
      // customer sheet (look pass 3, Specialty Steel G01, Englewood's Rink IDF).
      if (!existingLists(g)) continue;
      entries.push({ id: `${c.key}:existing`, kind: "existing", title: `Wall Layout ${c.name}, Existing Conditions`, gear: g });
      continue;
    }
    if (g.wall.length > 0 || !g.rack) entries.push({ id: `${c.key}:wall`, kind: "wall", title: `Wall Layout ${c.name}`, gear: g });
    if (g.rack) entries.push({ id: `${c.key}:rack`, kind: "rack", title: `Rack Elevation ${c.name}`, gear: g });
  }
  return { gear, entries };
}

/** Key numbers for one drawing, 1 up in the order its key lists them: each drawing's key starts at 1 and skips none (G02 read 1, 3, 4). */
function drawingKeys(items: readonly GearItem[]): Map<string, number> {
  const keys = new Map<string, number>();
  for (const item of items) if (!keys.has(item.id)) keys.set(item.id, keys.size + 1);
  return keys;
}

function columnKeys(e: WallEntry): Map<string, number> {
  const g = e.gear;
  if (e.kind === "wall") return drawingKeys(g.wall);
  if (e.kind === "rack") return drawingKeys(g.rack ? [g.rack.frame, ...g.rack.items] : []);
  return drawingKeys([...g.wall, ...(g.rack?.items ?? [])]);
}

function buildSet(host: WallFieldHost): WallFieldSet {
  const { gear, entries } = wallFieldPlan(host);
  const columns = entries.map((e) => {
    const keys = columnKeys(e);
    const prims = e.kind === "enclosure" ? enclosureColumn(e.gear, keys) : e.kind === "existing" ? existingColumn(e.gear, keys) : e.kind === "wall" ? wallColumn(e.gear, keys) : rackColumn(e.gear, keys) ?? [];
    return column(e.id, e.gear.closet, e.kind, e.title, prims);
  });
  return { gear, columns };
}
