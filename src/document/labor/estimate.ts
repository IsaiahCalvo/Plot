import type { PlotDocument } from "../model.ts";
import { existingGenetec } from "../genetec-existing.ts";
import { callSwitchPairs } from "../call-switch-pair.ts";
import { withAlternateLabor, type AlternateLabor } from "./alternates.ts";
import { namesOtherHead, nyquistAddOn } from "../systems/paging-addon.ts";
import { amplifierClosets } from "../systems/paging-owner-gear.ts";
import { deviceField, findBlock, lockPowerValue, poeMasterStation, type Device } from "../device.ts";
import { isOwnerFurnished, isReplacement, isWork, statusOf } from "../device-status.ts";
import { sitesSeparate } from "../site-split.ts";
import { deviceSite, isHeadEnd } from "../closet-homes.ts";
import { keepsRow, keptParts } from "../door-kept.ts";
import { deviceLeaves } from "../door-leaves.ts";
import { doorRoleOf } from "../door-schedule.ts";
import { cameraOptics, deviceTypical } from "../view-cone-resolve.ts";
import { isIlluminatorDevice } from "../illuminator.ts";
import { typicalIsOutdoor } from "../plan-symbols.ts";
import { partsWithRowWords } from "../typical-gen-input.ts";
import { cameraClass, cameraHangsOutdoor } from "../camera-counts.ts";
import { accessDoors, type AccessDoor } from "../set-schedules/access.ts";
import { homeClosetOf } from "../set-schedules/where.ts";
import { tagBuildingOf } from "../tag-buildings.ts";
import { systemHead } from "../closet-homes.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { isIntercomDoor, isPanelDevice } from "../panel-layout/doors.ts";
import { hasGateway, isGatewaySpec } from "../panel-layout/wireless.ts";
import { panelAtDoor } from "../panel-at-door.ts";
import { VOLUME_LEG_PATHWAY, cableRunsOf, type CableRun } from "../set-schedules/cable.ts";
import { backboneCableFeet } from "../set-schedules/route-estimate.ts";
import { FIBER_RUN_SHARE, fiberBuyFeet, newFiberBackbones, type FiberBackbone } from "../set-schedules/fiber-backbone.ts";
import { closetPlanOf } from "../closets.ts";
import { isHandhole, siteWork } from "../site-work.ts";
import { isDataCode } from "../links/slots.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import { closetSettingOf, closetSwitchByOthers } from "../closet-network.ts";
import { demoDevices } from "../set-schedules/demo.ts";
import type { GearItem } from "../wall-fields/gear.ts";
import { bomSchedule, hubSupplyPlan } from "../set-schedules/bom.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { inOwnersRack } from "../systems/paging-owner-gear.ts";
import { preampRuns } from "../systems/paging-preamp-runs.ts";
import { alarmModuleRuns } from "../set-schedules/alarm-module-runs.ts";
import { lensDevices } from "../systems/lens-roles.ts";
import { copperLabor } from "./copper.ts";
import { clockDevices, isNetworkSynced, isWireless } from "../systems/clock-roles.ts";
import { ATS_INTEGRATOR_ID, integratorOnlyIds } from "../systems/lens-sign-typicals.ts";
import { typicalOfDevice } from "../systems/host.ts";
import { isAmplifier, isVolumeControl, zoneFeeds } from "../systems/paging-zones.ts";
import { isDormRemote, isNoiseSensor, isPurvisHead } from "../systems/paging-purvis-head.ts";
import { isPurvisMic } from "../systems/paging-purvis-mic.ts";
import { intrusionPlan, intrusionRole, isWiredHead, isWirelessRole, type IntrusionRole } from "../systems/intrusion-points.ts";
import { isTamperTypical } from "../typicals-builtin-plain.ts";
import { accessButtonKind } from "../access-button-typical.ts";
import { tradeSizeInches } from "../conduit-size.ts";
import { PAGING_BACKUP_IDS } from "../wall-fields/catalog.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import type { Typical } from "../typicals.ts";
import { LABOR_RATES, laborTable, type LaborRate, type LaborTable } from "./rates.ts";
import type { OwnLine } from "./job.ts";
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
  /** The EDC calculator the line comes from, or "own" for a line the designer added (`labor line`). */
  readonly calculator: LaborCalculatorId | typeof OWN_CALCULATOR;
  readonly crew: string | null;
};

/** A designer's own line stands on no calculator. */
export const OWN_CALCULATOR = "own";
/** The rate id an own line carries: "own:<id>". */
export const OWN_RATE = "own:";

export type NoRateItem = { readonly system: string; readonly item: string; readonly qty: number; readonly devices: readonly string[]; readonly why: string };
export type DeviceHours = { readonly device: string; readonly system: string; readonly hours: number };

