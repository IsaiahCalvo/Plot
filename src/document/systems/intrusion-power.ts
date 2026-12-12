import type { Device } from "../device.ts";
import { finding, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";
import { intrusionPlan, isWiredHead, isWirelessRole, type IntrusionPlan } from "./intrusion-points.ts";
import { AUX_SUPPLY } from "../typical-gen/presets/alarm-f141-parts.ts";
import { NAPCO_BATTERY_SETS } from "../typical-gen/presets/napco-alarm-parts.ts";

/**
 * The power budget of a DSC or Bosch panel's own supply (KAL-612 fixes 141). Blind test set 9 job 03: 50 glass breaks,
 * 25 motions, 3 B942 keypads and 15 B208 modules draw about 3.0 A on the B9512G's 1.4 A +AUX POWER, and nothing said so.
 * - Bosch B9512G: +AUX POWER and SDI2 give 12 VDC at 1.4 A in all (quick installation guide); a B520 adds 2.0 A of SDI2
 *   and AUX power and draws 15 mA from SDI2, eight on a B9512G (B520 data sheet).
 * - DSC HS2128: AUX gives 700 mA in all, shared with Corbus and the PGMs (install guide p3); an HSM2300 adds 1 A (DSC
 *   power supply and output module instructions v1.1).
 * Each Device draws what its Typical's own parts say (drawMa: B208 35, B942 300 in alarm, motion 25, glass break 23,
 * HSM2108 30, HS2LCD 105); parts drawn in the closet as the far end do not count twice. Sirens ride the panel's own
 * outputs (Output A, the Bell output) and are left out, as are wireless parts.
 */
// NAPCO GEMC-255: aux and remote bus 1.4 A combined standby (data sheet WI1886; KAL-612 fixes 161).
export const PANEL_AUX_MA: Readonly<Record<Family, number>> = { bosch: 1400, dsc: 700, napco: 1400 };
/** B520 modules a B9512G takes (B520 data sheet: "Up to 8 modules"). */
// NAPCO lists no limit for its burg bus supplies; Plot allows 4, as DSC (owner's call, rule-evidence-audit.md fixes 161).
const SUPPLIES_PER_PANEL: Readonly<Record<Family, number>> = { bosch: 8, dsc: 4, napco: 4 };
/** An added module with no Typical in the job yet: what its data sheet says it draws. */
const ADDED_MA: Readonly<Record<Family, number>> = { bosch: 35, dsc: 30, napco: 60 };
type Family = "bosch" | "dsc" | "napco";

export type AlarmPower = {
  readonly panel: Device;
  readonly family: Family;
  readonly capacityMa: number;
  readonly drawMa: number;
  /** Power supply modules the panel needs past its own supply (B520 or HSM2300), at most the panel's limit. */
  readonly supplies: number;
  /** More needed than the panel takes. */
  readonly short: boolean;
  /** B299 POPEX modules its single-point modules need. */
  readonly popex: number;
  /** A NAPCO panel's GEMC-BSLC modules past the one in its kit: one more past 126 points on its loops (WI1648). */
  readonly bslc?: number;
  /**
   * A NAPCO panel's own 12 V 7 Ah batteries, from NAPCO's 24-hour standby chart for what its own supply carries (the rest
   * rides the added supplies, each with its own batteries). Plot counts the 12 V draw as 24 V current, one for one, the
   * safe side (KAL-612 fixes 167 item 3).
   */
  readonly batteries?: number;
};

type Host = Pick<SystemHost, "stencil" | "typicals" | "devices">;

/** What one Device draws from its panel's supply, from its Typical's own parts. */
function drawOf(host: Host, device: Device, family: Family, added: boolean): number {
  const typical = typicalOfDevice(host, device);
  const parts = typical?.wiring?.parts ?? [];
  const own = parts.filter((part) => part.role !== "remote" && (part.drawMa ?? 0) > 0).reduce((sum, part) => sum + (part.drawMa ?? 0), 0);
  return own || (added ? ADDED_MA[family] : 0);
}

/** Each DSC or Bosch panel's budget. */
export function alarmPower(host: Host, plan: IntrusionPlan = intrusionPlan(host)): AlarmPower[] {
  const added = new Set(plan.added.map((one) => one.device.id));
  return plan.points.filter((p) => p.role === "bp").flatMap((head): AlarmPower[] => {
    const family = isWiredHead(host, head.device);
    if (!family) return [];
    const mine = plan.points.filter((p) => p.panel === head.device.name && p.role !== "bp" && p.role !== "ss" && !isWirelessRole(p.role) && p.board);
    const drawMa = mine.reduce((sum, p) => sum + drawOf(host, p.device, family, added.has(p.device.id)), 0);
    const capacityMa = PANEL_AUX_MA[family];
    const supply = AUX_SUPPLY[family];
    let supplies = 0;
    while (drawMa + supplies * supply.draw > capacityMa + supplies * supply.ma) supplies += 1;
    const limit = SUPPLIES_PER_PANEL[family];
    // Every B299 its POPITs need, beside the panel or added in another closet (intrusion-points.ts).
    const popex = family === "bosch" ? (plan.popexes ?? []).filter((one) => one.panel === head.device.name).length : 0;
    // A NAPCO panel's points on BSLC loop 2 need a second GEMC-BSLC module in the panel.
    const bslc = family === "napco" && plan.points.some((p) => p.panel === head.device.name && p.input === "BSLC 2") ? 1 : 0;
    const standby = Math.min(drawMa, capacityMa);
    const batteries = family === "napco" ? (NAPCO_BATTERY_SETS.find((set) => standby <= set.standbyMa) ?? NAPCO_BATTERY_SETS.at(-1)!).batteries : 0;
    return [{ panel: head.device, family, capacityMa, drawMa, supplies: Math.min(supplies, limit), short: supplies > limit, popex, ...(bslc ? { bslc } : {}), ...(batteries ? { batteries } : {}) }];
  });
}

const mA = (n: number): string => `${n.toLocaleString("en-US")} mA`;

/** A note per panel whose own supply is too small: what it gives, what is drawn, and what Plot buys for the rest. */
export function alarmPowerChecks(host: Host): SystemFinding[] {
  return alarmPower(host).flatMap((one): SystemFinding[] => {
    if (one.supplies === 0 && !one.short) return [];
    const supply = AUX_SUPPLY[one.family];
    const output = one.family === "bosch" ? "+AUX POWER" : one.family === "napco" ? "aux and burg bus power" : "AUX output";
    const buys = `${one.supplies} ${supply.part} power supply module${one.supplies === 1 ? "" : "s"} (${supply.ma / 1000} A each, with ${one.supplies === 1 ? "its" : "their"} transformer and ${one.family === "napco" ? "batteries" : "battery"})`;
    if (one.short) return [finding("alarm", "fail", `power-${one.panel.name}`, `${one.panel.name}'s ${output} gives ${mA(one.capacityMa)}, and its keypads, modules and detectors draw ${mA(one.drawMa)}. Even ${buys} is not enough. Add a panel, or type another panel in some Devices' Panel field.`, [one.panel])];
    return [finding("alarm", "info", `power-${one.panel.name}`, `${one.panel.name}'s ${output} gives ${mA(one.capacityMa)}, and its keypads, modules and detectors draw ${mA(one.drawMa)}. The Bill of Materials buys ${buys} for the rest.`, [one.panel])];
  });
}
