import { deviceField, lockPowerValue } from "../device.ts";
import { isExisting, isOwnerFurnished } from "../device-status.ts";
import { gatewayPartOf, hubChainsPower, isGatewaySpec } from "./wireless.ts";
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

/** The Verkada hubs' closet supply the BOM buys (set-schedules/bom.ts HUB_CLOSET_SUPPLY): its words on H01 and the schedules. */
export const HUB_CLOSET_PART = "AL600ULACMCB";
export const hubClosetSupplyName = (room: string): string => `Hub Supply in ${room}`;

/** The Verkada hub kinds that share the closet's hub supply: the ENGAGE hub (see withHubClosetSupply for the PIM). */
const CLOSET_FED_HUBS = /ACCX-HUB-GWE/i;

/**
 * A Verkada panel's hubs past the first on its bus take 12 VDC from one supply in the panel's closet, each on its own
 * fused output, on a home run beside their RS-485: EDC buys one Altronix AL600ULACMCB and a 12 V 6 Ah battery a closet.
 * - ENGAGE hubs (ACCX-HUB-GWE): South River ES calculator (blind test set 5 job 02: 4 for 4 closets), East Rockaway
 *   (blind test set 3 job 02: "local AL600 supply in each serving closet; provide each GWE an individual 12VDC feed on
 *   the same 18/4 cable"), Avon (hub job 05).
 * PIM hubs (ACCX-HUB-PIM) are not on it yet. EDC powers them the same way (South River ES design p.1 and p.2, the AD400
 * gateways on "12V + RS-485" from the closet AL600; New Hanover SOW Rev B: "18/2 unshielded (12 V power) cable runs
 * between remote PIMs and the AC12"), but test/kal612-fixes-59.test.ts and kal612-fixes-70.test.ts hold each PIM past
 * the first on its own AL175ULX ("Supply at GW-"), so that change waits for the owner (docs/research/rule-evidence-audit.md,
 * fixes 73). Add the PIM to CLOSET_FED_HUBS then; the BOM, H01, terminations and the Cable Schedule's E2 follow.
 * A lone hub past the first keeps its own AL175ULX where it hangs (hub job 115 gap 4, bughunt-8). A panel in no closet
 * room, a hub not on a plan, and a kept or owner's hub keep the old way. Marks each landing so fed (Landing.closetHubSupply).
 */
export function withHubClosetSupply(build: PanelBuild): PanelBuild {
  if (build.family !== "verkada" || build.panel.room.trim() === "") return build;
  const fed = build.landings.filter((l) => {
    if ((l.pimBus ?? 1) < 2 || l.localPower || l.board?.product.maker !== "Verkada" || !l.door.wiring || !isGatewaySpec(l.door.wiring) || hubChainsPower(l.door.wiring)) return false;
    if (!CLOSET_FED_HUBS.test(`${gatewayPartOf(l.door.wiring)?.productId ?? ""} ${gatewayPartOf(l.door.wiring)?.keyText ?? ""}`)) return false;
    const members = l.door.members.length ? l.door.members : [l.door.lead];
    return l.door.lead.placement.kind === "placed" && !members.some((m) => isExisting(m) || isOwnerFurnished(m));
  });
  if (fed.length < 2) return build;
  const marked = new Set(fed);
  return { ...build, landings: build.landings.map((l) => (marked.has(l) ? { ...l, closetHubSupply: true as const } : l)) };
}
