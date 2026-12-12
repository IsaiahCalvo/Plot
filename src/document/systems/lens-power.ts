import { floorLabel } from "../floor-label.ts";
import { deviceField, type Device } from "../device.ts";
import { systemProduct } from "./products.ts";
import { isStrobe, isSupply, lensHeadFor, strobeProduct, type LensDevice, type LensRole } from "./lens-roles.ts";

/**
 * The LENS power model (docs/reference/lens-design.md 5 and 8): each head end
 * and expansion is a 12 VDC Altronix supply with the fixed loads it really
 * feeds (I/O modules, dialer) and a few fused strobe outputs. Parts on their
 * own AC adapters (the InformaCast Fusion server, the DNA-510, the ATS
 * integrator) plug into the UPS and never count against the 12 V supply or
 * its battery. Strobes count at the current Tomar gives with the lamp
 * running its flash pattern. A strobe lands
 * on the supply its Panel field names; a blank Panel lands on the first
 * supply with room, head ends first (Plot's fill order), so a new job checks
 * before anyone types a Panel.
 */

export type SupplyModel = {
  readonly psu: string;
  readonly ratingA: number;
  /** Loads that are always on, amps, with their words. */
  readonly base: readonly { readonly what: string; readonly amps: number; readonly estimate?: string }[];
  readonly outputs: number;
  readonly outputA: number;
  readonly outputWords: string;
  /** Battery amp-hours, or 0 when the cabinet has none. */
  readonly batteryAh: number;
  /** What plugs into the 1500 VA UPS from this cabinet (its own AC adapter or line cord). */
  readonly ups: readonly string[];
};

const P = systemProduct;

export function supplyModel(role: "headIp" | "head2" | "exp", evacuate: boolean): SupplyModel {
  if (role === "headIp") {
    const io = evacuate ? 3 : 2;
    return {
      psu: "Altronix AL400ULXB2",
      ratingA: P("al400").rating!,
      base: [
        { what: `${io} IP-1522LR modules`, amps: P("ip1522").steadyA! * io },
        { what: "K-202-DVA dialer", amps: P("k202").steadyA! },
      ],
      outputs: 2,
      outputA: 3,
      outputWords: "IP-1522LR relay and D-1384 fuse",
      batteryAh: P("battery-9").rating!,
      ups: ["InformaCast Fusion server (its own AC adapter)", "AL400ULXB2 (120 VAC in)"],
    };
  }
  if (role === "head2") {
    return {
      psu: "Altronix AL1012ULXB",
      ratingA: P("al1012").rating!,
      base: [
        { what: "LENS-2 board", amps: 0.25, estimate: "LENS-2 board draw is not published; Plot counts 0.25 A" },
        { what: "K-202-DVA dialer", amps: P("k202").steadyA! },
      ],
      outputs: 2,
      outputA: 5,
      outputWords: "strobe circuit (A or B) and its fuse",
      batteryAh: P("battery-9").rating!,
      ups: ["DNA-510 announcer (its own 13.8 VAC adapter)", "AL1012ULXB (120 VAC in)"],
    };
  }
  return { psu: "Altronix AL1012ULXB", ratingA: P("al1012").rating!, base: [], outputs: 8, outputA: P("acm8").rating!, outputWords: "ACM8 output", batteryAh: 0, ups: ["AL1012ULXB (120 VAC in)"] };
}

export type SupplyLoad = {
  readonly supply: LensDevice;
  readonly model: SupplyModel;
  readonly strobes: Device[];
  /** Wired Stopper LEDs fed from this supply. */
  readonly leds: Device[];
  /** Strobe amps per output, after Plot spreads the strobes. */
  readonly outputAmps: number[];
  /** The output (1-based) each strobe lands on, by Device id. */
  readonly outputOf: Map<string, number>;
  readonly baseA: number;
  readonly totalA: number;
};

