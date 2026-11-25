import { deviceField, type Device } from "./device.ts";
import { closetPointOnSheet } from "./closet-homes.ts";
import { isPanelDevice } from "./panel-layout/doors.ts";
import type { PlotDocument } from "./model.ts";
import { panelJob } from "./panel-layout/index.ts";
import { gatewayForLine, gatewayProductOf, isGatewaySpec, isStandaloneLock, lockLineOf, MERCURY_GATEWAYS, VERKADA_GATEWAYS, VERKADA_WIRELESS_LOCKS, type GatewayProduct } from "./panel-layout/wireless.ts";
import { planScaleOf } from "./pathways.ts";
import { deviceCoverage, isWirelessLock } from "./range-resolve.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { typicalCode } from "./typicals.ts";
import { inSeparateStructure } from "./outdoor-gap.ts";
import { sitesSeparate } from "./site-split.ts";
import { deviceSite } from "./closet-homes.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * Where a job's wireless locks need gateways (blind test 3 job 02, gap 8: Plot placed none, and EDC's East Rockaway
 * calc counts 15 GWE hubs for 46 locks). Each lock outside every gateway's reach on its scaled Sheet goes in a group
 * with the locks near it, up to the gateway's lock count and inside its reach, and each group gets one gateway at its
 * middle. The numbers are the makers':
 *
 * - PIM400-485, AD-400 locks: 16 locks, 200 ft through normal walls (Schlage data sheet 104447).
 * - ENGAGE GWE, LE and NDE locks: 5 locks, about 30 ft (Schlage data sheet 110842).
 * - Verkada WH32, AL54 locks: 16 locks, 150 ft (Verkada AL54 End-to-End Setup Guide).
 *
 * The spot is a start: move each gateway to a corridor wall near it, inside its circle.
 */

export type PlannedGateway = {
  readonly sheet: string;
  readonly sheetId: string;
  readonly at: { readonly xIn: number; readonly yIn: number };
  readonly model: string;
  readonly typical: string;
  readonly locks: readonly string[];
  /** For a gateway out in a separate building (a modular, a detached building): where it hangs, so it reads on that side. */
  readonly location?: string;
  /** The nearest closet shown on its plan, and the panel there that serves it: blank when the plan shows none. */
  readonly closet?: string;
  readonly panel?: string;
};
export type GatewayPlan = { readonly placed: readonly PlannedGateway[]; readonly notes: readonly string[]; readonly panels: readonly string[] };

type Spot = { readonly device: Device; readonly x: number; readonly y: number };
const round = (n: number): number => Math.round(n * 100) / 100;
const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The job's own Typical for this gateway, the one its gateways use first, else the library's code, with the product
 * that Typical draws: a job on M18 places Verkada ACCX-HUB-PIMs, not "Schlage PIM400-485" (blind test set 4 job 01,
 * gap 6: the dry run named the Schlage part while it placed M18).
 */
function gatewayTypical(doc: PlotDocument, product: GatewayProduct): { code: string; product: GatewayProduct } {
  const used = doc.devices.map((device) => deviceTypical(doc as never, device)).find((typical) => typical && isGatewaySpec(typical.wiring) && gatewayProductOf(typical.wiring)?.line === product.line);
  const own = used ?? doc.typicals.find((typical) => isGatewaySpec(typical.wiring) && gatewayProductOf(typical.wiring)?.line === product.line);
  if (!own) return { code: `library:${product.type}`, product };
  const drawn = gatewayProductOf(own.wiring);
  return { code: typicalCode(own), product: drawn?.locks && drawn.reachFt ? drawn : product };
}

/**
 * The group's lock nearest all the others: a door on the corridor the locks share. EDC hangs each gateway above the
 * corridor ceiling near its locks (East Rockaway HS-MS scope: "Mount GWE hubs above accessible ceilings ... within the
 * planned 30-foot building range of their assigned locks"; Hillsdale GGW: each PIM400 at the corridor label beside its
 * star), never in the middle of the rooms the locks ring (blind test 3 job 02 round 2, gap 2: B01 18.81,5.77).
 */
function nearDoors(members: readonly Spot[]): Spot {
  const sum = (m: Spot) => members.reduce((total, other) => total + Math.hypot(m.x - other.x, m.y - other.y), 0);
  return members.reduce((best, m) => (sum(m) < sum(best) ? m : best), members[0]!);
}

