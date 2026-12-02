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
import type { Typical } from "./typicals.ts";
import type { PanelFamily } from "./panel-layout/catalog.ts";
import { inSeparateStructure } from "./outdoor-gap.ts";
import { sitesSeparate } from "./site-split.ts";
import { deviceSite } from "./closet-homes.ts";
import { cliWord } from "./cli-word.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * Where a job's wireless locks need gateways (blind test 3 job 02, gap 8: Plot placed none, and EDC's East Rockaway
 * calc counts 15 GWE hubs for 46 locks). Each lock outside every gateway's reach on its scaled Sheet goes in a group
 * with the locks near it, up to the gateway's lock count and inside its reach, and each group gets one gateway at its
 * middle. The numbers are the makers':
 *
 * - PIM400-485, AD-400 locks: 16 locks, 200 ft through normal walls (Schlage data sheet 104447), planned at 150 ft
 *   as EDC plans it (GatewayProduct.planFt).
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
  /** The locks' Device ids, in the same order. */
  readonly lockIds: readonly string[];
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
function gatewayTypical(doc: PlotDocument, product: GatewayProduct, family: PanelFamily | null = null): { code: string; product: GatewayProduct; passed?: string } {
  const lineOf = (typical: Typical | null | undefined) => (typical && isGatewaySpec(typical.wiring) ? gatewayProductOf(typical.wiring) : null);
  const used = doc.devices.map((device) => deviceTypical(doc as never, device)).find((typical) => lineOf(typical)?.line === product.line);
  const same = doc.typicals.find((typical) => lineOf(typical)?.model === product.model);
  const other = doc.typicals.find((typical) => lineOf(typical)?.line === product.line);
  // On Verkada panels a job Typical of the Schlage hub that no gateway uses yet (the old guide's `--typical M4`) gives
  // way to Verkada's own hub, as EDC buys it; a placed gateway's Typical still wins (blind test set 5 job 02, gap 1).
  const passed = !used && !same && other && family === "verkada" && lineOf(other)?.model !== product.model ? typicalCode(other) : undefined;
  const own = used ?? same ?? (passed ? undefined : other);
  if (!own) return { code: `library:${product.type}`, product, ...(passed ? { passed } : {}) };
  const drawn = gatewayProductOf(own.wiring);
  return { code: typicalCode(own), product: drawn?.locks && drawn.reachFt ? drawn : product };
}

/**
 * The panels' maker when every panel in the job is one kind (Verkada), else null. Before any panel is placed, a job
 * Typical that draws a Verkada hub (ACCX-HUB-) or a Device typed with a Verkada controller model reads as Verkada, the
 * same test the lock family hint makes (wireless-lock-family.ts): blind test set 5 job 02 round 5, the dry run before
 * the AC12s named Schlage's GWE (M10) while the hint had just named Verkada's hub (M17).
 */
export function accessFamilyOf(doc: PlotDocument): PanelFamily | null {
  let builds: ReturnType<typeof panelJob>["builds"] = [];
  try {
    builds = panelJob(doc as never).builds;
  } catch {
    return null;
  }
  const families = new Set(builds.map((build) => build.family));
  if (families.size === 1) return [...families][0]!;
  if (families.size > 1) return null;
  return verkadaSigns(doc) ? "verkada" : null;
}

