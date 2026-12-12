import type { LandTarget, LinkAction } from "./links/actions.ts";
import { applyLinkAction } from "./links/actions.ts";
import { closetsOf, equipmentOf, runsOf, type CableRun, type Closet, type Equipment } from "./links/index.ts";
import type { LandHost } from "./land-all.ts";

/**
 * A pole enclosure's switch is a real switch (UI audit 17, round 16 left 2): the Altronix NetWaySP4BTWPX
 * (Isaiah, 2026-10-02) with four 802.3bt PoE ports and an SFP uplink, per its datasheet. A camera homed to
 * the pole lands on its next free PoE port; a fifth camera takes a second NetWay, as Section G draws it
 * (wall-fields/enclosure-gear.ts). Its ports are numbered 1 to 4, and Section G prints them "PoE 1".
 */

export const NETWAY_PORTS = 4;
export const NETWAY_MAKER = "Altronix";
export const NETWAY_MODEL = "NetWaySP4BTWPX";

export const isPoleCloset = (closet: Pick<Closet, "kind"> | undefined): boolean => closet?.kind === "pole";

const byName = (a: Equipment, b: Equipment): number => a.name.localeCompare(b.name, undefined, { numeric: true });

/** The pole's NetWays, in name order: its switch equipment ("SW-ENC-1", "SW-ENC-1-2"). */
export function poleSwitches(host: Pick<LandHost, "equipment">, closetId: string): Equipment[] {
  return equipmentOf(host).filter((item) => item.kind === "switch" && item.closetId === closetId && !item.typed).sort(byName);
}

/** The name the pole's next NetWay takes: the first is "SW-ENC-1", the second "SW-ENC-1-2". */
function nextName(first: string, k: number): string {
  return k === 0 ? first : `${first}-${k + 1}`;
}

function taken(host: LandHost, equipmentId: string): Set<string> {
  const out = new Set<string>();
  for (const run of runsOf(host)) for (const end of [run.a, run.b]) if (end.kind === "port" && end.equipmentId === equipmentId) out.add(end.port);
  return out;
}

export type PoleLand = { readonly runId: string; readonly port: string; readonly on: LandTarget; readonly name: string };

/**
 * Where `runs` land in a pole enclosure: the free PoE ports of its NetWays in order, then a new NetWay for
 * every four more. `firstName` names the first NetWay when the pole has none yet (Land all's "SW-ENC-1").
 */
export function poleLands(host: LandHost, closet: Closet, runs: readonly CableRun[], firstName: string, device?: { readonly id: string; readonly name: string }): PoleLand[] {
  const out: PoleLand[] = [];
  const have = poleSwitches(host, closet.id);
  // A Switch Device placed in the pole with no switch tied to it yet is the first NetWay (UI audit 18).
  const first = have[0]?.name ?? device?.name ?? firstName;
  let next = 0;
  for (const sw of have) {
    const used = taken(host, sw.id);
    const limit = Math.min(sw.portCount ?? NETWAY_PORTS, NETWAY_PORTS);
    for (let port = 1; port <= limit && next < runs.length; port += 1) {
      if (!used.has(String(port))) out.push({ runId: runs[next++]!.id, port: String(port), on: { equipmentId: sw.id }, name: sw.name });
    }
  }
  for (let k = have.length; next < runs.length; k += 1) {
    const name = nextName(first, k);
    const netway = { portCount: NETWAY_PORTS, maker: NETWAY_MAKER, model: NETWAY_MODEL };
    const on: LandTarget = k === 0 && device ? { deviceId: device.id, closetId: closet.id, ...netway } : { newSwitch: { name, closetId: closet.id, ...netway } };
    for (let port = 1; port <= NETWAY_PORTS && next < runs.length; port += 1) out.push({ runId: runs[next++]!.id, port: String(port), on, name });
  }
  return out;
}

/** The one Land all action for a pole's lands. */
export function poleLandAction(lands: readonly PoleLand[]): LinkAction {
  return { type: "landRuns", on: lands[0]!.on, lands: lands.map(({ runId, port, on }) => ({ runId, port, on })) };
}

/**
 * After an edit: a camera that now waits in a pole enclosure (just placed, or just sent there) lands on its
 * NetWay, made when the pole has none, since nothing else in the pole takes its cable. A cable that already
 * waited there before the edit stays as he left it. The same host back when nothing lands.
 */
export function landPoles<H extends LandHost>(before: LandHost, after: H, waiting: (host: LandHost, closet: Closet) => CableRun[], firstName: (closet: Closet) => string): H {
  const poles = closetsOf(after).filter(isPoleCloset);
  if (poles.length === 0) return after;
  let host: H = after;
  for (const closet of poles) {
    // A NetWay Plot made whose last cable just left (its Device sent to another closet) goes with it: it sat in the
    // pole with "0 drops" and the BOM still bought it (Bedminster, hub job 141 gap 1). One he placed or typed stays.
    for (const sw of poleSwitches(host, closet.id)) {
      if (sw.deviceId || taken(host, sw.id).size > 0 || taken(before, sw.id).size === 0) continue;
      host = { ...host, ...applyLinkAction(host as never, { type: "deleteEquipment", equipmentId: sw.id }) };
    }
  }
  for (const closet of poles) {
    const was = new Set(waiting(before, closet).map((run) => run.id));
    const runs = waiting(host, closet).filter((run) => !was.has(run.id));
    if (runs.length === 0) continue;
    const lands = poleLands(host, closet, runs, firstName(closet));
    if (lands.length === 0) continue;
    host = { ...host, ...applyLinkAction(host as never, poleLandAction(lands)) };
  }
  return host;
}
