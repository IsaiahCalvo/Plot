import { existingWallPrims, itemsToFit } from "./draw-existing.ts";
import { tracedWall, wallPhotoOf, type WallPhoto } from "./wall-photo.ts";
import { TEXT, WEIGHT, pt, setBodyFace, shift, type Prim } from "../typical-gen/geometry.ts";
import { contentHash, inkBox, type GeneratedColumn } from "../typical-drawing.ts";
import { closetsOf, type Closet, type WallFieldHost } from "./closets.ts";
import type { Device } from "../device.ts";
import { sharedAnswer } from "../set-schedules/device-reads.ts";
import { jobKey } from "../job-key.ts";
import { closetGear, type ClosetGear, type GearItem } from "./gear.ts";
import { wallPrims, sizeText } from "./draw-wall.ts";
import { rackPrims } from "./draw-rack.ts";
import { enclosureGear } from "./enclosure-gear.ts";
import { printedGear } from "./shelf-ups.ts";
import { drawnClosetGear } from "./owners-network-drawn.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { enclosurePrims } from "./draw-enclosure.ts";
import { amps, closetUps, currentRows, injectorPowerRows, injectorsOnUps, keyLine, keyList, table, tagRanges, terminationRows, type Block } from "./draw-tables.ts";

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
  /**
   * The same drawing with its key and tables beside it, not under it (an unsurveyed wall: across the Sheet).
   * The Sheet prints whichever lets the words print larger (layout.ts, `laidColumns`).
   */
  readonly beside?: GeneratedColumn;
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

type Make = ((y: number, w: number) => Block | null) & {
  /** A long table's rows, and the table cut in two after row `at`: the second part says "(continued)". */
  readonly rows?: number;
  readonly cut?: (at: number) => [Make, Make];
};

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
  // Three across under a wall wide enough for three tables.
  const third = (w - PAIR_GAP * 2) / 3;
  const pair = columnsOf(present, half, 2);
  const three = third >= PAIR_MIN_W ? columnsOf(present, third, 3) : null;
  const best = three && three.groups.length === 3 && three.tall < pair.tall * CUT_GAIN ? { ...three, w: third } : { ...pair, w: half };
  const pairTop = box.y + box.h + PAIR_TOP;
  best.groups.forEach((group, k) => flow(out, group, box.x + k * (best.w + PAIR_GAP), pairTop, best.w, PAIR_BLOCK_GAP));
  return out;
}

/** Blocks in `count` columns, in order, cut where the tallest column is shortest; `tall` is that column's height. */
function columnsOf(blocks: readonly Make[], w: number, count: number): { groups: Make[][]; tall: number } {
  const split = (list: readonly Make[]): { groups: Make[][]; tall: number } => {
    const heights = list.map((make) => make(0, w)!.h + PAIR_BLOCK_GAP);
    const sum = (from: number, to: number) => heights.slice(from, to).reduce((s, h) => s + h, 0);
    let best: { ends: number[]; tall: number } = { ends: [0, list.length], tall: sum(0, list.length) };
    const cuts: number[][] = [];
    for (let a = 1; a < list.length; a += 1) {
      cuts.push([a]);
      if (count === 3) for (let b = a + 1; b < list.length; b += 1) cuts.push([a, b]);
    }
    for (const cut of cuts) {
      const ends = [0, ...cut, list.length];
      const tall = Math.max(...ends.slice(1).map((end, k) => sum(ends[k]!, end)));
      // The first found wins a tie: the earliest split, as before.
      if (tall < best.tall) best = { ends, tall };
    }
    return { groups: best.ends.slice(1).map((end, k) => list.slice(best.ends[k]!, end)), tall: best.tall };
  };
  let best = split(blocks);
  // A table far longer than the rest carries on at the head of the next column: Cape May PD's 24 termination
  // rows stood beside a key and a short table half their height, and the wall above them printed 5 pt.
  blocks.forEach((make, index) => {
    if (!make.cut || !make.rows || make.rows < CUT_MIN_ROWS * 2) return;
    for (let at = CUT_MIN_ROWS; at <= make.rows - CUT_MIN_ROWS; at += 1) {
      const got = split([...blocks.slice(0, index), ...make.cut(at), ...blocks.slice(index + 1)]);
      if (got.tall < best.tall * CUT_GAIN) best = got;
    }
  });
  return best;
}

