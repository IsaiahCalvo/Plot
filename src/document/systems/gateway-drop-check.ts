import { findCableType } from "../cable-types.ts";
import type { PanelHost } from "../panel-layout/doors.ts";
import { panelJob } from "../panel-layout/index.ts";
import { gatewayPartOf, gatewayProductOf } from "../panel-layout/wireless.ts";
import { cableRunsOf } from "../set-schedules/cable.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { voltageDrop } from "./lens-power.ts";
import { applyPanelHandAction } from "../panel-layout/hand-actions.ts";
import { lockPowerValue } from "../device.ts";
import { finding, type SystemFinding, type SystemHost } from "./host.ts";
import { nearerClosetFor } from "../gateway-closet-hint.ts";

/**
 * Wireless lock gateways powered down their RS-485 chain from a Mercury panel's reader port (blind test 3 job 02,
 * gap 10: five PIM400-485s on ACP-1-01's Reader 1, each 200 to 380 ft from the one before it). Every gateway's
 * current runs through every hop before it, so the far ones see the least voltage. EDC powers gateways from the head
 * end over the shielded 18/4 (Avon calc, "ShPL 18/4 Plenum Shielded (RS-485 / 12V+)"), so the chain carries it.
 *
 * - Schlage PIM400-485 user guide 24303034 p.9: "Draws 250mA max"; data sheet 104447 p.2: 9.5 to 26 VDC.
 * Only a gateway whose data sheet gives a low limit is checked: the PIM400-485. A GWE takes PoE or its own 12 or 24 VDC
 * supply (Schlage ENGAGE GWE data sheet 110842; Verkada: "Each hub must be powered individually"), and gives no low
 * limit, so Plot does not judge it.
 *
 * A Verkada board takes no part: Verkada powers each hub on its own ("Each hub must be powered individually").
 */

/** The low end of a gateway's input range, from its data sheet. */
const MIN_VOLTS: readonly (readonly [RegExp, number, string])[] = [[/PIM400/i, 9.5, "Schlage data sheet 104447"]];

function gaugeOf(host: SystemHost, code: string): number {
  const type = findCableType((host as unknown as SetScheduleHost).cableTypes, code) as { readonly name?: string; readonly description?: string } | undefined;
  const m = /\b(1[0-9]|2[0-4])\s?(?:AWG|\/\d|ga)\b/i.exec(`${type?.name ?? ""} ${type?.description ?? ""}`);
  return m ? Number(m[1]) : 18;
}

const tenth = (v: number): number => Math.round(v * 10) / 10;
/** Volts to a tenth, or to two places when a tenth would round up to the limit ("9.47 V", never "9.5 V of ... needs 9.5 V"). */
export const voltsText = (v: number, min: number): string => (tenth(v) >= min ? v.toFixed(2) : String(tenth(v)));

/**
 * A gateway whose Lock Power says "at door" (or "local") runs on its own 12 VDC supply beside it: Allegion powers the
 * PIM400-485s past the ones the panel feeds "from an external 12/24VDC power supply" (AD-400/401 RS-485 network
 * architecture diagram 113237), and EDC buys a local AL600 gateway supply for each serving closet (East Rockaway HS-MS
 * scope, "four (4) new local AL600 gateway power supplies"). That supply feeds its gateway and the ones after it, so the
 * chain's power starts over there; only the RS-485 pair runs on from the panel.
 */
const ownSupply = (landing: { readonly door: { readonly lead: { readonly fields?: Readonly<Record<string, string>> } } }): boolean =>
  lockPowerValue(landing.door.lead.fields?.lockPower ?? "") === "At door";

type Low = { readonly name: string; readonly volts: number; readonly min: number; readonly source: string };
type BusDrop = { readonly build: ReturnType<typeof panelJob>["builds"][number]; readonly chain: ReturnType<typeof panelJob>["builds"][number]["landings"][number][]; readonly low: Low[]; readonly worst: Low | null; readonly supply: number; readonly feet: number; readonly total: number; readonly model: string };

