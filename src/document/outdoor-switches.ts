import type { Device } from "./device.ts";
import { closetsOf, equipmentOf, runsOf, type CableRun, type Closet, type Equipment, type LinkLists } from "./links/types.ts";
import type { OverrideHost } from "./overrides.ts";
import { GEAR } from "./wall-fields/catalog.ts";
import { closetEdits } from "./wall-fields/gear-overrides.ts";
import { defaultHardenedSwitch } from "./wall-fields/hardened-switch.ts";
import type { WallFieldHost } from "./wall-fields/closets.ts";

/**
 * The switches in an outdoor enclosure, as the link model lands each cable (KAL-612 fixes 45, Carteret Chrome Park).
 * G02 draws a hardened switch a switch's worth of ports and the next switch after it; Land all numbered all 42 cables
 * on the first one (ports 1 to 42), so the Cable and Patching Schedules said SW-IDF port 30 on a 24-port switch. After
 * each edit Plot packs the enclosure's cables onto its switches in order, a switch's worth each, so the schedules and
 * G02 name the same switch and port.
 */

/** An untyped hardened switch: the NetWaySP8's eight ports, the hardened switch EDC buys most (enclosure-power.ts). */
export const HARDENED_DEFAULT_PORTS = 8;

/**
 * Ports one hardened switch gives, by its part number. Altronix NetWaySP8 (8 ports: Englewood Parks 13, Hopatcong
 * Shelter 63, Senior 64 and Modick 66 buy NETWAYSP8WP) and the four-port NetWay5BT, NetWay4E and NetWaySP4BT boards
 * (Paramus 44, Wyckoff 51, Eastern Christian 52; Carteret's three NetWay5BTQ); NVT Phybridge NV-CLR-024 is 24; else a
 * port count the part names ("24P", "24-port"). Undefined when the part says nothing Plot can read.
 */
export function hardenedSwitchPorts(part: string, label = ""): number | undefined {
  const p = part.trim().toUpperCase();
  if (!p) return HARDENED_DEFAULT_PORTS;
  if (/^(?:ALT-)?NETWAYSP8/.test(p)) return 8;
  if (/^(?:ALT-)?NETWAY(?:5BT|4E|SP4BT|4BT)/.test(p)) return 4;
  const cleer = /^NV-CLR-0*(\d{1,2})\b/.exec(p);
  if (cleer) return Number(cleer[1]);
  // Cisco Industrial Ethernet names its PoE ports in the part: IE-4000-8GT8GP4G-E has 8 GE copper, 8 GE PoE+ ("8GP")
  // and 4 GE SFP; IE-5000-12S12P-10G has 12 PoE+ ("12P") (Cisco IE 4000 and IE 5000 data sheets, ordering tables). Read as
  // 16 drops on one switch, two of them merged into one (blind test set 6 job 01 bug 2).
  const cisco = /^IE-?\d{4}-([0-9A-Z]+)/.exec(p);
  const poe = cisco ? /(\d{1,2})G?P(?=\d|[A-Z]|$)/.exec(cisco[1]!) : null;
  if (poe) return Number(poe[1]);
  const catalog = Object.values(GEAR).find((eq) => eq.kind === "networkSwitch" && eq.partNumber.toUpperCase() === p);
  const words = `${catalog?.label ?? label} ${p}`;
  const named = /\b(\d{1,2})\s*-?\s*(?:P\b|PORT)/i.exec(words);
  return named ? Number(named[1]) : undefined;
}

type PackHost = LinkLists & OverrideHost & { readonly devices: readonly Device[] };

/** The part an outdoor enclosure's first switch is: his `gear set` on it, else its Switch Device's typed model, else Plot's pick. */
function firstSwitchPart(host: PackHost, closet: Closet, first: Equipment | undefined): { partNumber: string; label: string } {
  const pick = closetEdits(host, closet.id).get("switch")?.model;
  if (pick) {
    if ("id" in pick) return { partNumber: GEAR[pick.id]?.partNumber ?? "", label: GEAR[pick.id]?.label ?? "" };
    return { partNumber: pick.partNumber, label: "" };
  }
  const device = first?.deviceId ? host.devices.find((one) => one.id === first.deviceId) : undefined;
  const typed = device?.fields?.model?.trim();
  if (typed) return { partNumber: typed, label: "" };
  return plotPick(host, closet);
}

/** Plot's pick for the cameras landed here (hardened-switch.ts): the 802.3bt board when one needs it. */
function plotPick(host: PackHost, closet: Closet): { partNumber: string; label: string } {
  const switches = new Set(closetSwitchList(host, closet.id).map((item) => item.id));
  const ids = new Set(runsOf(host).filter((run) => run.a.kind === "device" && run.b.kind === "port" && switches.has(run.b.equipmentId)).map((run) => (run.a as { deviceId: string }).deviceId));
  const plot = defaultHardenedSwitch(host as unknown as WallFieldHost, host.devices.filter((one) => ids.has(one.id)));
  return { partNumber: plot.partNumber, label: plot.label };
}

/** Plot's switches in a closet, the first one first and the rest by name (SW-IDF, SW-IDF-2, SW-IDF-3). */
export function closetSwitchList(host: LinkLists, closetId: string): Equipment[] {
  const all = equipmentOf(host).filter((item) => item.kind === "switch" && item.closetId === closetId && !item.typed);
  if (all.length < 2) return all;
  const [first, ...rest] = all;
  return [first!, ...rest.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))];
}