export type LaborEstimate = {
  readonly hours: number;
  /** Hours over 8, rounded as EDC's Copper and Fiber calculators give "Approx Man Days" (C24 = ROUND(C23 / 8, 0)). */
  readonly manDays: number;
  /** Days for a crew of two (EDC's "2 Man 1 Day" line on its Verkada calculator): hours over 16, to a tenth. */
  readonly crewDays: number;
  readonly dollars: number;
  readonly systems: readonly { readonly system: string; readonly hours: number; readonly dollars: number }[];
  readonly lines: readonly LaborLine[];
  readonly noRate: readonly NoRateItem[];
  readonly byDevice: readonly DeviceHours[];
  readonly notes: readonly string[];
  /** Each add alternate's own lines and totals; the fields above are then the base bid (labor/alternates.ts). */
  readonly alternates?: readonly AlternateLabor[];
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Doors an enclosure on each Mercury Trove row runs at most (V2.1.3 B26 to B29: "2 Door", "4 Door", "8 Door", "16 Door Trove"). */
const TROVE_DOORS: Readonly<Record<string, number>> = { "ac.board.mercury0": 2, "ac.board.mercury1": 4, "ac.board.mercury3": 8, "ac.board.mercury7": 16 };

/**
 * A Mercury row's words on a job whose boards are Lenel or AMAG: the same hours, worded by the panel family the job
 * buys. Galaxy C2 and C1's Lenel job read "Controller, Mercury 1502 with up to 7 sub boards" and "System set-up,
 * Mercury" (blind test set 6 job 02, rough edge 2). The Trove rows are by doors, so the words give the doors.
 */
function familyTask(rateId: string, family: string): string | null {
  const doors = TROVE_DOORS[rateId];
  // An iSTAR kit is sold by its readers (USTAR008-SE "8 Readers", USTAR016-SE "16 Readers"; catalog.ts ISTAR_SE_*), and
  // its ACM's eight ports are what boardDoors counts, so the row names readers (blind test set 7 job 02, round 4 rank 7).
  if (doors !== undefined) return `Controller, ${family}, up to ${doors} ${family === ISTAR_FAMILY ? "readers" : "doors"}`;
  if (rateId.startsWith("ac.setup.mercury.")) return `System set-up, ${family}`;
  return null;
}
/** A keypad on a reader row, as the job counts it. */
export const KEYPAD_KIND = "keypad";

/**
 * A line's words from the kinds of its units: the reader rows read "Keypad" when every unit is a keypad and "Reader or
 * keypad" when some are; the alarm bus row names the buses its runs ride ("Corbus", "Bell output", "RS-485").
 */
function kindTask(rate: LaborRate, kinds: ReadonlyMap<string, number>, qty: number): string {
  if (/^ac\.reader\./.test(rate.id)) {
    const keypads = kinds.get(KEYPAD_KIND) ?? 0;
    if (keypads === 0) return rate.task;
    return rate.task.replace(/^Reader,/, keypads >= qty ? "Keypad," : "Reader or keypad,");
  }
  // An alarm job's keypads and its panel's drop ride the access calculator's rows (C5 KEYPAD, C34) but read as the alarm's
  // own work: "Reader type: reader or keypad" and "CAT 6 run to a controller" sat on an alarm-only job (KAL-612 fixes 155;
  // blind test set 9 job 03, round 4 gap 1). A line shared with access doors keeps the calculator's words.
  if (rate.id === "ac.type.reader" && (kinds.get(ALARM_KEYPAD_KIND) ?? 0) >= qty) return "Keypad type: alarm keypad";
  // The intercom runs name the cable pulled (intercomRuns); a run of no known cable keeps the calculator's CAT 6A.
  if (rate.id === "ac.intercom.run") {
    const counted = [...kinds.values()].reduce((sum, n) => sum + n, 0);
    const words = [...kinds.keys(), ...(counted < qty ? ["CAT 6A"] : [])].filter((word, i, all) => all.indexOf(word) === i).sort();
    return rate.task.replace(/^CAT 6A/, words.join(" or "));
  }
  if (rate.id === "ac.board.run") {
    const panels = kinds.get(ALARM_PANEL_KIND) ?? 0;
    const alarm = panels + (kinds.get(ALARM_MODULE_KIND) ?? 0);
    if (alarm === 0) return rate.task;
    if (alarm < qty) return "CAT 6 run to a controller or alarm panel";
    return panels >= qty ? "CAT 6 run to the alarm panel" : "CAT 6 run to an alarm panel or module";
  }
  if (rate.id === "ac.alarm.expander" && kinds.has(OUTPUT_MODULE_KIND)) {
    return (kinds.get(OUTPUT_MODULE_KIND) ?? 0) >= qty ? "Alarm output module, install" : "Alarm expander, output module or wireless hub, install";
  }
  if (rate.id === "ac.alarm.point") {
    // Panic buttons and tamper switches take the sensor row too (KAL-612 fixes 128): its words name them.
    const named = [...kinds.entries()].filter(([, n]) => n > 0);
    const plain = qty - named.reduce((sum, [, n]) => sum + n, 0);
    const words = [...(plain > 0 ? ["motion sensor", "contact"] : []), ...named.map(([kind]) => kind)];
    if (plain <= 0 && words.length === 1) return `${words[0]![0]!.toUpperCase()}${words[0]!.slice(1)}, mount`;
    return rate.task.replace("(motion sensor or contact)", `(${words.length > 1 ? `${words.slice(0, -1).join(", ")} or ${words.at(-1)}` : words[0]})`);
  }
  if (rate.id === "ac.alarm.bus") {
    const buses = [...kinds.keys()].sort((a, b) => Number(a === BELL_OUTPUT) - Number(b === BELL_OUTPUT) || a.localeCompare(b));
    const bus = buses.every((name) => name !== BELL_OUTPUT);
    return `Alarm ${bus ? "bus run" : "run"} (${buses.join(" or ")}) to an expander, keypad or siren`;
  }
  return rate.task;
}

/** A wired panic button and a tamper switch on the alarm sensor row. */
const PANIC_KIND = "panic button";
const SLC_MODULE_KIND = "single-point module";
const TAMPER_KIND = "tamper switch";

/** An alarm panel's keypad on the reader type row, and an alarm panel's or module's own CAT 6 on the controller run row. */
const ALARM_KEYPAD_KIND = "alarm keypad";
const ALARM_PANEL_KIND = "alarm panel";
const ALARM_MODULE_KIND = "alarm module";

/** A DSC HSM2204 output module on the expander row. */
const OUTPUT_MODULE_KIND = "output module";

/** A DSC siren's run: the panel's Bell output, no bus (HS2128 install guide p3). */
const BELL_OUTPUT = "Bell output";

/** The panel family iSTAR boards' rows name. */
const ISTAR_FAMILY = "Software House iSTAR";

/** A crew is two: EDC's Verkada calculator bills "Gridless Install Labor (2 Man 1 Day)" (Carteret, Parts Calculator J62). */
export const CREW_SIZE = 2;

/** Adds up hours by rate, by Device, and the items with no rate. */
const SPLIT_HOURS = /,\s*\d+(?:\.\d+)? hours? set-up and \d+(?:\.\d+)? hours? install$/;

/**
 * A line whose words split its hours ("1 hour set-up and 1 hour install") says the hours a company set instead, once
 * they differ from Plot's: Worcester set nq.device to 1 hour and the line still read "1 hour set-up and 1 hour install"
 * (blind test set 11 job 02, B4).
 */
function hoursTask(rate: LaborRate): string {
  const plot = LABOR_RATES.find((one) => one.id === rate.id);
  if (!SPLIT_HOURS.test(rate.task) || rate.hours === undefined || !plot || plot.hours === rate.hours) return rate.task;
  return rate.task.replace(SPLIT_HOURS, `, set-up and install, ${rate.hours} hour${rate.hours === 1 ? "" : "s"}`);
}

/**
 * A line's source. The camera rows of EDC's i-PRO calculator price every maker's camera (calculator `video`, blind test
 * set 6), so on those lines the source names the calculator by its job, not its maker: Axis cameras read "EDC i-PRO
 * Video Surveillance Calculator" (blind test set 11 job 01, round 3). The hours and the rate ids stay.
 */
function sourceOf(rate: LaborRate, calculator: LaborCalculatorId | typeof OWN_CALCULATOR): string {
  return calculator === "video" ? rate.source.replaceAll("EDC i-PRO Video Surveillance Calculator", "EDC Video Surveillance Calculator") : rate.source;
}

class Tally {
  private readonly qty = new Map<string, { qty: number; devices: string[] }>();
  private readonly perDevice = new Map<string, { system: string; hours: number }>();
  private readonly misses = new Map<string, { system: string; item: string; qty: number; devices: string[]; why: string }>();
  /** Lines priced from the job, not the rate: the dollars for the line. */
  private readonly amounts = new Map<string, number>();
  /** Units of a line by kind (`addKind`), so the line's words name what they are. */
  private readonly kinds = new Map<string, Map<string, number>>();
  readonly notes: string[] = [];
  /** The calculators the job's items called on, on or off. */
  readonly used = new Set<LaborCalculatorId>();
  /** Set while counting an intercom door: its rows are the intercom tool's. */
  scope: LaborCalculatorId | null = null;
  /**
   * Set while counting units that belong to another system than their rate's own (an alarm keypad on the access reader
   * rows): a line whose every unit was counted so prints under that system (`claimed`).
   */
  system: string | null = null;
  private readonly claimed = new Map<string, { system: string; qty: number }>();
  /** The panel family the Mercury rows' words name, when every board on them is Lenel or AMAG ("Lenel", "AMAG or Lenel"). */
  family: string | null = null;
  /** The software the set-up rows name when they differ from the boards' family (an A1210 job: "Genetec", "Axis"). */
  setupFamily: string | null = null;
  private readonly table: LaborTable;
  private readonly on: ReadonlySet<LaborCalculatorId> | null;
  // Plain fields, not parameter properties: the CLI bundle runs this file with Node's type stripping.
  constructor(table: LaborTable, on: ReadonlySet<LaborCalculatorId> | null) {
    this.table = table;
    this.on = on;
  }

  /** Whether a calculator counts for this job (every one does while Plot works out the job's default). */
  isOn(id: LaborCalculatorId): boolean {
    return this.on === null || this.on.has(id);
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
    if (this.system) {
      const was = this.claimed.get(key);
      this.claimed.set(key, { system: this.system, qty: (was && was.system === this.system ? was.qty : 0) + qty });
    }
    if (tag && rate.hours !== undefined) {
      const was = this.perDevice.get(tag) ?? { system: this.system ?? rate.system, hours: 0 };
      this.perDevice.set(tag, { system: was.system, hours: was.hours + rate.hours * qty });
    }
  }

  /**
   * Count units of a rate as one kind of thing the rate's words don't name alone: a keypad on the reader rows (EDC's
   * calculator counts a keypad as a reader, C5 "Reader type: reader or keypad"), or the bus an alarm run rides
   * ("Corbus", "Bell output"). The line's words then name it (blind test set 7 job 02, round 4 rank 7: a DSC keypad
   * on "Reader, new" and DSC's Corbus called RS-485).
   */
  addKind(id: string, qty: number, tag: string, kind: string): void {
    if (qty <= 0) return;
    this.add(id, qty, tag);
    const key = `${this.scope ?? calculatorOfRate(id)}|${id}`;
    if (!this.qty.has(key)) return;
    const kinds = this.kinds.get(key) ?? new Map<string, number>();
    kinds.set(kind, (kinds.get(kind) ?? 0) + qty);
    this.kinds.set(key, kinds);
  }

  /** A line's words: its family's, or the kinds it counts, else the rate's own. */
  private taskOf(rate: LaborRate, key: string, qty: number): string {
    if (this.setupFamily && rate.id.startsWith("ac.setup.mercury.")) return `System set-up, ${this.setupFamily}`;
    const family = this.family ? familyTask(rate.id, this.family) : null;
    if (family) return family;
    const kinds = this.kinds.get(key);
    if (kinds) return kindTask(rate, kinds, qty);
    return hoursTask(rate);
  }

  /**
   * A line's unit: a keypad line counts keypads, not readers. Begich (blind test set 9 job 03, round 5 gap 1): "Keypad,
   * upgrade" still read per "reader" on an alarm-only school.
   */
  private perOf(rate: LaborRate, key: string, qty: number): string {
    const kinds = this.kinds.get(key);
    if (!kinds || rate.per !== "reader" || (this.family && familyTask(rate.id, this.family))) return rate.per;
    return (kinds.get(KEYPAD_KIND) ?? 0) >= qty || (kinds.get(ALARM_KEYPAD_KIND) ?? 0) >= qty ? "keypad" : rate.per;
  }

  /** Hours counted so far on a calculator's lines. */
  hoursSoFar(calculator: LaborCalculatorId): number {
    let sum = 0;
    for (const [key, line] of this.qty) {
      const [owner, id] = key.split("|");
      if (owner === calculator) sum += (this.rate(id!).hours ?? 0) * line.qty;
    }
    return sum;
  }

  /** Count one unit of a dollars rate at a sum worked out from the job (a top-up to a calculator's minimum). */
  addAmount(id: string, dollars: number): void {
    if (dollars <= 0) return;
    this.add(id, 1);
    const key = `${this.scope ?? calculatorOfRate(id)}|${id}`;
    if (this.qty.has(key)) this.amounts.set(key, round2((this.amounts.get(key) ?? 0) + dollars));
  }

  /** A dollars rate's price for this job, after a company's changes. */
  dollarsOf(id: string): number {
    return this.rate(id).dollars ?? 0;
  }

  /** What an hours rate sells for, at its crew's rate. */
  hourDollars(id: string): number {
    const rate = this.rate(id);
    return (rate.hours ?? 0) * (this.table.crews.find((item) => item.id === rate.crew)?.dollarsPerHour ?? 0);
  }

  /** Whether a rate has units on any calculator's line so far. */
  has(id: string): boolean {
    for (const key of this.qty.keys()) if (key.endsWith(`|${id}`)) return true;
    return false;
  }

  /** Sets the units on every line of a rate already counted (0 drops the line): the job's own training half days. */
  setQty(id: string, qty: number): void {
    for (const [key, line] of this.qty) {
      if (!key.endsWith(`|${id}`)) continue;
      if (qty <= 0) this.qty.delete(key);
      else line.qty = qty;
    }
  }

  /** The designer's own lines, priced from the job's labor (`labor line`). */
  readonly own: LaborLine[] = [];

  /** A crew's dollars an hour at this job's table. */
  crewRate(id: string): number | null {
    return this.table.crews.find((item) => item.id === id)?.dollarsPerHour ?? null;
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
      const amount = this.amounts.get(`${calculator}|${rate.id}`);
      const dollars = amount ?? (rate.hours !== undefined ? (hours ?? 0) * (perHour ?? 0) : (rate.dollars ?? 0) * counted.qty);
      const claim = this.claimed.get(`${calculator}|${rate.id}`);
      return [{
        system: claim && claim.qty >= counted.qty ? claim.system : rate.system, task: this.taskOf(rate, `${calculator}|${rate.id}`, counted.qty), per: this.perOf(rate, `${calculator}|${rate.id}`, counted.qty), qty: round2(counted.qty), hoursEach: rate.hours !== undefined ? round2(rate.hours) : null, hours,
        dollarsPerHour: perHour, dollarsEach: amount ?? rate.dollars ?? null, dollars: round2(dollars), devices: counted.devices, rate: rate.id, source: sourceOf(rate, calculator),
        calculator, crew: rate.crew ?? null,
      }];
    });
    lines.push(...this.own);
    const systems = [...new Set(lines.map((line) => line.system))].map((system) => {
      const mine = lines.filter((line) => line.system === system);
      return { system, hours: round2(mine.reduce((sum, line) => sum + (line.hours ?? 0), 0)), dollars: round2(mine.reduce((sum, line) => sum + line.dollars, 0)) };
    });
    const byTag = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
    const hours = round2(systems.reduce((sum, item) => sum + item.hours, 0));
    return {
      hours,
      manDays: Math.round(hours / 8),
      crewDays: Math.round((hours / (8 * CREW_SIZE)) * 10) / 10,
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
/** "61 home runs and 66 speaker-to-speaker legs"; "3 runs" when every run goes home. */
export function wireRunWords(home: number, legs: number): string {
  const runs = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (legs === 0) return runs(home, "run");
  return `${runs(home, "home run")} and ${runs(legs, "speaker-to-speaker leg")}`;
}

/**
 * An intercom's new data runs on C34, each counted by the cable it is ("CAT 6", "CAT 6A"), so the line names what is
 * pulled. EDC's cell reads "Cat6A field runs for intercom" (labor-rates.md) at 1.5 h a run; Anchorage's master and door
 * stations run on CAT 6 (blind test set 10 job 02 round 2 bug 4: the line said CAT 6A for A1 runs).
 */
function intercomRuns(t: Tally, doc: PlotDocument, runs: readonly CableRun[], tag: string): void {
  const counted = new Map<string, Set<string>>();
  runs.forEach((run, at) => {
    if (run.existing || run.byOthers || !isDataCode(run.code)) return;
    const type = (doc.cableTypes ?? []).find((one) => one.code.trim().toUpperCase() === run.code.trim().toUpperCase());
    const word = /\bCAT ?(5e|6A|6)\b/i.exec(`${type?.application ?? ""} ${type?.description ?? ""}`)?.[1] ?? "";
    const key = run.part ? `${run.deviceId}|${run.composite}` : `${run.deviceId}|#${at}`;
    const cable = word ? `CAT ${word.toUpperCase().replace("5E", "5e")}` : "";
    counted.set(cable, (counted.get(cable) ?? new Set<string>()).add(key));
  });
  for (const [word, keys] of counted) {
    if (word) t.addKind("ac.intercom.run", keys.size, tag, word);
    else t.add("ac.intercom.run", keys.size, tag);
  }
}

function newRunCount(runs: readonly CableRun[], data?: boolean): number {
  const keys = new Set<string>();
  runs.forEach((run, at) => {
    if (run.existing || run.byOthers) return;
    if (data !== undefined && isDataCode(run.code) !== data) return;
    keys.add(run.part ? `${run.deviceId}|${run.composite}` : `${run.deviceId}|#${at}`);
  });
  return keys.size;
}

/** Cable Type codes another trade buys and pulls (`cable edit <job> A1 --by others`). */
function othersCodes(doc: PlotDocument): ReadonlySet<string> {
  return new Set((doc.cableTypes ?? []).filter((type) => type.byOthers === true).map((type) => type.code.trim().toUpperCase()));
}

/**
 * A run another trade pulls: its Typical's cable says by others, or its Cable Type (or the composite it is part of) is
 * marked by others. EDC's calculators count the runs EDC pulls ("How many CAT6 cable runs do we need for these
 * cameras?", i-PRO Labor Calculator B8; CORP PRICE C5 "Indoor Cabling Run"), so such a run takes no pull hours. Galaxy
 * L345 (blind test set 6 job 03, Schneider p.4 note 1: "All network cables ... are to be provided by others") marked A1
 * and A9 by others and still priced 90 camera runs (180 h) and 7 controller runs.
 */
function pulledByOthers(run: CableRun, others: ReadonlySet<string>): boolean {
  if (run.byOthers) return true;
  return others.has(run.code.trim().toUpperCase()) || (!!run.composite && others.has(run.composite.trim().toUpperCase()));
}

/** Every box Plot hangs in a closet, its rack's own frame included. */
function closetItems(doc: PlotDocument): { closet: string; closetId: string; items: GearItem[] }[] {
  return wallFieldPlan(doc).gear.map((gear) => ({ closet: gear.closet.name, closetId: gear.closet.key, items: [...gear.wall, ...(gear.rack ? [gear.rack.frame, ...gear.rack.items] : [])] }));
}

/** The Typical words a Device shows: its Block, model, Typical title and parts. */
function wordsOf(doc: PlotDocument, device: Device, typical: Typical | null): string {
  const block = findBlock(doc.stencil, device.blockId);
  const parts = typical?.parts.map((part) => `${part.description} ${part.partNumber}`).join(" ") ?? "";
  return `${block?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""} ${parts}`;
}

// A building's entrance is an outside door: EDC's Norwood calculator puts its Front, Left and Right Entrance doors on
// EXTERIOR (Labor Calculator B6, D6, F6), as the BOM's rain hood reads "entrance" as outside (set-schedules/bom.ts).
// A vestibule's inner door at an entrance stays inside (Lopatcong MS CR-1-04, "Main Entrance Vestibule, Inner Door").
const EXTERIOR = /\b(exterior|outside|outdoor)\b/i;
const HARDWARE_OUTSIDE = /\b(exterior|outdoor)\b(?!\s+trim)/i;
// A door's place makes it an outside door when its words say where it opens, not "exterior" alone (Worcester's South
// Division fire station, blind test set 10 job 01, door schedule TY-600: 121a.1 "Vestibule", the public entry's outer
// pair, 100.9 "Apparatus Bay", the crew's side entry, and T-1.2 "Roof" all open to the outside, yet counted interior
// until "exterior" was typed into their Locations): an entry door as an entrance, a vestibule's outer door or pair, and a
// door onto the roof.
const OUTER_DOOR = /\bouter\s+(?:doors?|pairs?|leaf|leaves|vestibule)\b|\bvestibule\b[^;]*\bouter\b/i;
const ROOF_DOOR = /\broof\s+(?:doors?|hatch|access)\b|(?:^|[,;]\s*)roof\b(?!\s+(?:stair|level|top))/i;
const outsideDoor = (words: string) => EXTERIOR.test(words) || (/\bentrance\b/i.test(words) && !/\b(inner|interior|inside)\b/i.test(words));
/** The place words alone (Location, Door, Description), never a Typical's title: "keyless entry" is no doorway. */
const outsidePlace = (words: string) => {
  const entry = words.replace(/\b(?:keyless|card|keypad|pin|code|badge)\s+entry\b/gi, "");
  return (/\bentry\b/i.test(entry) && !/\b(inner|interior|inside)\b/i.test(entry)) || OUTER_DOOR.test(words) || ROOF_DOOR.test(words);
};

/** The calculator's lock row for a lock part on the door's Typical; null for a door operator or turnstile. */
export function lockRateOf(part: Pick<PartSpec, "kind" | "label" | "productId" | "keyText">): string | null {
  const words = `${part.label} ${part.productId}`;
  if (part.kind === "maglock" || /maglock|magnetic lock/i.test(words)) return "ac.lock.maglock";
  if (part.kind === "exitDevice" || /exit device|panic|crash bar/i.test(words)) return "ac.lock.exit";
  if (/wireless|\bNDE\d*|\bLE\d*\b|\bAD-?[34]00\b/i.test(words)) return "ac.lock.wireless";
  if (part.kind === "strike" || /strike/i.test(words)) return /\brim\b|surface|\b9[456]\d\d/i.test(words) ? "ac.lock.rim" : "ac.lock.recessed";
  // A drawing's generic lock ("Electric Lock w/ Built-in REX Switch", library A46) is whatever its Typical's row buys:
  // St. Joseph HS's A3 row reads "Von Duprin, Electric Strike or Electric Retractor, 6000 Series" (the design's AC2
  // door, T402 p.30), priced as a mortise lock at 2 h, not EDC's recessed strike at 3 h (blind test set 7 job 04).
  const row = part.keyText ?? "";
  if (part.kind === "lock" && row && !/mortise|mortice|lever|handle|cylindrical|\bND\d\d/i.test(words)) {
    if (/maglock|magnetic lock/i.test(row)) return "ac.lock.maglock";
    if (/\bstrike\b/i.test(row)) return /\brim\b|surface|\b9[456]\d\d/i.test(row) ? "ac.lock.rim" : "ac.lock.recessed";
  }
  // V2.1.3 gives an electrified lever its own row (LOCK.EL_HANDLE): EDC's OWNCS closet doors take ND80EU levers.
  if (part.kind === "lock" && /\b(lever|handle|cylindrical)\b|\bND\d\d/i.test(words) && !/mortise|mortice/i.test(words)) return "ac.lock.handle";
  if (part.kind === "lock") return "ac.lock.mortise";
  return null;
}

const MARKED_EXIT = /\bmarked exit\b|\bexit door\b|\begress\b/i;
const ELEVATOR = /\belevator\b/i;

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice", "doorOperator", "turnstile"]);

/** Parts that make a Typical a door: a lock or a contact. A reader in a cab has neither (A13, A34, 550 Madison's A6). */
const DOOR_PART_KINDS = new Set(["lock", "strike", "maglock", "exitDevice", "doorOperator", "doorContact"]);
/** Words for a spot outside the cab: an elevator lobby's or vestibule's door is a door (blind test set 6, jobs 02 to 04). */
const OUTSIDE_CAB = /\b(lobby|vestibule|hall(way)?|corridor|pit|machine room|shaft|landing|stair(well|way|s)?)\b/i;
/** A shared reader-only Typical names its other uses too: "Elevator Cab, Pedestal or Time Clock", "Elevator Cab or Turnstile Lane". */
const OTHER_READER_USES = /\b(pedestal|time clock|turnstile|gate|kiosk)\b/i;
/** The elevator's own gear a cab Typical draws (G1's interface panel), never a door's lock or operator. */
const ELEVATOR_GEAR = /\belevator\b/i;
const CAB = /\belevator\s+(cab|car)\b|\b(cab|car)\s+(reader|station)\b/i;

/**
 * An elevator cab reader, which V2.1.3 prices on its own rows (M26, M27) and leaves out of the door count (J2). Only a
 * reader in the cab is one: its Typical draws no lock and no contact, and the Typical or Block says elevator, or the
 * Device's own words name the cab ("Elevator Cab W3"). A Typical shared with pedestals or turnstiles takes the Device's
 * words to tell, and an elevator lobby, vestibule or pit door is a door: blind test set 6 charged 4 lobby doors on job
 * 02, 2 on job 03 and 5 on job 04 as elevators, each out of the door count, from the word in its Location alone.
 */
function elevatorReader(doc: PlotDocument, door: AccessDoor): boolean {
  const typicals = door.members.map((device) => deviceTypical(doc, device));
  const parts = typicals.flatMap((typical) => (typical?.wiring ? partsWithRowWords(typical) : []));
  // G1 draws the elevator contractor's interface panel (a by-others box, kind doorOperator) at the far end of its floor
  // relays: no door part. 550 Madison's three G1 cabs were priced as doors (blind test set 6 job 04, bug 6).
  if (parts.some((part) => DOOR_PART_KINDS.has(part.kind) && !ELEVATOR_GEAR.test(`${part.label} ${part.productId}`))) return false;
  const own = door.members.map((device) => `${deviceField(device, "location")} ${deviceField(device, "door")} ${device.description}`).join(" ");
  if (CAB.test(own)) return true;
  const drawn = door.members.map((device) => `${findBlock(doc.stencil, device.blockId)?.name ?? ""} ${deviceTypical(doc, device)?.title ?? ""} ${deviceTypical(doc, device)?.subtitle ?? ""}`).join(" ")
    + parts.map((part) => ` ${part.label} ${part.productId}`).join("");
  if (!ELEVATOR.test(drawn)) return false;
  // A Typical that is the cab's alone (A34, which draws the elevator controller's call leads) needs no more words.
  if (!OTHER_READER_USES.test(drawn)) return !OUTSIDE_CAB.test(own);
  return ELEVATOR.test(own) && !OUTSIDE_CAB.test(own);
}

/** New card readers a turnstile lane's Typical draws (entry and exit); 1 for any other door. */
function laneReaders(doc: PlotDocument, door: AccessDoor): number {
  const counts = door.members.map((device) => {
    const typical = deviceTypical(doc, device);
    const parts = typical?.wiring ? partsWithRowWords(typical) : [];
    if (!parts.some((part) => part.kind === "turnstile")) return 1;
    return parts.filter((part) => part.kind === "cardReader" && !part.existing && !part.byOthers).length;
  });
  return Math.max(1, ...counts);
}

/** Electrified exit devices a door buys: the ones its Typical draws, or each leaf's when a per-leaf row buys one a leaf. */
function exitLeaves(doc: PlotDocument, door: AccessDoor, locks: readonly Pick<PartSpec, "kind" | "label" | "productId">[]): number {
  const drawn = locks.filter((part) => lockRateOf(part) === "ac.lock.exit").length;
  const perLeaf = door.members.map((device) => ({ device, typical: deviceTypical(doc, device) ?? undefined }))
    .filter(({ typical }) => typical?.parts.some((row) => row.perLeaf && !row.byOthers && !row.existing && /exit device|panic|crash bar/i.test(row.description)))
    .map(({ device, typical }) => deviceLeaves(device, typical));
  return Math.max(drawn, ...perLeaf);
}

/** Strikes a pair buys, one a leaf: the strikes its Typical draws on different leaves, or each leaf's when a per-leaf strike row buys one a leaf. */
function strikeLeaves(doc: PlotDocument, door: AccessDoor, locks: readonly Pick<PartSpec, "kind" | "label" | "productId" | "leaf" | "byOthers">[]): number {
  const strikes = locks.filter((part) => part.kind === "strike" && !part.byOthers);
  const drawn = new Set(strikes.map((part) => part.leaf ?? "active")).size;
  const perLeaf = door.members.map((device) => ({ device, typical: deviceTypical(doc, device) ?? undefined }))
    .filter(({ typical }) => typical?.parts.some((row) => row.perLeaf && !row.byOthers && !row.existing && /\bstrike\b/i.test(row.description)))
    .map(({ device, typical }) => deviceLeaves(device, typical));
  return Math.max(drawn, ...perLeaf);
}

function distanceRate(feet: number): string | null {
  if (feet < 25) return null;
  if (feet < 100) return "ac.wire.normal";
  if (feet < 300) return "ac.wire.far";
  return "ac.wire.farther";
}

type Ctx = {
  readonly doc: PlotDocument;
  readonly t: Tally;
  /** Each Device's cable runs, a run whose Cable Type another trade pulls (`cable edit --by others`) marked by others. */
  readonly runs: ReadonlyMap<string, CableRun[]>;
  /** The runs as the Typicals draw them, whoever pulls them: whether a station has a cable at all. */
  readonly drawn: ReadonlyMap<string, CableRun[]>;
  readonly handled: Set<string>;
  /** The name a Device's hours go under: its tag, with its Building when another Building has the same tag. */
  readonly tag: (device: Device) => string;
  /** The Verkada cameras' mount and CAT 6 run dollars so far, for the calculator's cabling minimum (C16). */
  vkCabling: number;
  /** Second leaves of strike pairs counted as door rows, for the head end's door count (blind test set 4 job 02). */
  strikeLeaves: number;
  /**
   * Replaced Devices whose taking out a calculator row already prices: a reader or keypad on "Reader, upgrade" (C4), a
   * controller on the takeover row (C23 EXISTING). Demolition leaves them out.
   */
  readonly removalPriced: Set<string>;
  /** Closets whose rack a cabling row already priced (fiber or copper), so it is counted once. */
  readonly racked: Set<string>;
};

/** What the copper rows read (copper.ts). */
export type CopperCtx = Ctx;

/**
 * Tags restart in each Building (tag-buildings.ts), so "By Device" names a shared tag with its Building, the way
 * `device` commands take it ("Washington High School/IC-1-01"). Beaufort's two schools each have an IC-1-01.
 */
export function tagNamer(doc: PlotDocument): (device: Device) => string {
  const key = (name: string) => name.trim().toUpperCase();
  const counts = new Map<string, number>();
  for (const device of doc.devices) counts.set(key(device.name), (counts.get(key(device.name)) ?? 0) + 1);
  return (device) => {
    if ((counts.get(key(device.name)) ?? 0) < 2) return device.name;
    const building = tagBuildingOf(device, doc.sections);
    return building ? `${building}/${device.name}` : device.name;
  };
}

const runsOf = (ctx: Ctx, devices: readonly Device[]): CableRun[] => devices.flatMap((device) => ctx.runs.get(device.id) ?? []);
const categoryOf = (doc: PlotDocument, device: Device): string => findBlock(doc.stencil, device.blockId)?.categoryId ?? "";

/** A Door Schedule row that is a wireless lock gateway (M4 PIM400-485, M10 GWE, Verkada hubs), no lock on it. */
function isGatewayDoor(doc: PlotDocument, door: AccessDoor): boolean {
  return door.members.length > 0 && door.members.every((device) => isGatewaySpec(deviceTypical(doc, device)?.wiring));
}

/**
 * A wireless lock gateway is no door to EDC's calculator: East Rockaway's V2 counts its 15 GWEs on their own row
 * (C30, "Number of Wireless PIMS/ GWEs", 2.5 h, summed into both B37 and B38) and each one's shielded RS-485 run on C33
 * (2 h). Plot counted 8 PIMs as 8 more doors, each with door, monitor-only and wiring hours (blind test 3 job 02, gap 1).
 */
function gatewayLabor(ctx: Ctx, door: AccessDoor): void {
  const { t } = ctx;
  door.members.forEach((device) => ctx.handled.add(device.id));
  if (!door.members.some((device) => isWork(device))) return;
  const tag = ctx.tag(door.lead);
  t.add("ac.gateway", 1, tag);
  t.add("ac.gateway.wiring", 1, tag);
  // One shielded run a hub, as the calculator counts them (C33): a hub's 12 VDC pair on a cable of its own (M18's E2) is
  // no second run (New Hanover calculators, blind test set 4 job 01: 4 runs for 4 hubs).
  t.add("ac.wire.shielded", new Set(runsOf(ctx, door.members).filter((run) => !run.existing && !run.byOthers).map((run) => run.deviceId)).size, tag);
  // Its own 12 VDC supply beside it (Lock Power "at door"), as the BOM buys it (set-schedules/bom.ts).
  if (door.members.some((device) => isWork(device) && lockPowerValue(deviceField(device, "lockPower")) === "At door")) t.add("ac.gateway.supply", 1, tag);
}

/** What a Device's own Typical draws for a door: a new lock, a contact, a reader or intercom. */
function drawsFor(doc: PlotDocument, device: Device): { lock: boolean; contact: boolean; reader: boolean } {
  const typical = deviceTypical(doc, device);
  const parts = typical?.wiring ? partsWithRowWords(typical) : [];
  return {
    lock: parts.some((part) => LOCK_KINDS.has(part.kind) && !part.existing),
    contact: parts.some((part) => part.kind === "doorContact"),
    reader: parts.some((part) => part.kind === "cardReader" || part.kind === "intercom"),
  };
}

/**
 * A Door Schedule row joins a contact Block to the nearest reader door. A lock-only door on the contact Block (library
 * A46: a strike, its REX and a contact on one Typical) beside a reader door whose own Typical draws its own lock or
 * contact is a second door, not that door's contact: St. Joseph HS's D-1-05 was priced as part of the reader door
 * next to it (blind test set 7 job 04, bug 3). Each such Device is its own door here.
 */
function splitLockDoors(doc: PlotDocument, door: AccessDoor): AccessDoor[] {
  if (door.exit || door.own || door.members.length < 2) return [door];
  const alone = door.members.filter((device) => {
    const draws = drawsFor(doc, device);
    return draws.lock && draws.contact && !draws.reader;
  });
  const rest = door.members.filter((device) => !alone.includes(device));
  if (alone.length === 0 || rest.length === 0) return [door];
  if (!rest.some((device) => { const draws = drawsFor(doc, device); return draws.lock || draws.contact; })) return [door];
  const lead = rest.includes(door.lead) ? door.lead : (rest.find((device) => doorRoleOf(doc.stencil, device) === "reader") ?? rest[0]!);
  return [
    { ...door, lead, members: [lead, ...rest.filter((device) => device !== lead)] },
    ...alone.map((device): AccessDoor => ({ lead: device, members: [device], reader: "", contact: device.name, rex: "", door: deviceField(device, "door").trim() || device.name })),
  ];
}

/** One door's hours, row by row as the access calculator sums a door type (LaborCalc rows 3 to 10). */
function doorLabor(ctx: Ctx, door: AccessDoor, unmeasured: string[], othersLocks: string[]): "reader" | "monitor" | null {
  const { doc, t } = ctx;
  const lead = door.lead;
  if (!door.members.some((device) => isWork(device))) return null;
  door.members.forEach((device) => ctx.handled.add(device.id));
  const tag = ctx.tag(lead);
  // A kept operator is no kept door: the door's own work is still new (KAL-612 fixes 166, job 02's kept operators).
  const kept = new Set(door.members.flatMap((device) => [...keptParts(device)].filter((part) => part !== "operator")));
  const intercom = door.own === true || door.members.some((device) => categoryOf(doc, device) === "intercoms");
  // An intercom whose Door field names this reader door is the same opening: one reader, its type INTERCOM (EDC's
  // Norwood calculator, Door Type 1: Reader Status NEW 1.25 h, Reader Type INTERCOM 2 h). It counted as a second reader.
  const names = new Set([door.door, lead.name, deviceField(lead, "door")].map((word) => word.trim().toLowerCase()).filter(Boolean));
  const joined = intercom ? [] : doc.devices.filter((device) => !door.members.includes(device) && !ctx.handled.has(device.id) && isWork(device) && categoryOf(doc, device) === "intercoms" && names.has(deviceField(device, "door").trim().toLowerCase()));
  joined.forEach((device) => ctx.handled.add(device.id));
  // A reader door whose own Typical draws a new intercom door station (A49: a card reader and a 2N IP Verso on one
  // door) is the same opening too: Norwood's Door Type 1 prices the reader NEW with Reader Type INTERCOM (2 h), not a
  // plain reader (0.25 h). Galaxy L345's CR-3-02 and CR-3-24 took the plain reader row (blind test set 6 job 03 bug 2).
  const stationDrawn = !intercom && door.members.some((device) => (deviceTypical(doc, device)?.wiring?.parts ?? []).some((part) => part.kind === "intercom" && !part.existing && !part.byOthers));
  // An intercom door is the intercom tool's: the same rows as the access calculator (labor-rates.md).
  t.scope = intercom ? "intercom" : null;
  // A door whose Typicals all draw no new reader is monitor only, whatever its Block: A40's existing intercom runs the
  // door and only the contact is new (Ringwood, blind test 2 round 4 job 07 bug 3: charged a reader upgrade).
  const drawn = door.members.map((device) => deviceTypical(doc, device)?.wiring).filter((wiring) => !!wiring);
  const noNewReader = !intercom && drawn.length > 0 && drawn.every((wiring) => !wiring!.parts.some((part) => (part.kind === "cardReader" || part.kind === "intercom") && !part.existing));
  const hasReader = intercom || (!noNewReader && (door.reader.trim() !== "" || door.members.some((device) => doorRoleOf(doc.stencil, device) === "reader")));
  const status = statusOf(lead);
  // An elevator reader is no door to V2.1.3 (J2 leaves it out): its field work (M26) and set-up (M27) are its own rows.
  if (!intercom && elevatorReader(doc, door)) {
    t.add("ac.elevator.field", 1, tag);
    // An owner-furnished cab reader is the owner's to set up and test (job 02's spec, as accessHead's set-up).
    if (!door.members.filter((device) => isWork(device)).every((device) => isOwnerFurnished(device))) t.add("ac.elevator.setup", 1, tag);
    return null;
  }
  const readerRate = kept.has("reader") ? "ac.reader.keep" : status === "replace" ? "ac.reader.upgrade" : "ac.reader.new";
  if (readerRate === "ac.reader.upgrade") for (const device of door.members) if (isReplacement(device)) ctx.removalPriced.add(device.id);
  if (door.exit) {
    // A door's second (exit) reader: the reader rows alone; the door's own row has the rest.
    t.add(readerRate, 1, tag);
    t.add("ac.type.reader", 1, tag);
    return null;
  }
  const typicals = door.members.map((device) => deviceTypical(doc, device)).filter((typical): typical is Typical => Boolean(typical));
  const doorRuns = runsOf(ctx, door.members);
  // Kept wiring reads the runs as drawn: a door whose cable another trade pulls is still a new door install.
  const drawnRuns = door.members.flatMap((device) => ctx.drawn.get(device.id) ?? []);
  const allKept = drawnRuns.length > 0 && newRunCount(drawnRuns) === 0;
  // A wireless lock (AD-400, LE, NDE) carries its own reader: EDC's V2 sets the reader rows to N/A, the door to INTERIOR,
  // and counts it a door on the head end (J2) and on C32, 0.33 h (East Rockaway, 46 doors: B2, B4, B6, B32).
  const wireless = !intercom && typicals.some((typical) => (typical.wiring ? partsWithRowWords(typical) : []).some((part) => LOCK_KINDS.has(part.kind) && !part.existing && lockRateOf(part) === "ac.lock.wireless"));
  // A C2 door draws its PIM with the lock: the PIM is a gateway (C30) and its run a shielded run (C33), not door wiring.
  const ownPim = wireless && door.members.some((device) => hasGateway(deviceTypical(doc, device)?.wiring));
  if (status === "new" && kept.size === 0 && !allKept) t.add("ac.door.new", 1, tag);
  if (wireless) t.add("ac.wireless.door", 1, tag);
  if (hasReader) {
    t.add(readerRate, 1, tag);
    t.add(intercom || joined.length > 0 || stationDrawn ? "ac.type.intercom" : "ac.type.reader", 1, tag);
    // A turnstile lane reads both ways: T1 draws an entry and an exit reader on one Device (550 Madison SEC-T04). Each
    // reader past the first takes the reader rows alone, as a door's own exit reader does above; the lane stays one
    // door. No EDC calculator has a turnstile row (owner's call, rule-evidence-audit.md fixes 93).
    const more = laneReaders(doc, door) - 1;
    if (more > 0) {
      t.add(readerRate, more, tag);
      t.add("ac.type.reader", more, tag);
    }
  }
  const words = door.members.map((device) => `${deviceField(device, "location")} ${deviceField(device, "door")} ${device.description}`).join(" ") + typicals.map((typical) => ` ${typical.title} ${typical.subtitle}`).join("");
  // Which side the door is on reads its own words too: its name on the Door Schedule and its Hardware ("exterior door,
  // existing exit device"), not its Location alone (Avon ES, blind test set 5 job 04 round 2, gap 4). They feed the side
  // only, never the marked exit test, so an exit device in the Hardware words keeps its door's side (EDC's Avon calculator
  // prices its two exit device doors EXTERIOR). An entrance's inner vestibule door stays inside (fixes 62).
  // Hardware words count only for "exterior" or "outdoor": "entrance" there is a lockset's function and "outside trim" an
  // exit device's lever, on inside doors as often as not.
  const hardware = door.members.map((device) => deviceField(device, "hardware")).join(" ");
  const place = door.members.map((device) => [deviceField(device, "location"), deviceField(device, "door"), device.description].join("; ")).join("; ");
  // A Typical that says its side decides it (A64 and A65 hang the A1210 "inside the building, directly above the door it
  // controls", Worcester NCC spec p.6); the Device's words decide only when it does not. NCC's A64 doors read interior
  // from Locations such as "Corridor West End Exit" (blind test set 11 job 01, round 3).
  const typicalSide = typicals.map((typical) => (typical.wiring?.context.kind === "door" ? typical.wiring.context.exterior : undefined)).find((side) => side !== undefined);
  const outside = typicalSide ?? (outsideDoor(`${words} ${door.door}`) || outsidePlace(`${place}; ${door.door}`) || HARDWARE_OUTSIDE.test(hardware) || typicals.some((typical) => typicalIsOutdoor(typical)));
  const doorLocks = typicals.flatMap((typical) => (typical.wiring ? partsWithRowWords(typical) : [])).filter((part) => LOCK_KINDS.has(part.kind) && !part.existing);
  // V2.1.3's MARKED EXIT DOOR (0.75 h): EDC's OWNCS doors with electrified exit devices are all marked exits.
  const marked = doorLocks.some((part) => part.kind === "exitDevice" || /exit device|panic|crash bar/i.test(part.label)) || MARKED_EXIT.test(words);
  // A wireless lock door is INTERIOR whatever side it is on: the lock's own body is the work, with no cable at the
  // door. New Hanover's calculators (blind test set 4 job 01, Door Type 2, D6) price Murrayville's eleven AD400s
  // INTERIOR, the SOW's "exterior door" ones among them; East Rockaway's V2 (46) and OneKey's V1.4 (column C) agree.
  // A door with a lock EDC's board runs and no reader (library A46: a strike, its REX and a contact; or an old door kept
  // whole and tied to the new board, `--keep all`) is a locked door, not a sensor: EDC's calculator gives it its side
  // and counts it a door (South River's Door Type 3 takeover doors: EXISTING, EXTERIOR, lock N/A, REUSE WIRING).
  // MONITOR ONLY is the "sensor-only / ajar" point (V2.1.3 Labor Database J22). St. Joseph ES's kept doors and St.
  // Joseph HS's AC2 doors took 0.25 h as monitor only (blind test set 7 jobs 03 and 04).
  const locked = !hasReader && !wireless && (doorLocks.length > 0 || kept.has("lock"));
  t.add(!hasReader && !wireless && !locked ? "ac.side.monitor" : wireless ? "ac.side.interior" : marked ? "ac.side.marked" : outside ? "ac.side.exterior" : "ac.side.interior", 1, tag);
  let secondLeaves = 0;
  if (!kept.has("lock")) {
    // A door operator or sequencer is no lock: it is listed on its own under No rate (operatorHoles).
    const locks = typicals.flatMap((typical) => (typical.wiring ? partsWithRowWords(typical) : [])).filter((part) => LOCK_KINDS.has(part.kind) && !part.existing && !OPERATOR_PART.test(`${part.label} ${part.productId}`));
    // A lock typed on the door (`--lockModel`) is the one EDC buys and hangs, even where the Typical draws its lock
    // by others (A39's strike); the BOM buys it the same way (bom.ts byLockModel).
    const typed = door.members.map((device) => deviceField(device, "lockModel").trim()).find(Boolean) ?? "";
    const typedOthers = /\b(by others|owner|locksmith)\b/i.test(typed);
    const typedKept = /\b(existing|reused?|re-used|reusing)\b/i.test(typed);
    const bought = typed && !typedOthers && !typedKept && locks.length > 0 ? { ...locks[0]!, label: `${typed} ${locks[0]!.label}`, byOthers: false } : undefined;
    const lock = typedKept ? undefined : typedOthers ? undefined : (bought ?? locks.find((part) => !part.byOthers));
    if (!lock && !typedKept && locks.length > 0 && !othersLocks.includes(tag)) othersLocks.push(tag);
    if (lock) {
      const rate = lockRateOf(lock);
      if (rate) t.add(rate, 1, tag);
      else t.miss("Access Control", lock.label || lock.kind, tag, "No EDC calculator gives hours for this lock.");
      // A pair's second leaf: V2.1.3 adds an electrified exit device's hours for each one (J14, M25). A door with
      // `--leaves 2` buys an exit device row marked one per leaf twice, as the BOM does (OWNCS 100, blind test 2 job 09 L1).
      if (rate === "ac.lock.exit") t.add("ac.leaf.pair", Math.max(0, exitLeaves(doc, door, locks) - 1), tag);
      // A pair with a strike on each leaf: EDC's calculator counts each second leaf as a door row of its own, a new
      // install, the door's side, a rim strike and new wiring at the door's distance (Norwood, Labor Calculator Door
      // Type 3: 3 doors x (1 + 0.5 + 2) h door and (2 + 0.5) h wiring; 6 doors in set-up and project management).
      const extra = (rate === "ac.lock.rim" || rate === "ac.lock.recessed") && !bought ? Math.max(0, strikeLeaves(doc, door, locks) - 1) : 0;
      if (extra > 0) {
        if (status === "new" && kept.size === 0 && !allKept) t.add("ac.door.new", extra, tag);
        t.add(marked ? "ac.side.marked" : outside ? "ac.side.exterior" : "ac.side.interior", extra, tag);
        t.add(rate!, extra, tag);
        secondLeaves = extra;
        ctx.strikeLeaves += extra;
      }
    }
  }
  if (ownPim) {
    t.add("ac.gateway", 1, tag);
    t.add("ac.gateway.wiring", 1, tag);
    t.add("ac.wire.shielded", newRunCount(doorRuns), tag);
  } else if (newRunCount(doorRuns) > 0) {
    t.add("ac.wire.new", 1 + secondLeaves, tag);
    const feet = doorRuns.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
    if (feet.length === 0) unmeasured.push(tag);
    else {
      const rate = distanceRate(Math.max(...feet));
      if (rate) t.add(rate, 1 + secondLeaves, tag);
    }
  }
  // The intercom's own CAT 6A run (V2.1.3 C34), as the master station's is: EDC counts both of OWNCS's Aiphone runs
  // (blind test 2 job 09 L3). Verkada's TD intercoms run on their own calculator's rows and keep them.
  const verkadaIntercom = typicals.some((typical) => typical.parts.some((row) => /verkada/i.test(row.maker) || /\bTD[56]\d/i.test(row.partNumber)));
  // A door station drawn on a reader door's Typical brings its own data run the same way (the reader's L is no data run).
  if ((intercom || stationDrawn) && !verkadaIntercom) intercomRuns(t, doc, doorRuns, tag);
  return hasReader || wireless || locked ? "reader" : "monitor";
}

// MP15xx is Mercury's current host (EDC's OWNCS MC-MP1502); MR16IN/OUT are I/O boards, their own V2.1.3 row (C31).
// LenelS2 sells the same Mercury boards under its own numbers (Altronix's Trove Mercury/LenelS2 guide p8; catalog.ts
// LENEL_*): the LNL-X controllers are hosts, the LNL-1320 (MR52) and LNL-1300 sub boards, the LNL-1100 (MR16IN) and
// LNL-1200 (MR16OUT) I/O boards. Blind test set 6 jobs 02 and 03 listed 29 and 71 of them under No rate.
/** An AXIS A1210 one-door controller, or the Sy-A1210G sold "Powered by Genetec" (fix 174). */
const AXIS_A1210 = /\bA1210/i;
const MERCURY_HEAD = /\b[LEM]P-?15\d\d\b|\bLNL-?X\d{4}\b/i;
const MERCURY_IO = /\bMR-?16\s*(IN|OUT)|\bLNL-?1[12]00\b/i;
const MERCURY_SUB = /\bMR-?(5\d|16|62)|\bLNL-?13[02]0\b/i;
const LENEL_BOARD = /\bLNL-?(X\d{4}|1[123]\d0)\b/i;
/**
 * AMAG Symmetry M2150 (catalog.ts AMAG_*): a database controller (2DBC, 4DBC, 8DBC, or the DBU with no doors) runs the
 * panel, door controllers (4DC, 8DC) hang off it on RS-485, the AC24/4 is an input board on the same bus, and the AC8/4
 * and OC4/8 plug onto a controller. No EDC calculator prices AMAG; its boards take the Trove rows by the doors each
 * enclosure runs (owner's call, rule-evidence-audit.md fixes 93).
 */
const AMAG_BOARD = /\bM2150-?/i;
const AMAG_HEAD = /\bM2150-?(\d?DBC|DBU)\b/i;
const AMAG_SUB = /\bM2150-?\dDC\b/i;
const AMAG_IO = /\bM2150-?AC24\/4/i;
const AMAG_MODULE = /\bM2150-?(AC8\/4|OC4\/8)/i;
// The M2150-ELEV elevator controller, now its own box on the panel list (fixes 104), takes its hours in elevatorControllers().
const AMAG_ELEV = /\bM2150-?ELEV\b/i;
/**
 * The OC4/8 output module is the board an elevator's floor relays land on: V2.1.3's I/O board row (C31, 2 h) is where
 * EDC priced OWNCS's elevator MR16OUT (B31 = 1). 550 Madison added one by hand for each G1 cab and it took no hours
 * (blind test set 6 job 04 bug 5). The AC8/4 Plot plugs on for door contacts stays inside the controller's hours.
 */
const AMAG_OUTPUT = /\bM2150-?OC4\/8/i;
/**
 * Software House iSTAR (catalog.ts ISTAR_*): the GCM runs the kit and has no reader port, each ACM runs eight readers,
 * and the I/8 input and R/8 relay modules hang on its RS-485 in a termination box. No EDC calculator prices iSTAR, so
 * its boards take the Trove rows by the doors each kit runs and the I/O board row for each module, as AMAG's do (owner's
 * call, rule-evidence-audit.md fixes 93 and 116). Blind test set 7 job 02 listed 8 GCMs and 12 ACMs under No rate.
 */
const ISTAR_HEAD = /^GCM$/i;
const ISTAR_SUB = /\bUSTAR-ACM(-SE)?\b|\bGSTAR-ACM(-SE)?\b/i;
const ISTAR_IO = /^[IR]\/8$/i;
const ISTAR_BOARD = (part: string): boolean => ISTAR_HEAD.test(part) || ISTAR_SUB.test(part) || ISTAR_IO.test(part);
/**
 * HID VertX (catalog.ts VERTX_*): the V1000 networked controller has no reader port, each V100 runs two readers on its
 * RS-485. No EDC calculator prices VertX, so its boards take the Trove rows by the doors each enclosure runs and its
 * set-up the calculator's i-Pro (non-Verkada) rows, as AMAG's and iSTAR's do. A job of V100s alone ties them into the
 * owner's V1000, the calculator's AC System Type EXISTING. Fox Lane (blind test set 8 job 01) listed 4 V100s under No
 * rate. Owner's call, rule-evidence-audit.md ("Owner's calls (fixes 134)").
 */
const VERTX_HEAD = /\bV-?1000\b/i;
const VERTX_SUB = /\bV-?100\b/i;
const VERTX_BOARD = (part: string): boolean => VERTX_HEAD.test(part) || VERTX_SUB.test(part);
const VERTX_FAMILY = "HID VertX";
const isHead = (part: string): boolean => MERCURY_HEAD.test(part) || AMAG_HEAD.test(part) || ISTAR_HEAD.test(part) || VERTX_HEAD.test(part);
const isSub = (part: string): boolean => (MERCURY_SUB.test(part) && !MERCURY_IO.test(part)) || AMAG_SUB.test(part) || ISTAR_SUB.test(part) || VERTX_SUB.test(part);

/**
 * Doors one board runs, for the Trove rows ("2 Door", "4 Door", "8 Door", "16 Door Trove", V2.1.3 B26 to B29): an
 * LP1502 or LNL-X4420 two, an LP1501 one, the LNL-X3300 none (it has no reader port), an MR52 or LNL-1320 two, an
 * LNL-1300 one; an AMAG board its own count (8DBC eight).
 */
function boardDoors(part: string): number {
  const amag = /\bM2150-?(\d)D(B?C)\b/i.exec(part);
  if (amag) return Number(amag[1]);
  if (/\bLNL-?X3300\b|\bM2150-?DBU\b/i.test(part) || ISTAR_HEAD.test(part) || VERTX_HEAD.test(part)) return 0;
  if (ISTAR_SUB.test(part)) return 8;
  if (/\b[LEM]P-?1501\b|\bMR-?5[01]\b|\bLNL-?1300\b/i.test(part)) return 1;
  return isHead(part) || isSub(part) ? 2 : 0;
}

/** Each enclosure's Trove rows: its doors over 16-door Troves, the last at the row its doors fill. */
function troves(t: Tally, mine: readonly GearItem[]): void {
  const byBox = new Map<string, GearItem[]>();
  for (const item of mine) {
    if (!isHead(item.partNumber) && !isSub(item.partNumber)) continue;
    const key = item.panelTag ?? "";
    byBox.set(key, [...(byBox.get(key) ?? []), item]);
  }
  for (const boards of byBox.values()) {
    const doors = boards.reduce((sum, item) => sum + boardDoors(item.partNumber), 0);
    const tag = (boards.find((item) => isHead(item.partNumber)) ?? boards[0]!).tag;
    const count = Math.max(1, Math.ceil(doors / 16));
    if (count > 1) t.add("ac.board.mercury7", count - 1, tag);
    t.add(troveRate(doors - 16 * (count - 1)), 1, tag);
  }
}

/** The Trove row for an enclosure running `doors` doors (16 at most). */
const troveRate = (doors: number): string => (doors <= 2 ? "ac.board.mercury0" : doors <= 4 ? "ac.board.mercury1" : doors <= 8 ? "ac.board.mercury3" : "ac.board.mercury7");

/** The access head end: closets, controllers, their CAT 6 runs, training, set-up and project management (LaborCalc rows 22 to 47). */
/** A part that names an intercom master or desk station: "Master Station" on K2, the 2N Indoor Touch, an IX-MV7-W. */
const MASTER_PART = /\b(master|desk)\s+station\b/i;

/**
 * An intercom master station by what it is, whatever its Block's Category: a desk station Block, a PoE master station
 * Model (Aiphone IX-MV7-W), or a Typical that draws a new master station and no door (no lock, contact or reader). Plot's
 * own `block find` hint puts the 2N Indoor Touch on a Block of Category Other with K2 (Galaxy L345, blind test set 6 job
 * 03 bug 1: listed under No rate though its door stations were priced). V2.1.3 prices the station's mount (M28) and its
 * set-up and test (M29), and its CAT 6A run on C34 (OWNCS's IX-MV7-W, blind test 2 job 09).
 */
function isStation(doc: PlotDocument, device: Device): boolean {
  const category = categoryOf(doc, device);
  if (category === "desk-stations") return true;
  if (category === "cameras") return false;
  const typical = deviceTypical(doc, device);
  const parts = typical?.wiring ? partsWithRowWords(typical) : [];
  // A master station on a Block of Category Intercoms (Fox Lane's "2N Master" on K2, blind test set 9 job 01) is a master
  // by its Typical: a master station part and no door station, reader or door part. It was priced as a door station.
  if (category === "intercoms" && parts.some((part) => part.kind === "intercom" && !part.existing)) return false;
  if (category !== "intercoms" && poeMasterStation(deviceField(device, "model"))) return true;
  if (parts.some((part) => DOOR_PART_KINDS.has(part.kind) || part.kind === "cardReader" || part.kind === "turnstile")) return false;
  return parts.some((part) => !part.existing && !part.byOthers && MASTER_PART.test(`${part.label} ${part.productId}`));
}

/** Intercoms the job works on that are their own door's controller: a door Typical that draws a new intercom and homes no run to a panel. */
function ownIntercoms(ctx: Ctx): Device[] {
  return ctx.doc.devices.filter((device) => {
    if (!isWork(device) || categoryOf(ctx.doc, device) !== "intercoms") return false;
    const wiring = deviceTypical(ctx.doc, device)?.wiring;
    if (!wiring || !wiring.parts.some((part) => part.kind === "intercom" && !part.existing && !part.byOthers)) return false;
    return !wiring.cables.some((cable) => /access control panel|controller|\bacp\b/i.test(cable.home ?? ""));
  });
}

/**
 * AMAG's M2150-ELEV elevator controller (panel-layout/index.ts buys one for up to four G1 cabs in a closet) holds the
 * floor relays, one relay board a cab. EDC's only elevator head-end line is V2.1.3's I/O board row: OWNCS priced its one
 * elevator's MR16OUT relay board there (C31, B31 = 1, 2 h), the cab reader itself on M26 and M27. So each cab the
 * controller serves takes one I/O board row, the hours 550 Madison's hand-added OC4/8 boards took before the controller
 * replaced them; Schneider hangs about one relay board a cab there too (ACP-ELEV-05-01 "Relay Boards 1 & 2",
 * ACP-ELEV-38-01 and its -EXT, for 3 cabs). The controller took no hours (blind test set 6 job 04 bug 2).
 */
function elevatorControllers(ctx: Ctx, builds: ReturnType<typeof panelJob>["builds"]): void {
  const roomOf = (build: (typeof builds)[number]) => build.panel.room.trim().toLowerCase() || build.panel.device.id;
  const cabsOf = (build: (typeof builds)[number]) => build.landings.filter((landing) => landing.door.wiring?.parts.some((part) => part.id === "EIP")).length;
  let priced = 0;
  for (const build of builds) {
    const units = build.elevators?.length ?? 0;
    if (units === 0 || !isWork(build.panel.device)) continue;
    const cabs = builds.filter((one) => one.family === build.family && roomOf(one) === roomOf(build)).reduce((sum, one) => sum + cabsOf(one), 0);
    const boards = Math.max(units, cabs);
    ctx.t.add("ac.board.io", boards, build.panel.tag);
    priced += boards;
  }
  if (priced > 0) ctx.t.notes.push(`The elevator controller's floor relays take the I/O board row, one relay board a cab, as EDC's calculator prices an elevator's relay board: ${priced} board${priced === 1 ? "" : "s"}.`);
}

function accessHead(ctx: Ctx, doors: number, monitors: number, doorWords: string, intercomClosets: ReadonlySet<string>, owned: { readonly reader: number; readonly monitor: number }): void {
  const { doc, t } = ctx;
  const byId = new Map(doc.devices.map((device) => [device.id, device]));
  // A Mercury panel hangs as one enclosure ("unified"); its boards (MP1502 host, MR52 subs, MR16 I/O) are inside it.
  // Count them as the panel list shows them, so the calculator's controller rows see them (blind test 2 job 09).
  const panels = panelJob(doc as unknown as PanelHost).builds;
  // A spare ACP with no doors hangs no kit (panel-layout/build.ts spareKit): nothing to install, no hours to ask for.
  for (const build of panels) if (build.spare) ctx.handled.add(build.panel.device.id);
  const builds = new Map(panels.map((build) => [build.panel.tag, build]));
  const inside = (item: GearItem): GearItem[] => {
    const build = item.kind === "unified" && item.panelTag ? builds.get(item.panelTag) : undefined;
    if (!build || build.boards.length === 0) return [];
    return build.boards.map((board, at) => ({ ...item, key: `${item.key}#${at}`, kind: "controller" as const, partNumber: board.product.model, description: board.product.model }));
  };
  const closets = closetItems(doc).map(({ closet, closetId, items }) => ({ closet, closetId, boards: items.flatMap((item) => (item.kind === "controller" ? [item] : inside(item))) })).filter((row) => row.boards.length > 0);
  // A closet an intercom door homes to is an AC closet too, with no controller in it: Beaufort's calculators count
  // one closet a school (C25 = 1) with no Trove at all.
  const closetCount = new Set([...closets.map((row) => row.closetId), ...intercomClosets]).size;
  for (const { boards } of closets) boards.forEach((item) => item.deviceId && ctx.handled.add(item.deviceId));
  const work = (item: GearItem): boolean => (!item.byOthers || item.ownerFurnished === true) && (!item.deviceId || (byId.has(item.deviceId) ? isWork(byId.get(item.deviceId)!) : true));
  const newBoards = closets.flatMap(({ closetId, boards }) => boards.filter(work).map((item) => ({ closet: closetId, item })));
  // A Verkada controller at its door (`panel at-door`) hangs in no closet, but it is the calculator's controller all
  // the same: C26, 1 h an AC12, and C34 for a new CAT 6 to it (Ringwood, blind test 2 round 4 job 07 bug 3: no hours).
  // An AXIS A1210 over its door is the same one-door controller on its own CAT6 (blind test set 11 job 01): the same line.
  const atDoor = doc.devices.filter((device) => isPanelDevice(doc.stencil, device) && panelAtDoor(device) && isWork(device) && !ctx.handled.has(device.id) && (/\bAC(12|42|43|62)\b/i.test(deviceField(device, "model")) || AXIS_A1210.test(deviceField(device, "model"))));
  // An A1210 runs on Axis's or Genetec's software, never Verkada's: its set-up takes the rows of every other system (B1).
  const axisDoors = [...atDoor.filter((device) => AXIS_A1210.test(deviceField(device, "model"))).map((device) => deviceField(device, "model")), ...newBoards.filter(({ item }) => AXIS_A1210.test(item.partNumber)).map(({ item }) => item.partNumber)];
  const anyNew = newBoards.length + atDoor.length > 0;
  if (doors + monitors === 0 && !anyNew) return;
  const head = (rate: string, qty: number) => t.add(rate, qty);
  const boardDevices = [...new Set([...newBoards.flatMap(({ item }) => (item.deviceId && byId.has(item.deviceId) ? [byId.get(item.deviceId)!] : [])), ...atDoor])];
  // New controllers that replace an old system's (a Replace ACP) take the calculator's "AC System Type: EXISTING", the
  // takeover of a system already there: both New Hanover calculators (blind test set 4 job 01) put EXISTING on C23 for a
  // new AC12 replacing LenelS2 (Bradley Creek 4 doors, 1 h; Murrayville 12 doors, 3 h). It is the line that prices the
  // old system's removal; the calculator has no other.
  const takeover = anyNew && boardDevices.some((device) => isReplacement(device));
  // V100s with no V1000 on the job join the owner's VertX system: EXISTING, as Beaufort's add-on to Verkada is.
  const tieIn = newBoards.length > 0 && newBoards.every(({ item }) => VERTX_SUB.test(item.partNumber));
  head(anyNew && !takeover && !tieIn ? "ac.system.new" : "ac.system.existing", doors);
  // The takeover row takes every old controller out, each Replace ACP on the job (not only those with a new board).
  if (takeover) for (const device of doc.devices) if (isReplacement(device) && isPanelDevice(doc.stencil, device)) ctx.removalPriced.add(device.id);
  if (takeover) t.notes.push("The new controllers replace an old system, so the head end is priced as a takeover (the calculator's AC System Type: Existing). That line covers taking the old system out.");
  head("ac.closet", closetCount);
  // The supplies of Verkada's hubs past the first, as the BOM buys them (set-schedules/bom.ts hubSupplyPlan). A closet's
  // AL600ULACMCB rides on that closet's row, as East Rockaway's V2 prices its four AL600 gateway supplies in C25 and
  // South River ES's in its 4 closets; one in a closet with no controller takes that row's 1.75 h (ac.gateway.supply).
  // An AL175ULX hung by a hub takes none: no EDC job prices one. New Hanover's calculators (blind test set 4 job 01) buy
  // Murrayville's 3 hub supplies and price none, with the hub's own 2.5 h and the closet row; South River ES has no
  // supply by a hub (KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-73; it took 1.75 h each).
  const counted = new Set([...closets.map((row) => row.closetId), ...intercomClosets]);
  const plan = hubSupplyPlan(doc as unknown as SetScheduleHost, doc.devices.filter((device) => lockPowerValue(deviceField(device, "lockPower")) !== "At door"));
  for (const closet of plan.closets) if (!counted.has(closet.key)) t.add("ac.gateway.supply", closet.qty, ctx.tag(closet.hubs[0]!));
  for (const { closetId } of closets) {
    const mine = newBoards.filter((row) => row.closet === closetId).map((row) => row.item);
    const heads = mine.filter((item) => MERCURY_HEAD.test(item.partNumber));
    const subs = mine.filter((item) => MERCURY_SUB.test(item.partNumber) && !MERCURY_IO.test(item.partNumber)).length;
    // A closet of sub boards with no host is its own enclosure to the calculator, at the Trove its doors fill: rows B26 to
    // B29 read "2 Door", "4 Door", "8 Door" and "16 Door Trove", and an MR52 runs two doors (OWNCS V2.1.3: B27 for
    // MDF's MP1502 with one MR52, B28 for IDF 312's three MR52, six doors). One MR52 alone is the 2-door Trove, B26:
    // it was billed as a 1502 with a sub, 1.5 h too much (blind test 2 round 5, job 09 bug L4).
    const each = heads.length ? Math.ceil(subs / heads.length) : subs;
    const subDoors = 2 * subs;
    const tier = heads.length
      ? each === 0 ? "ac.board.mercury0" : each === 1 ? "ac.board.mercury1" : each <= 3 ? "ac.board.mercury3" : each <= 7 ? "ac.board.mercury7" : null
      : subDoors <= 2 ? "ac.board.mercury0" : subDoors <= 4 ? "ac.board.mercury1" : subDoors <= 8 ? "ac.board.mercury3" : subDoors <= 16 ? "ac.board.mercury7" : null;
    // A closet past the tiers holds more than one enclosure (eight reader boards fill one, catalog.ts
    // MERCURY_ENCLOSURE_BOARDS), and an AMAG closet has no tier of its own: each enclosure then takes the Trove row its
    // doors fill, the calculator's rows by doors, a second Trove past 16. Galaxy C2 and C1 (blind test set 6 job 02):
    // an LNL-X4420 with 7 LNL-1320s and two subpanels of 8 and 4 boards in C1E.TR; 550 Madison's LP1502 with 8 MR52s.
    if (mine.some((item) => AMAG_BOARD.test(item.partNumber) || ISTAR_BOARD(item.partNumber) || VERTX_BOARD(item.partNumber)) || (tier === null && (heads.length > 0 || subs > 0))) {
      troves(t, mine);
      for (const item of mine) {
        if (MERCURY_IO.test(item.partNumber) || AMAG_IO.test(item.partNumber) || AMAG_OUTPUT.test(item.partNumber) || ISTAR_IO.test(item.partNumber)) t.add("ac.board.io", 1, item.tag);
        else if (!isHead(item.partNumber) && !isSub(item.partNumber) && !AMAG_MODULE.test(item.partNumber) && !AMAG_ELEV.test(item.partNumber)) t.miss("Access Control", `Controller ${item.partNumber || item.description}`, item.tag, "No EDC calculator gives hours for this controller.");
      }
      continue;
    }
    const subAlone = heads.length === 0 ? mine.find((item) => MERCURY_SUB.test(item.partNumber) && !MERCURY_IO.test(item.partNumber)) : undefined;
    if (subAlone && tier) t.add(tier, 1, subAlone.tag);
    for (const item of mine) {
      const model = /\bAC(12|42|43|62)\b/i.exec(item.partNumber)?.[1];
      if (model) t.add(`ac.board.ac${model}`, 1, item.tag);
      else if (MERCURY_IO.test(item.partNumber)) t.add("ac.board.io", 1, item.tag);
      else if (heads.includes(item) && tier) t.add(tier, 1, item.tag);
      else if (AXIS_A1210.test(item.partNumber)) t.add("ac.board.axis", 1, item.tag);
      else if (!MERCURY_SUB.test(item.partNumber) && !AMAG_ELEV.test(item.partNumber)) t.miss("Access Control", `Controller ${item.partNumber || item.description}`, item.tag, "No EDC calculator gives hours for this controller.");
    }
  }
  // A closet of Mercury sub boards with no host of its own hangs off the host's closet on one shielded RS-485 trunk
  // (V2.1.3 C33: OWNCS's three MR52 in IDF 312, one run from MDF 106).
  const hosted = closets.filter(({ closetId }) => newBoards.some((row) => row.closet === closetId && MERCURY_HEAD.test(row.item.partNumber)));
  if (hosted.length > 0) {
    for (const { closetId, boards } of closets) {
      const mine = newBoards.filter((row) => row.closet === closetId).map((row) => row.item);
      if (!mine.some((item) => MERCURY_HEAD.test(item.partNumber)) && mine.some((item) => MERCURY_SUB.test(item.partNumber) && !MERCURY_IO.test(item.partNumber))) t.add("ac.wire.shielded", 1, boards[0]?.tag);
    }
  }
  for (const device of atDoor) {
    ctx.handled.add(device.id);
    // An A1210 takes its own row, the calculator's 2-door controller for a system that is not Verkada (rates.ts ac.board.axis).
    if (AXIS_A1210.test(deviceField(device, "model"))) t.add("ac.board.axis", 1, ctx.tag(device));
    else t.add(`ac.board.ac${/\bAC(12|42|43|62)\b/i.exec(deviceField(device, "model"))?.[1] ?? "12"}`, 1, ctx.tag(device));
  }
  // A controller that runs only wireless lock hubs (an AC12 in Schlage mode) takes no CAT 6 run hour: EDC's calculators
  // leave C34 empty for East Rockaway's five AC12s and 15 GWEs (blind test 3 job 02) and for New Hanover's AC12 at
  // each school (blind test set 4 job 01, both calculators). Wired door controllers keep theirs (Norwood's AC43,
  // OneKey's AC42s: C34 = 2).
  const hubOnly = new Set(panels.filter((build) => build.landings.length > 0 && build.landings.every((landing) => landing.door.gateway || hasGateway(landing.door.wiring))).map((build) => build.panel.device.id));
  const boardRun = (device: Device): number => (hubOnly.has(device.id) ? 0 : newRunCount(ctx.runs.get(device.id) ?? [], true));
  const boardRuns = boardDevices.reduce((sum, device) => sum + boardRun(device), 0);
  for (const device of boardDevices) t.add("ac.board.run", boardRun(device), ctx.tag(device));
  // An intercom that is its own door controller (A9, A45) is a controller on the job's network too: with a new
  // controller's CAT 6 run beside it, the calculator counts the intercom's (Norwood, Labor Calculator B34: "Cat6 Runs
  // for Controllers: 2", the AC43 and the TD53). Beaufort's intercom-only jobs, with no new controller, leave C34 empty,
  // and so does New Hanover, whose only new controllers run wireless lock hubs alone (both calculators, C34).
  if (boardRuns > 0) for (const device of ownIntercoms(ctx)) t.add("ac.board.run", newRunCount(ctx.runs.get(device.id) ?? [], true), ctx.tag(device));
  // One training half day a site ("Training Half Days (Required per Site)", calculator A35): New Hanover's two schools
  // each buy one (blind test set 4 job 01, both calculators C35). Buildings on one campus share it.
  const sites = sitesSeparate(doc as never) ? new Set(boardDevices.map((device) => deviceSite(doc as never, device).toUpperCase()).filter(Boolean)).size : 1;
  if (anyNew) head("ac.training", Math.max(1, sites));
  // AMAG's M2150-AC24/4 input board is no Verkada AC24.
  const verkada = atDoor.some((device) => !AXIS_A1210.test(deviceField(device, "model"))) || newBoards.some(({ item }) => /\bAC\d\d\b/i.test(item.partNumber) && !AMAG_BOARD.test(item.partNumber)) || (newBoards.length === 0 && axisDoors.length === 0 && /verkada/i.test(doorWords));
  const mercury = newBoards.some(({ item }) => isHead(item.partNumber) || VERTX_BOARD(item.partNumber));
  // New doors on the owner's existing Mercury panels (an LP1502, Lenel's LNL boards, Avigilon ACM on Mercury) still need
  // their set-up and project management: the calculator prices them per door on the same rows, as it does a Verkada add-on
  // (Beaufort, adding to Verkada, is EXISTING on C23 and keeps B45 and B46). Washington Irving (blind test set 8 job 02,
  // gap 9): 19 doors on two existing LP1502s priced no set-up and no project management.
  const ownersMercury = !verkada && !mercury && (doors + monitors > 0) && panelJob(doc as unknown as PanelHost).existing.some((one) => one.doors.length > 0 && (MERCURY_HEAD.test(deviceField(one.panel.device, "model")) || MERCURY_SUB.test(deviceField(one.panel.device, "model")) || /\b(mercury|lenel|avigilon)\b/i.test(deviceField(one.panel.device, "model")) || one.added.some((board) => MERCURY_SUB.test(board.model))));
  const brand = verkada ? "verkada" : mercury || ownersMercury || axisDoors.length > 0 ? "mercury" : null;
  if (ownersMercury) t.notes.push("The new doors land on the owner's existing Mercury panels, so their set-up and project management take the Mercury rows.");
  // The Mercury rows' words name the boards the job buys: Lenel, AMAG, or Mercury itself (kept as it reads on a Mercury job).
  const families = new Set(newBoards.filter(({ item }) => isHead(item.partNumber) || isSub(item.partNumber)).map(({ item }) => (AMAG_BOARD.test(item.partNumber) ? "AMAG" : LENEL_BOARD.test(item.partNumber) ? "Lenel" : ISTAR_BOARD(item.partNumber) ? ISTAR_FAMILY : VERTX_BOARD(item.partNumber) ? VERTX_FAMILY : "Mercury")));
  if (brand === "mercury" && families.size > 0 && !(families.size === 1 && families.has("Mercury"))) t.family = [...families].sort().join(" or ");
  // The set-up rows of an A1210 job name its software: Genetec for a Sy-A1210G "Powered by Genetec", else Axis (B1).
  if (brand === "mercury" && axisDoors.length > 0) {
    const setup = new Set([...families, ...(mercury || ownersMercury ? ["Mercury"] : []), ...axisDoors.map((model) => (/^Sy-/i.test(model.trim()) ? "Genetec" : "Axis"))]);
    t.setupFamily = [...setup].sort().join(" or ");
    t.notes.push("No calculator prices the AXIS A1210, so each one takes the 2-door controller row, and its set-up the rows of a system that is not Verkada.");
  }
  elevatorControllers(ctx, panels);
  if (newBoards.some(({ item }) => LENEL_BOARD.test(item.partNumber))) t.notes.push("Lenel LNL boards are Mercury boards under Lenel part numbers, so they take the Mercury rows.");
  if (newBoards.some(({ item }) => ISTAR_BOARD(item.partNumber))) t.notes.push("No calculator prices iSTAR, so each kit takes the Mercury row its readers fill, and its set-up the Mercury set-up.");
  if (newBoards.some(({ item }) => VERTX_BOARD(item.partNumber))) t.notes.push("No calculator prices HID VertX, so its boards take the Mercury rows by the doors each enclosure runs, and its set-up the Mercury set-up.");
  if (tieIn) t.notes.push("The V100 boards join the owner's VertX controller, so the head end is priced as an add-on to that system.");
  if (newBoards.some(({ item }) => AMAG_BOARD.test(item.partNumber))) t.notes.push("No calculator prices AMAG, so its boards take the Mercury rows by the doors each enclosure runs, and its set-up the Mercury set-up.");
  if (!brand) {
    t.notes.push("System set-up and project management have no rate: Plot finds no Verkada or Mercury controller to price them by.");
    return;
  }
  // Owner-furnished doors take install hours only: the owner sets them up (job 02's spec, 28 00 00 1.21: "Programming,
  // software, and materials necessary for initial configuration ... is by others"; blind test set 7 job 02).
  const setDoors = Math.max(0, doors - owned.reader);
  const setMonitors = Math.max(0, monitors - owned.monitor);
  head(`ac.setup.${brand}.door`, setDoors);
  head(`ac.setup.${brand}.sensor`, setMonitors);
  if (setDoors + setMonitors > 0) head(`ac.setup.${brand}.job`, 1);
  head(`ac.pm.${brand}`, doors);
  if (brand === "verkada") t.notes.push("System set-up and project management are in dollars, as EDC's calculator has them, with no hours.");
  else t.notes.push("System set-up and project management are EDC's calculator dollars as hours of the head-end tech, so they count in the hour total.");
  if (owned.reader + owned.monitor > 0) t.notes.push(`The owner furnishes ${owned.reader + owned.monitor} door${owned.reader + owned.monitor === 1 ? "" : "s"}. They take install hours only: their system set-up is the owner's.`);
}

type CameraSet = "ipro" | "vk" | "video";
/** Head-end boxes a closet holds beside the recorders, each at CORP PRICE's rack-and-mount row (rates.ts ipro.headend). */
const HEAD_END_BOXES: ReadonlySet<string> = new Set(["kvm", "console", "workstation"]);
type CameraMount = "indoor" | "outdoor" | "pendant" | "pole";

/** The mounts a camera Typical's views draw ("pendant", "wallArm", "corner"); none when it draws no views. */
function viewMounts(doc: PlotDocument, device: Device): string[] {
  const context = deviceTypical(doc, device)?.wiring?.context;
  const views: readonly { readonly mount?: string }[] = context && "views" in context ? ((context.views ?? []) as readonly { readonly mount?: string }[]) : [];
  return views.flatMap((view) => (view.mount ? [view.mount] : []));
}

/** A camera on a pole: a pole Typical (its views mount on a pole) or a Location that names one. */
function onPole(doc: PlotDocument, device: Device): boolean {
  return viewMounts(doc, device).includes("pole") || /\bpole\b/i.test(deviceField(device, "location"));
}

/** A camera hung on a pipe: a pendant mount or cap, a drop pipe, a light grid. */
const PENDANT = /\bpendant\b|\bpipe mount\b|\bdrop pipe\b|\blight grid\b/i;
/** A parking structure: its decks are open to the weather (blind test set 6 job 01, Battery Parking Garage). */
const PARKING = /\b(garage|parking (deck|structure|ramp|levels?))\b/i;
/** A room with walls inside a parking structure: its cameras stay indoor. */
const ENCLOSED_ROOM = /\b(office|room|booth|closet|cab|lounge|rest ?room|bathroom|kitchen|lobby)\b/i;

/** Weather words besides "parking": a lot is open to the sky, a portico or soffit is out in the weather. */
const WEATHER_BUT_PARKING = /\b(portico|canopy|overhang|soffit|exterior|outdoors?|outside|light pole|pole|parking lot)\b/i;

/**
 * A Location whose only weather word is "parking", on a camera whose Typical hangs it indoors: a parking room or level
 * inside a building is no weather. 550 Madison's indoor Axis M3045-V domes on N1 in "Valet Parking C-11" priced as
 * outdoor (blind test set 6 job 04 bug 5). A parking structure's open decks keep their own rule below (parkingJob).
 */
function parkingWordAlone(location: string, typical: Typical | null): boolean {
  return !!typical && !typicalIsOutdoor(typical) && /\bparking\b/i.test(location) && !WEATHER_BUT_PARKING.test(location);
}

function parkingJob(doc: PlotDocument): boolean {
  const sheets = doc.sections.flatMap((section) => section.sheets) as readonly { readonly building?: string }[];
  return PARKING.test([doc.project.name, ...sheets.map((sheet) => sheet.building ?? "")].join(" "));
}

const SAYS_INSIDE = /\b(inside|interior|indoors?)\b/i;

/**
 * A camera whose Typical draws an exterior view, or whose own cable is an outdoor cable, is out in the weather unless
 * its Location says inside in so many words. A room word is where on the building, not that it is indoors: Dual
 * Language Magnet's corner multi-sensors on an exterior Typical ("A Wing north corner, playground and gym nook")
 * priced as indoor for "gym" (blind test set 11 job 04, gap 6: 11 of 23 exterior cameras).
 */
function hangsOutsideByItsOwn(doc: PlotDocument, device: Device, typical: Typical | null): boolean {
  const spec = typical?.wiring;
  const exteriorView = spec?.context.kind === "ceiling" && (spec.context.views ?? []).some((view) => view.exterior === true);
  const items = device.cable?.kind === "list" ? device.cable.items : [];
  const outdoorCable = items.some((item) => {
    const type = (doc.cableTypes ?? []).find((one) => one.id === item.cableTypeId);
    return !!type && /\boutdoor\b|direct burial/i.test(type.installation ?? "") && !/\bindoor\b/i.test(type.installation ?? "");
  });
  return (exteriorView || outdoorCable) && !SAYS_INSIDE.test(deviceField(device, "location"));
}

/**
 * A camera's kind and mount for its hours. Indoor or outdoor is the Camera Schedule's (Drinq Linq's S4556L), except in
 * a parking structure, where an outdoor-rated camera on a deck, ramp, aisle or stair is out in the weather: the owner's
 * bid lists all 96 of Battery Parking Garage's deck cameras as exterior items, where Plot counted 102 of its 125 indoor
 * ("drive aisle", "stair door"). A pendant or pole mount is its own row.
 */
function cameraMount(doc: PlotDocument, device: Device, parking: boolean): CameraMount {
  if (onPole(doc, device)) return "pole";
  const typical = deviceTypical(doc, device);
  const words = `${typical?.subtitle ?? ""} ${typical?.parts.map((part) => `${part.description} ${part.partNumber}`).join(" ") ?? ""} ${deviceField(device, "location")}`;
  // A Typical that draws its mounts says how the camera hangs. "Pendant" in a dome's name is the maker's word for the
  // housing on a wall arm or corner bracket (Avigilon's "Pendant Wall Mount", "Pendant Corner Mount"): that camera is
  // on a wall, not on a pipe. St. Joseph's 41 wall and corner multi-sensors were priced as pipe pendants (blind test
  // set 7 job 03); their views draw wallArm and corner.
  const mounts = viewMounts(doc, device);
  if (mounts.length > 0 ? mounts.includes("pendant") || PENDANT.test(deviceField(device, "location")) : PENDANT.test(words)) return "pendant";
  if (cameraHangsOutdoor(doc, device) && !parkingWordAlone(deviceField(device, "location"), typical)) return "outdoor";
  if (hangsOutsideByItsOwn(doc, device, typical)) return "outdoor";
  if (parking && cameraClass(doc, device).outdoor && !ENCLOSED_ROOM.test(deviceField(device, "location"))) return "outdoor";
  return "indoor";
}

/**
 * A lift rental the designer asks for (`labor set --lift week`), in place of the one Plot counts from the cameras up
 * high: Dual Language Magnet's bid has the vendor pay for lifts with no camera drawn past a ladder's reach, and Worcester's
 * New Citizens Center job added one by hand (blind test set 11 jobs 04 and 01).
 */
function liftPick(ctx: Ctx): void {
  const lift = ctx.doc.labor?.lift;
  if (!lift || lift === "none") return;
  ctx.t.scope = null;
  ctx.t.add(`cam.lift.${lift}`, 1);
  ctx.t.notes.push("You picked the lift rental (labor set --lift), so it stands in for the one Plot counts.");
}

/** Out of a ladder's reach: EDC's Copper Calculator asks which drops need a lift, "hands at 24'". 16 ft up or more. */
export const LIFT_FROM_FT = 16;
function needsLift(doc: PlotDocument, device: Device, mount: CameraMount): boolean {
  if (mount === "pole") return true;
  const optics = cameraOptics(doc as never, device);
  return optics.kind === "lens" && optics.heightM !== null && optics.heightM * 3.28084 >= LIFT_FROM_FT - 1e-6;
}

const liftRate = (cameras: number): string => (cameras > 150 ? "cam.lift.months" : cameras > 50 ? "cam.lift.month" : cameras > 10 ? "cam.lift.week" : "cam.lift.day");

/**
 * Cameras by maker: i-PRO at the CORP PRICE sheet's hours, Verkada at its Labor Calculator's, and every other maker
 * (Axis, Hanwha, a generic dome) at CORP PRICE's rows under the "other makers" calculator: they record to a recorder or
 * VMS as i-PRO's do (blind test set 6: 60, 90 and 101 Axis cameras had no hours). Then the recorders, switches, VMS
 * set-up (one for each 32 cameras) and a lift for cameras up high; Verkada keeps its own lift line.
 */
function videoLabor(ctx: Ctx, items: readonly { closet: string; closetId: string; items: GearItem[] }[]): void {
  const { doc, t } = ctx;
  const count = { ipro: 0, vk: 0, video: 0 };
  const parking = parkingJob(doc);
  let high = 0;
  // Cameras the owner furnishes take install hours only: their set-up (the VMS, Verkada's per-camera set-up) is the
  // owner's, as job 02's spec has it ("System commissioning, programming, and testing will be performed by owner's
  // representatives", 28 00 00 1.01 b and 1.21; blind test set 7 job 02).
  let setUp = 0;
  let ownerCameras = 0;
  let ownerIlluminators = 0;
  for (const device of doc.devices) {
    // An IR illuminator mounts and runs as a camera does, but it is no camera: no set-up, not in the camera count, and
    // the owner's note counts it apart (blind test 11 job 04 gap 4: "The owner furnishes 32 cameras", 27 were cameras).
    const illuminator = isIlluminatorDevice(findBlock(doc.stencil, device.blockId), deviceTypical(doc, device));
    if ((categoryOf(doc, device) !== "cameras" && !illuminator) || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    if (illuminator) {
      const mount = cameraMount(doc, device, parking);
      const tag = ctx.tag(device);
      if (isOwnerFurnished(device)) ownerIlluminators += 1;
      t.scope = "video";
      t.add(`ipro.${mount}`, 1, tag);
      t.add("ipro.run", newRunCount(ctx.runs.get(device.id) ?? [], true), tag);
      t.scope = null;
      if (needsLift(doc, device, mount)) high += 1;
      continue;
    }
    const camera = cameraClass(doc, device);
    const set: CameraSet = /verkada/i.test(camera.maker) ? "vk" : /i-?pro|panasonic/i.test(camera.maker) ? "ipro" : "video";
    const runs = newRunCount(ctx.runs.get(device.id) ?? [], true);
    const tag = ctx.tag(device);
    const mount = cameraMount(doc, device, parking);
    count[set] += 1;
    const owners = isOwnerFurnished(device);
    if (owners) ownerCameras += 1;
    if (set === "vk") {
      const rate = mount === "indoor" ? "vk.indoor" : "vk.outdoor";
      t.add(rate, 1, tag);
      if (!owners) t.add("vk.setup", 1, tag);
      t.add("vk.run", runs, tag);
      ctx.vkCabling += t.hourDollars(rate) + runs * t.hourDollars("vk.run");
      continue;
    }
    t.scope = set;
    t.add(`ipro.${mount}`, 1, tag);
    t.add("ipro.run", runs, tag);
    t.scope = null;
    if (!owners) setUp += 1;
    if (needsLift(doc, device, mount)) high += 1;
  }
  // The VMS is set up on the recorders: when every recorder is another trade's (`gear set <job> <closet> NVR-1 --by
  // others`), so is the set-up. Galaxy L9-11's recording is by others (Schneider), and Plot still priced 3 x 8 h
  // (blind test set 7 job 01, bug 3). An owner-furnished recorder is installed, not set up.
  const byId = new Map(doc.devices.map((device) => [device.id, device]));
  const recorders = items.flatMap(({ items: boxes }) => boxes.filter((item) => item.kind === "nvr"));
  // A recorder by others in a closet whose rack and network are the owner's own (`closet wall --rack existing --network
  // others`) is the owner's recorder, already there: Fox Lane's district Milestone server in IDF 1 (blind test set 9 job
  // 01) dropped the new cameras' VMS hours with it. A new recorder another trade buys sits in a rack Plot sizes.
  const ownersCloset = new Set(items.filter(({ closetId }) => closetSettingOf(doc as never, closetId)?.rack === "existing" && closetSwitchByOthers(doc as never, closetId)).flatMap(({ items: boxes }) => boxes.filter((item) => item.kind === "nvr")));
  const othersRecord = recorders.length > 0 && recorders.every((item) => item.byOthers || (!!item.deviceId && byId.has(item.deviceId) && isOwnerFurnished(byId.get(item.deviceId)!)));
  const recorded = count.ipro + count.video;
  const head: "ipro" | "video" = count.ipro >= count.video ? "ipro" : "video";
  const main: CameraSet = recorded >= count.vk ? head : "vk";
  const any = recorded + count.vk > 0;
  let vkSwitches = 0;
  // A box the owner furnishes and you install (`gear set ... --by owner`) takes its row as your own does: no EDC
  // calculator has a row to install a switch or recorder apart from setting it up (owner's call, KAL-612 fixes 164).
  const ownersToInstall: string[] = [];
  for (const { items: boxes } of items) {
    for (const item of boxes) {
      if (item.byOthers && !item.ownerFurnished) continue;
      if (item.ownerFurnished && ((item.kind === "networkSwitch" && any) || ((item.kind === "nvr" || HEAD_END_BOXES.has(item.kind)) && recorded > 0))) ownersToInstall.push(item.tag || item.label);
      if (item.kind === "nvr") {
        t.scope = head;
        if (recorded > 0) t.add("ipro.nvr", 1, item.tag);
        else t.miss("Video", "NVR", item.tag, "EDC's i-PRO calculator gives NVR hours; this job has no i-PRO camera.");
        t.scope = null;
        if (item.deviceId) ctx.handled.add(item.deviceId);
      }
      if (HEAD_END_BOXES.has(item.kind)) {
        t.scope = head;
        if (recorded > 0) t.add("ipro.headend", 1, item.tag);
        else t.miss("Video", item.label || item.description, item.tag, "EDC's camera calculators price head-end boxes; this job has no camera that records to a VMS.");
        t.scope = null;
        if (item.deviceId) ctx.handled.add(item.deviceId);
      }
      if (item.kind === "networkSwitch") {
        if (any) {
          t.scope = main === "vk" ? null : main;
          t.add(main === "vk" ? "vk.switch" : "ipro.switch", 1, item.tag);
          t.scope = null;
          if (main === "vk") vkSwitches += 1;
        } else t.miss("Network", "Network switch", item.tag, "EDC gives switch hours only in its camera calculators, and this job has no camera.");
        if (item.deviceId) ctx.handled.add(item.deviceId);
      }
    }
  }
  t.scope = head;
  const vmsCameras = othersRecord ? 0 : Math.min(setUp, recorded);
  if (vmsCameras > 0) t.add("ipro.vms", Math.ceil(vmsCameras / 32));
  // A recorder that is the owner's own, already there (by others and its words say existing, or an existing NVR
  // Device), still takes the new cameras: they are added to its VMS (rates.ts ipro.vms.add; blind test set 8 job 02).
  const existingRecorder = (item: GearItem): boolean => (item.byOthers && (ownersCloset.has(item) || /\bexisting\b/i.test(`${item.partNumber} ${item.description} ${item.label}`))) || (!!item.deviceId && byId.has(item.deviceId) && statusOf(byId.get(item.deviceId)!) === "existing");
  // So does a job whose words say Genetec Security Center is the owner's already: its recorder follows (wall-fields/gear.ts),
  // and the new cameras are still enrolled on it. Worcester NCC (blind test set 11 job 01, gap 7): 22 Axis cameras on the
  // district's Security Center took no hours, and the tester typed 12.
  const ownersVms = othersRecord && (recorders.some(existingRecorder) || existingGenetec(doc as never));
  const added = ownersVms ? Math.min(setUp, recorded) : 0;
  if (added > 0) {
    t.add("ipro.vms.add", Math.ceil(added / 32));
    t.notes.push(recorders.some(existingRecorder) || !existingGenetec(doc as never)
      ? "The new cameras record on the owner's existing recorder, so Plot counts adding them to its VMS (8 hours for each 32 cameras), not setting up the VMS."
      : "The new cameras record on the owner's existing Genetec Security Center, so Plot counts adding them to it (8 hours for each 32 cameras), not setting it up.");
  } else if (recorded > 0 && othersRecord) t.notes.push("Every recorder is by others, so the VMS set-up is theirs and adds no hours.");
  if (ownersToInstall.length) t.notes.push(`The owner furnishes ${ownersToInstall.length > 1 ? `${ownersToInstall.slice(0, -1).join(", ")} and ${ownersToInstall[ownersToInstall.length - 1]}` : ownersToInstall[0]} and you install ${ownersToInstall.length === 1 ? "it" : "them"}, so ${ownersToInstall.length === 1 ? "it takes" : "they take"} the same hours as your own. The BOM lists ${ownersToInstall.length === 1 ? "it" : "them"} unbought.`);
  if (ownerCameras > 0) t.notes.push(`The owner furnishes ${ownerCameras} camera${ownerCameras === 1 ? "" : "s"}. They take install hours only: their set-up is the owner's.`);
  if (ownerIlluminators > 0) t.notes.push(`The owner furnishes ${ownerIlluminators} IR illuminator${ownerIlluminators === 1 ? "" : "s"}. ${ownerIlluminators === 1 ? "It takes" : "They take"} install hours only.`);
  // A lift the designer picked (`labor set --lift`) stands in for Plot's count (liftPick).
  if (high > 0 && !doc.labor?.lift) t.add(liftRate(high), 1);
  t.scope = null;
  if (count.vk > 0) t.add("vk.training", 1);
  poleSiteLabor(ctx, count.vk);
  calculatorMinimums(ctx, count, vkSwitches, head);
}

/** Alarm sensors: each one a monitor-only point, a "Door Type 4 (DPI ONLY)" column on EDC's access calculator. */
// gb, mp, ks and sp (glass break, monitor point, key switch, single-point module) are zone roles fixes 141 adds; each is
// one alarm point on a zone, priced as a sensor. Listed as words so this file stands before that branch merges.
const ALARM_SENSORS: ReadonlySet<string> = new Set(["ms", "dpc", "wds", "wms", "db", "pb", "gb", "mp", "ks", "sp"]);

const alarmDistance = (feet: number): string | null => {
  const rate = distanceRate(feet);
  return rate ? rate.replace(/^ac\.wire\./, "ac.alarm.wire.") : null;
};

/**
 * An intrusion alarm, on the access calculator's rows as EDC prices one (rates.ts AC_DPI; owner's call,
 * rule-evidence-audit.md fixes 113): each motion sensor or contact a monitor-only point (0.25 h) with new wiring (2 h)
 * and its distance, or a wireless one paired at the head end (0.33 h); each expander or hub the gateway row (2.5 h);
 * each RS-485 bus run to an expander, keypad or siren a shielded run (2 h); the keypad the reader rows (new, keypad);
 * the panel the closet row (1.75 h) and its CAT 6 the controller run (1.5 h); set-up 0.3 h a sensor (CONFIG.PER_DPI $75 at B40).
 * Blind test set 7 job 02 listed 64 motion sensors, 9 sirens, a keypad, the panel and 11 expanders under No rate.
 */
function intrusionLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  let setUp = 0;
  let keptCount = 0;
  let keptRecabled = 0;
  let oldWire = 0;
  const unmeasured: string[] = [];
  const kept = keptSensors(doc);
  // A single-point module past the first on its B299's data loop is spliced on from the one before it (KAL-612 fixes 162
  // item 1): its leg takes the distance row, not a sensor's new home run (2 h). Ptarmigan priced 42 POPITs as 42 home
  // runs, about 80 h more than the job needs (blind test set 10 job 04, score row 13: 339.7 h where 180 to 220 h fits).
  const plan = intrusionPlan(doc as never);
  const spliced = new Set([...(plan.popitLinks ?? [])].filter(([, link]) => link.prev).map(([id]) => id));
  const onSlc = new Set(plan.points.filter((point) => /^BSLC \d/.test(point.input)).map((point) => point.device.id));
  // A NAPCO point's GEMC-BSLC-1PT mounts in the nearest ceiling as its own part, a sensor's mount (0.25 h), whether the
  // detector is new or kept (KAL-612 fixes 167 item 1; Ptarmigan E201 note 1: "install new single point zone module in
  // nearest accessible ceiling and reconnect door contact"). Ravenwood priced its 79 modules at no hours.
  const module = (device: Device, tag: string): void => {
    if (onSlc.has(device.id)) t.addKind("ac.alarm.point", 1, tag, SLC_MODULE_KIND);
  };
  let splices = 0;
  const wire = (device: Device, tag: string): void => {
    if (spliced.has(device.id)) splices += 1;
    else t.add("ac.alarm.wire", 1, tag);
  };
  for (const device of doc.devices) {
    if ((!isWork(device) && !kept.has(device.id)) || ctx.handled.has(device.id)) continue;
    const role = intrusionRole(doc as never, device);
    if (!role) continue;
    ctx.handled.add(device.id);
    const tag = ctx.tag(device);
    const runs = ctx.runs.get(device.id) ?? [];
    const data = newRunCount(runs, true);
    const bus = newRunCount(runs, false);
    if (kept.has(device.id)) {
      // Kept and tied to the new panel: reconnected, tested and set up, its old wire reused (rates.ts ac.alarm.keep).
      // A new cable to it (from a ceiling intercept, say) is new wiring all the same.
      keptCount += 1;
      t.add("ac.alarm.keep", 1, tag);
      module(device, tag);
      setUp += 1;
      if (data + bus === 0) continue;
      keptRecabled += 1;
      // A kept sensor cut onto a NAPCO module's new loop cable gives up its old wire, which comes out back to the old
      // panel (rates.ts demo.alarm.wire; Ptarmigan E001 "replace ... all associated wiring", "existing raceway that
      // contained security wiring may be reused"; E201 and E202 note 1 "connect single point zone module to the BSLC bus
      // using new wiring"). Round 3 priced none of it: 135 h where 180 to 220 h fits (blind test set 10 job 04, row 13).
      if (onSlc.has(device.id)) {
        oldWire += 1;
        t.add("demo.alarm.wire", 1, tag);
      }
      wire(device, tag);
      const feet = runs.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
      if (feet.length === 0) unmeasured.push(tag);
      else {
        const rate = alarmDistance(Math.max(...feet));
        if (rate) t.add(rate, 1, tag);
      }
      continue;
    }
    if (ALARM_SENSORS.has(role)) {
      // A monitor point on its own module mounts only the module: the controls contractor furnishes and sets the relay it
      // watches (I49's note). Ptarmigan's six new MP points counted twice, 78 mounts for 72 points (set 10 job 04, round 4).
      const relayByOthers = role === "mp" && onSlc.has(device.id);
      if (role === "pb") t.addKind("ac.alarm.point", 1, tag, PANIC_KIND);
      else if (!relayByOthers) t.add("ac.alarm.point", 1, tag);
      module(device, tag);
      if (!isOwnerFurnished(device)) setUp += 1;
      if (isWirelessRole(role)) {
        t.add("ac.alarm.wireless", 1, tag);
        continue;
      }
      if (data + bus === 0) continue;
      wire(device, tag);
      const feet = runs.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
      if (feet.length === 0) unmeasured.push(tag);
      else {
        const rate = alarmDistance(Math.max(...feet));
        if (rate) t.add(rate, 1, tag);
      }
      continue;
    }
    if (role === "bp") t.add("ac.alarm.panel", 1, tag);
    // An HSM2204 output module mounts and wires as an expander does, in its own cabinet on Corbus (fixes 126).
    if (role === "om") t.addKind("ac.alarm.expander", 1, tag, OUTPUT_MODULE_KIND);
    if (role === "be" || role === "wh") t.add("ac.alarm.expander", 1, tag);
    // An alarm keypad and the panel's network drop are priced on the access calculator's rows (a keypad is a reader to
    // EDC's calculator, C5), but they are the alarm's: on a job with no access work they print under Intrusion, not
    // Access Control (blind test set 9 job 03, an alarm-only school: "Keypad, upgrade" sat under Access Control).
    t.system = "Intrusion";
    if (role === "kp") {
      if (statusOf(device) === "replace") ctx.removalPriced.add(device.id);
      t.addKind(statusOf(device) === "replace" ? "ac.reader.upgrade" : "ac.reader.new", 1, tag, KEYPAD_KIND);
      t.addKind("ac.type.reader", 1, tag, ALARM_KEYPAD_KIND);
    }
    t.addKind("ac.board.run", data, tag, role === "bp" ? ALARM_PANEL_KIND : ALARM_MODULE_KIND);
    t.system = null;
    // DSC's keypads and expanders ride Corbus and its sirens the Bell output (HS2128 install guide pp2-3); Verkada's
    // keypads, expanders and strobes ride RS-485 (BP52 install guide pp15-16).
    if (role !== "bp") t.addKind("ac.alarm.bus", bus, tag, busWord(doc, device, role));
  }
  // Expanders Plot adds as zones fill (intrusion-points.ts): each one the expander row and its bus run to the panel.
  // A Bosch B208 or B299 in a closet with the panel, or with a module before it, plugs in with the SDI2 interconnect
  // cable that comes in its box (B208 installation manual 3.3: "Interconnect cable (P/N: F01U079745) (included)", and
  // modules may be joined in series; B299 installation guide 3.3, the same cable): no run for the wiring crew, so no
  // WIRING.SHIELDED hours. The access calculator counts its shielded runs the same way: one trunk for a closet of sub
  // boards with no host (OWNCS B33 = 1, IDF 312), none for the sub board beside the host in the MDF. The first module in
  // another closet keeps its run. Begich and Baxter (blind test set 9 jobs 03 and 02) priced 12 and 9 such 10 ft legs at
  // 2 h each (KAL-612 fixes 154). DSC's HSM2108 has no such cable (Corbus terminals) and keeps its leg.
  const legs = new Map(alarmModuleRuns(doc as unknown as SetScheduleHost).map((run) => [run.device.name, run.inCloset]));
  let plugged = 0;
  for (const added of intrusionPlan(doc as never).added) {
    t.add("ac.alarm.expander", 1, added.device.name);
    if (added.family === "bosch" && legs.get(added.device.name)) {
      plugged += 1;
      continue;
    }
    t.addKind("ac.alarm.bus", 1, added.device.name, added.bus);
  }
  if (plugged > 0) t.notes.push(`${plugged} alarm module${plugged === 1 ? " shares" : "s share"} a closet with the panel or another module and ${plugged === 1 ? "plugs" : "plug"} in with the cable in ${plugged === 1 ? "its" : "their"} box, so ${plugged === 1 ? "its" : "their"} bus adds no hours.`);
  if (splices > 0) t.notes.push(`${splices} single-point module${splices === 1 ? " is" : "s are"} spliced onto the data loop from the one before, so ${splices === 1 ? "it takes" : "they take"} only ${splices === 1 ? "its" : "their"} leg's distance hours, not new wiring.`);
  if (setUp > 0) t.add("ac.alarm.setup", setUp);
  // Kept sensors on new cable say so: Ptarmigan's 66, each on new BSLC loop cable, read "their old wire reused" (blind
  // test set 10 job 04 round 3, gap 3).
  const reused = keptCount - keptRecabled;
  if (reused > 0) t.notes.push(`${reused} kept alarm sensor${reused === 1 ? " is" : "s are"} reconnected to the new panel and tested, with ${reused === 1 ? "its" : "their"} old wire reused. A new cable to one adds the new wiring hours.`);
  if (keptRecabled > 0) t.notes.push(`${keptRecabled} kept alarm sensor${keptRecabled === 1 ? " is" : "s are"} reconnected to the new panel on new cable and tested, so ${keptRecabled === 1 ? "it takes" : "they take"} the wiring hours.${oldWire === 0 ? "" : oldWire === keptRecabled ? ` ${oldWire === 1 ? "Its" : "Each one's"} old wire comes out back to the old panel, 1 hour a run.` : ` The old wire of ${oldWire} of them comes out back to the old panel, 1 hour a run.`}`);
  if (unmeasured.length) t.notes.push(`No cable length yet, so alarm wiring distance adds no hours: ${unmeasured.join(", ")}.`);
  // An alarm job trains and sets the panel up once, on the same calculator as access: when no access head end counted
  // its training or base set-up, the alarm does (rates.ts ac.alarm.training, ac.alarm.setup.job).
  const panels = doc.devices.filter((device) => isWork(device) && !isOwnerFurnished(device) && intrusionRole(doc as never, device) === "bp");
  if (panels.length === 0) return;
  if (!t.has("ac.setup.mercury.job") && !t.has("ac.setup.verkada.job")) t.add("ac.alarm.setup.job", 1);
  const sites = sitesSeparate(doc as never) ? new Set(panels.map((device) => deviceSite(doc as never, device).toUpperCase()).filter(Boolean)).size : 1;
  if (!t.has("ac.training")) t.add("ac.alarm.training", Math.max(1, sites));
}

/**
 * Alarm sensors kept and tied to the new panel: status Existing (or a worked one whose kept parts say so) on a point of a
 * panel the job puts in, new or replaced. Begich's 48 existing door contacts land on the new B9512G (blind test set 9 job
 * 03, input E101 note 1: "connect existing devices"); an existing sensor on an existing panel is no work.
 */
function keptSensors(doc: PlotDocument): ReadonlySet<string> {
  const out = new Set<string>();
  const sensors = doc.devices.filter((device) => {
    const role = intrusionRole(doc as never, device);
    return !!role && ALARM_SENSORS.has(role) && (statusOf(device) === "existing" || (isWork(device) && keptParts(device).size > 0));
  });
  if (sensors.length === 0) return out;
  const panels = new Map(doc.devices.filter((device) => intrusionRole(doc as never, device) === "bp").map((device) => [device.name, device]));
  const points = new Map(intrusionPlan(doc as never).points.map((point) => [point.device.id, point]));
  for (const device of sensors) {
    const panel = panels.get(points.get(device.id)?.panel ?? "");
    if (panel && isWork(panel)) out.add(device.id);
  }
  return out;
}

/** A command keypad on an access controller's RS-485, by its words: Lenel's LNL-CK (library I25). */
const COMMAND_KEYPAD = /\bLNL-?CK\b|\bcommand keypad\b/i;

/**
 * A command keypad that arms the alarm from the access controller (Lenel LNL-CK, library I25) is a keypad to EDC's
 * calculator, as an alarm panel's keypad is: the reader rows (new 1.25 h, keypad 0.25 h) and its RS-485 run the alarm
 * bus row (2 h). Waterfowl (blind test set 8 job 04) listed it under No rate.
 */
function commandKeypadLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  for (const device of doc.devices) {
    if (!isWork(device) || ctx.handled.has(device.id) || !COMMAND_KEYPAD.test(wordsOf(doc, device, deviceTypical(doc, device)))) continue;
    if (categoryOf(doc, device) === "intercoms" || isStation(doc, device)) continue;
    ctx.handled.add(device.id);
    const tag = ctx.tag(device);
    if (statusOf(device) === "replace") ctx.removalPriced.add(device.id);
    t.addKind(statusOf(device) === "replace" ? "ac.reader.upgrade" : "ac.reader.new", 1, tag, KEYPAD_KIND);
    t.add("ac.type.reader", 1, tag);
    t.addKind("ac.alarm.bus", newRunCount(ctx.runs.get(device.id) ?? []), tag, "RS-485");
  }
}

/** The bus an alarm Device's run rides: DSC's Corbus or Bell output, Bosch's SDI2 or Output A, else Verkada's RS-485. */
function busWord(doc: PlotDocument, device: Device, role: IntrusionRole): string {
  const family = isWiredHead(doc as never, device);
  if (family === "dsc") return role === "ss" ? BELL_OUTPUT : "Corbus";
  if (family === "bosch") return role === "ss" ? "Output A" : "SDI2";
  if (family === "napco") return role === "ss" ? "RM3008 relay" : "Burg bus";
  return "RS-485";
}

/**
 * A tamper switch on a panel input (library E5) is a monitor point to the calculator, not a door: the alarm sensor rows
 * (mount 0.25 h, new wiring 2 h, its distance), as EDC prices a monitor-only point (blind test set 8 job 04 gap 8: four
 * tamper switches priced as doors, 1 h install each on top).
 */
function tamperLabor(ctx: Ctx, door: AccessDoor, unmeasured: string[]): void {
  const { t } = ctx;
  door.members.forEach((device) => ctx.handled.add(device.id));
  // Each switch is its own input, even where two sit close enough to read as one door (two racks side by side).
  for (const device of door.members.filter((one) => isWork(one))) {
    const tag = ctx.tag(device);
    t.addKind("ac.alarm.point", 1, tag, TAMPER_KIND);
    const runs = runsOf(ctx, [device]);
    if (newRunCount(runs) === 0) continue;
    t.add("ac.alarm.wire", 1, tag);
    const feet = runs.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
    if (feet.length === 0) unmeasured.push(tag);
    else {
      const rate = alarmDistance(Math.max(...feet));
      if (rate) t.add(rate, 1, tag);
    }
  }
}

/**
 * A door release or lockdown button (library A57, A58) closes one panel input: a monitor-only point to the access
 * calculator (DPI ONLY: MONITOR ONLY 0.25 h, NEW WIRING 2 h, its distance), set up as one (K2), never a door. Ravenwood's
 * three buttons sat under No rate (blind test set 10 job 03, round 3 gap 8). Returns how many it priced.
 */
function buttonLabor(ctx: Ctx, unmeasured: string[]): number {
  const { doc, t } = ctx;
  let count = 0;
  for (const device of doc.devices) {
    if (ctx.handled.has(device.id) || !isWork(device) || !accessButtonKind(deviceTypical(doc, device))) continue;
    ctx.handled.add(device.id);
    count += 1;
    const tag = ctx.tag(device);
    t.add("ac.button.mount", 1, tag);
    const runs = runsOf(ctx, [device]);
    if (newRunCount(runs) === 0) continue;
    t.add("ac.button.wire", 1, tag);
    const feet = runs.filter((run) => !run.existing && !run.byOthers).map((run) => run.feet).filter((value): value is number => value !== null);
    if (feet.length === 0) unmeasured.push(tag);
    else {
      const rate = distanceRate(Math.max(...feet));
      if (rate) t.add(rate.replace(/^ac\.wire\./, "ac.button.wire."), 1, tag);
    }
  }
  return count;
}

/** Gridless gear by its words: the Sentry 2 (GS2-), the Sentry 0 comms kit (GSO-), or the maker's name. */
const GRIDLESS = /gridless|GS[2O0]-/i;

/**
 * The pole site's own lines on EDC's Verkada calculator (Carteret Chrome Park, Verkada 3.7, Parts Calculator rows 61 to
 * 63): a 30 ft bucket truck for two weeks once a job hangs Verkada cameras on poles, $2,800 a Gridless kit (two men, one
 * day) and $2,800 a pole enclosure. Plot listed the Gridless kit under No rate and bought no lift (blind test 3 job 01).
 */
function poleSiteLabor(ctx: Ctx, verkadaCameras: number): void {
  const { doc, t } = ctx;
  if (verkadaCameras > 0 && doc.devices.some((device) => categoryOf(doc, device) === "cameras" && isWork(device) && /verkada/i.test(cameraClass(doc, device).maker) && onPole(doc, device))) t.add("vk.lift", 1);
  for (const device of doc.devices) {
    if (!isWork(device) || ctx.handled.has(device.id) || categoryOf(doc, device) === "cameras") continue;
    if (!GRIDLESS.test(wordsOf(doc, device, deviceTypical(doc, device)))) continue;
    ctx.handled.add(device.id);
    t.add("vk.gridless", 1, ctx.tag(device));
  }
  for (const gear of wallFieldPlan(doc).gear) if (gear.closet.enclosure === "pole") t.add("vk.pole.enclosure", 1, gear.closet.name);
}

/**
 * Each camera calculator's project management and cabling minimum, as its Parts Calculator bills them (blind test 2:
 * Drinq Linq and Hillsdale lost points for neither). i-PRO: CORP PRICE carries the hours, so the Labor Calculator's
 * floors stand in full, $1,400 and $50 (Drinq Linq, Parts Calculator J59 and J62). Verkada: project management is 40 % of
 * each camera's set-up price and 10 % of each switch's, at least $50; cabling is topped up to $2,800 ($1,400 under 5
 * cameras) when the cameras' mounts and runs come to less (Labor Calculator C16, C19).
 */
function calculatorMinimums(ctx: Ctx, count: { readonly ipro: number; readonly vk: number; readonly video: number }, vkSwitches: number, head: "ipro" | "video"): void {
  const { t } = ctx;
  if (count.ipro + count.video > 0) {
    t.scope = head;
    t.add("ipro.cabling.min", 1);
    t.add("ipro.pm.min", 1);
    t.scope = null;
  }
  if (count.vk === 0) return;
  const pm = count.vk * t.dollarsOf("vk.pm.camera") + vkSwitches * t.dollarsOf("vk.pm.switch");
  if (pm < t.dollarsOf("vk.pm.min")) t.add("vk.pm.min", 1);
  else {
    t.add("vk.pm.camera", count.vk);
    t.add("vk.pm.switch", vkSwitches);
  }
  const floorId = count.vk < 5 ? "vk.cabling.min.small" : "vk.cabling.min";
  t.addAmount(floorId, t.dollarsOf(floorId) - ctx.vkCabling);
}

const NYQUIST = /nyquist|\bNQ-/i;
/**
 * A horn in a room is the LENS tool's indoor horn (LENSSPKR6, "Suitable for gyms, cafes", P96), not its outdoor horn
 * (P94:P95): OWNCS hangs two SPT15A on the gym walls (blind test 2 job 08, Nyquist PA p.7, SP-3-18 and SP-3-19).
 */
const INDOOR_HORN_ROOM = /\b(gym|gymnasium|cafeteria|cafe|auditorium|multi-?purpose|kitchen|natatorium|pool|shop|warehouse|indoor|interior)\b/i;
/**
 * A horn's Location that names a room inside: an apparatus or truck bay, a compressor, mechanical or boiler room, any
 * "room", or a room number ("Compressor Room 103"). Fire station horns hang in the apparatus bay and its back rooms
 * (blind test set 11 job 03, T-020: "directional/horn loudspeaker - ceiling mounted", in finished ceiling; Plot priced
 * all of them as outdoor horns, bug 2). LENS's indoor horn row (LENSSPKR6) is the row for a horn under a roof.
 */
const HORN_INSIDE_ROOM = /\b(apparatus|bay|garage|compressor|mechanical|boiler|electrical|room|corridor|hall(way)?|lobby|locker|plant|factory|loading dock|dock)\b|\b[A-Z]?\d{2,4}[A-Z]?\b/i;
/** Words that put a horn outside, past the exterior words: a roof, canopy, field, yard, lot or court. */
const HORN_OUTSIDE = /\b(exterior|outside|outdoor|roof|canopy|field|yard|playground|parking|lot|courtyard|court|pole|facade|bus|drive(way)?|sidewalk|walkway)\b/i;

/**
 * An Axis network paging device (V42 to V44, the C6110 console): PoE on its own new CAT 6, with no amplifier and no
 * speaker line. The LENS rows price a speaker on a 70 V line with its wire as parts; none fits it. The Nyquist
 * calculator's per-device row and its CAT 6 run are EDC's rows for a network paging device, so it takes those on any
 * job (blind test set 11 job 02, round 2 bug B2: each display speaker took the LENS volume control row at $300 an hour
 * and lost its run). Other makers' network speakers keep their rows until a job shows them (rule-evidence-audit.md).
 */
function networkPaging(doc: PlotDocument, device: Device, drawn: readonly CableRun[]): boolean {
  if (newRunCount(drawn, true) === 0) return false;
  return (deviceTypical(doc, device)?.wiring?.parts ?? []).some((part) => !!part.poe && part.role !== "remote" && !part.byOthers && /^Axis\b/i.test(part.productId ?? ""));
}

/** Paging: a Nyquist system at its calculator's hours; other speakers at the LENS paging tool's hours by mount. */
function pagingLabor(ctx: Ctx, items: readonly { closet: string; items: GearItem[] }[]): void {
  const { doc, t } = ctx;
  const byId = new Map(doc.devices.map((device) => [device.id, device]));
  const boxes = items.flatMap(({ items: all }) => all.filter((item) => item.kind === "pagingHead" && (!item.byOthers || item.ownerFurnished === true)));
  // Amplifiers hang as paging wall boxes too, but only the PA head end is the system controller (C4000!E50). An
  // amplifier is a device on E51 ("Amps - Per Device"), counted with the other paging Devices below. Eastern Regional
  // priced one controller for the school while Plot counted three standing amps as controllers (blind test 2 job 05, B3).
  const ampBox = (item: GearItem): boolean => Boolean(item.deviceId && byId.has(item.deviceId) && systemHead(doc, byId.get(item.deviceId)!) !== "pa");
  // The owner's head end, kept, is no controller EDC installs or sets up (blind test 8 job 01: an existing analog head end
  // counted a Nyquist system controller and its training).
  const owners = (item: GearItem): boolean => Boolean(item.deviceId && byId.has(item.deviceId) && !isWork(byId.get(item.deviceId)!));
  const heads = boxes.filter((item) => !ampBox(item) && !owners(item) && (item.deviceId || !/amplifier|station bridge/i.test(`${item.label} ${item.description}`)));
  const loose = boxes.filter((item) => !item.deviceId && !heads.includes(item));
  heads.forEach((item) => item.deviceId && ctx.handled.add(item.deviceId));
  const paging = doc.devices.filter((device) => categoryOf(doc, device) === "paging" && isWork(device) && !ctx.handled.has(device.id));
  const wordsBy = new Map(paging.map((device) => [device.id, wordsOf(doc, device, deviceTypical(doc, device))]));
  // A Nyquist head end makes it a Nyquist job: its calculator counts every device on it, analog speakers too (C4000!E51).
  // An amplifier typed as another maker's model ("Bogen M300") is no Nyquist device, whatever its Typical's words say.
  const otherAmp = (id: string): boolean => {
    const device = byId.get(id);
    return !!device && isAmplifier(doc as never, device) && namesOtherHead(deviceField(device, "model"));
  };
  const nyquist = heads.some((item) => NYQUIST.test(`${item.maker} ${item.partNumber} ${item.description}`)) || [...wordsBy].some(([id, words]) => !otherAmp(id) && NYQUIST.test(words));
  let lensHours = 0;
  let analogWire = 0;
  // Speaker wire runs that end at the next speaker or volume control on the loop, not at the head end or closet. The note
  // named every leg a run: Fox Lane's 61 home runs and 66 speaker-to-speaker legs read "127 runs" (blind test 8 job 01, round 3 bug 4).
  const loopTags = new Set(paging.filter((device) => findBlock(doc.stencil, device.blockId)?.figure === "speaker" || isVolumeControl(doc as never, device)).map((device) => device.name));
  let analogLegs = 0;
  const wireRuns = (runs: readonly CableRun[]): number => {
    analogLegs += newRunCount(runs.filter((run) => loopTags.has(run.to.split(",")[0]!.trim())), false);
    return newRunCount(runs, false);
  };
  // An analog speaker on a Nyquist amplifier is no Nyquist device: C4000!E51 counts "Analog SB" (station bridges),
  // matrix mixers, I/O controllers and amps, and its own line says "additional speakers not included" (E56). EDC priced
  // OWNCS's 85 analog speakers in its LENS PAGING 1.6 tool (rows 133 to 138, labor on row 130), so they take the LENS
  // speaker rows by mount, under whichever paging calculator is on (blind test 2 job 08, KAL-612 fixes 37).
  const lensScope = (): LaborCalculatorId => (t.isOn("lens") ? "lens" : t.isOn("nyquist") ? "nyquist" : "lens");
  const mountOf = (device: Device, words: string): string | null => {
    const block = findBlock(doc.stencil, device.blockId);
    if (block?.figure !== "speaker") return null;
    if (/\bHRN\b|horn/i.test(words)) {
      const where = `${deviceField(device, "location")} ${device.description}`;
      return (INDOOR_HORN_ROOM.test(where) || HORN_INSIDE_ROOM.test(where)) && !HORN_OUTSIDE.test(where) ? "lens.hornIndoor" : "lens.horn";
    }
    return /wall|baffle|angled/i.test(words) ? "lens.wall" : /ceiling|drop-?in|2x2|recessed/i.test(words) ? "lens.ceiling" : null;
  };
  // A call switch drawn alone by its room speaker (V40 by a V38) stands in for that speaker's own switch, which the
  // speaker's device hours already cover (C4000!E51 counts per device; blind test set 9 job 02 round 5 bug 1).
  const pairedSwitches = callSwitchPairs(doc as never);
  for (const device of paging) {
    ctx.handled.add(device.id);
    if (pairedSwitches.has(device.id)) continue;
    const words = wordsBy.get(device.id) ?? "";
    // A network volume controller's lead from its own speaker (V42) is no speaker wire run: it is the controller's own line below.
    const legs = (ctx.runs.get(device.id) ?? []).filter((run) => run.pathway === VOLUME_LEG_PATHWAY);
    const own = (ctx.runs.get(device.id) ?? []).filter((run) => run.pathway !== VOLUME_LEG_PATHWAY);
    // A wall volume control is one more box on the speaker line: the LENS crew's hour, its wire in the speakers' hours.
    if (isVolumeControl(doc as never, device)) {
      if (nyquist) t.scope = lensScope();
      t.add("lens.volume", 1, ctx.tag(device));
      t.scope = null;
      analogWire += wireRuns(own);
      if (!nyquist) lensHours += t.rate("lens.volume").hours ?? 0;
      continue;
    }
    // A Purvis dorm remote or noise sensor is no Nyquist device (fix 178, rates.ts lens.dormRemote): its own rows, under
    // the paging calculator that is on.
    if (isDormRemote(doc as never, device) || isNoiseSensor(doc as never, device)) {
      t.scope = lensScope();
      if (isDormRemote(doc as never, device)) {
        t.add("lens.dormRemote", 1, ctx.tag(device));
        t.add("lens.dormRemote.run", newRunCount(own, true), ctx.tag(device));
      } else t.add("lens.noiseSensor", 1, ctx.tag(device));
      t.scope = null;
      continue;
    }
    // Purvis's paging mic (V50) has no row on any paging calculator: it takes the Nyquist calculator's per-device hours,
    // as a Nyquist mic does, its mic line in that hour, under the paging calculator that is on (an owner's call, fixes 181).
    if (isPurvisMic(doc as never, device)) {
      t.scope = lensScope();
      t.add("nq.device", 1, ctx.tag(device));
      t.scope = null;
      continue;
    }
    // An amplifier on an analog job is a device on the Nyquist calculator's E51, under the paging calculator that is on.
    if (!nyquist && isAmplifier(doc as never, device)) {
      t.scope = lensScope();
      t.add("nq.amp", 1, ctx.tag(device));
      t.scope = null;
      analogWire += wireRuns(own);
      continue;
    }
    const analog = newRunCount(ctx.drawn.get(device.id) ?? [], true) === 0 && !NYQUIST.test(`${findBlock(doc.stencil, device.blockId)?.name ?? ""} ${deviceField(device, "model")}`) && mountOf(device, words) !== null;
    // A PoE network paging device on its own CAT 6 (Axis V42 to V44): no LENS row fits a network speaker, so it takes the
    // Nyquist calculator's per-device install and its run, as a Nyquist one does, on any job (networkPaging).
    if ((nyquist && !analog) || networkPaging(doc, device, ctx.drawn.get(device.id) ?? [])) {
      t.add(isOwnerFurnished(device) ? "nq.device.install" : "nq.device", 1, ctx.tag(device));
      t.add("nq.run", newRunCount(own, true), ctx.tag(device));
      if (legs.length) t.add("nq.volume", legs.length, ctx.tag(device));
      // An amplifier's zone run is speaker wire too: in the speakers' hours, below.
      analogWire += wireRuns(own);
      continue;
    }
    const mount = mountOf(device, words);
    if (!mount) {
      t.miss("Paging", findBlock(doc.stencil, device.blockId)?.name ?? "Paging device", ctx.tag(device), "EDC's paging calculators give no hours for this device.");
      continue;
    }
    if (nyquist) t.scope = lensScope();
    t.add(mount, 1, ctx.tag(device));
    t.scope = null;
    // The LENS tool buys a speaker's wire as parts only (LENSCC5, "Wiring Parts for Paging speakers/horns"): pulling
    // it is in the speaker's own hour.
    analogWire += wireRuns(own);
    if (!nyquist) lensHours += t.rate(mount).hours ?? 0;
  }
  // Kept speakers whose zone a new amplifier now feeds (rates.ts lens.keep): their line is landed again and tested.
  const feeds = zoneFeeds(doc as never);
  for (const device of doc.devices) {
    if (ctx.handled.has(device.id) || statusOf(device) !== "existing" || findBlock(doc.stencil, device.blockId)?.figure !== "speaker") continue;
    const amp = feeds.get(device.id);
    if (!amp || !isWork(amp)) continue;
    ctx.handled.add(device.id);
    if (nyquist) t.scope = lensScope();
    t.add("lens.keep", 1, ctx.tag(device));
    t.scope = null;
    if (!nyquist) lensHours += t.rate("lens.keep").hours ?? 0;
  }
  if (analogWire > 0) t.notes.push(`Each speaker wire run is in the speakers' install hours, as EDC's LENS Paging Calculator counts it (it buys the wire as parts only): ${wireRunWords(analogWire - analogLegs, analogLegs)}.`);
  if (lensHours > 0) {
    const day = t.rate("lens.days").hours ?? 1;
    const extra = Math.ceil(lensHours / 8 - 1e-9) * 8 - lensHours;
    if (extra > 1e-6) t.add("lens.days", extra / day);
  }
  // The analog backup set's relays and supplies (`closet backup`): no paging calculator gives them hours. EDC priced
  // OWNCS's set inside its one install line (LENS PAGING 1.6 row 130), so they are listed, never guessed (job 08 bug 1).
  // Its TPU250 amplifiers are paging boxes with no Device, counted below as an amplifier is.
  for (const { items: all } of items) {
    for (const item of all) {
      if (item.byOthers || item.kind === "pagingHead" || !PAGING_BACKUP_IDS.has(item.id)) continue;
      t.miss("Paging", `${item.label} ${item.partNumber}`.trim(), item.tag, "No EDC paging calculator gives hours for the analog backup relays and supplies. EDC prices them inside its install line (LENS tool row 130).");
    }
  }
  // A station bridge or amplifier with no Device of its own is still one device on E51 in a Nyquist job.
  for (const item of loose) {
    if (nyquist) t.add("nq.device", 1, item.tag);
    else t.miss("Paging", item.description || item.label, item.tag, "EDC's paging calculators give no hours for this device.");
  }
  const replacing = nyquist && replacesExistingSystem(doc);
  for (const item of heads) {
    // A Purvis head end is no Nyquist controller (blind test set 11 job 03 gaps 7 and 8): its own install and set-up row,
    // a day and a half as the Nyquist controller's (rates.ts lens.purvisHead), with the half day of training and its
    // dispatch network run, under the paging calculator that is on, Nyquist mics or not.
    const purvis = item.deviceId ? byId.get(item.deviceId) : undefined;
    if (purvis && isPurvisHead(doc as never, purvis)) {
      t.scope = lensScope();
      t.add("lens.purvisHead", 1, item.tag);
      t.add("nq.training", 1, item.tag);
      t.add("nq.run", newRunCount(ctx.runs.get(purvis.id) ?? [], true), ctx.tag(purvis));
      t.scope = null;
      continue;
    }
    if (nyquist) {
      t.add("nq.controller", 1, item.tag);
      t.add("nq.training", 1, item.tag);
      // A head end that takes over from an existing system: the calculator's replacement and maintenance lines
      // (Simon & Schuster, C4000!B51:B52 both 1).
      if (replacing) {
        t.add("nq.replace", 1, item.tag);
        t.add("nq.maintenance", 1, item.tag);
      }
      // The head end's own CAT 6 is a run on E48 too, counted from the same runs the Bill of Materials buys (OWNCS:
      // the BOM bought 5 runs, PA-1-01 and 4 amps, and labor counted the amps' 4; blind test 2 job 08 bug 4).
      const head = item.deviceId ? byId.get(item.deviceId) : undefined;
      if (head) t.add("nq.run", newRunCount(ctx.runs.get(head.id) ?? [], true), ctx.tag(head));
    } else t.miss("Paging", `Paging head end ${item.partNumber || ""}`.trim(), item.tag, "EDC's paging calculators give head-end hours for Nyquist only.");
  }
  // The CAT 6 to each NQ-P0100 pre-amp `paging music` buys is one more run on E48, as the Bill of Materials buys it
  // (paging-preamp-runs.ts; blind test set 3, job 04 bug 2).
  const preamps = nyquist ? preampRuns(doc).length : 0;
  if (preamps > 0) t.add("nq.run", preamps, "NQ-P0100");
  if (heads.length === 0) addOnLabor(doc, t);
  if (!nyquist || heads.length === 0) return;
  // The head end's own matrix mixer, I/O controller, station bridges and phone are devices on E51 as the amps are
  // ("Analog SB/Matrix Mixer/IO Cont/Amps - Per Device"): Simon & Schuster counts 7, its 4 amps, NQ-E7010, NQ-P0100
  // and the NQ-T1100, where Plot counted the 4 amps (blind test 3 job 03 gap 2). Bought as Devices, they count above.
  const configs = headEndConfigParts(doc, paging.filter((device) => NYQUIST.test(`${deviceField(device, "model")} ${wordsBy.get(device.id) ?? ""}`)));
  if (configs.qty > 0) t.add("nq.device", configs.qty, configs.words);
  // A warehouse job: the calculator's logistics line for lifts and site rules (Simon & Schuster, C4000 row 64).
  if (paging.some((device) => isWork(device) && WAREHOUSE.test(`${deviceField(device, "location")} ${device.description}`))) t.add("nq.logistics", 1);
}

/**
 * ATS signboards and their integrator, wireless, Bluetooth and Wi-Fi clocks, clock repeaters and Bluetooth bridges: no EDC calculator gives them hours, so each
 * takes the LENS tool's per-item install for a device on a sheetrock wall, and the integrator its assembly install
 * (rates.ts lens.sign, lens.integrator, lens.clock; an owner's call). Brigantine listed 122 clocks, 13 signs, 2
 * integrators and a repeater under No rate (blind test set 4, job 04).
 */
function schoolSystemsLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  // The integrator drawn beside LENS is no sign: it takes the integrator's install alone (lens-sign-typicals.ts).
  const integratorOnly = integratorOnlyIds(doc as never);
  for (const { device, role } of lensDevices(doc as never)) {
    if (role !== "ats" || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    if (!integratorOnly.has(device.id)) t.add("lens.sign", 1, ctx.tag(device));
    // X8 (or a job's own copy of it) holds the integrator too; X15, or a sign on no Typical, is the sign alone.
    if (typicalOfDevice(doc as never, device)?.library?.id === ATS_INTEGRATOR_ID) t.add("lens.integrator", 1, ctx.tag(device));
  }
  for (const { device, role } of clockDevices(doc as never)) {
    // Primex's Bluetooth and Wi-Fi clocks hang as a 900 MHz one does, and its Bluetooth bridge is one more device on the
    // wall: the same per-item install (Baxter ES, blind test set 9 job 02: Z11, Z12 and Z13 took no hours).
    if (!(isWireless(role) || isNetworkSynced(role) || role === "rpt" || role === "cbh") || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    t.add("lens.clock", 1, ctx.tag(device));
  }
}

const WAREHOUSE = /\b(warehouse|distribution cent(er|re)|loading dock|high[- ]bay)\b/i;

/**
 * New fiber backbones, as EDC's Fiber Optic Calculator prices them (rates.ts fiber.*): set-up, the cable bought times
 * its run factors, a sixth of an hour a connector, the enclosures, a third of an hour a strand to certify each run,
 * and the sum rounded up to whole hours (C11). A rack a new backbone lands in takes the Copper Calculator's rack row.
 * Linde Keasbey (blind test set 5 job 03) priced 15 h; Plot gave 0 h and an empty noRate.
 */
function fiberLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  const fibers = newFiberBackbones(doc as never);
  if (fibers.length === 0) return;
  const start = t.hoursSoFar("cabling");
  const runs = fibers.reduce((sum, one) => sum + one.count, 0);
  t.add("fiber.setup", 1);
  t.add("fiber.setup.runs", Math.ceil(runs / 5));
  // The cable bought, as the Bill of Materials buys it: each code's runs plus waste, in 50 ft steps (fiber-backbone.ts).
  const feetByCode = new Map<string, number>();
  const unmeasured: string[] = [];
  for (const one of fibers) {
    const feet = backboneCableFeet(doc as never, one.line, true);
    if (feet === null) unmeasured.push(one.where);
    else feetByCode.set(one.type.code, (feetByCode.get(one.type.code) ?? 0) + feet * one.count);
  }
  for (const where of unmeasured) t.miss("Network", "Fiber backbone cable", where, "No length yet: draw its route or type its length (plot riser backbone edit --length).");
  const bought = [...feetByCode.values()].reduce((sum, feet) => sum + fiberBuyFeet(feet), 0);
  if (bought > 0) {
    const factors = fiberRunFactors(doc, fibers, bought / runs);
    t.add("fiber.run", round2(bought * (1 + factors.total)));
    t.notes.push(`Fiber pulling counts ${bought.toLocaleString("en-US")} ft bought${factors.words.length ? `, plus ${factors.words.join(", ")}` : ""}.`);
  }
  t.add("fiber.connector", fibers.reduce((sum, one) => sum + one.strands * 2 * one.count, 0));
  t.add("fiber.test", fibers.reduce((sum, one) => sum + one.strands * one.count, 0));
  // The enclosures and racks in the closets a new backbone ends in: rack mount or on the wall, EDC's own (not by others).
  const ends = new Set(fibers.flatMap((one) => [one.line.fromClosetId, one.line.toClosetId]));
  for (const gear of wallFieldPlan(doc).gear) {
    if (!ends.has(gear.closet.key)) continue;
    const name = gear.closet.name;
    for (const item of gear.rack?.items ?? []) if (item.kind === "fiberEnclosure" && !item.byOthers) t.add("fiber.enclosure.rack", 1, name);
    for (const item of gear.wall) if (item.kind === "fiberEnclosure" && !item.byOthers) t.add("fiber.enclosure.wall", 1, name);
    if (gear.rack && !gear.rack.frame.byOthers && !ctx.racked.has(gear.closet.key)) {
      ctx.racked.add(gear.closet.key);
      t.add("cabling.rack", 1, name);
    }
  }
  // The calculator rounds its whole total up to the hour (C11).
  const hours = t.hoursSoFar("cabling") - start;
  const up = round2(Math.ceil(hours - 0.001) - hours);
  if (up > 0) t.add("fiber.round", up);
}

/**
 * The calculator's run factors (B8:F8), added to 1 and times the feet bought: the difficulty of the runs (B8), the
 * average run's length (C8), and armored or outdoor cable (D8). Plot reads the difficulty off the job: closets in two
 * buildings take "Riser Between Buildings - Conduit" (0.2), on two floors "Occupied Office area- Multiple floors" (0.5),
 * a warehouse in the job's or closets' words "Occupied Warehouse" (0.5), else "Occupied Office area- 1 floor" (0).
 */
function fiberRunFactors(doc: PlotDocument, fibers: readonly FiberBackbone[], averageBought: number): { total: number; words: string[] } {
  const words: string[] = [];
  const closets = closetPlanOf(doc as never).closets;
  const ends = closets.filter((closet) => fibers.some((one) => one.line.fromClosetId === closet.id || one.line.toClosetId === closet.id));
  const buildings = new Set(ends.map((closet) => (closet.building ?? "").trim().toLowerCase()));
  const floors = new Set(ends.map((closet) => closet.buildingFloor));
  const named = `${doc.project.name} ${systemsWords(doc)} ${ends.map((closet) => `${closet.name} ${closet.room ?? ""}`).join(" ")}`;
  let difficulty = 0;
  if (buildings.size > 1) (difficulty = 0.2), words.push("0.2 for a riser between buildings");
  else if (floors.size > 1) (difficulty = 0.5), words.push("0.5 for an occupied building on several floors");
  else if (WAREHOUSE.test(named)) (difficulty = 0.5), words.push("0.5 for an occupied warehouse");
  // C8 reads the average run, 85% of the cable bought for each run (row 26).
  const run = Math.round(FIBER_RUN_SHARE * averageBought);
  const length = run > 2000 ? 1.5 : run > 1400 ? 1.2 : run > 900 ? 0.9 : run > 500 ? 0.6 : run > 200 ? 0.3 : 0;
  if (length) words.push(`${length} for a ${run} ft average run`);
  const cable = fibers.map((one) => `${one.type.description} ${one.type.installation}`).join(" ");
  const jacket = /armou?red/i.test(cable) ? 0.2 : /outdoor/i.test(cable) && !/indoor/i.test(cable) ? 0.5 : 0;
  if (jacket) words.push(`${jacket} for ${jacket === 0.2 ? "armored" : "outdoor"} cable`);
  return { total: difficulty + length + jacket, words };
}
const CONFIG_PART = /^NQ-(P0100|E7010|E7030|T1\d00)\b/i;

/** The Nyquist boxes the Bill of Materials buys that E51 counts, less those already counted as Devices. */
function headEndConfigParts(doc: PlotDocument, devices: readonly Device[]): { qty: number; words: string } {
  const table = bomSchedule(doc as unknown as SetScheduleHost);
  const part = table.columns.findIndex((column) => column.key === "part");
  const qty = table.columns.findIndex((column) => column.key === "qty");
  const bought = new Map<string, number>();
  for (const group of table.groups) {
    if (/option/i.test(group.heading)) continue;
    for (const row of group.rows) {
      const number = (row.cells[part] ?? "").trim().toUpperCase();
      const match = CONFIG_PART.exec(number);
      if (match) bought.set(match[0], (bought.get(match[0]) ?? 0) + (Number(row.cells[qty]) || 0));
    }
  }
  for (const device of devices) {
    const match = CONFIG_PART.exec(deviceField(device, "model").trim().toUpperCase());
    if (match && bought.has(match[0])) bought.set(match[0], bought.get(match[0])! - 1);
  }
  const left = [...bought.entries()].filter(([, count]) => count > 0);
  return { qty: left.reduce((sum, [, count]) => sum + count, 0), words: left.map(([number, count]) => (count > 1 ? `${count} ${number}` : number)).join(", ") };
}

/**
 * A Nyquist head end that replaces a system already there: the job keeps, takes out or replaces paging Devices, or puts
 * the head end in the owner's existing rack (`closet wall --rack existing`), as Simon & Schuster's Crestron amps were.
 */
function replacesExistingSystem(doc: PlotDocument): boolean {
  const paging = doc.devices.filter((device) => categoryOf(doc, device) === "paging");
  if (paging.some((device) => ["existing", "remove", "replace", "relocate"].includes(statusOf(device)))) return true;
  return paging.some((device) => systemHead(doc, device) === "pa" && inOwnersRack(doc as never, device));
}

/**
 * An add-on to the owner's Nyquist system (paging-addon.ts) sets up his controller for each amplifier closet, and trains
 * once: EDC's Hawthorne proposal sells 2 "Config and Install of Nyquist System Controller" lines for its two amplifier
 * closets, 4 device configs (three amplifiers and the NQ-P0100) and one onsite training (blind test set 3 job 04, p.3).
 * The amplifiers are devices above; an NQ-P0100 typed under Other Items (`paging music`) is one more.
 */
function addOnLabor(doc: PlotDocument, t: Tally): void {
  if (!nyquistAddOn(doc as never)) return;
  for (const room of amplifierClosets(doc as never)) t.add("nq.controller", 1, room.closet.name);
  t.add("nq.training", 1);
  const preamps = (doc.bomItems ?? []).filter((item) => /^NQ-P0100$/i.test(item.partNumber.trim())).reduce((sum, item) => sum + Math.max(0, item.qty), 0);
  if (preamps > 0) t.add("nq.device", preamps, "NQ-P0100");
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
  const on = new Set(calculators);
  // Add alternates are priced on their own lines, after the base bid (labor/alternates.ts).
  return withAlternateLabor(doc, (one) => count(one, table, on).result(), tagNamer);
}

function count(doc: PlotDocument, table: LaborTable, on: ReadonlySet<LaborCalculatorId> | null): Tally {
  const t = new Tally(table, on);
  const runs = new Map<string, CableRun[]>();
  const drawn = new Map<string, CableRun[]>();
  const others = othersCodes(doc);
  for (const run of cableRunsOf(doc)) {
    drawn.set(run.deviceId, [...(drawn.get(run.deviceId) ?? []), run]);
    runs.set(run.deviceId, [...(runs.get(run.deviceId) ?? []), pulledByOthers(run, others) ? { ...run, byOthers: true as const } : run]);
  }
  const ctx: Ctx = { doc, t, runs, drawn, handled: new Set(), tag: tagNamer(doc), vkCabling: 0, strikeLeaves: 0, removalPriced: new Set(), racked: new Set() };
  const items = closetItems(doc);

  // Doors first: a door's reader, intercom, contact and REX are one door to the calculator.
  let doors = 0;
  let monitors = 0;
  const unmeasured: string[] = [];
  const othersLocks: string[] = [];
  const doorWords: string[] = [];
  const intercomClosets = new Set<string>();
  // Doors whose every worked Device the owner furnishes: installed, not set up (accessHead).
  const owned = { reader: 0, monitor: 0 };
  const ownersDoor = (door: AccessDoor) => door.members.filter((device) => isWork(device)).every((device) => isOwnerFurnished(device));
  const homeOf = (door: AccessDoor, kind: string | null) => {
    const closet = kind && door.own ? homeClosetOf(doc as never, door.lead) : null;
    if (closet) intercomClosets.add(closet.id);
  };
  for (const door of accessDoors(doc).flatMap((row) => splitLockDoors(doc, row))) {
    if (isGatewayDoor(doc, door)) {
      gatewayLabor(ctx, door);
      continue;
    }
    if (door.members.every((device) => isTamperTypical(deviceTypical(doc, device)))) {
      tamperLabor(ctx, door, unmeasured);
      continue;
    }
    const kind = doorLabor(ctx, door, unmeasured, othersLocks);
    homeOf(door, kind);
    t.scope = null;
    if (kind === "reader") doors += 1;
    if (kind === "monitor") monitors += 1;
    if (kind && ownersDoor(door)) owned[kind] += 1;
    if (kind) doorWords.push(...door.members.map((device) => wordsOf(doc, device, deviceTypical(doc, device))));
  }
  // A gateway on a Block of its own category (the guide's `block add --name GW --figure gateway --category "Wireless
  // Locks"`) is on no Door Schedule row, yet it is the same hub to the calculator: 2.5 h install and wiring and one
  // shielded run (South River ES calculator, blind test set 5 job 02: 26 hubs, C30 65 h, C33 52 h; Plot listed its 16
  // gateways under No rate).
  for (const device of doc.devices) {
    if (ctx.handled.has(device.id) || !isGatewaySpec(deviceTypical(doc, device)?.wiring)) continue;
    gatewayLabor(ctx, { lead: device, members: [device], reader: "", contact: "", rex: "", door: device.name });
  }
  // An intercom door with no panel in the job is still a door, every row of it (Beaufort: the TD53 is its own
  // controller, and the calculator counts its install, side, strike and wiring). With a panel, accessDoors has it.
  // So is an intercom door that lands on a panel port but on no Door Schedule row: OWNCS's A41, an Aiphone IX-DV door
  // on an MR52 (blind test 2 job 09 L2), took only the reader rows.
  const job = panelJob(doc as unknown as PanelHost);
  const landed = new Set(job.builds.flatMap((build) => build.landings.map((landing) => landing.door.id)));
  for (const door of job.doors) {
    const intercomOnPort = landed.has(door.id) && door.members.some((device) => categoryOf(doc, device) === "intercoms");
    if (door.exitOf || door.gateway || !(isIntercomDoor(door) || intercomOnPort) || door.members.some((device) => ctx.handled.has(device.id))) continue;
    const own: AccessDoor = { lead: door.lead, members: door.members, reader: door.lead.name, contact: "", rex: "", door: door.name, own: true };
    const kind = doorLabor(ctx, own, unmeasured, othersLocks);
    homeOf(own, kind);
    t.scope = null;
    if (kind === "reader") doors += 1;
    if (kind === "monitor") monitors += 1;
    if (kind && ownersDoor(own)) owned[kind] += 1;
    if (kind) doorWords.push(...door.members.map((device) => wordsOf(doc, device, deviceTypical(doc, device))));
  }
  // An intercom on no door still takes the reader rows, as the calculator's INTERCOM reader type.
  for (const device of doc.devices) {
    if (categoryOf(doc, device) !== "intercoms" || !isWork(device) || ctx.handled.has(device.id) || isStation(doc, device)) continue;
    ctx.handled.add(device.id);
    t.scope = "intercom";
    t.add(keptParts(device).has("reader") ? "ac.reader.keep" : statusOf(device) === "replace" ? "ac.reader.upgrade" : "ac.reader.new", 1, ctx.tag(device));
    if (statusOf(device) === "replace") ctx.removalPriced.add(device.id);
    t.add("ac.type.intercom", 1, ctx.tag(device));
    t.scope = null;
  }
  monitors += buttonLabor(ctx, unmeasured);
  accessHead(ctx, doors + ctx.strikeLeaves, monitors, doorWords.join(" "), intercomClosets, owned);
  // An intercom's master or desk station: its CAT 6A run (V2.1.3 C34), and once a job the intercom's mount (M28) and
  // set-up and test (M29). OWNCS's IX-MV7-W in Main Office 102 (blind test 2 job 09 listed the desk station as No rate).
  const stations = doc.devices.filter((device) => isWork(device) && !ctx.handled.has(device.id) && isStation(doc, device));
  for (const device of stations) {
    ctx.handled.add(device.id);
    intercomRuns(t, doc, ctx.runs.get(device.id) ?? [], ctx.tag(device));
  }
  // A tablet on the customer's Wi-Fi (Verkada's iPad desk station, no cable) answering an intercom that is its own door
  // controller is no master station to mount: EDC's Norwood and Beaufort (WHS, CMS) calculators buy ACCX-TBL-3 with no
  // M28 or M29 row; its set-up is the Verkada configuration line (blind test set 4 job 02, labor b). A wired master
  // station (OWNCS's IX-MV7-W) keeps both.
  const tabletOnly = ownIntercoms(ctx).length > 0 && stations.every((device) => newRunCount(ctx.drawn.get(device.id) ?? []) === 0);
  if (stations.length > 0 && !tabletOnly) {
    // Once a site, not once a job: EDC prices each school on its own calculator, M28 and M29 once on each (Beaufort's WHS
    // and CMS quote tools, one a school). Anchorage's three schools each have master stations (blind test set 10 job 02,
    // the engineer's T001 one-line: 6 masters at 3 schools), and one mount and one set-up for the job left two out.
    const doorStations = doc.devices.filter((device) => isWork(device) && !isOwnerFurnished(device) && !stations.includes(device) && (categoryOf(doc, device) === "intercoms" || (deviceTypical(doc, device)?.wiring?.parts ?? []).some((part) => part.kind === "intercom" && !part.existing && !part.byOthers)));
    const separate = sitesSeparate(doc as never);
    const siteOf = (device: Device): string => (separate ? deviceSite(doc as never, device).toUpperCase() : "");
    for (const site of [...new Set(stations.map(siteOf))]) {
      const here = stations.filter((device) => siteOf(device) === site);
      t.add("ac.intercom.mount", 1);
      if (here.every((device) => isOwnerFurnished(device))) continue;
      t.add("ac.intercom.setup", 1);
      // M29's 2 h covers a master and one door station; each station past those two takes its own hour (rates.ts).
      const setUp = [...here.filter((device) => !isOwnerFurnished(device)), ...doorStations.filter((device) => siteOf(device) === site)];
      for (const device of setUp.slice(2)) t.add("ac.intercom.station", 1, ctx.tag(device));
    }
    // A door station at a site with no master station of its own answers another site's: it still takes its hour.
    const answered = new Set(stations.map(siteOf));
    for (const device of doorStations) if (!answered.has(siteOf(device))) t.add("ac.intercom.station", 1, ctx.tag(device));
  }
  operatorHoles(ctx);
  intrusionLabor(ctx);
  commandKeypadLabor(ctx);
  videoLabor(ctx, items);
  liftPick(ctx);
  for (const device of doc.devices) {
    if (categoryOf(doc, device) !== "radios" || !isWork(device) || ctx.handled.has(device.id)) continue;
    ctx.handled.add(device.id);
    t.add("radio.mount", 1, ctx.tag(device));
    t.add("radio.setup", 1, ctx.tag(device));
  }
  pagingLabor(ctx, items);
  schoolSystemsLabor(ctx);
  fiberLabor(ctx);
  copperLabor(ctx);
  conduitLabor(ctx);
  demolitionLabor(ctx);
  trainingDays(doc, t);
  ownLines(doc, t);

  // Everything else EDC installs: no calculator covers it, so it shows as a hole, never a guess.
  const gearDevices = new Set(items.flatMap(({ items: boxes }) => boxes.flatMap((item) => (item.deviceId ? [item.deviceId] : []))));
  for (const device of doc.devices) {
    const block = findBlock(doc.stencil, device.blockId);
    const category = doc.stencil.categories.find((item) => item.id === block?.categoryId);
    if (!block || !category || NOT_WORK_CATEGORIES.has(category.id) || !isWork(device) || ctx.handled.has(device.id) || gearDevices.has(device.id)) continue;
    t.miss(category.name, block.name, ctx.tag(device), "No EDC calculator gives hours for this.");
  }

  if (doors + monitors > 0) {
    t.notes.push("Each door's wiring is counted as easy, with no trim, exit device or conduit work: the calculator leaves those to the site visit.");
    if (othersLocks.length) t.notes.push(`The lock is by others, so it adds no hours: ${othersLocks.join(", ")}.`);
    if (unmeasured.length) t.notes.push(`No cable length yet, so wiring distance adds no hours: ${unmeasured.join(", ")}.`);
  }
  return t;
}

const OPERATOR_PART = /\b(?:door|gate|barrier arm)?\s*operators?\b|\bsequencer\b/i;

/**
 * A door operator or vestibule sequencer the job furnishes (its Typical row not by others, not existing): EDC's access
 * calculators have no row for either, and no maker's sheet found gives install hours (LCN 4600 install guide, Locksmith
 * Ledger's LCN 6400 and low energy operator install write-ups; searched 2026-12-03), so each is listed under No rate with its doors, never guessed. Anchorage's three schools
 * replace operators and add sequencers (blind test set 10 job 02, ITB 2026-804 G001 door hardware schedule), which
 * took typed labor lines. Operators by others keep only the door's own wiring.
 */
function operatorHoles(ctx: Ctx): void {
  const { doc, t } = ctx;
  // A labor line of your own that names the sequencer or the operator prices it: the item leaves No rate (blind test set
  // 10 job 02 round 2 bug 3: the seven sequencers stayed under No rate after "Install and program the ADO sequencer").
  const own = (doc.labor?.lines ?? []).map((line) => `${line.task} ${line.per}`).join(" ");
  const priced = { sequencer: /\bsequencers?\b/i.test(own), operator: /\boperators?\b/i.test(own) };
  for (const device of doc.devices) {
    if (!isWork(device) || isOwnerFurnished(device)) continue;
    const typical = deviceTypical(doc, device);
    for (const row of typical?.parts ?? []) {
      if (row.byOthers || row.existing || !OPERATOR_PART.test(row.description)) continue;
      // A door that keeps its operator (`--keep operator`) installs none: the BOM buys none for it. Anchorage listed 7
      // operators under No rate where 5 stay (blind test set 10 job 02, round 3 bug 1).
      if (keepsRow(device, row, typical)) continue;
      const sequencer = /\bsequencer\b/i.test(row.description);
      if (sequencer ? priced.sequencer : priced.operator) continue;
      const item = sequencer ? "Vestibule sequencer" : "Door operator";
      t.miss("Access Control", item, ctx.tag(device), `No EDC calculator or maker's sheet gives install hours for a ${sequencer ? "sequencer" : "door operator"}. Add your own with labor line.`, (row.qty ?? 1) * (row.perLeaf ? deviceLeaves(device, deviceTypical(doc, device) ?? undefined) : 1));
    }
  }
}

/** Head-end gear typed onto the Demolition List with no Device (an old recorder, encoder or supply in a closet). */
type DemoItemLike = { readonly description?: string; readonly model?: string; readonly qty?: number; readonly closetId?: string; readonly room?: string };

const HEAD_END_WORDS = /\b(rack|cabinet|enclosure|recorder|dvr|nvr|encoder|decoder|amplifiers?|amps?|mixer|console|head[- ]?end|panel|controller|equipment|power supply|supply|supplies|(?:network|poe|ethernet|data) switch(?:es)?|ups|housing|patch|server|program|transformer|battery|batteries|charger)\b/i;

/**
 * A row typed in a room that is no closet (`demo add --room`) for a field device, not head-end gear: Ravenwood's 36 old
 * intercom phones in the classrooms (blind test set 10 job 03, the engineer's E101 to E105 demolition plans) took 36 h as
 * head-end boxes. Each is one device off the wall, the Device row's half hour. A rack or supply in a room (Baxter's intercom
 * program rack in Main Office 101) stays a head-end box.
 */
function roomDevice(item: DemoItemLike): boolean {
  return !(item.closetId ?? "").trim() && !!(item.room ?? "").trim() && !HEAD_END_WORDS.test(`${item.description ?? ""} ${item.model ?? ""}`);
}

/**
 * Taking old gear out (rates.ts demo.device, demo.headend): each Device on the Demolition List, a Remove or the old unit
 * a Replace takes off, that no calculator row already prices, and each head-end item typed onto that list. Fox Lane,
 * Begich and the Anchorage sites (blind test set 9 jobs 01, 03, 04) priced none of it.
 */
function demolitionLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  let count = 0;
  for (const device of demoDevices(doc as never)) {
    if (ctx.removalPriced.has(device.id) || NOT_WORK_CATEGORIES.has(categoryOf(doc, device))) continue;
    t.add(isHeadEnd(doc as never, device) || isPanelDevice(doc.stencil, device) ? "demo.headend" : "demo.device", 1, ctx.tag(device));
    count += 1;
  }
  // Rows typed straight onto the Demolition List, by closet (`demo add`), read loosely so a job without them opens as before.
  const typed = ((doc as { demoItems?: readonly DemoItemLike[] }).demoItems ?? []).filter((item) => item && typeof item === "object");
  for (const item of typed) {
    const qty = typeof item.qty === "number" && Number.isFinite(item.qty) && item.qty > 0 ? item.qty : 1;
    const words = `${item.description ?? ""} ${item.model ?? ""}`.trim();
    t.add(roomDevice(item) ? "demo.device" : "demo.headend", qty, words || "Demolition List");
    count += qty;
  }
  if (count > 0 && t.isOn("demolition")) t.notes.push("Demolition counts each item on the Demolition List that no calculator row prices: an old reader or keypad on its upgrade row and old controllers on the takeover row are already priced.");
}

