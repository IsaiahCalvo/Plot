import { deviceField, lockPowerValue } from "../device.ts";
import { isExisting, isOwnerFurnished } from "../device-status.ts";
import { gatewayPartOf, hubChainsPower, isGatewaySpec } from "./wireless.ts";
import { ALTRONIX_AL175, BATTERY_6AH, BATTERY_7AH, type Battery, type Supply } from "./catalog.ts";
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

/** The Verkada hub kinds that share the closet's hub supply: the ENGAGE hub and the PIM hub (see withHubClosetSupply). */
const CLOSET_FED_HUBS = /ACCX-HUB-(GWE|PIM)/i;

/**
 * A Verkada panel's hubs past the first on its bus take 12 VDC from one supply in the panel's closet, each on its own
 * fused output, on a home run beside their RS-485: EDC buys one Altronix AL600ULACMCB and a 12 V 6 Ah battery a closet.
 * - ENGAGE hubs (ACCX-HUB-GWE): South River ES calculator (blind test set 5 job 02: 4 for 4 closets), East Rockaway
 *   (blind test set 3 job 02: "local AL600 supply in each serving closet; provide each GWE an individual 12VDC feed on
 *   the same 18/4 cable"), Avon (hub job 05).
 * - PIM hubs (ACCX-HUB-PIM), the same way (KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-59, -70 and
 *   -73, which held each PIM past the first on its own AL175ULX): South River ES design p.1 and p.2, the AD400 gateways
 *   on "12V + RS-485" from the closet AL600; New Hanover SOW Rev B: "18/2 unshielded (12 V power) cable runs between
 *   remote PIMs and the AC12". New Hanover's page asks "each additional PIM" its own 12 VDC supply, and one fused
 *   AL600 output a hub gives each its own feed.
 * A lone hub past the first keeps its own AL175ULX where it hangs (hub job 115 gap 4, bughunt-8). A panel in no closet
 * room, a hub not on a plan, and a kept or owner's hub keep the old way. Marks each landing so fed (Landing.closetHubSupply).
 */
export function withHubClosetSupply(build: PanelBuild): PanelBuild {
  const fed = closetHubCandidates(build);
  if (fed.length < 2) return build;
  return markClosetFed(build, fed);
}

/** The hubs past the first on a Verkada panel in a closet room that the closet's hub supply can feed. */
function closetHubCandidates(build: PanelBuild): Landing[] {
  if (build.family !== "verkada" || build.panel.room.trim() === "") return [];
  return build.landings.filter((l) => {
    if ((l.pimBus ?? 1) < 2 || l.localPower || l.board?.product.maker !== "Verkada" || !l.door.wiring || !isGatewaySpec(l.door.wiring) || hubChainsPower(l.door.wiring)) return false;
    if (!CLOSET_FED_HUBS.test(`${gatewayPartOf(l.door.wiring)?.productId ?? ""} ${gatewayPartOf(l.door.wiring)?.keyText ?? ""}`)) return false;
    const members = l.door.members.length ? l.door.members : [l.door.lead];
    return l.door.lead.placement.kind === "placed" && !members.some((m) => isExisting(m) || isOwnerFurnished(m));
  });
}

function markClosetFed(build: PanelBuild, fed: readonly Landing[]): PanelBuild {
  const marked = new Set(fed);
  return { ...build, landings: build.landings.map((l) => (marked.has(l) ? { ...l, closetHubSupply: true as const } : l)) };
}

/**
 * The closet's hub supply, as Altronix rates the AL600ULACMCB: 6 A at 12 VDC to the ACM8CB, and eight PTC outputs rated
 * 2 A each (Altronix ACMCB Series installation guide), one output a hub.
 */
export const HUB_CLOSET_AMPS = 6;
/**
 * The closet hub supply's battery, from the supply maker's own advice: Altronix says "Connect one (1) 12VDC battery ...
 * for 12VDC operation", sealed lead acid or gel (ACMCB Series installation guide), and sells the BT126, 12 VDC 7 Ah, for
 * it (altronix.com/products/BT126). EDC's calculators buy a generic "12V 6AH battery" (South River ES, East Rockaway),
 * which named no maker or part, so the BOM read TBD (blind test set 5 job 02 round 5, gap 5).
 */
export const HUB_CLOSET_BATTERY: Battery = BATTERY_7AH;
export const HUB_CLOSET_OUTPUTS = 8;
/** A hub's draw at 12 VDC: its part's own, else the ENGAGE GWE's 330 mA (Schlage data sheet 110842). */
export const hubDrawMa = (landing: Landing): number => (landing.door.wiring?.parts ?? []).reduce((sum, part) => sum + (part.drawMa ?? 0), 0) || 330;
/** AL600ULACMCB supplies for hubs drawing `mA` on `outputs` outputs: one more per 6 A or per 8 outputs. */
export const hubClosetSupplies = (mA: number, outputs: number): number => (outputs === 0 ? 0 : Math.max(Math.ceil(mA / 1000 / HUB_CLOSET_AMPS), Math.ceil(outputs / HUB_CLOSET_OUTPUTS)));

