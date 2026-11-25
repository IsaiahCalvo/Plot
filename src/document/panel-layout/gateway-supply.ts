import { deviceField, lockPowerValue } from "../device.ts";
import { ALTRONIX_AL175, BATTERY_6AH, type Battery, type Supply } from "./catalog.ts";
import type { Landing, PanelBuild } from "./build.ts";

/**
 * A wireless lock gateway with its own 12 VDC supply beside it (Lock Power "at door"): the supply feeds that gateway
 * and every gateway after it on the bus, up to the next one with a supply of its own. Only the RS-485 pair runs on
 * from the panel (Allegion AD-400/401 RS-485 network architecture diagram 113237: PIM400-485s past the ones the panel
 * feeds are "powered from an external 12/24VDC power supply").
 *
 * Before this, the drop check and the BOM knew the supply, but the Cable Schedule, the Point Schedule, H01's Power
 * Budget and its notes still fed those gateways from the board supply (blind test 3 job 02 round 3, bug 1: DPS1 fed
 * "1 board, 5 hubs" where 3 were on the panel).
 *
 * The supply is the AL175ULX the BOM buys (EDC's hub power supply on Norwood, hub job 113 gap 2), at 12 VDC on one
 * 12 V battery: "Connect one (1) 12VDC battery" for 12 VDC (Altronix AL175ULX installation guide), and EDC's 12 V 6 Ah
 * battery (East Rockaway HS-MS calculator, Parts Calculator: "Standard Battery, 12V 6AH battery", two for each AL600
 * gateway supply). EDC's own East Rockaway gateway supplies are AL600ULACMCBs in the closets; that split is an owner's
 * call in docs/research/rule-evidence-audit.md.
 */

export interface GatewaySupply {
  /** "Supply at GW-1-04": the name the schedules and H01 give it. */
  readonly tag: string;
  /** The gateway it hangs beside. */
  readonly at: Landing["door"];
  /** That gateway and the ones after it on the bus that it powers, in chain order. */
  readonly feeds: readonly Landing["door"][];
  readonly product: Supply;
  readonly batteries: readonly Battery[];
}

export const GATEWAY_SUPPLY: Supply = { ...ALTRONIX_AL175, description: "Power Supply, 12 VDC 1.75 A, beside the Wireless Lock Gateway it powers" };
export const GATEWAY_SUPPLY_BATTERY: Battery = BATTERY_6AH;

export const gatewaySupplyName = (gateway: string): string => `Supply at ${gateway}`;

/** His "Lock Power: at door" on a gateway Device. */
export function gatewayOwnsSupply(door: Landing["door"]): boolean {
  return door.members.some((member) => lockPowerValue(deviceField(member, "lockPower")) === "At door");
}

/**
 * Each gateway on a Mercury or i-PRO reader port bus marked with the supply it runs on, when that is a supply of its
 * own and not the board supply; and the panel's list of those supplies. A Verkada panel already powers each chained
 * hub on its own (terminals.ts hubSupply), so it is left as it is.
 */
export function withGatewaySupplies(build: PanelBuild): PanelBuild {
  if (build.family !== "mercury" && build.family !== "ipro") return build;
  const buses = new Map<string, Landing[]>();
  for (const landing of build.landings) {
    if (landing.pimBus === undefined || landing.aux || !landing.board) continue;
    const key = `${landing.board.position}|${landing.port}`;
    buses.set(key, [...(buses.get(key) ?? []), landing]);
  }
  const marks = new Map<Landing, NonNullable<Landing["localPower"]>>();
  const supplies: GatewaySupply[] = [];
  for (const bus of buses.values()) {
    let current: { supply: GatewaySupply; feeds: Landing["door"][] } | null = null;
    for (const landing of [...bus].sort((a, b) => a.pimBus! - b.pimBus!)) {
      if (gatewayOwnsSupply(landing.door)) {
        const feeds: Landing["door"][] = [];
        current = { supply: { tag: gatewaySupplyName(landing.door.name), at: landing.door, feeds, product: GATEWAY_SUPPLY, batteries: [GATEWAY_SUPPLY_BATTERY] }, feeds };
        supplies.push(current.supply);
        marks.set(landing, { tag: current.supply.tag, here: true });
      } else if (current) {
        marks.set(landing, { tag: current.supply.tag, here: false });
      }
      if (current) current.feeds.push(landing.door);
    }
  }
  if (supplies.length === 0) return build;
  return { ...build, landings: build.landings.map((landing) => (marks.has(landing) ? { ...landing, localPower: marks.get(landing)! } : landing)), gatewaySupplies: supplies };
}