/** Training half days the job sets (`labor set --training`): each system's training line takes that many. */
const TRAINING_RATES = ["ac.training", "ac.alarm.training", "nq.training", "vk.training"] as const;
function trainingDays(doc: PlotDocument, t: Tally): void {
  const days = doc.labor?.trainingHalfDays;
  if (days === undefined) return;
  const counted = TRAINING_RATES.filter((id) => t.has(id));
  if (counted.length === 0) return;
  for (const id of counted) t.setQty(id, days);
  t.notes.push(days === 0 ? "You set no training, so no training line counts." : `You set ${days} training half day${days === 1 ? "" : "s"} for each system that trains.`);
}

/** The designer's own lines (`labor line`): hours at a crew's dollars an hour, or flat dollars, times the quantity. */
function ownLines(doc: PlotDocument, t: Tally): void {
  for (const line of doc.labor?.lines ?? []) t.own.push(ownLaborLine(line, t));
}

/** One own line as the estimate prints it. Hours sell at its crew's rate (the job's own), else `perHour`, else the cabling crew's. */
export function ownLaborLine(line: OwnLine, t: { crewRate(id: string): number | null }): LaborLine {
  const perHour = line.hours !== undefined ? (line.perHour ?? t.crewRate(line.crew ?? OWN_DEFAULT_CREW) ?? 0) : null;
  const hours = line.hours !== undefined ? round2(line.hours * line.qty) : null;
  const dollars = line.hours !== undefined ? round2((hours ?? 0) * (perHour ?? 0)) : round2((line.dollars ?? 0) * line.qty);
  return {
    system: line.system, task: line.task, per: line.per, qty: line.qty, hoursEach: line.hours ?? null, hours, dollarsPerHour: perHour, dollarsEach: line.dollars ?? null,
    dollars, devices: [], rate: `${OWN_RATE}${line.id}`, source: line.note ? `Your own line: ${line.note}` : "Your own line", calculator: OWN_CALCULATOR, crew: line.hours !== undefined && line.perHour === undefined ? (line.crew ?? OWN_DEFAULT_CREW) : null,
  };
}