/**
 * A lone ENGAGE hub past the first on its panel takes the hub supply in its panel's closet when that closet already has
 * one, or when two lone ones in one closet can share one, instead of an AL175ULX by the hub. A ninth hub buys a second
 * AL600 (one per 8 outputs or 6 A, as Altronix rates the ACM8CB), whatever the panel split: it once kept an AL175ULX when
 * the first AL600 was full (KAL-612 fixes 158; owner OK 2026-12-02 to change kal612-fixes-80; South River ES sizes its
 * closet AL600s by amps, "Estimated 2.5/6A Total Draw", design p.3, and buys no AL175ULX for an ENGAGE hub; East
 * Rockaway asks "an individual 12VDC feed" for each GWE from local AL600s). EDC buys one AL600ULACMCB and battery a closet for all the closet's hubs, and no AL175ULX
 * (South River ES calculator and design p.1 and p.2 closet boxes, blind test set 5 job 02; round 5 gap 5: Plot bought
 * 2 AL175ULX by GW-1-09 and GW-2-13 while each closet's AL600 had about 5 A spare). A closet with no other hub supply
 * keeps the lone hub's AL175ULX where it hangs (hub job 115 gap 4, test/kal612-fixes-73.test.ts).
 */
export function shareHubClosetSupply(builds: readonly PanelBuild[]): PanelBuild[] {
  const out = [...builds];
  const rooms = new Map<string, number[]>();
  out.forEach((build, index) => {
    const room = build.family === "verkada" ? build.panel.room.trim().toLowerCase() : "";
    if (room) rooms.set(room, [...(rooms.get(room) ?? []), index]);
  });
  for (const list of rooms.values()) {
    const fed = list.flatMap((index) => out[index]!.landings.filter((l) => l.closetHubSupply));
    const lone = list.flatMap((index) => {
      const own = closetHubCandidates(out[index]!);
      return own.length === 1 && !own[0]!.closetHubSupply ? [{ index, landing: own[0]! }] : [];
    });
    if (lone.length === 0 || fed.length + lone.length < 2) continue;
    // Every lone hub joins, even past a full supply: the closet then buys one more AL600 per 8 hubs or 6 A
    // (hubClosetSupplies), never an AL175ULX beside the closet's AL600s (KAL-612 fixes 158).
    for (const { index, landing } of lone) out[index] = markClosetFed(out[index]!, [landing]);
  }
  return out;
}

/** One AL600ULACMCB a closet's hubs take, as the BOM buys it and H01's Power Budget prints it. */
export type HubClosetBox = {
  /** "Hub Supply in MDF (A208)", or "... (1 of 2)" when the closet needs two. */
  readonly name: string;
  /** The first panel of the closet whose hubs it feeds. */
  readonly panel: PanelBuild;
  /** The hubs on its outputs, one an output, in the panels' order. */
  readonly feeds: readonly Landing[];
};

/**
 * Each closet's hub supplies, from the panels' hubs past the first that take the closet's supply (Landing.closetHubSupply):
 * one per 6 A or 8 outputs (hubClosetSupplies), the hubs split evenly as H01 splits them (draw-tables.ts hubClosetSplit).
 * The wall layout, G01's tables and `gear list` show them, so the supply the BOM buys and H01 places has a spot in its
 * closet and its 120 VAC outlet (blind test set 5 job 02 round 6: G01 and gear list left out the closet AL600).
 */
export function hubClosetBoxes(builds: readonly PanelBuild[]): HubClosetBox[] {
  const rooms = new Map<string, { builds: PanelBuild[]; feeds: Landing[] }>();
  for (const build of builds) {
    const room = build.family === "verkada" ? build.panel.room.trim() : "";
    const feeds = build.landings.filter((l) => l.closetHubSupply);
    if (!room || feeds.length === 0) continue;
    const at = rooms.get(room.toLowerCase()) ?? { builds: [], feeds: [] };
    at.builds.push(build);
    at.feeds.push(...feeds);
    rooms.set(room.toLowerCase(), at);
  }
  return [...rooms.values()].flatMap(({ builds: mine, feeds }) => {
    const count = Math.max(1, hubClosetSupplies(feeds.reduce((sum, l) => sum + hubDrawMa(l), 0), feeds.length));
    const each = Math.ceil(feeds.length / count);
    const name = hubClosetSupplyName(mine[0]!.panel.room.trim());
    return Array.from({ length: count }, (_, i) => ({ name: count === 1 ? name : `${name} (${i + 1} of ${count})`, panel: mine[0]!, feeds: feeds.slice(i * each, (i + 1) * each) }));
  });
}