/** A job Typical that draws a Verkada hub, or a Device typed with a Verkada controller model. */
export function verkadaSigns(doc: Pick<PlotDocument, "typicals" | "devices">): boolean {
  return doc.typicals.some((typical) => typical.parts.some((row) => /^ACCX-HUB-/i.test(row.partNumber.trim()))) || doc.devices.some((device) => /^AC(12|42|43|62)\b/i.test(deviceField(device, "model").trim()));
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

/**
 * Groups of locks, each inside one gateway's reach of a spot by its doors and no bigger than its lock count. Of the
 * locks whose group would be the biggest, the outermost goes first, so the last group is made of middle locks near
 * each other, not two stragglers from opposite ends of the floor: blind test set 5 job 02 grouped room 209's lock with
 * room 211's, and their middle sat over the roof (gap 2).
 */
function groups(spots: Spot[], reachIn: number, most: number, inside: (at: { x: number; y: number }) => boolean, planIn = reachIn): { center: { x: number; y: number }; members: Spot[] }[] {
  const out: { center: { x: number; y: number }; members: Spot[] }[] = [];
  const order = new Map(spots.map((spot, at) => [spot, at] as const));
  let left = [...spots];
  while (left.length > 0) {
    let best: Spot[] = [];
    let seed = left[0]!;
    let seedSum = -1;
    const sum = (c: Spot) => left.reduce((total, other) => total + Math.hypot(c.x - other.x, c.y - other.y), 0);
    for (const c of left) {
      const near = left.filter((s) => Math.hypot(s.x - c.x, s.y - c.y) <= reachIn).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, most);
      const outer = sum(c);
      if (near.length > best.length || (near.length === best.length && outer > seedSum + 1e-9)) {
        best = near;
        seed = c;
        seedSum = outer;
      }
    }
    // No lock past the planning distance of its hub (GatewayProduct.planFt): the farthest one waits for a later group.
    const placeIn = (members: Spot[]) => {
      const spot = spotFor(members, members.includes(seed) ? seed : nearDoors(members), reachIn);
      const door = nearDoors(members);
      // A spot off the doors stays inside the floor: never over a roof or a courtyard past the building's edge.
      return inside(spot) ? spot : { x: door.x, y: door.y };
    };
    let center = placeIn(best);
    while (best.length > 1 && far(best, center) > planIn + 1e-6) {
      const out1 = best.reduce((worst, m) => (Math.hypot(m.x - center.x, m.y - center.y) > Math.hypot(worst.x - center.x, worst.y - center.y) ? m : worst), best[0]!);
      best = best.filter((m) => m !== out1);
      center = placeIn(best);
    }
    out.push({ center, members: best });
    left = left.filter((s) => !best.includes(s));
  }
  const first = (group: { members: Spot[] }) => Math.min(...group.members.map((m) => order.get(m) ?? 0));
  return out.sort((x, y) => first(x) - first(y));
}

/**
 * Inside the floor: within the outline of the Sheet's placed Devices (their convex hull), give or take a foot. A spot on
 * a door is always inside; this guards the spots Plot works out between doors, which sit on a run between two of them.
 */
function insideFloor(points: readonly { x: number; y: number }[], marginIn: number): (at: { x: number; y: number }) => boolean {
  const hull = convexHull(points);
  if (hull.length < 3) return () => true;
  return (at) => {
    for (let i = 0; i < hull.length; i += 1) {
      const a = hull[i]!;
      const b = hull[(i + 1) % hull.length]!;
      const cross = (b.x - a.x) * (at.y - a.y) - (b.y - a.y) * (at.x - a.x);
      // Counterclockwise hull in y-down Sheet inches: an inside point is on the same side of every edge.
      if (cross / (Math.hypot(b.x - a.x, b.y - a.y) || 1) < marginIn) return false;
    }
    return true;
  };
}