/**
 * How far out a lock may sit from its gateway's door before Plot looks for a more central spot: three quarters of
 * the maker's reach. Schlage gives the PIM400-485's 200 ft as a typical figure that walls and steel cut (data sheet
 * 104447), and EDC moves a hub off a door to the corridor between its locks "for better RF" when the far lock sits near
 * that edge: Bradley Creek PIM-1, 187 ft from a door spot, went to Corridor C between AC-AD-1/2 and AC-AD-3 (New
 * Hanover design PDF p.1, SOW Rev B: "new location - better RF for AD-1/2/3"). The fraction is an owner's call
 * (docs/research/rule-evidence-audit.md).
 */
const CENTRAL_PAST = 0.75;

const far = (members: readonly Spot[], at: { x: number; y: number }): number => Math.max(...members.map((m) => Math.hypot(m.x - at.x, m.y - at.y)));

/**
 * The spot on a straight run between two of the group's doors whose farthest lock is nearest: the corridor the doors
 * open onto runs between them, so the hub hangs above that corridor's ceiling, central to its locks (blind test set 4
 * job 01 round 2, gap 1: Plot hung Bradley Creek's hub at the west door, 187 ft from the east one).
 */
function centralOnRun(members: readonly Spot[]): { x: number; y: number } {
  let best = { x: members[0]!.x, y: members[0]!.y };
  let bestFar = far(members, best);
  for (let i = 0; i < members.length; i += 1) {
    for (let j = i + 1; j < members.length; j += 1) {
      const a = members[i]!;
      const b = members[j]!;
      for (let k = 0; k <= 40; k += 1) {
        const at = { x: a.x + ((b.x - a.x) * k) / 40, y: a.y + ((b.y - a.y) * k) / 40 };
        const reach = far(members, at);
        if (reach < bestFar - 1e-6) {
          best = at;
          bestFar = reach;
        }
      }
    }
  }
  return best;
}

/** One group's gateway spot: the door nearest the others, or a central spot on the corridor when that door leaves a lock near the edge. */
function spotFor(members: readonly Spot[], seed: { x: number; y: number }, reachIn: number): { x: number; y: number } {
  const door = nearDoors(members);
  const atDoor = far(members, door) <= reachIn ? { x: door.x, y: door.y } : { x: seed.x, y: seed.y };
  if (members.length < 2 || far(members, atDoor) <= reachIn * CENTRAL_PAST) return atDoor;
  const central = centralOnRun(members);
  return far(members, central) < far(members, atDoor) ? central : atDoor;
}

/** Groups of locks, each inside one gateway's reach of a spot by its doors and no bigger than its lock count. */
function groups(spots: Spot[], reachIn: number, most: number): { center: { x: number; y: number }; members: Spot[] }[] {
  const out: { center: { x: number; y: number }; members: Spot[] }[] = [];
  let left = [...spots];
  while (left.length > 0) {
    let best: Spot[] = [];
    let seed = left[0]!;
    for (const c of left) {
      const near = left.filter((s) => Math.hypot(s.x - c.x, s.y - c.y) <= reachIn).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, most);
      if (near.length > best.length) {
        best = near;
        seed = c;
      }
    }
    out.push({ center: spotFor(best, seed, reachIn), members: best });
    left = left.filter((s) => !best.includes(s));
  }
  return out;
}

