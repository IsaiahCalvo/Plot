import { findCableType } from "../cable-types.ts";
import type { PanelHost } from "../panel-layout/doors.ts";
import { panelJob } from "../panel-layout/index.ts";
import { gatewayPartOf, gatewayProductOf } from "../panel-layout/wireless.ts";
import { cableRunsOf } from "../set-schedules/cable.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { voltageDrop } from "./lens-power.ts";
import { finding, type SystemFinding, type SystemHost } from "./host.ts";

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

export function gatewayDropChecks(host: SystemHost): SystemFinding[] {
  const out: SystemFinding[] = [];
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
        return { landing, run, amps, product };
      });
      // A gateway with no rated draw, or no hop measured: Plot cannot add up the chain, so says nothing. A hop with no length
      // yet (the first, before the closet is on the plan) counts as none, so a warning is the least the chain drops.
      if (hops.length < 2 || hops.some((hop) => !hop.run || hop.amps === 0) || hops.every((hop) => hop.run!.feet === null)) continue;
      if (!hops.every((hop) => MIN_VOLTS.some(([re]) => re.test(hop.product?.model ?? "")))) continue;
      const supply = chain[0]!.gatewayVolts ?? 12;
      let volts = supply;
      let feet = 0;
      const low: { name: string; volts: number; min: number; source: string }[] = [];
      hops.forEach((hop, at) => {
        const downstream = hops.slice(at).reduce((sum, one) => sum + one.amps, 0);
        volts -= voltageDrop(downstream, hop.run!.feet ?? 0, gaugeOf(host, hop.run!.code));
        feet += hop.run!.feet ?? 0;
        const rated = MIN_VOLTS.find(([re]) => re.test(hop.product?.model ?? ""));
        const min = rated![1];
        if (volts < min) low.push({ name: hop.landing.door.name, volts, min, source: rated![2] });
      });
      if (low.length === 0) continue;
      const first = low[0]!;
      const model = hops[0]!.product?.model ?? "gateway";
      const total = hops.reduce((sum, hop) => sum + hop.amps, 0);
      const port = `${build.panel.device.name}'s Reader ${chain[0]!.port}`;
      const names = low.map((one) => one.name).join(", ");
      out.push(finding("access", "warn", "gatewaydrop",
        `${names} ${low.length === 1 ? "gets" : "get"} too little power at the end of the gateway chain on ${port}. ${hops.length} gateways draw ${Math.round(total * 100) / 100} A over ${Math.round(feet)} ft, so ${first.name} sees ${tenth(first.volts)} V of ${supply} V. A ${model} needs ${first.min} V${first.source ? ` (${first.source})` : ""}. Power the far gateways from a supply near them, or move some to another reader port.`,
        low.map((one) => chain.find((landing) => landing.door.name === one.name)!.door.lead)));
    }
  }
  return out;
}