/** Every PIM chain on a Mercury or i-PRO panel, with the gateways that see too little voltage. With `single`, a lone gateway on its port too (to weigh a port move). */
function busDrops(host: SystemHost, single = false): BusDrop[] {
  const out: BusDrop[] = [];
  let job: ReturnType<typeof panelJob>;
  let runs: ReturnType<typeof cableRunsOf>;
  try {
    job = panelJob(host as unknown as PanelHost);
    if (!job.builds.some((build) => build.family === "mercury" || build.family === "ipro")) return out;
    runs = cableRunsOf(host as unknown as SetScheduleHost);
  } catch {
    return out;
  }
  for (const build of job.builds) {
    if (build.family !== "mercury" && build.family !== "ipro") continue;
    const buses = new Map<string, typeof build.landings[number][]>();
    for (const landing of build.landings) {
      if (landing.pimBus === undefined || landing.aux || !landing.board || !landing.door.wiring) continue;
      const key = `${landing.board.position}|${landing.port}`;
      buses.set(key, [...(buses.get(key) ?? []), landing]);
    }
    for (const bus of buses.values()) {
      const chain = [...bus].sort((a, b) => a.pimBus! - b.pimBus!);
      const hops = chain.map((landing) => {
        const spec = landing.door.wiring!;
        const homeCodes = new Set(spec.cables.filter((cable) => cable.home).map((cable) => cable.code));
        const ids = new Set(landing.door.members.map((member) => member.id));
        const run = runs.filter((one) => ids.has(one.deviceId) && homeCodes.has(one.code)).sort((a, b) => (b.feet ?? -1) - (a.feet ?? -1))[0];
        const product = gatewayProductOf(spec);
        const amps = ((landing.gatewayVolts === 24 ? product?.mA24 : undefined) ?? gatewayPartOf(spec)?.drawMa ?? 0) / 1000;
        return { landing, run, amps, product, own: ownSupply(landing) };
      });
      // A gateway with no rated draw, or no hop measured: Plot cannot add up the chain, so says nothing. A hop with no length
      // yet (the first, before the closet is on the plan) counts as none, so a warning is the least the chain drops.
      if (hops.length < (single ? 1 : 2) || hops.some((hop) => !hop.run || hop.amps === 0) || hops.every((hop) => hop.run!.feet === null)) continue;
      if (!hops.every((hop) => MIN_VOLTS.some(([re]) => re.test(hop.product?.model ?? "")))) continue;
      const supply = chain[0]!.gatewayVolts ?? 12;
      let volts = supply;
      let feet = 0;
      const low: Low[] = [];
      let worst: Low | null = null;
      hops.forEach((hop, at) => {
        // The current down this hop: every gateway from here to the next one on its own supply.
        const next = hops.findIndex((one, i) => i > at && one.own);
        const downstream = hops.slice(at, next < 0 ? undefined : next).reduce((sum, one) => sum + one.amps, 0);
        volts = hop.own ? supply : volts - voltageDrop(downstream, hop.run!.feet ?? 0, gaugeOf(host, hop.run!.code));
        feet += hop.run!.feet ?? 0;
        const rated = MIN_VOLTS.find(([re]) => re.test(hop.product?.model ?? ""))!;
        const one = { name: hop.landing.door.name, volts, min: rated[1], source: rated[2] };
        if (volts < rated[1]) low.push(one);
        if (volts < rated[1] && (!worst || volts < worst.volts)) worst = one;
      });
      out.push({ build, chain, low, worst, supply, feet, total: hops.reduce((sum, hop) => sum + hop.amps, 0), model: hops[0]!.product?.model ?? "gateway" });
    }
  }
  return out;
}

const passes = (host: SystemHost, panelId: string): boolean => busDrops(host, true).every((bus) => bus.build.panel.device.id !== panelId || bus.low.length === 0);
/** Feet of gateway cable on a panel's buses. */
const busFeet = (host: SystemHost, panelId: string): number => busDrops(host, true).filter((bus) => bus.build.panel.device.id === panelId).reduce((sum, bus) => sum + bus.feet, 0);

/**
 * A reader port move that clears every bus on the panel: each low gateway in turn, from the first, moved to the
 * controller's other reader port, with the ones after it following (East Rockaway B02: GW-2-02 and GW-2-03 together on
 * Reader 2 still saw 9.47 V; GW-2-03 alone there passed).
 */
function portThatPasses(host: SystemHost, bus: BusDrop): { gateway: string; board: string; port: number; after: number; addsFt: number } | null {
  const board = bus.chain[0]!.board!;
  for (const low of bus.low) {
    const lead = bus.chain.find((landing) => landing.door.name === low.name)!.door.lead;
    for (let port = 1; port <= board.product.doors; port += 1) {
      if (port === bus.chain[0]!.port) continue;
      try {
        const moved = applyPanelHandAction(host as never, { type: "setPanelPort", doorId: lead.id, board: board.position, port }) as unknown as SystemHost;
        const panelId = bus.build.panel.device.id;
        const after = bus.chain.length - 1 - bus.chain.findIndex((landing) => landing.door.lead.id === lead.id);
        if (passes(moved, panelId)) return { gateway: lead.name, board: board.position, port, after, addsFt: Math.round(busFeet(moved, panelId) - busFeet(host, panelId)) };
      } catch {
        // A wired door holds that port: no move there.
      }
    }
  }
  return null;
}