export function planGateways(doc: PlotDocument, onlySheet?: Sheet, opts: { readonly most?: number } = {}): GatewayPlan {
  const placed: PlannedGateway[] = [];
  const notes: string[] = [];
  const sheets = onlySheet ? [onlySheet] : allSheets(doc);
  for (const sheet of sheets) {
    const here = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
    const locks = here.filter((device) => isWirelessLock(doc as never, device) && !isStandaloneLock(deviceTypical(doc as never, device)?.wiring));
    if (locks.length === 0) continue;
    // The plan's scale, or a Drawing Scale typed on a Sheet with no floor plan (pathways.ts).
    const scale = planScaleOf(sheet);
    const perFt = scale && scale > 0 && Number.isFinite(scale) ? scale * 12 : null;
    if (!perFt) {
      notes.push(`${drawingNumber(sheet.id)} has ${locks.length} wireless locks and no Drawing Scale, so Plot cannot measure their reach. Set its scale first.`);
      continue;
    }
    const gateways = here.flatMap((device) => {
      const coverage = deviceCoverage(doc as never, device);
      const line = gatewayProductOf(deviceTypical(doc as never, device)?.wiring)?.line ?? null;
      return coverage?.role === "gateway" && coverage.reachFt > 0 && device.placement.kind === "placed" ? [{ x: device.placement.xIn, y: device.placement.yIn, reachIn: coverage.reachFt * perFt, line, remote: inSeparateStructure(device) }] : [];
    });
    // Locks out in separate buildings group apart from the main building's, so their gateway hangs on their side.
    const byLine = new Map<string, { product: GatewayProduct; spots: Spot[] }>();
    for (const lock of locks) {
      if (lock.placement.kind !== "placed") continue;
      const line = lockLineOf(deviceTypical(doc as never, lock)?.wiring);
      const product = gatewayForLine(line);
      if (!product?.locks || !product.reachFt) {
        notes.push(`${lock.name}: Plot does not know which gateway its lock talks to. Place one by hand.`);
        continue;
      }
      const { xIn: x, yIn: y } = lock.placement;
      // A gateway of another radio does not serve it: an ENGAGE lock never pairs with a PIM.
      // A lock out in a separate building counts only a gateway out there too (outdoor-gap.ts).
      const remote = inSeparateStructure(lock);
      if (gateways.some((g) => (g.line === null || g.line === line) && (!remote || g.remote) && Math.hypot(g.x - x, g.y - y) <= g.reachIn)) continue;
      const key = `${product.model}|${remote}`;
      byLine.set(key, { product, spots: [...(byLine.get(key)?.spots ?? []), { device: lock, x, y }] });
    }
    for (const { product: line, spots } of byLine.values()) {
      const { code: typical, product } = gatewayTypical(doc, line);
      const most = opts.most && opts.most > 0 ? Math.min(opts.most, product.locks!) : product.locks!;
      for (const group of groups(spots, product.reachFt! * perFt, most)) {
        // A PIM whose closet reaches all its locks hangs in that closet beside the panel, on a short local link with no
        // cable run: EDC's Murrayville PIM-2 sits "in the IDF next to the AC12" (SOW Rev B 4.2: "short local interconnect
        // only (no counted cable run)"). A short-reach ENGAGE gateway stays by its doors (East Rockaway scope).
        const closet = line.line === "ad" && !group.members.some((m) => inSeparateStructure(m.device)) ? closetReaching(doc, sheet, group.members, product.reachFt! * perFt) : null;
        if (closet) group.center = { x: closet.x, y: closet.y };
        const at = { xIn: round(group.center.x), yIn: round(group.center.y - 0.3) };
        const home = servedFrom(doc, sheet, at);
        // A gateway hung at a door out in a separate building says so, so a second run counts it on that side.
        const door = group.members.find((m) => Math.hypot(m.x - group.center.x, m.y - group.center.y) < 0.01 && inSeparateStructure(m.device));
        const location = closet ? closet.name : door ? `By ${deviceField(door.device, "location").trim() || door.device.name}` : undefined;
        placed.push({ sheet: drawingNumber(sheet.id), sheetId: sheet.id, at, model: product.name, typical, locks: group.members.map((m) => m.device.name), ...(location ? { location } : {}), ...home });
        // At the maker's most, a door added later has no room (gap 2: one B02 PIM took 16 locks).
        if (group.members.length >= product.locks! && !opts.most) notes.push(`${drawingNumber(sheet.id)} ${at.xIn},${at.yIn}: this ${product.model} takes ${group.members.length} locks, the most it serves (${product.source}), with no room for a door added later. EDC loads about 4 a PIM (Hillsdale GGW: 71 wireless doors on 19 PIM400s). Run again with --locks 8 to split it.`);
      }
    }
  }
  notes.push(...closetsWithNoPanel(doc, placed));
  return { placed, notes, panels: panelRoom(doc, placed) };
}

/** The closet on this plan nearest these locks, when it is inside the gateway's reach of every one of them. */
function closetReaching(doc: PlotDocument, sheet: Sheet, members: readonly Spot[], reachIn: number): { name: string; x: number; y: number } | null {
  const far = (c: { x: number; y: number }) => Math.max(...members.map((m) => Math.hypot(m.x - c.x, m.y - c.y)));
  const best = closetsOn(doc, sheet).sort((a, b) => far(a) - far(b))[0];
  return best && far(best) <= reachIn ? best : null;
}

/** The job's closets shown on a plan, with where. */
export function closetsOn(doc: PlotDocument, sheet: Sheet): { name: string; x: number; y: number }[] {
  return (doc.closets ?? []).flatMap((closet) => {
    const p = closetPointOnSheet(closet as never, sheet);
    return p ? [{ name: closet.name, x: p.xIn, y: p.yIn }] : [];
  });
}

/** The panel (ACP) a closet holds: one whose Location names it, else the one placed nearest its tag. */
export function panelIn(doc: PlotDocument, sheet: Sheet, closet: { name: string; x: number; y: number }): Device | null {
  const panels = doc.devices.filter((device) => isPanelDevice(doc.stencil, device));
  const named = panels.find((device) => deviceField(device, "location").trim().toUpperCase() === closet.name.trim().toUpperCase());
  if (named) return named;
  const near = panels.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? [{ device, d: Math.hypot(device.placement.xIn - closet.x, device.placement.yIn - closet.y) }] : [])).sort((a, b) => a.d - b.d)[0];
  return near && near.d <= 1 ? near.device : null;
}