/** Neither part of a cut table is shorter than this many rows. */
const CUT_MIN_ROWS = 4;
/** A cut must shorten the columns by a tenth: a table in two parts reads worse than one. */
const CUT_GAIN = 0.9;

/** Clear paper between a drawing and the tables beside it. */
const BESIDE_GAP = pt(22);

/**
 * The drawing with its key and tables in columns to its right, each as tall as the drawing allows. Under a
 * narrow wall they made the column half again as tall as the wall, and the Sheet shrank the whole column to
 * fit: Avon's and South Amboy's walls printed 5.2 pt beside a 6 pt rack with half the Sheet's width clear
 * (look pass 5). Schneider's labels print one size whatever the drawing's scale.
 */
function stackBeside(drawing: Prim[], blocks: Make[]): Prim[] | null {
  const box = inkBox(drawing, "arial");
  const present = blocks.filter((make) => make(0, TABLE_W) !== null);
  if (present.length === 0 || box.h <= 0) return null;
  const out = [...drawing];
  let x = box.x + box.w + BESIDE_GAP;
  let y = box.y;
  for (const make of present) {
    const h = make(0, TABLE_W)!.h;
    if (y > box.y && y + h > box.y + box.h) {
      x += TABLE_W + PAIR_GAP;
      y = box.y;
    }
    out.push(...shift(make(y, TABLE_W)!.prims, x, 0));
    y += h + BLOCK_GAP;
  }
  return out;
}

/** An unsurveyed wall's words, then its tables in up to three columns across: alone on a Sheet it was one narrow strip (River Edge G02, Calvary G02). */
function stackAcross(words: Prim[], blocks: Make[]): Prim[] | null {
  const box = inkBox(words, "arial");
  const present = blocks.filter((make) => make(0, TABLE_W) !== null);
  if (present.length < 2) return null;
  const heights = present.map((make) => make(0, TABLE_W)!.h + BLOCK_GAP);
  const count = Math.min(3, present.length);
  // Cut where the tallest column is shortest; the blocks keep their order.
  let best: number[] = [];
  let bestTall = Infinity;
  const cuts = count === 2 ? present.slice(1).map((_, k) => [k + 1]) : present.slice(1).flatMap((_, a) => present.slice(a + 2).map((__, b) => [a + 1, a + 2 + b]));
  for (const cut of cuts) {
    const ends = [0, ...cut, present.length];
    const tall = Math.max(...ends.slice(1).map((end, k) => heights.slice(ends[k]!, end).reduce((sum, h) => sum + h, 0)));
    if (tall < bestTall) {
      bestTall = tall;
      best = ends;
    }
  }
  const out = [...words];
  const top = box.y + box.h + pt(14);
  best.slice(1).forEach((end, k) => flow(out, present.slice(best[k]!, end), box.x + k * (TABLE_W + PAIR_GAP), top, TABLE_W));
  return out;
}

function generated(prims: Prim[]): GeneratedColumn {
  const drawing = { width: 0, height: 0, prims, face: "arial" as const };
  // The hash is worked out when it is first read. A wall box drag builds every closet's columns on
  // each frame and draws one Sheet's: hashing them all was a third of the frame (drag audit, 2026-11-10).
  let hash: string | null = null;
  return {
    drawing,
    box: inkBox(prims, "arial"),
    get hash(): string {
      return (hash ??= contentHash(JSON.stringify(prims)));
    },
  };
}

/**
 * A column is drawn when first read, and so is its `beside`, for the same reason the hash waits: only
 * the Sheet on show asks. A wall box drag makes the set again on each frame, and drawing every
 * closet's column for it was two thirds of the frame on a job of 11 wall pages (2026-11-10).
 */