function convexHull(points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const turn = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: { x: number; y: number }[]) => {
    const out: { x: number; y: number }[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

export function planGateways(doc: PlotDocument, onlySheet?: Sheet, opts: { readonly most?: number } = {}): GatewayPlan {
  const placed: PlannedGateway[] = [];
  const notes: string[] = [];
  const sheets = onlySheet ? [onlySheet] : allSheets(doc);
  const family = accessFamilyOf(doc);
  const passedNoted = new Set<string>();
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
      const product = gatewayForLine(line, family);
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
    const inside = insideFloor(here.flatMap((device) => (device.placement.kind === "placed" ? [{ x: device.placement.xIn, y: device.placement.yIn }] : [])), -perFt);
    for (const { product: line, spots } of byLine.values()) {
      const { code: typical, product, passed } = gatewayTypical(doc, line, family);
      if (passed && !passedNoted.has(passed)) {
        passedNoted.add(passed);
        notes.push(`The panels are Verkada, so Plot places Verkada's own hub, the ${product.name} (${product.type}), not your ${passed}. To keep ${passed}, set it on the new hubs: plot device set <job> <hub tags> --typical ${passed}.`);
      }
      const most = opts.most && opts.most > 0 ? Math.min(opts.most, product.locks!) : product.locks!;
      const planIn = (product.planFt ?? product.reachFt!) * perFt;
      const list = groups(spots, product.reachFt! * perFt, most, inside, planIn);
      // A PIM whose closet reaches all its locks hangs in that closet beside the panel, on a short local link with no
      // cable run: EDC's Murrayville PIM-2 sits "in the IDF next to the AC12" (SOW Rev B 4.2: "short local interconnect
      // only (no counted cable run)"). A short-reach ENGAGE gateway stays by its doors (East Rockaway scope). One hub a
      // closet: EDC hangs the rest in the corridor ceiling by their locks (South River ES design p.1 and p.2; blind test
      // set 5 job 02, gap 2: Plot stacked nine PIMs in two closets, locks up to 150 ft away through classroom walls).
      // The closet keeps the maker's full reach: Murrayville's PIM-2 sits in the IDF beside the AC12 (New Hanover SOW Rev B),
      // where 150 ft would send its lock's hub out to the door (an owner's call, rule-evidence-audit.md fixes 73).
      const closets = line.line === "ad" ? closetPicks(doc, sheet, list.map((group) => (group.members.some((m) => inSeparateStructure(m.device)) ? [] : group.members)), product.reachFt! * perFt) : [];
      list.forEach((group, index) => {
        const closet = closets[index];
        if (closet) group.center = { x: closet.x, y: closet.y };
      });
      const joined = product.planFt && product.planFt < product.reachFt! ? joinLoneLocks(list, closets, product.reachFt! * perFt, most) : new Map<number, number>();
      for (const [index, group] of list.entries()) {
        if (joined.has(index)) continue;
        const closet = closets[index] ?? null;
        const at = hangSpot(group.members, group.center, planIn);
        // Say plainly which lock the spot leaves past the hub's reach, so the next job check is no surprise.
        for (const m of group.members) {
          const feet = Math.hypot(m.x - at.xIn, m.y - at.yIn) / perFt;
          if (feet > product.reachFt! + 1e-6) notes.push(`${m.device.name} is ${Math.round(feet)} ft from its ${product.model} at ${drawingNumber(sheet.id)} ${at.xIn},${at.yIn}, past its ${product.reachFt} ft reach. Move the hub nearer that lock, or give the lock a hub of its own.`);
        }
        for (const [from, to] of joined) {
          if (to !== index) continue;
          const lock = list[from]!.members[0]!;
          const feet = Math.round(Math.hypot(lock.x - group.center.x, lock.y - group.center.y) / perFt);
          notes.push(`${lock.device.name} joins the ${closet ? `hub in ${closet.name}` : `hub at ${drawingNumber(sheet.id)} ${at.xIn},${at.yIn}`}, ${feet} ft away: past the ${product.planFt} ft you plan on, inside the maker's ${product.reachFt} ft. A hub of its own would serve this one lock alone. Test the radio from the door on site before you fix the hub.`);
        }
        const home = servedFrom(doc, sheet, at);
        // A gateway hung at a door out in a separate building says so, so a second run counts it on that side.
        const door = group.members.find((m) => Math.hypot(m.x - group.center.x, m.y - group.center.y) < 0.01 && inSeparateStructure(m.device));
        const location = closet ? closet.name : door ? `By ${deviceField(door.device, "location").trim() || door.device.name}` : undefined;
        placed.push({ sheet: drawingNumber(sheet.id), sheetId: sheet.id, at, model: product.name, typical, locks: group.members.map((m) => m.device.name), lockIds: group.members.map((m) => m.device.id), ...(location ? { location } : {}), ...home });
        // At the maker's most, a door added later has no room (gap 2: one B02 PIM took 16 locks).
        if (group.members.length >= product.locks! && !opts.most) notes.push(fullHubNote(`${drawingNumber(sheet.id)} ${at.xIn},${at.yIn}`, product, group.members.length));
      }
    }
  }
  notes.push(...closetsWithNoPanel(doc, placed));
  return { placed, notes, panels: panelRoom(doc, placed) };
}

/**
 * The note for a hub at the maker's most, with a --locks that splits it. A PIM (16 locks) keeps its words and --locks 8
 * (test/kal612-fixes-50.test.ts). A smaller hub, as the ENGAGE GWE (5 locks, Schlage data sheet 110842), takes one
 * lock fewer than its most, so each hub keeps room for a door added later: EDC loads its ENGAGE hubs 2 to 4 locks
 * each (South River ES calculator, blind test set 5 job 02: 65 LEBMB on 24 ACCX-HUB-GWE; Somers Point, hub job 148:
 * 124 on 53; Avon, hub job 05: 24 on 6). Round 5 of that job: the GWE's note said "about 4 a PIM ... --locks 8",
 * which splits nothing on a 5 lock hub.
 */
function fullHubNote(where: string, product: GatewayProduct, locks: number): string {
  const full = `${where}: this ${product.model} takes ${locks} locks, the most it serves (${product.source}), with no room for a door added later.`;
  // Hillsdale GGW: 71 wireless doors on 19 PIM400s, about 4 a PIM. App words name no customer or job.
  if (product.locks! > 8) return `${full} Most designs load about 4 locks on a PIM. Run again with --locks 8 to split it.`;
  const fewer = Math.max(1, product.locks! - 1);
  return `${full} Run again with --locks ${fewer} to leave room for one more door on each hub.`;
}

/**
 * Where the hub hangs: a little above its group's spot (0.3 in up), so its symbol sits off the door it is by, unless that
 * nudge takes a lock past the distance the group was planned on. Then a nudge down or to either side, then a smaller
 * one, then the spot itself. Blind test set 5 job 02 round 5: the nudge up put GW-1-09 33 ft from CR-1-23, past the
 * ENGAGE GWE's 30 ft (Schlage data sheet 110842), and the next job check failed on a hub Plot had just placed.
 */
function hangSpot(members: readonly Spot[], center: { x: number; y: number }, planIn: number): { xIn: number; yIn: number } {
  const most = Math.max(planIn, far(members, center)) + 1e-6;
  const nudges = [[0, -0.3], [0, 0.3], [-0.3, 0], [0.3, 0], [0, -0.15], [0, 0.15], [-0.15, 0], [0.15, 0]] as const;
  for (const [dx, dy] of nudges) {
    const at = { xIn: round(center.x + dx), yIn: round(center.y + dy) };
    if (far(members, { x: at.xIn, y: at.yIn }) <= most) return at;
  }
  return { xIn: round(center.x), yIn: round(center.y) };
}

/**
 * A lock the planning distance leaves alone on a hub of its own joins a hub that reaches it inside the maker's range and
 * has room, the closet's hub first, else the nearest: EDC avoids a hub for one lock that would push a school past one
 * controller's four hubs. New Hanover's Murrayville (SOW Rev B door schedule) hangs PIM-2 in the IDF beside the AC12 for
 * the west 500 wing door (196 ft) and the north wing door (182 ft), and PIM-3 by Rm 308 takes the east 300 wing door with
 * the modulars; "relocate PIM only if RF fails after best-effort placement". South River ES plans "150' Range to AD400
 * Locks" for the groups themselves. Only for a hub planned short of its maker's reach (the PIM: 150 ft of Schlage's 200).
 * Hands back each joined group's index and the group it joins.
 */
function joinLoneLocks(list: readonly { center: { x: number; y: number }; members: Spot[] }[], closets: readonly ({ name: string } | null)[], reachIn: number, most: number): Map<number, number> {
  const joined = new Map<number, number>();
  const size = list.map((group) => group.members.length);
  list.forEach((group, index) => {
    if (size[index] !== 1 || closets[index]) return;
    const lock = group.members[0]!;
    // A lock in a separate building keeps a hub on its side (outdoor-gap.ts).
    if (inSeparateStructure(lock.device)) return;
    const reach = (at: number) => Math.hypot(lock.x - list[at]!.center.x, lock.y - list[at]!.center.y);
    const takers = list
      .map((_, at) => at)
      .filter((at) => at !== index && !joined.has(at) && size[at]! < most && reach(at) <= reachIn + 1e-6 && !list[at]!.members.some((m) => inSeparateStructure(m.device)))
      .sort((a, b) => Number(!!closets[b]) - Number(!!closets[a]) || reach(a) - reach(b));
    const to = takers[0];
    if (to === undefined) return;
    joined.set(index, to);
    size[to]! += 1;
    size[index] = 0;
  });
  // The lock rides on its new hub's group.
  for (const [from, to] of joined) (list[to]!.members as Spot[]).push(list[from]!.members[0]!);
  return joined;
}

/**
 * For each group, the closet on this plan it hangs in, or none: a closet within reach of every lock of the group, at
 * most one group a closet, the group whose farthest lock is nearest taking it.
 */
function closetPicks(doc: PlotDocument, sheet: Sheet, list: readonly (readonly Spot[])[], reachIn: number): ({ name: string; x: number; y: number } | null)[] {
  const picks: ({ name: string; x: number; y: number } | null)[] = list.map(() => null);
  const far = (members: readonly Spot[], c: { x: number; y: number }) => Math.max(...members.map((m) => Math.hypot(m.x - c.x, m.y - c.y)));
  const pairs = closetsOn(doc, sheet).flatMap((closet) => list.flatMap((members, index) => (members.length && far(members, closet) <= reachIn ? [{ closet, index, d: far(members, closet) }] : [])));
  const taken = new Set<string>();
  for (const pair of pairs.sort((a, b) => a.d - b.d)) {
    if (taken.has(pair.closet.name) || picks[pair.index]) continue;
    taken.add(pair.closet.name);
    picks[pair.index] = pair.closet;
  }
  return picks;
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

/** Closets that serve gateways and hold no panel: each wants its own, as EDC puts one in every serving closet (East Rockaway: five AC12s in five closets). */
function closetsWithNoPanel(doc: PlotDocument, placed: readonly PlannedGateway[]): string[] {
  const bare = new Map<string, PlannedGateway[]>();
  for (const one of placed) if (one.closet && !one.panel) bare.set(one.closet, [...(bare.get(one.closet) ?? []), one]);
  return [...bare].map(([closet, list]) => {
    const locks = list.reduce((sum, one) => sum + one.locks.length, 0);
    return `${closet} is the nearest closet to ${count(list.length, "gateway")} (${count(locks, "lock")}) and has no panel. Put an ACP in ${closet} (plot device add <job> --block ACP --sheet ${list[0]!.sheet} --location ${cliWord(closet)} ...), so its gateways run a short bus from there. A controller in each closet that serves locks keeps each bus short.`;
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
    // A site with no gateway, kept or planned, needs no count: a --sheet run leaves the other school out, and it read
    // "0 gateways need at least 1 controller" (blind test set 4 job 01 round 5).
    if (gateways === 0) continue;
    const where = split && site ? ` at ${site}` : "";
    if (families.has("verkada")) out.push(`Verkada${where}: each AC12 or AC42 takes ${VERKADA_GATEWAYS} gateways and ${VERKADA_WIRELESS_LOCKS} wireless locks (Verkada AD Series setup), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.max(Math.ceil(gateways / VERKADA_GATEWAYS), Math.ceil(locks / VERKADA_WIRELESS_LOCKS)), "controller")}.`);
    if (families.has("mercury") || families.has("ipro")) out.push(`Mercury${where}: each reader port takes ${MERCURY_GATEWAYS} gateways (LP1502 data sheet), so ${count(gateways, "gateway")} ${gateways === 1 ? "needs" : "need"} at least ${count(Math.ceil(gateways / MERCURY_GATEWAYS), "reader port")}.`);
  }
  return out;
}