export type LensPower = {
  readonly loads: SupplyLoad[];
  /** Strobes whose Panel names another strobe (daisy-chained), or names nothing Plot knows. */
  readonly chained: Device[];
  readonly unknown: Device[];
  /** Strobes with no supply at all (no head end in the job). */
  readonly orphans: Device[];
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function lensPower(list: readonly LensDevice[]): LensPower {
  const supplies = list.filter((x) => isSupply(x.role)).sort((a, b) => rank(a.role) - rank(b.role) || a.device.name.localeCompare(b.device.name, undefined, { numeric: true }));
  const evacuate = list.some((x) => x.role === "bb4");
  const loads: SupplyLoad[] = supplies.map((supply) => {
    const model = supplyModel(supply.role as "headIp" | "head2" | "exp", evacuate);
    const baseA = model.base.reduce((s, b) => s + b.amps, 0);
    return { supply, model, strobes: [], leds: [], outputAmps: Array(model.outputs).fill(0), outputOf: new Map(), baseA, totalA: baseA };
  });
  const chained: Device[] = [];
  const unknown: Device[] = [];
  const orphans: Device[] = [];
  const strobes = list.filter((x) => isStrobe(x.role)).map((x) => x.device);
  const buildingOf = new Map(list.map((x) => [x.device.id, (x.building ?? "").trim().toLowerCase()]));
  const building = (device: Device) => buildingOf.get(device.id) ?? "";
  const add = (load: SupplyLoad, device: Device, amps: number, kind: "strobe" | "led") => {
    const mutable = load as { -readonly [K in keyof SupplyLoad]: SupplyLoad[K] };
    if (kind === "led") load.leds.push(device);
    else {
      load.strobes.push(device);
      const i = load.outputAmps.indexOf(Math.min(...load.outputAmps));
      load.outputAmps[i] = (load.outputAmps[i] ?? 0) + amps;
      load.outputOf.set(device.id, i + 1);
    }
    mutable.totalA = load.totalA + amps;
  };
  const named = (device: Device) => deviceField(device, "panel").trim();
  const auto: Device[] = [];
  for (const device of strobes) {
    const panel = named(device);
    if (!panel) { auto.push(device); continue; }
    const hit = loads.find((l) => same(l.supply.device.name, panel)) ?? loads.find((l) => same(roleTag(l.supply.role), panel));
    if (hit) { add(hit, device, strobeProduct(device).steadyA!, "strobe"); continue; }
    if (list.some((x) => isStrobe(x.role) && same(x.device.name, panel))) chained.push(device);
    else unknown.push(device);
    auto.push(device);
  }
  for (const device of auto) {
    const amps = strobeProduct(device).steadyA!;
    // A strobe's home run stays in its building: a supply in the strobe's own building first
    // (CPC High Point: Health Services strobes went to the MDF in Admin). A building with no
    // supply of its own runs to the head end's, as the campus backbone carries it.
    const here = building(device);
    const own = here ? loads.filter((l) => building(l.supply.device) === here) : [];
    const pool = own.length ? own : loads;
    const fits = pool.find((l) => l.totalA + amps <= l.model.ratingA * 0.8 && Math.min(...l.outputAmps) + amps <= l.model.outputA);
    const target = fits ?? [...pool].sort((a, b) => (a.totalA / a.model.ratingA) - (b.totalA / b.model.ratingA))[0];
    if (target) add(target, device, amps, "strobe");
    else orphans.push(device);
  }
  // A wired Stopper's LED draws from its own school's head end, not the first in the job (KAL-689).
  const heads = loads.filter((l) => l.supply.role !== "exp");
  const headOf = (x: LensDevice) => lensHeadFor(heads.map((l) => ({ load: l, building: l.supply.building, site: l.supply.site })), x)?.load;
  for (const x of list) {
    const head = x.role === "ldbWired" ? headOf(x) : undefined;
    if (head) add(head, x.device, systemProduct("ldb-wired").steadyA!, "led");
  }
  return { loads, chained, unknown, orphans };
}

function rank(role: LensRole): number {
  return role === "headIp" || role === "head2" ? 0 : 1;
}

function roleTag(role: LensRole): string {
  return role === "exp" ? "EXP" : role === "head2" ? "LENS-2" : "LENS IP";
}

/** Amp-hours the battery needs: 4 hours standby, 15 minutes in alarm, 80% usable (lens-design.md 8, check 4). */
export function batteryNeedAh(standbyA: number, alarmA: number): number {
  return (standbyA * 4 + alarmA * 0.25) / 0.8;
}

/** Ohms per 1,000 ft of one conductor. */
export const OHMS_PER_KFT: Readonly<Record<number, number>> = { 14: 2.53, 16: 4.02, 18: 6.39, 20: 10.15, 22: 16.14, 24: 25.67 };

/** Volts lost on a two-wire run: I x 2 x L x R. */
export function voltageDrop(amps: number, feet: number, gauge: number): number {
  return (amps * 2 * feet * (OHMS_PER_KFT[gauge] ?? OHMS_PER_KFT[18]!)) / 1000;
}

/**
 * One expansion count for the whole job (ruling 2026-10-03, decisions audit 3
 * C6): the checker, the LENS schedule, the riser and the wall layout all read
 * this. When the strobes pass what the supplies on the plan hold at 80%, Plot
 * adds LENS expansions (EXP-f-01 on the head end's floor, after any EXP on the
 * plan) until they fit. A head end whose Model says "No EXP" gets none, and
 * the overload stays a must-fix.
 */
export type LensPlan = LensPower & {
  /** Expansions Plot adds, in order: stand-ins with ids starting "virtual:". */
  readonly added: readonly Device[];
  /** False when a head end's Model says "No EXP". */
  readonly autoAllowed: boolean;
  /** The floor the cabinets sit on (the EXP tags carry it). */
  readonly floor: number;
};

const MAX_AUTO_EXP = 20;

/**
 * EDC's LENS-2 base package takes up to 14 strobes before it needs an expansion: the LENSBASE2A quote line says "Need
 * to add LENSEXP-1 and/or LENSEXP-2 to expand beyond 14-24 strobes", and its punch block holds 7 a circuit. Amity's
 * Bethany design runs 12 RECT-37 on one LENSBASE2A with no expansion (blind test 04, LENS Bethany p2; KAL-694), though
 * Tomar's 0.79 A each puts the supply just past 100%. Up to here Plot asks, and adds no cabinet the sale does not have.
 */
export const LENS2_BASE_STROBES = 14;

/** A LENS-2 base past 100% of its supply on 14 strobes or fewer: EDC sells it so, so it is a question, not an added cabinet. */
export const baseHoldsStrobes = (load: Pick<SupplyLoad, "supply" | "strobes">): boolean => load.supply.role === "head2" && load.strobes.length <= LENS2_BASE_STROBES;

export const isVirtual = (device: Device): boolean => device.id.startsWith("virtual:");

/** "No EXP" (or "no expansion") in a head end's Model: the user wants no expansion added. */
export const forbidsExp = (device: Device): boolean => /\bno[\s-]*(exp|expansions?)\b/i.test(deviceField(device, "model"));

/** The LENS cabinets' floor: the head end's, else the floor with the most LENS Devices (lowest on a tie). */
export function lensFloor(list: readonly LensDevice[]): number {
  const head = list.find((x) => x.role === "headIp" || x.role === "head2");
  if (head) return head.device.buildingFloor;
  const counts = new Map<number, number>();
  for (const x of list) counts.set(x.device.buildingFloor, (counts.get(x.device.buildingFloor) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 1;
}

/** True when a supply or one of its outputs is past its limit, or a strobe has no supply. */
export function lensOver(power: LensPower): boolean {
  return power.loads.some((l) => l.totalA > l.model.ratingA * 0.8 + 1e-9 || l.outputAmps.some((a) => a > l.model.outputA + 1e-9)) || power.orphans.length > 0;
}

/** A stand-in Device: a copy of a LENS Device with a new tag and no fields. */
export function virtualDevice(like: Device, tag: string): Device {
  return { ...like, id: `virtual:${tag}`, name: tag, fields: {} } as Device;
}

export function lensPlan(list: readonly LensDevice[], floorOverride?: number): LensPlan {
  const floor = floorOverride ?? lensFloor(list);
  const heads = list.filter((x) => x.role === "headIp" || x.role === "head2");
  const autoAllowed = !heads.some((h) => forbidsExp(h.device));
  const work: LensDevice[] = [...list];
  let power = lensPower(work);
  const added: Device[] = [];
  const taken = new Set(list.map((x) => x.device.name.toUpperCase()));
  let n = 1;
  const nextTag = () => {
    let tag = `EXP-${floorLabel(floor)}-${String(n).padStart(2, "0")}`;
    while (taken.has(tag.toUpperCase())) tag = `EXP-${floorLabel(floor)}-${String(++n).padStart(2, "0")}`;
    n++;
    return tag;
  };
  const canGrow = heads.length > 0 && autoAllowed && list.some((x) => isStrobe(x.role));
  // A building (or own site) that already has an expansion on the plan keeps it: a supply past 80% there is a warning
  // to move strobes, not a second cabinet EDC's design never drew (job 127 gap 2). Past 100% Plot still adds one.
  const placedExp = new Set(list.filter((x) => x.role === "exp").map((x) => (x.building ?? "").trim().toLowerCase()));
  const needs = (p: LensPower) => p.loads.find((l) => (l.totalA > l.model.ratingA + 1e-9 && !baseHoldsStrobes(l)) || l.outputAmps.some((a) => a > l.model.outputA + 1e-9))
    // A LENS-2 base runs its strobes on its own two 5 A circuits past 80%, as EDC's designs do (Lavallette, hub job 131
    // gap 1: ten RECT-37 on one LENS 2, no expansion): a warning there, an expansion only past 100%.
    ?? p.loads.find((l) => l.totalA > l.model.ratingA * 0.8 + 1e-9 && l.supply.role !== "head2" && !placedExp.has((l.supply.building ?? "").trim().toLowerCase()));
  while (canGrow && (power.orphans.length > 0 || needs(power)) && added.length < MAX_AUTO_EXP) {
    const over = needs(power)?.supply;
    const near = over && over.role !== "exp" ? over : heads.find((h) => (h.building ?? "") === (over?.building ?? "")) ?? heads[0]!;
    const exp = virtualDevice(near.device, nextTag());
    const added1: LensDevice = { device: exp, role: "exp", building: near.building, site: near.site };
    const next = lensPower([...work, added1]);
    // An expansion nothing lands on fixes nothing (strobes pinned by Panel): stop.
    if (!next.loads.find((l) => l.supply.device.id === exp.id)?.strobes.length) break;
    work.push(added1);
    added.push(exp);
    power = next;
  }
  return { ...power, added, autoAllowed, floor };
}

/** Where a strobe's home run lands: the cabinet and its output, as the wall layout hangs them. */
export type LensLanding = { readonly supply: string; readonly output: string };

const landingCache = new WeakMap<object, Map<string, LensLanding>>();

/** Each strobe's landing, from the one LENS plan; cached on the host's Device list. */
export function lensLandings(list: () => readonly LensDevice[], key: object): Map<string, LensLanding> {
  const hit = landingCache.get(key);
  if (hit) return hit;
  const plan = lensPlan(list());
  const out = new Map<string, LensLanding>();
  for (const load of plan.loads) {
    const exp = load.supply.role === "exp";
    for (const s of load.strobes) {
      const n = load.outputOf.get(s.id) ?? 1;
      out.set(s.id, { supply: load.supply.device.name, output: exp ? `ACM8 output ${n}` : load.supply.role === "head2" ? `Strobe circuit ${n === 1 ? "A" : "B"}` : `Strobe output ${n} (IP-1522LR relay, D-1384 fuse)` });
    }
  }
  landingCache.set(key, out);
  return out;
}