/**
 * The nearest closet on the gateway's plan and its panel: EDC homes each closet's gateways on that closet's controller
 * (East Rockaway HS-MS scope: "Gateway and controller cabling shall originate in the assigned network closet ... no
 * common MDF home-run"; five AC12s, one in each serving closet).
 */
function servedFrom(doc: PlotDocument, sheet: Sheet, at: { xIn: number; yIn: number }): { closet?: string; panel?: string } {
  const near = closetsOn(doc, sheet).sort((a, b) => Math.hypot(a.x - at.xIn, a.y - at.yIn) - Math.hypot(b.x - at.xIn, b.y - at.yIn))[0];
  if (!near) return {};
  const panel = panelIn(doc, sheet, near);
  return { closet: near.name, ...(panel ? { panel: panel.name } : {}) };
}

/** Closets that serve gateways and hold no panel: each wants its own, as EDC puts one in every serving closet. */
function closetsWithNoPanel(doc: PlotDocument, placed: readonly PlannedGateway[]): string[] {
  const bare = new Map<string, PlannedGateway[]>();
  for (const one of placed) if (one.closet && !one.panel) bare.set(one.closet, [...(bare.get(one.closet) ?? []), one]);
  return [...bare].map(([closet, list]) => {
    const locks = list.reduce((sum, one) => sum + one.locks.length, 0);
    return `${closet} is the nearest closet to ${count(list.length, "gateway")} (${count(locks, "lock")}) and has no panel. Put an ACP in ${closet} (plot device add <job> --block ACP --sheet ${list[0]!.sheet} --location ${closet} ...), so its gateways run a short bus from there. EDC puts a controller in each closet that serves locks (East Rockaway: five AC12s in five closets).`;
  });
}

/**
 * What the panels take: a Verkada controller 4 gateways and 16 locks, a Mercury reader port 8 gateways. On a job of
 * separate sites each site counts its own, since each has its own controller and no bus runs between them (blind
 * test set 4 job 01 round 2: two schools, one AC each, read "5 gateways need at least 2 controllers").
 */
function panelRoom(doc: PlotDocument, planned: readonly PlannedGateway[]): string[] {
  let job: ReturnType<typeof panelJob>;
  try {
    job = panelJob(doc as never);
  } catch {
    return [];
  }
  const split = sitesSeparate(doc as never);
  const siteOf = (device: Device): string => (split ? deviceSite(doc as never, device) : "");
  const sheetSite = (sheetId: string): string => {
    if (!split) return "";
    const sheet = allSheets(doc).find((one) => one.id === sheetId);
    return sheet ? (sheet.building ?? "").trim() || (sheet.ownSite ? sheet.titleBlock.site.trim() : "") : "";
  };
  const sites = new Map<string, { gateways: number; locks: number; families: Set<string> }>();
  const at = (site: string) => sites.get(site) ?? sites.set(site, { gateways: 0, locks: 0, families: new Set() }).get(site)!;
  for (const build of job.builds) {
    const one = at(siteOf(build.panel.device));
    one.gateways += build.landings.filter((l) => l.pimBus !== undefined).length;
    one.families.add(build.family);
  }
  for (const gateway of planned) at(sheetSite(gateway.sheetId)).gateways += 1;
  for (const device of doc.devices) if (device.placement.kind === "placed" && isWirelessLock(doc as never, device)) at(siteOf(device)).locks += 1;
  const out: string[] = [];
  // A site with no panel yet counts on the job's kind of panel.
  const every = new Set(job.builds.map((build) => build.family));
  for (const [site, one] of sites) {
    const { gateways, locks } = one;
    const families = one.families.size > 0 ? one.families : every;
    if (split && gateways === 0 && locks === 0) continue;
    const where = split && site ? ` at ${site}` : "";
    if (families.has("verkada")) out.push(`Verkada${where}: each AC12 or AC42 takes ${VERKADA_GATEWAYS} gateways and ${VERKADA_WIRELESS_LOCKS} wireless locks (Verkada AD Series setup), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.max(Math.ceil(gateways / VERKADA_GATEWAYS), Math.ceil(locks / VERKADA_WIRELESS_LOCKS)), "controller")}.`);
    if (families.has("mercury") || families.has("ipro")) out.push(`Mercury${where}: each reader port takes ${MERCURY_GATEWAYS} gateways (LP1502 data sheet), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.ceil(gateways / MERCURY_GATEWAYS), "reader port")}.`);
  }
  return out;
}