/** The crew an own line's hours sell at when it names none: the cabling crew, EDC's field crew for work no calculator prices. */
export const OWN_DEFAULT_CREW = "cabling";

/** The conduit row for a trade size; a route with no size is Plot's default 3/4". Null past 4". */
function conduitRate(size: string): string | null {
  const inches = tradeSizeInches(size) ?? 0.75;
  if (inches <= 0.75) return "cabling.conduit.075";
  if (inches <= 1) return "cabling.conduit.1";
  if (inches <= 1.25) return "cabling.conduit.125";
  if (inches <= 1.5) return "cabling.conduit.15";
  if (inches <= 2) return "cabling.conduit.2";
  if (inches <= 2.5) return "cabling.conduit.25";
  if (inches <= 3) return "cabling.conduit.3";
  if (inches <= 3.5) return "cabling.conduit.35";
  if (inches <= 4) return "cabling.conduit.4";
  return null;
}

/**
 * New conduit EDC runs, by trade size and length: each conduit route and each home run drawn with a trade size, a
 * stretch along an earlier route counted once (site-work.ts). Battery Parking Garage's 5,455 ft of RGS added no hours
 * (blind test set 6 job 01). A job with the GC's hand-holes leaves its site conduit to the GC (Hillsdale's legend), and
 * the owner's existing conduit is no new work, so neither counts.
 */