function column(id: string, closet: Closet, kind: WallColumnKind, title: string, draw: () => Drawn): WallColumn {
  let drawn: Drawn | undefined;
  let main: GeneratedColumn | undefined;
  let beside: GeneratedColumn | null | undefined;
  // Words are measured in the face they print in.
  const inFace = <T>(run: () => T): T => {
    const prev = setBodyFace("arial");
    try {
      return run();
    } finally {
      setBodyFace(prev);
    }
  };
  const made = (): Drawn => (drawn ??= inFace(draw));
  return {
    id,
    closetKey: closet.key,
    kind,
    title,
    get column(): GeneratedColumn {
      return (main ??= inFace(() => generated(made().prims)));
    },
    get beside(): GeneratedColumn | undefined {
      if (beside === undefined) {
        beside = inFace(() => {
          const prims = made().beside();
          return prims ? generated(prims) : null;
        });
      }
      return beside ?? undefined;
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

const termBlock = (items: readonly GearItem[], extra: [string, string][] = []): Make => {
  const rows = [...terminationRows(items), ...extra];
  const part = (title: string, some: readonly [string, string][]): Make => (y, w) => (some.length ? table(title, ["Box: Blocks that land on it", "Runs"], some, null, 0, y, w) : null);
  return Object.assign(part("Terminations", rows), { rows: rows.length, cut: (at: number): [Make, Make] => [part("Terminations", rows.slice(0, at)), part("Terminations (continued)", rows.slice(at))] });
};

type Drawn = { prims: Prim[]; beside: () => Prim[] | null };

/** Both arrangements of one drawing and its blocks. */
function both(drawing: Prim[], blocks: Make[], across = false): Drawn {
  return { prims: stack(drawing, blocks), beside: () => (across ? stackAcross(drawing, blocks) : stackBeside(drawing, blocks)) };
}

function wallColumn(gear: ClosetGear, keys: Map<string, number>): Drawn {
  const keyOf = (g: GearItem) => keys.get(g.id);
  const { rows, total } = currentRows(gear);
  const onUps = injectorsOnUps(gear);
  return both(wallPrims(gear, keyOf), [
    keyBlock(gear.wall, keys),
    (y, w) => (rows.length ? table("Current (120 VAC)", ["Equipment", "Max. Amps"], rows, currentTotal(rows, total), 0, y, w) : null),
    // Injectors on the UPS print in the rack's tables with the cameras they feed; their camera cables land on the patch panel.
    termBlock(gear.wall.filter((g) => !onUps.includes(g)), noChannelRows(gear)),
  ]);
}

function rackColumn(gear: ClosetGear, keys: Map<string, number>): Drawn | null {
  const drawn = rackPrims(gear, (g) => keys.get(g.id));
  if (!drawn || !gear.rack) return null;
  const powered = gear.rack.items.filter((g) => g.kind !== "ups" && (g.amps !== undefined || g.power));
  const injectors = injectorPowerRows(injectorsOnUps(gear));
  const total = powered.reduce((s, g) => s + (g.amps ?? 0), 0) + injectors.reduce((s, i) => s + i.amps, 0);
  const rows: [string, string][] = [...powered.map((g): [string, string] => [`${g.tag || g.label}, ${g.partNumber || g.label}`, g.amps !== undefined ? amps(g.amps) : g.power!]), ...injectors.map((i) => i.row)];
  return both(drawn.prims, [
    keyBlock([gear.rack.frame, ...gear.rack.items], keys),
    // No total when no row carries a current: an owner's switch "Per maker" summed to "Total 0.00 A" (Linde Keasbey G01,
    // blind test set 5 job 03 round 2, gap 3), as the Current table's foot already reads.
    (y, w) => (rows.length ? table("Rack Power (120 VAC)", ["Equipment", "Max. Amps"], rows, rackPowerTotal(rows, total, Boolean(closetUps(gear))), 0, y, w) : null),
    termBlock(gear.rack.items),
  ]);
}

/** A pole or outdoor enclosure: its elevation, its key, what each cable lands on, and its 120 VAC by the electrician. */
function enclosureColumn(gear: ClosetGear, keys: Map<string, number>): Drawn {
  const { rows, total } = currentRows(gear);
  return both(enclosurePrims(gear, (g) => keys.get(g.id)), [
    keyBlock(inEnclosure(gear.wall), keys),
    // A NetWay publishes no current here: no total of nothing.
    (y, w) => (rows.length ? table("Current (120 VAC, by the electrician)", ["Equipment", "Max. Amps"], rows, rows.some((r) => / A$/.test(r[1])) ? ["Total of published currents", amps(total)] : null, 0, y, w) : null),
    termBlock(inEnclosure(gear.wall)),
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

/** The Rack Power table's foot: none when no row carries a current, else its total ("Total on the UPS" when a UPS carries the rack). */
function rackPowerTotal(rows: readonly [string, string][], total: number, ups: boolean): [string, string] | null {
  if (!rows.some((r) => / A$/.test(r[1]))) return null;
  return [ups ? "Total on the UPS" : "Total", amps(total)];
}

/** True when an existing wall's page has something to list: gear to fit, a current, a key or a termination. */
function existingLists(gear: ClosetGear): boolean {
  return gear.wall.length > 0 || (gear.rack?.items.length ?? 0) > 0 || currentRows(gear).rows.length > 0 || noChannelRows(gear).length > 0;
}

/** A box's "Equipment to fit" row: tag, part number and size. A part with no number yet printed an empty place between commas ("PA-1-01, , 8.4"x...", Hazlet G01 and Calvary G02, look pass 8). */
export function fitName(g: GearItem): string {
  // A plug-in supply with no published size (a relay's 12 VDC brick) prints no 0"x0"x0".
  const size = g.size.h > 0 || g.size.w > 0 ? sizeText(g) : "";
  return `${[g.tag, g.partNumber, size].filter(Boolean).join(", ")}${g.ownerFurnished ? " (owner furnished)" : g.byOthers ? " (by others)" : ""}`;
}

/** What a box that is already on the wall says for its power (gear-model: the existing PA, an existing ACP). */
const ALREADY_THERE = "Existing";

function existingColumn(gear: ClosetGear, keys: Map<string, number>, photo?: WallPhoto): Drawn {
  const w = TABLE_W;
  // A customer reads this sheet: no tool's name on it, no note to ourselves, and no empty box where a drawing
  // would go (look pass 2, Nov 9, item 6: eight sets printed a dashed blank with "This wall or rack was not
  // surveyed"). The page says what the installer does, then lists what must fit. The reminder to survey the
  // wall is the Issue box's (issue-checks.ts, `wallNotSurveyed`).
  // In the owner's rack the shelved boxes take rack space, not wall room.
  const owners = ownersRackOnly(gear);
  const wallItems = gear.wall.filter((g) => g.kind !== "rack" && !(owners && (g.units ?? 0) > 0));
  const rackItems = owners ? gear.wall.filter((g) => (g.units ?? 0) > 0) : gear.rack?.items ?? [];
  // Gear by others still needs room in the existing rack, so it is listed, marked so, never as EDC's (bughunt 14).
  const space = (items: readonly GearItem[], others: boolean): [string, string][] => {
    const units = items.reduce((s, g) => s + (g.units ?? 0), 0);
    const tags = items.filter((g) => g.tag).map((g) => g.tag).join(", ");
    return units ? [[`Rack space: ${units}U for ${tags}${others ? " (by others)" : ""}`, ""]] : [];
  };
  // A box that is already there (the school's own PA, an ACP that stays) is not fitted and draws nothing new:
  // Hazlet G01 printed "PA-1-01, 8.4"x14.2"x3.6" | Existing" under Equipment to fit and again under Current
  // (look pass 12). The Key and the Terminations still name it.
  const fit: [string, string][] = [
    ...wallItems.filter((g) => g.power !== ALREADY_THERE).map((g): [string, string] => [fitName(g), g.amps !== undefined ? amps(g.amps) : g.power ?? ""]),
    ...space(rackItems.filter((g) => !g.byOthers), false),
    ...space(rackItems.filter((g) => g.byOthers), true),
  ];
  const current = currentRows(gear);
  const rows = current.rows.filter((row) => row[1] !== ALREADY_THERE);
  const total = current.total;
  // A wall he traced from its photo draws to scale, with EDC's boxes where they fit (KAL-499).
  const traced = photo ? existingWallPrims(photo, itemsToFit(gear.wall, gear.rack), (g) => keys.get(g.id)) : null;
  const words = ["Existing conditions, field verify", traced ? "Traced from a site photo. Verify sizes and spacing on site." : fit.length ? (owners ? "Fit the equipment listed below in the owner's existing rack." : "Fit the equipment listed below.") : "Existing equipment to remain."];
  const box: Prim[] = [];
  words.forEach((s, k) => box.push({ t: "text", x: 0, y: pt(9) + k * pt(11), s, size: k === 0 ? TEXT.name : TEXT.body, bold: k === 0, tag: "existingWords" }));
  if (traced) box.push(...shift(traced.prims, 0, pt(18)));
  return both(box, [
    (y) => (fit.length ? table("Equipment to fit", ["Equipment and size", "Max. Amps"], fit, null, 0, y, w) : null),
    (y) => (rows.length ? table("Current (120 VAC)", ["Equipment", "Max. Amps"], rows, currentTotal(rows, total), 0, y, w) : null),
    keyBlock([...new Set([...gear.wall, ...rackItems])], keys),
    termBlock([...new Set([...gear.wall, ...rackItems])], noChannelRows(gear)),
  ], true);
}

/**
 * A closet set to the owner's existing rack (`closet wall <job> MDF --rack existing`) whose every box rides in that rack:
 * the Nyquist head end and amplifiers on their shelves (units set) and the UPS beside them. A box that hangs on a wall
 * (a lock power supply, a panel) still needs the plywood.
 */
export function ownersRackOnly(gear: ClosetGear): boolean {
  return gear.closet?.setting?.rack === "existing" && !gear.rack && gear.wall.length > 0 && gear.wall.every((g) => (g.units ?? 0) > 0 || g.kind === "ups");
}

let memo: { key: readonly unknown[]; set: WallFieldSet } | null = null;

/** Every column of the set, drawn. The last one is kept: the desk paints a G Sheet many times between edits. */
export function wallFieldSet(host: WallFieldHost): WallFieldSet {
  const key = [host.devices, host.typicals, host.cableTypes, host.closets, host.closetFloorRules, host.riser, host.stencil, host.sections, host.equipment, host.overrides, host.wallPhotos];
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

export type WallEntry = { readonly id: string; readonly kind: WallColumnKind; readonly title: string; readonly gear: ClosetGear; /** An existing wall traced from its photo: drawn to scale (KAL-499). */ readonly photo?: WallPhoto };

/** One answer per Project: a pick asked again for every page that shows the Device (where-shown.ts). */
const planMemo = new WeakMap<WallFieldHost, { gear: ClosetGear[]; entries: WallEntry[] }>();

/** The columns the set needs, in order, without drawing them: cheap enough for every edit. */
export function wallFieldPlan(host: WallFieldHost): { gear: ClosetGear[]; entries: WallEntry[] } {
  const known = planMemo.get(host);
  if (known) return known;
  const plan = withClosetDevices(sharedPlan(host), host);
  planMemo.set(host, plan);
  return plan;
}

// A closet's Devices by id: a shared answer holds no Device, since inside a schedule's watch
// (set-schedules/device-reads.ts) each Device is that watch's own Proxy.
type PlainCloset = Omit<Closet, "headEnds" | "field"> & { readonly headEndIds: readonly string[]; readonly fieldIds: readonly string[] };
type PlainGear = Omit<ClosetGear, "closet"> & { readonly closet: PlainCloset };
type PlainPlan = { readonly gear: readonly PlainGear[]; readonly entries: readonly (Omit<WallEntry, "gear"> & { readonly at: number })[] };

/**
 * The plan is worked out once for every schedule that asks on one job: the BOM, the Enclosure Schedule check
 * and Section G's pages each read it in their own watch, 25 to 28 ms each on Watchung's 537 Devices (2026-11-15).
 * Keyed on the whole job and every hand change, since where he moved a wall box is part of the plan.
 */
const sharedPlan = sharedAnswer(
  (host: WallFieldHost): PlainPlan => {
    const plan = wallFieldPlanOf(host);
    const at = new Map(plan.gear.map((g, i) => [g, i] as const));
    return {
      gear: plan.gear.map(({ closet: { headEnds, field, ...closet }, ...rest }) => ({ ...rest, closet: { ...closet, headEndIds: headEnds.map((d) => d.id), fieldIds: field.map((d) => d.id) } })),
      entries: plan.entries.map(({ gear, ...entry }) => ({ ...entry, at: at.get(gear)! })),
    };
  },
  (host) => {
    const key = jobKey(host);
    const at = key.indexOf("sections");
    if (at >= 0 && at % 2 === 0) key[at + 1] = sectionsLessNotes(key[at + 1] as WallFieldHost["sections"]);
    return [...key, "overrides", host.overrides];
  },
);

let notesKept: { sections: WallFieldHost["sections"]; stands: WallFieldHost["sections"] } | null = null;

/**
 * The Sections as the wall plan reads them: a change to a Sheet's Notes alone keeps the same key, since no
 * closet reads them. A plan Sheet's notes find their corner on its first visit, and the page card worked every
 * closet's wall out again for that, 46 ms of opening a plan Sheet on Watchung (2026-11-15).
 */
function sectionsLessNotes(sections: WallFieldHost["sections"]): WallFieldHost["sections"] {
  if (!sections) return sections;
  if (notesKept && (notesKept.sections === sections || onlyNotesDiffer(notesKept.sections, sections))) {
    notesKept = { sections, stands: notesKept.stands };
    return notesKept.stands;
  }
  notesKept = { sections, stands: sections };
  return sections;
}

function onlyNotesDiffer(a: WallFieldHost["sections"], b: NonNullable<WallFieldHost["sections"]>): boolean {
  if (!a || a.length !== b.length) return false;
  return a.every((sa, i) => {
    const sb = b[i]!;
    if (sa === sb) return true;
    if (sa.sheets.length !== sb.sheets.length || !sameBut(sa, sb, "sheets")) return false;
    return sa.sheets.every((ha, j) => ha === sb.sheets[j] || sameBut(ha, sb.sheets[j]!, "notes"));
  });
}

function sameBut(a: object, b: object, skip: string): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.delete(skip);
  for (const key of keys) if ((a as Record<string, unknown>)[key] !== (b as Record<string, unknown>)[key]) return false;
  return true;
}

function withClosetDevices(plain: PlainPlan, host: WallFieldHost): { gear: ClosetGear[]; entries: WallEntry[] } {
  const byId = new Map(host.devices.map((device) => [device.id, device] as const));
  const of = (id: string): Device => byId.get(id)!;
  const gear = plain.gear.map(({ closet: { headEndIds, fieldIds, ...closet }, ...rest }): ClosetGear => ({ ...rest, closet: { ...closet, headEnds: headEndIds.map(of), field: fieldIds.map(of) } }));
  return { gear, entries: plain.entries.map(({ at, ...entry }) => ({ ...entry, gear: gear[at]! })) };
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
      // A new rack EDC buys for a closet whose wall stays as it is still gets its elevation, with no plywood, trough
      // or outlet drawn round it (Linde Keasbey, blind test set 5 job 03 gap 5: --wall existing dropped the rack page,
      // and --wall new drew a board and a trough the job does not have). When the rack holds all there is, its
      // elevation says it all: no column of "Rack space" beside it.
      // Only a rack he picked (a size, a part number or who furnishes it): Plot's own pick for a wall nobody surveyed
      // stays a line under "Equipment to fit".
      const picked = (c.setting.rack !== undefined && !["auto", "existing", "none"].includes(c.setting.rack)) || Boolean(g.rack?.frame.hand?.length);
      const newRack = Boolean(g.rack && !g.rack.frame.byOthers && picked);
      const rackOnly = newRack && g.wall.every((item) => item.kind === "rack") && noChannelRows(g).length === 0;
      if (!existingLists(g) || rackOnly) {
        if (newRack) entries.push({ id: `${c.key}:rack`, kind: "rack", title: `Rack Elevation ${c.name}`, gear: g });
        continue;
      }
      // A wall traced from its photo is a drawing, not a column of tables: it takes its own page, as a new wall does.
      const photo = wallPhotoOf(host, c.key);
      if (photo && tracedWall(photo)) entries.push({ id: `${c.key}:traced`, kind: "existing", title: `Wall Layout ${c.name}, Existing Conditions`, gear: g, photo });
      else entries.push({ id: `${c.key}:existing`, kind: "existing", title: `Wall Layout ${c.name}, Existing Conditions`, gear: g });
      if (newRack) entries.push({ id: `${c.key}:rack`, kind: "rack", title: `Rack Elevation ${c.name}`, gear: g });
      continue;
    }
    // All of the closet's gear sits in the owner's existing rack: no plywood, trough or wall to draw, only what to fit
    // there (Simon & Schuster, blind test set 3 job 03 bug 2: G01 said "in the owner's existing rack" and drew a board).
    if (ownersRackOnly(g)) {
      entries.push({ id: `${c.key}:existing`, kind: "existing", title: `Owner's Rack ${c.name}, Existing Conditions`, gear: g });
      continue;
    }
    // On the owner's network the wall shows only what the contractor hangs (owners-network-drawn.ts): no rack page.
    const drawn = drawnClosetGear(host, g);
    if (drawn.wall.length > 0 || !drawn.rack) entries.push({ id: `${c.key}:wall`, kind: "wall", title: `Wall Layout ${c.name}`, gear: g });
    if (drawn.rack) entries.push({ id: `${c.key}:rack`, kind: "rack", title: `Rack Elevation ${c.name}`, gear: g });
  }
  return { gear, entries };
}

/** Key numbers for one drawing, 1 up in the order its key lists them: each drawing's key starts at 1 and skips none (G02 read 1, 3, 4). */
function drawingKeys(items: readonly GearItem[]): Map<string, number> {
  const keys = new Map<string, number>();
  for (const item of items) if (!keys.has(item.id)) keys.set(item.id, keys.size + 1);
  return keys;
}

function columnKeys(e: WallEntry, host?: WallFieldHost): Map<string, number> {
  const g = e.gear;
  if (e.kind === "wall") return drawingKeys((host ? drawnClosetGear(host, g) : g).wall);
  if (e.kind === "rack") return drawingKeys(g.rack ? [g.rack.frame, ...g.rack.items] : []);
  return drawingKeys([...inEnclosure(g.wall), ...(g.rack?.items ?? [])]);
}

/** An enclosure's boxes drawn in it: a surge protector that hangs at its camera's pole is on that pole's detail (enclosure-gear.ts). */
const inEnclosure = (items: readonly GearItem[]): GearItem[] => items.filter((g) => !g.atPole);

const existingMemo = new WeakMap<ClosetGear, WallColumn>();

/**
 * One existing wall's column, drawn alone. It is words and tables, no drawing art, so it is cheap enough to
 * ask while Section G's pages are worked out (sheets.ts, `wallRide`), where drawing every closet is not.
 */
export function existingWallColumn(e: WallEntry): WallColumn {
  const known = existingMemo.get(e.gear);
  if (known) return known;
  const prev = setBodyFace("arial");
  try {
    const made = column(e.id, e.gear.closet, e.kind, e.title, () => existingColumn(e.gear, columnKeys(e), e.photo));
    existingMemo.set(e.gear, made);
    return made;
  } finally {
    setBodyFace(prev);
  }
}

function buildSet(host: WallFieldHost): WallFieldSet {
  const { gear, entries } = wallFieldPlan(host);
  const columns = entries.map((e) => {
    const draw = (): Drawn => {
      const keys = columnKeys(e, host);
      // The shelf UPS prints the part the Bill of Materials buys (shelf-ups.ts).
      const g = printedGear(host as unknown as SetScheduleHost, e.kind === "wall" ? drawnClosetGear(host, e.gear) : e.gear);
      return e.kind === "enclosure" ? enclosureColumn(g, keys) : e.kind === "existing" ? existingColumn(g, keys, e.photo) : e.kind === "wall" ? wallColumn(g, keys) : rackColumn(g, keys) ?? { prims: [], beside: () => null };
    };
    return column(e.id, e.gear.closet, e.kind, e.title, draw);
  });
  return { gear, columns };
}
