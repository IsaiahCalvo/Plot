import { deviceField, type Device } from "../device.ts";
import { systemProduct } from "./products.ts";
import { isStrobe, isSupply, strobeProduct, type LensDevice, type LensRole } from "./lens-roles.ts";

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
      outputWords: "IP-1522LR relay (3 A) on a D-1384 3 A fuse",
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
      outputWords: "strobe circuit (A or B) on a 5 A fuse",
      batteryAh: P("battery-9").rating!,
      ups: ["DNA-510 announcer (its own 13.8 VAC adapter)", "AL1012ULXB (120 VAC in)"],
    };
  }
  return { psu: "Altronix AL1012ULXB", ratingA: P("al1012").rating!, base: [], outputs: 8, outputA: P("acm8").rating!, outputWords: "ACM8 output (2.5 A)", batteryAh: 0, ups: ["AL1012ULXB (120 VAC in)"] };
}

export type SupplyLoad = {
  readonly supply: LensDevice;
  readonly model: SupplyModel;
  readonly strobes: Device[];
  /** Wired Stopper LEDs fed from this supply. */
  readonly leds: Device[];
  /** Strobe amps per output, after Plot spreads the strobes. */
  readonly outputAmps: number[];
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
    return { supply, model, strobes: [], leds: [], outputAmps: Array(model.outputs).fill(0), baseA, totalA: baseA };
  });
  const chained: Device[] = [];
  const unknown: Device[] = [];
  const orphans: Device[] = [];
  const strobes = list.filter((x) => isStrobe(x.role)).map((x) => x.device);
  const add = (load: SupplyLoad, device: Device, amps: number, kind: "strobe" | "led") => {
    const mutable = load as { -readonly [K in keyof SupplyLoad]: SupplyLoad[K] };
    if (kind === "led") load.leds.push(device);
    else {
      load.strobes.push(device);
      const i = load.outputAmps.indexOf(Math.min(...load.outputAmps));
      load.outputAmps[i] = (load.outputAmps[i] ?? 0) + amps;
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
    const fits = loads.find((l) => l.totalA + amps <= l.model.ratingA * 0.8 && Math.min(...l.outputAmps) + amps <= l.model.outputA);
    const target = fits ?? [...loads].sort((a, b) => (a.totalA / a.model.ratingA) - (b.totalA / b.model.ratingA))[0];
    if (target) add(target, device, amps, "strobe");
    else orphans.push(device);
  }
  const head = loads.find((l) => l.supply.role !== "exp");
  for (const x of list) if (x.role === "ldbWired" && head) add(head, x.device, systemProduct("ldb-wired").steadyA!, "led");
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