function conduitLabor(ctx: Ctx): void {
  const { doc, t } = ctx;
  if (doc.devices.some((device) => isHandhole(doc.stencil, device))) return;
  // Conduit another trade puts in (pathway --by others) is none of the job's work (blind test set 8 job 03).
  const work = siteWork(doc, doc.sections.flatMap((section) => section.sheets), { ownOnly: true });
  for (const row of work.conduit) {
    if (row.pullBoxes) t.add("cabling.pullbox", row.pullBoxes);
    if (row.feet === null || row.feet <= 0) continue;
    const rate = conduitRate(row.size);
    if (rate) t.add(rate, row.feet);
    else t.miss("Network", `Conduit ${row.size}`, row.pathways[0] ?? "", "Plot has labor units for conduit up to 4 in. only.", row.feet);
  }
  if (work.unmeasured.length) t.notes.push(`Conduit on a plan with no scale adds no hours: ${work.unmeasured.join(", ")}.`);
}

/** Every rate, for `plot labor rates` and the export's Rates tab. */
export function rateRows(table: LaborTable = laborTable().table) {
  return table.rates.map((rate) => {
    const crew = table.crews.find((item) => item.id === rate.crew);
    return { rate: rate.id, system: rate.system, task: rate.task, per: rate.per, hours: rate.hours ?? null, dollars: rate.dollars ?? null, crew: crew?.name ?? null, dollarsPerHour: crew?.dollarsPerHour ?? null, source: rate.source };
  });
}

export { LABOR_RATES };
