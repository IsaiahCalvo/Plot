import type { PlotDocument } from "../model.ts";
import { deviceField, findBlock, type Device } from "../device.ts";
import { isWork, statusOf } from "../device-status.ts";
import { keptParts } from "../door-kept.ts";
import { doorRoleOf } from "../door-schedule.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import { typicalIsOutdoor } from "../plan-symbols.ts";
import { partsWithRowWords } from "../typical-gen-input.ts";
import { cameraClass } from "../camera-counts.ts";
import { accessDoors, type AccessDoor } from "../set-schedules/access.ts";
import { cableRunsOf, type CableRun } from "../set-schedules/cable.ts";
import { isDataCode } from "../links/slots.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { GearItem } from "../wall-fields/gear.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import type { Typical } from "../typicals.ts";
import { LABOR_RATES, laborTable, type LaborRate, type LaborTable } from "./rates.ts";
import { CALCULATOR_IDS, calculatorName, calculatorOfRate, defaultCalculators, systemsWords, type LaborCalculatorId } from "./calculators.ts";

/**
 * The labor estimate: hours for each Device and head-end box, at the rates in rates.ts, summed the way EDC's own
 * calculators sum them (docs/research/labor-rates.md). It is an export only; no drawing Sheet prints it.
 * Only EDC's work counts (new, replace, relocate, owner-furnished). What no calculator covers is listed under
 * `noRate` with its count, so the hole shows.
 */

export type LaborLine = {
  readonly system: string;
  readonly task: string;
  readonly per: string;
  readonly qty: number;
  /** Hours for one unit; null for a line the calculator gives in dollars only. */
  readonly hoursEach: number | null;
  readonly hours: number | null;
  readonly dollarsPerHour: number | null;
  readonly dollarsEach: number | null;
  readonly dollars: number;
  readonly devices: readonly string[];
  readonly rate: string;
  readonly source: string;
  /** The EDC calculator the line comes from. */
  readonly calculator: LaborCalculatorId;
  readonly crew: string | null;
};

export type NoRateItem = { readonly system: string; readonly item: string; readonly qty: number; readonly devices: readonly string[]; readonly why: string };
export type DeviceHours = { readonly device: string; readonly system: string; readonly hours: number };