/** The fewest gateways, from the first low one out, that need their own supply before every gateway on the chain passes. */
function suppliesThatPass(host: SystemHost, bus: BusDrop): string[] {
  const out: string[] = [];
  let now = host;
  for (let i = 0; i < bus.chain.length; i += 1) {
    const still = busDrops(now).find((one) => one.build.panel.device.id === bus.build.panel.device.id && one.chain[0]!.board?.position === bus.chain[0]!.board?.position && one.chain[0]!.port === bus.chain[0]!.port);
    const first = still?.low[0];
    if (!first) return out;
    const lead = bus.chain.find((landing) => landing.door.name === first.name)!.door.lead;
    out.push(lead.name);
    now = { ...now, devices: now.devices.map((device) => (device.id === lead.id ? { ...device, fields: { ...device.fields, lockPower: "At door" } } : device)) } as SystemHost;
  }
  return out;
}

const listed = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));

export function gatewayDropChecks(host: SystemHost): SystemFinding[] {
  const out: SystemFinding[] = [];
  for (const bus of busDrops(host)) {
    if (bus.low.length === 0) continue;
    const { build, chain, low, supply } = bus;
    const first = low[0]!;
    const worst = bus.worst ?? first;
    const port = `${build.panel.device.name}'s Reader ${chain[0]!.port}`;
    const names = low.map((one) => one.name).join(", ");
    const text = `${names} ${low.length === 1 ? "gets" : "get"} too little power at the end of the gateway chain on ${port}. ${chain.length} gateways draw ${Math.round(bus.total * 100) / 100} A over ${Math.round(bus.feet)} ft, so ${first.name} sees ${voltsText(first.volts, first.min)} V of ${supply} V. A ${bus.model} needs ${first.min} V${first.source ? ` (${first.source})` : ""}. Power the far gateways from a supply near them, or move some to another reader port.`;
    // The fix, as Allegion and EDC make it (blind test 3 job 02 round 2, gaps 1 and 2): the lowest gateway's real
    // figure, a reader port move only when it clears both buses, and the gateways that need a supply of their own.
    const move = portThatPasses(host, bus);
    const own = suppliesThatPass(host, bus);
    const fixes: string[] = [];
    if (move) fixes.push(`Move ${move.gateway} to Reader ${move.port} (plot panel port <job> ${move.gateway} --board ${move.board} --port "Reader ${move.port}")${move.after === 1 ? ", and the gateway after it goes too" : move.after > 1 ? `, and the ${move.after} gateways after it go too` : ""}. Both buses then pass${move.addsFt >= 50 ? `, with about ${move.addsFt} ft more cable` : ""}.`);
    if (own.length > 0) fixes.push(`Give ${listed(own)} ${own.length === 1 ? "its" : "each its"} own 12 VDC supply beside ${own.length === 1 ? "it" : "them"}, and run only the RS-485 pair on from the panel (Allegion diagram 113237). Set Lock Power to "at door" on ${own.length === 1 ? "it" : "each"} (plot device set <job> ${own.join(" ")} --lockPower "at door"), and Plot buys an Altronix AL175ULX for ${own.length === 1 ? "it" : "each"}.`);
    const or = fixes[1] ? ` Or ${fixes[1][0]!.toLowerCase()}${fixes[1].slice(1)}` : "";
    // The warning's text names the first low gateway (its words are pinned by test); the hint leads with the lowest and
    // says how the two figures differ, so they read as one answer (blind test 3 job 02 round 3, bug 4).
    const lowest = worst.name !== first.name ? `The lowest is ${worst.name}, at ${worst.volts.toFixed(2)} V. ${first.name} is only the first one under ${first.min} V. ` : "";
    // A panel in a closet nearer the far gateways shortens the chain itself: EDC homes each closet's gateways on a
    // controller in that closet, one short bus a closet (East Rockaway HS-MS scope: "Gateway and controller cabling
    // shall originate in the assigned network closet ... no common MDF home-run is assumed"; five AC12s in five closets).
    const closer = ` Or put a panel in a closet nearer the far gateways, so they run a short bus from there${nearerClosetFor(host as never, low.map((one) => one.name))}.`;
    const hint = `${lowest}${fixes[0] ?? "Power the far gateways from a supply near them."}${or}${closer}`;
    out.push({ ...finding("access", "warn", "gatewaydrop", text, low.map((one) => chain.find((landing) => landing.door.name === one.name)!.door.lead)), hint });
  }
  return out;
}