/**
 * Ports each switch in an outdoor enclosure gives. A typed model Plot can't read keeps the ports of Plot's own pick, so
 * typing the owner's switch never folds two switches into one (blind test 6 job 01 bug 2: IE-4000-8GT8GP4G-E on a
 * 16-drop enclosure took SW-IDF 2-2 away and left 16 drops on SW-IDF 2).
 */
export function outdoorSwitchPorts(host: PackHost, closet: Closet): number | undefined {
  const part = firstSwitchPart(host, closet, closetSwitchList(host, closet.id)[0]);
  return hardenedSwitchPorts(part.partNumber, part.label) ?? hardenedSwitchPorts(plotPick(host, closet).partNumber, plotPick(host, closet).label);
}

const numbered = (run: CableRun): boolean => !run.cord && run.b.kind === "port" && /^\d+$/.test(run.b.port ?? "");

/**
 * Each outdoor enclosure's numbered cables packed onto its switches in order, a switch's worth each: Plot adds the
 * next switch (SW-IDF-2) when the first is full and drops one it added once no cable lands there. The same host back
 * when nothing moves.
 */
export function packOutdoorSwitches<H extends PackHost>(host: H): H {
  const outdoor = closetsOf(host).filter((closet) => closet.kind === "outdoor");
  if (outdoor.length === 0) return host;
  let out: H = host;
  for (const closet of outdoor) out = packOne(out, closet);
  return out;
}

function packOne<H extends PackHost>(host: H, closet: Closet): H {
  const switches = closetSwitchList(host, closet.id);
  const first = switches[0];
  const ports = first ? outdoorSwitchPorts(host, closet) : undefined;
  if (!first || !ports) return host;
  const order = new Map(switches.map((item, index) => [item.id, index]));
  const runs = runsOf(host)
    .filter((run) => numbered(run) && order.has((run.b as { equipmentId: string }).equipmentId))
    .map((run) => ({ run, at: order.get((run.b as { equipmentId: string }).equipmentId)!, port: Number((run.b as { port: string }).port) }))
    .sort((a, b) => a.at - b.at || a.port - b.port);
  const need = Math.max(1, Math.ceil(runs.length / ports));
  const list = [...switches];
  const names = new Set(equipmentOf(host).map((item) => item.name.trim().toUpperCase()));
  for (let k = list.length; k < need; k += 1) {
    let n = k + 1;
    while (names.has(`${first.name}-${n}`.toUpperCase())) n += 1;
    const name = `${first.name}-${n}`;
    names.add(name.toUpperCase());
    list.push({ id: `eq:${closet.id}:switch:${n}`, kind: "switch", name, closetId: closet.id, portCount: ports });
  }
  // Cables that each have a port of their own on these switches stay put: a camera taken out leaves its port open, and
  // the labels on the rest stay true. Plot packs again only when a port is past its switch or taken twice, or when one
  // switch fewer would hold them all.
  const taken = new Set(runs.map(({ at, port }) => `${at}:${port}`));
  const fits = taken.size === runs.length && runs.every(({ port }) => port >= 1 && port <= ports) && new Set(runs.map(({ at }) => at)).size <= need;
  const ends = new Map(fits ? runs.map(({ run }) => [run.id, run.b as { equipmentId: string; port: string }]) : runs.map(({ run }, index) => [run.id, { equipmentId: list[Math.floor(index / ports)]!.id, port: String((index % ports) + 1) }]));
  const moved = runs.some(({ run }) => {
    const end = ends.get(run.id)!;
    return (run.b as { equipmentId: string }).equipmentId !== end.equipmentId || (run.b as { port: string }).port !== end.port;
  });
  const used = new Set([...ends.values()].map((end) => end.equipmentId));
  // A switch Plot added for the packing goes again once no cable lands on it; one he placed or that holds other ports stays.
  const busy = new Set(runsOf(host).filter((run) => run.b.kind === "port" && !ends.has(run.id)).map((run) => (run.b as { equipmentId: string }).equipmentId));
  const gone = list.filter((item, index) => index > 0 && item.id.startsWith(`eq:${closet.id}:switch:`) && !item.deviceId && !used.has(item.id) && !busy.has(item.id));
  const added = list.length > switches.length;
  // A switch Plot added keeps the port count of the model it now stands for (8, then 24 once he types NV-CLR-024).
  const ours = (item: Equipment): boolean => item.id.startsWith(`eq:${closet.id}:switch:`) && !item.deviceId;
  const resized = switches.some((item) => ours(item) && item.portCount !== ports);
  if (!moved && !added && !resized && gone.length === 0) return host;
  const keep = new Set(gone.map((item) => item.id));
  const equipment = [...equipmentOf(host), ...list.slice(switches.length)]
    .filter((item) => !keep.has(item.id))
    .map((item) => (item.closetId === closet.id && ours(item) && item.portCount !== ports ? { ...item, portCount: ports } : item));
  const cableRuns = runsOf(host).map((run) => (ends.has(run.id) ? { ...run, b: { kind: "port" as const, ...ends.get(run.id)! } } : run));
  return { ...host, equipment, cableRuns };
}