export type LaborEstimate = {
  readonly hours: number;
  readonly dollars: number;
  readonly systems: readonly { readonly system: string; readonly hours: number; readonly dollars: number }[];
  readonly lines: readonly LaborLine[];
  readonly noRate: readonly NoRateItem[];
  readonly byDevice: readonly DeviceHours[];
  readonly notes: readonly string[];
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Adds up hours by rate, by Device, and the items with no rate. */
class Tally {
  private readonly qty = new Map<string, { qty: number; devices: string[] }>();
  private readonly perDevice = new Map<string, { system: string; hours: number }>();
  private readonly misses = new Map<string, { system: string; item: string; qty: number; devices: string[]; why: string }>();
  readonly notes: string[] = [];
  /** The calculators the job's items called on, on or off. */
  readonly used = new Set<LaborCalculatorId>();
  /** Set while counting an intercom door: its rows are the intercom tool's. */
  scope: LaborCalculatorId | null = null;
  private readonly table: LaborTable;
  private readonly on: ReadonlySet<LaborCalculatorId> | null;
  // Plain fields, not parameter properties: the CLI bundle runs this file with Node's type stripping.
  constructor(table: LaborTable, on: ReadonlySet<LaborCalculatorId> | null) {
    this.table = table;
    this.on = on;
  }

  rate(id: string): LaborRate {
    const rate = this.table.rates.find((item) => item.id === id);
    if (!rate) throw new Error(`labor rate ${id} is missing from the table`);
    return rate;
  }

  /** Count `qty` units of a rate, for one Device or head-end box (or for the job, with no tag). */
  add(id: string, qty: number, tag?: string): void {
    if (qty <= 0) return;
    const rate = this.rate(id);
    const calculator = this.scope ?? calculatorOfRate(id);
    this.used.add(calculator);
    if (this.on && !this.on.has(calculator)) return this.miss(rate.system, rate.task, tag ?? "", `The ${calculatorName(calculator)} is off for this job.`, qty);
    const key = `${calculator}|${id}`;
    const line = this.qty.get(key) ?? { qty: 0, devices: [] };
    line.qty += qty;
    if (tag && !line.devices.includes(tag)) line.devices.push(tag);
    this.qty.set(key, line);
    if (tag && rate.hours !== undefined) {
      const was = this.perDevice.get(tag) ?? { system: rate.system, hours: 0 };
      this.perDevice.set(tag, { system: was.system, hours: was.hours + rate.hours * qty });
    }
  }

  miss(system: string, item: string, tag: string, why: string, qty = 1): void {
    const key = `${system}\u0000${item}\u0000${why}`;
    const row = this.misses.get(key) ?? { system, item, qty: 0, devices: [], why };
    row.qty = round2(row.qty + qty);
    if (tag && !row.devices.includes(tag)) row.devices.push(tag);
    this.misses.set(key, row);
  }


  result(): LaborEstimate {
    const crewRate = (crew: string | undefined): number | null => this.table.crews.find((item) => item.id === crew)?.dollarsPerHour ?? null;
    const lines: LaborLine[] = this.table.rates.flatMap((rate) => CALCULATOR_IDS.map((calculator) => ({ rate, calculator }))).flatMap(({ rate, calculator }): LaborLine[] => {
      const counted = this.qty.get(`${calculator}|${rate.id}`);
      if (!counted) return [];
      const perHour = rate.hours !== undefined ? crewRate(rate.crew) : null;
      const hours = rate.hours !== undefined ? round2(rate.hours * counted.qty) : null;
      const dollars = rate.hours !== undefined ? (hours ?? 0) * (perHour ?? 0) : (rate.dollars ?? 0) * counted.qty;
      return [{
        system: rate.system, task: rate.task, per: rate.per, qty: round2(counted.qty), hoursEach: rate.hours !== undefined ? round2(rate.hours) : null, hours,
        dollarsPerHour: perHour, dollarsEach: rate.dollars ?? null, dollars: round2(dollars), devices: counted.devices, rate: rate.id, source: rate.source,
        calculator, crew: rate.crew ?? null,
      }];
    });
    const systems = [...new Set(lines.map((line) => line.system))].map((system) => {
      const mine = lines.filter((line) => line.system === system);
      return { system, hours: round2(mine.reduce((sum, line) => sum + (line.hours ?? 0), 0)), dollars: round2(mine.reduce((sum, line) => sum + line.dollars, 0)) };
    });
    const byTag = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
    return {
      hours: round2(systems.reduce((sum, item) => sum + item.hours, 0)),
      dollars: round2(systems.reduce((sum, item) => sum + item.dollars, 0)),
      systems,
      lines,
      noRate: [...this.misses.values()].map((row) => ({ ...row, devices: [...row.devices].sort(byTag) })),
      byDevice: [...this.perDevice.entries()].map(([device, row]) => ({ device, system: row.system, hours: round2(row.hours) })).sort((a, b) => a.system.localeCompare(b.system) || byTag(a.device, b.device)),
      notes: this.notes,
    };
  }
}

/** New cable runs a Device brings, a composite (L1 to L4) counted once, cable that stays or others pull left out. */
function newRunCount(runs: readonly CableRun[], data?: boolean): number {
  const keys = new Set<string>();
  runs.forEach((run, at) => {
    if (run.existing || run.byOthers) return;
    if (data !== undefined && isDataCode(run.code) !== data) return;
    keys.add(run.part ? `${run.deviceId}|${run.composite}` : `${run.deviceId}|#${at}`);
  });
  return keys.size;
}

/** Every box Plot hangs in a closet, its rack's own frame included. */
function closetItems(doc: PlotDocument): { closet: string; items: GearItem[] }[] {
  return wallFieldPlan(doc).gear.map((gear) => ({ closet: gear.closet.name, items: [...gear.wall, ...(gear.rack ? [gear.rack.frame, ...gear.rack.items] : [])] }));
}

/** The Typical words a Device shows: its Block, model, Typical title and parts. */
function wordsOf(doc: PlotDocument, device: Device, typical: Typical | null): string {
  const block = findBlock(doc.stencil, device.blockId);
  const parts = typical?.parts.map((part) => `${part.description} ${part.partNumber}`).join(" ") ?? "";
  return `${block?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""} ${parts}`;
}

const EXTERIOR = /\b(exterior|outside|outdoor)\b/i;

/** The calculator's lock row for a lock part on the door's Typical; null for a door operator or turnstile. */
export function lockRateOf(part: Pick<PartSpec, "kind" | "label" | "productId">): string | null {
  const words = `${part.label} ${part.productId}`;
  if (part.kind === "maglock" || /maglock|magnetic lock/i.test(words)) return "ac.lock.maglock";
  if (part.kind === "exitDevice" || /exit device|panic|crash bar/i.test(words)) return "ac.lock.exit";
  if (/wireless|\bNDE\d*|\bLE\d*\b|\bAD-?[34]00\b/i.test(words)) return "ac.lock.wireless";
  if (part.kind === "strike" || /strike/i.test(words)) return /\brim\b|surface|\b9[456]\d\d/i.test(words) ? "ac.lock.rim" : "ac.lock.recessed";
  if (part.kind === "lock") return "ac.lock.mortise";
  return null;
}

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice", "doorOperator", "turnstile"]);

function distanceRate(feet: number): string | null {
  if (feet < 25) return null;
  if (feet < 100) return "ac.wire.normal";
  if (feet < 300) return "ac.wire.far";
  return "ac.wire.farther";
}

type Ctx = { readonly doc: PlotDocument; readonly t: Tally; readonly runs: ReadonlyMap<string, CableRun[]>; readonly handled: Set<string> };

const runsOf = (ctx: Ctx, devices: readonly Device[]): CableRun[] => devices.flatMap((device) => ctx.runs.get(device.id) ?? []);
const categoryOf = (doc: PlotDocument, device: Device): string => findBlock(doc.stencil, device.blockId)?.categoryId ?? "";

/** One door's hours, row by row as the access calculator sums a door type (LaborCalc rows 3 to 10). */
function doorLabor(ctx: Ctx, door: AccessDoor, unmeasured: string[], othersLocks: string[]): "reader" | "monitor" | null {
  const { doc, t } = ctx;
  const lead = door.lead;
  if (!door.members.some((device) => isWork(device))) return null;
  door.members.forEach((device) => ctx.handled.add(device.id));
  const tag = lead.name;
  const kept = new Set(door.members.flatMap((device) => [...keptParts(device)]));
  const intercom = door.own === true || door.members.some((device) => categoryOf(doc, device) === "intercoms");
  // An intercom door is the intercom tool's: the same rows as the access calculator (labor-rates.md).
  t.scope = intercom ? "intercom" : null;
  const hasReader = intercom || door.reader.trim() !== "" || door.members.some((device) => doorRoleOf(doc.stencil, device) === "reader");
  const status = statusOf(lead);
  const readerRate = kept.has("reader") ? "ac.reader.keep" : status === "replace" ? "ac.reader.upgrade" : "ac.reader.new";
  if (door.exit) {
    // A door's second (exit) reader: the reader rows alone; the door's own row has the rest.
    t.add(readerRate, 1, tag);
    t.add("ac.type.reader", 1, tag);
    return null;
  }
  const typicals = door.members.map((device) => deviceTypical(doc, device)).filter((typical): typical is Typical => Boolean(typical));
  const doorRuns = runsOf(ctx, door.members);
  const allKept = doorRuns.length > 0 && newRunCount(doorRuns) === 0;
  if (status === "new" && kept.size === 0 && !allKept) t.add("ac.door.new", 1, tag);
  if (hasReader) {
    t.add(readerRate, 1, tag);
    t.add(intercom ? "ac.type.intercom" : "ac.type.reader", 1, tag);
  }
  const words = door.members.map((device) => `${deviceField(device, "location")} ${deviceField(device, "door")} ${device.description}`).join(" ") + typicals.map((typical) => ` ${typical.title} ${typical.subtitle}`).join("");
  const outside = EXTERIOR.test(words) || typicals.some((typical) => typicalIsOutdoor(typical));
  t.add(!hasReader ? "ac.side.monitor" : outside ? "ac.side.exterior" : "ac.side.interior", 1, tag);
  if (!kept.has("lock")) {
    const locks = typicals.flatMap((typical) => (typical.wiring ? partsWithRowWords(typical) : [])).filter((part) => LOCK_KINDS.has(part.kind) && !part.existing);
    const lock = locks.find((part) => !part.byOthers);
    if (!lock && locks.length > 0) othersLocks.push(tag);
    if (lock) {
      const rate = lockRateOf(lock);
      if (rate) t.add(rate, 1, tag);
      else t.miss("Access Control", lock.label || lock.kind, tag, "No EDC calculator gives hours for this lock.");
    }
  }
  if (newRunCount(doorRuns) > 0) {
    t.add("ac.wire.new", 1, tag);
    const feet = doorRuns.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
    if (feet.length === 0) unmeasured.push(tag);
    else {
      const rate = distanceRate(Math.max(...feet));
      if (rate) t.add(rate, 1, tag);
    }
  }
  return hasReader ? "reader" : "monitor";
}

const MERCURY_HEAD = /\b[LE]P-?15\d\d\b/i;
const MERCURY_SUB = /\bMR-?(5\d|16|62)/i;

/** The access head end: closets, controllers, their CAT 6 runs, training, set-up and project management (LaborCalc rows 22 to 47). */
function accessHead(ctx: Ctx, doors: number, monitors: number, doorWords: string): void {
  const { doc, t } = ctx;
  const byId = new Map(doc.devices.map((device) => [device.id, device]));
  const closets = closetItems(doc).map(({ closet, items }) => ({ closet, boards: items.filter((item) => item.kind === "controller") })).filter((row) => row.boards.length > 0);
  for (const { boards } of closets) boards.forEach((item) => item.deviceId && ctx.handled.add(item.deviceId));
  const work = (item: GearItem): boolean => !item.byOthers && (!item.deviceId || (byId.has(item.deviceId) ? isWork(byId.get(item.deviceId)!) : true));
  const newBoards = closets.flatMap(({ closet, boards }) => boards.filter(work).map((item) => ({ closet, item })));
  if (doors + monitors === 0 && newBoards.length === 0) return;
  const head = (rate: string, qty: number) => t.add(rate, qty);
  head(newBoards.length > 0 ? "ac.system.new" : "ac.system.existing", doors);
  head("ac.closet", closets.length);
  for (const { closet } of closets) {
    const mine = newBoards.filter((row) => row.closet === closet).map((row) => row.item);
    const heads = mine.filter((item) => MERCURY_HEAD.test(item.partNumber));
    const subs = mine.filter((item) => MERCURY_SUB.test(item.partNumber)).length;
    const each = heads.length ? Math.ceil(subs / heads.length) : 0;
    const tier = each === 0 ? "ac.board.mercury0" : each === 1 ? "ac.board.mercury1" : each <= 3 ? "ac.board.mercury3" : each <= 7 ? "ac.board.mercury7" : null;
    for (const item of mine) {
      const model = /\bAC(12|42|62)\b/i.exec(item.partNumber)?.[1];
      if (model) t.add(`ac.board.ac${model}`, 1, item.tag);
      else if (heads.includes(item) && tier) t.add(tier, 1, item.tag);
      else if (!MERCURY_SUB.test(item.partNumber)) t.miss("Access Control", `Controller ${item.partNumber || item.description}`, item.tag, "No EDC calculator gives hours for this controller.");
    }
  }
  const boardDevices = newBoards.flatMap(({ item }) => (item.deviceId && byId.has(item.deviceId) ? [byId.get(item.deviceId)!] : []));
  for (const device of boardDevices) t.add("ac.board.run", newRunCount(ctx.runs.get(device.id) ?? [], true), device.name);
  if (newBoards.length > 0) head("ac.training", 1);
  const verkada = newBoards.some(({ item }) => /\bAC\d\d\b/i.test(item.partNumber)) || (newBoards.length === 0 && /verkada/i.test(doorWords));
  const mercury = newBoards.some(({ item }) => MERCURY_HEAD.test(item.partNumber));
  const brand = verkada ? "verkada" : mercury ? "mercury" : null;
  if (!brand) {
    t.notes.push("System set-up and project management have no rate: Plot finds no Verkada or Mercury controller to price them by.");
    return;
  }
  head(`ac.setup.${brand}.door`, doors);
  head(`ac.setup.${brand}.sensor`, monitors);
  head(`ac.setup.${brand}.job`, 1);
  head(`ac.pm.${brand}`, doors);
  t.notes.push("System set-up and project management are in dollars, as EDC's calculator has them, with no hours.");
}

/** Cameras by maker: i-PRO at the CORP PRICE sheet's hours, Verkada at its Labor Calculator's; then the recorders and switches. */
function videoLabor(ctx: Ctx, items: readonly { closet: string; items: GearItem[] }[]): void {
  const { doc, t } = ctx;
  const count = { ipro: 0, vk: 0 };
  for (const device of doc.devices) {
    if (categoryOf(doc, device) !== "cameras" || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    const camera = cameraClass(doc, device);
    const set = /verkada/i.test(camera.maker) ? "vk" : /i-?pro|panasonic/i.test(camera.maker) ? "ipro" : null;
    const runs = newRunCount(ctx.runs.get(device.id) ?? [], true);
    if (!set) {
      t.miss("Video", `${camera.maker || "Camera"} camera`, device.name, "EDC's calculators give camera hours for i-PRO and Verkada only.");
      continue;
    }
    count[set] += 1;
    t.add(`${set}.${camera.outdoor ? "outdoor" : "indoor"}`, 1, device.name);
    if (set === "vk") t.add("vk.setup", 1, device.name);
    t.add(`${set}.run`, runs, device.name);
  }
  const main = count.ipro >= count.vk ? "ipro" : "vk";
  const any = count.ipro + count.vk > 0;
  for (const { items: boxes } of items) {
    for (const item of boxes) {
      if (item.byOthers) continue;
      if (item.kind === "nvr") {
        if (count.ipro > 0) t.add("ipro.nvr", 1, item.tag);
        else t.miss("Video", "NVR", item.tag, "EDC's i-PRO calculator gives NVR hours; this job has no i-PRO camera.");
        if (item.deviceId) ctx.handled.add(item.deviceId);
      }
      if (item.kind === "networkSwitch") {
        if (any) t.add(`${main}.switch`, 1, item.tag);
        else t.miss("Network", "Network switch", item.tag, "EDC gives switch hours only in its camera calculators, and this job has no camera.");
        if (item.deviceId) ctx.handled.add(item.deviceId);
      }
    }
  }
  if (count.ipro > 0) t.add("ipro.vms", 1);
  if (count.vk > 0) t.add("vk.training", 1);
}

const NYQUIST = /nyquist|\bNQ-/i;

/** Paging: a Nyquist system at its calculator's hours; other speakers at the LENS paging tool's hours by mount. */
function pagingLabor(ctx: Ctx, items: readonly { closet: string; items: GearItem[] }[]): void {
  const { doc, t } = ctx;
  const heads = items.flatMap(({ items: boxes }) => boxes.filter((item) => item.kind === "pagingHead" && !item.byOthers));
  heads.forEach((item) => item.deviceId && ctx.handled.add(item.deviceId));
  const paging = doc.devices.filter((device) => categoryOf(doc, device) === "paging" && isWork(device) && !ctx.handled.has(device.id));
  const wordsBy = new Map(paging.map((device) => [device.id, wordsOf(doc, device, deviceTypical(doc, device))]));
  // A Nyquist head end makes it a Nyquist job: its calculator counts every device on it, analog speakers too (C4000!E51).
  const nyquist = heads.some((item) => NYQUIST.test(`${item.maker} ${item.partNumber} ${item.description}`)) || [...wordsBy.values()].some((words) => NYQUIST.test(words));
  let lensHours = 0;
  for (const device of paging) {
    ctx.handled.add(device.id);
    const words = wordsBy.get(device.id) ?? "";
    if (nyquist) {
      t.add("nq.device", 1, device.name);
      const own = ctx.runs.get(device.id) ?? [];
      t.add("nq.run", newRunCount(own, true), device.name);
      for (let n = newRunCount(own, false); n > 0; n -= 1) t.miss("Paging", "Speaker wire run", device.name, "EDC's paging calculators give hours for CAT 6 runs only.");
      continue;
    }
    const block = findBlock(doc.stencil, device.blockId);
    const mount = block?.figure !== "speaker" ? null : /\bHRN\b|horn/i.test(words) ? "lens.horn" : /wall|baffle|angled/i.test(words) ? "lens.wall" : /ceiling|drop-?in|2x2|recessed/i.test(words) ? "lens.ceiling" : null;
    if (!mount) {
      t.miss("Paging", block?.name ?? "Paging device", device.name, "EDC's paging calculators give no hours for this device.");
      continue;
    }
    t.add(mount, 1, device.name);
    lensHours += t.rate(mount).hours ?? 0;
  }
  if (lensHours > 0) {
    const day = t.rate("lens.days").hours ?? 1;
    const extra = Math.ceil(lensHours / 8 - 1e-9) * 8 - lensHours;
    if (extra > 1e-6) t.add("lens.days", extra / day);
  }
  for (const item of heads) {
    if (nyquist) {
      t.add("nq.controller", 1, item.tag);
      t.add("nq.training", 1, item.tag);
    } else t.miss("Paging", `Paging head end ${item.partNumber || ""}`.trim(), item.tag, "EDC's paging calculators give head-end hours for Nyquist only.");
  }
}

const NOT_WORK_CATEGORIES = new Set(["furniture"]);

/** The calculators a job uses: its own pick, else the ones its Devices call on and its Systems name. */
const defaults = new WeakMap<PlotDocument, LaborCalculatorId[]>();
export function jobCalculators(doc: PlotDocument): LaborCalculatorId[] {
  if (doc.labor?.calculators) return [...doc.labor.calculators];
  let found = defaults.get(doc);
  if (!found) {
    found = defaultCalculators(count(doc, laborTable().table, null).used, systemsWords(doc));
    defaults.set(doc, found);
  }
  return found;
}

/**
 * The job's labor estimate at the given table (the shipped one when none is given), from the given calculators
 * (the job's own when none are given).
 */
export function laborEstimate(doc: PlotDocument, table: LaborTable = laborTable().table, calculators: readonly LaborCalculatorId[] = jobCalculators(doc)): LaborEstimate {
  return count(doc, table, new Set(calculators)).result();
}

function count(doc: PlotDocument, table: LaborTable, on: ReadonlySet<LaborCalculatorId> | null): Tally {
  const t = new Tally(table, on);
  const runs = new Map<string, CableRun[]>();
  for (const run of cableRunsOf(doc)) runs.set(run.deviceId, [...(runs.get(run.deviceId) ?? []), run]);
  const ctx: Ctx = { doc, t, runs, handled: new Set() };
  const items = closetItems(doc);

  // Doors first: a door's reader, intercom, contact and REX are one door to the calculator.
  let doors = 0;
  let monitors = 0;
  const unmeasured: string[] = [];
  const othersLocks: string[] = [];
  const doorWords: string[] = [];
  for (const door of accessDoors(doc)) {
    const kind = doorLabor(ctx, door, unmeasured, othersLocks);
    t.scope = null;
    if (kind === "reader") doors += 1;
    if (kind === "monitor") monitors += 1;
    if (kind) doorWords.push(...door.members.map((device) => wordsOf(doc, device, deviceTypical(doc, device))));
  }
  // An intercom on no door still takes the reader rows, as the calculator's INTERCOM reader type.
  for (const device of doc.devices) {
    if (categoryOf(doc, device) !== "intercoms" || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    t.scope = "intercom";
    t.add(keptParts(device).has("reader") ? "ac.reader.keep" : statusOf(device) === "replace" ? "ac.reader.upgrade" : "ac.reader.new", 1, device.name);
    t.add("ac.type.intercom", 1, device.name);
    t.scope = null;
  }
  accessHead(ctx, doors, monitors, doorWords.join(" "));
  videoLabor(ctx, items);
  for (const device of doc.devices) {
    if (categoryOf(doc, device) !== "radios" || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    t.add("radio.mount", 1, device.name);
    t.add("radio.setup", 1, device.name);
  }
  pagingLabor(ctx, items);

  // Everything else EDC installs: no calculator covers it, so it shows as a hole, never a guess.
  const gearDevices = new Set(items.flatMap(({ items: boxes }) => boxes.flatMap((item) => (item.deviceId ? [item.deviceId] : []))));
  for (const device of doc.devices) {
    const block = findBlock(doc.stencil, device.blockId);
    const category = doc.stencil.categories.find((item) => item.id === block?.categoryId);
    if (!block || !category || NOT_WORK_CATEGORIES.has(category.id) || !isWork(device) || ctx.handled.has(device.id) || gearDevices.has(device.id)) continue;
    t.miss(category.name, block.name, device.name, "No EDC calculator gives hours for this.");
  }

  if (doors + monitors > 0) {
    t.notes.push("Each door's wiring is counted as easy, with no trim, exit device or conduit work: the calculator leaves those to the site visit.");
    if (othersLocks.length) t.notes.push(`The lock is by others, so it adds no hours: ${othersLocks.join(", ")}.`);
    if (unmeasured.length) t.notes.push(`No cable length yet, so wiring distance adds no hours: ${unmeasured.join(", ")}.`);
  }
  return t;
}

/** Every rate, for `plot labor rates` and the export's Rates tab. */
export function rateRows(table: LaborTable = laborTable().table) {
  return table.rates.map((rate) => {
    const crew = table.crews.find((item) => item.id === rate.crew);
    return { rate: rate.id, system: rate.system, task: rate.task, per: rate.per, hours: rate.hours ?? null, dollars: rate.dollars ?? null, crew: crew?.name ?? null, dollarsPerHour: crew?.dollarsPerHour ?? null, source: rate.source };
  });
}

export { LABOR_RATES };
