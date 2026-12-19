import type { Device } from "../device.ts";
import type { Pathway } from "../pathways.ts";
import type { Sheet } from "../sheet.ts";
import type { JobDoor } from "./doors.ts";

/**
 * The order a panel's wireless lock gateways take on their RS-485 bus, along the routes drawn on the plan (blind test 3
 * job 02, gap 3: East Rockaway's chain ran in tag order, from the far west gym out east, though the home run was drawn
 * through GW-1-05 and GW-1-04). Mercury and Verkada both want a linear bus, hub to hub, no T-taps (Verkada AD Series
 * setup: "daisy chained ... in a linear bus topology"; EDC East Rockaway p.1 note 2, "one linear bus per closet").
 *
 * The drawn pathways on the panel's Sheet make a network. Plot walks it from the panel: at each fork it finishes the
 * shorter branch first and keeps the branch with the farthest gateway for last, so the cable doubles back the least.
 * With no drawn route through two or more of the gateways, the order stays the door order it always was.
 */

export type Point = { readonly x: number; readonly y: number };
/** A gateway this far from every pathway, in Sheet inches, is not on the drawn route. */
const ON_ROUTE_IN = 0.75;
/** A pathway's end this close to another pathway joins it there. */
const JOIN_IN = 0.15;
/** A spot this close to a second pathway sits on it too. */
const SAME_IN = 0.01;

const key = (p: Point): string => `${Math.round(p.x * 1000)}|${Math.round(p.y * 1000)}`;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The point on segment a-b nearest p, with its place along the segment (0 to 1). */
function project(p: Point, a: Point, b: Point): { t: number; at: Point; off: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  const at = { x: a.x + t * dx, y: a.y + t * dy };
  return { t, at, off: dist(p, at) };
}

type Segment = { readonly a: Point; readonly b: Point; readonly path: number; stops: { t: number; at: Point }[] };

class Graph {
  readonly edges = new Map<string, Map<string, number>>();
  readonly where = new Map<string, Point>();
  node(p: Point): string {
    const k = key(p);
    if (!this.where.has(k)) this.where.set(k, p);
    if (!this.edges.has(k)) this.edges.set(k, new Map());
    return k;
  }
  link(a: string, b: string, length: number): void {
    if (a === b) return;
    const was = this.edges.get(a)!.get(b);
    if (was === undefined || length < was) {
      this.edges.get(a)!.set(b, length);
      this.edges.get(b)!.set(a, length);
    }
  }
}

/** The pathways' network with the panel and each gateway hung on it by its nearest point. */
function network(pathways: readonly Pathway[], targets: ReadonlyMap<string, Point>): { graph: Graph; attached: Map<string, string> } {
  const graph = new Graph();
  const segments: Segment[] = pathways.flatMap((path, at) => path.points.slice(1).map((b, i) => ({ a: { x: path.points[i]!.xIn, y: path.points[i]!.yIn }, b: { x: b.xIn, y: b.yIn }, path: at, stops: [] })));
  const nearest = (p: Point, skip?: number) => {
    let best: { seg: Segment; t: number; at: Point; off: number } | null = null;
    for (const seg of segments) {
      if (seg.path === skip) continue;
      const hit = project(p, seg.a, seg.b);
      if (!best || hit.off < best.off) best = { seg, ...hit };
    }
    return best;
  };
  // A pathway's point on another pathway is a fork there: a branch that "--joins" a home run, or the stretch two runs
  // share (a joined branch keeps the home run's points on to the closet, so its corners sit on the home run).
  pathways.forEach((path, at) => {
    for (const end of path.points) {
      const p = { x: end.xIn, y: end.yIn };
      for (const seg of segments) {
        if (seg.path === at) continue;
        const hit = project(p, seg.a, seg.b);
        if (hit.off > JOIN_IN) continue;
        seg.stops.push({ t: hit.t, at: hit.at });
        graph.link(graph.node(p), graph.node(hit.at), hit.off);
      }
    }
  });
  const attached = new Map<string, string>();
  for (const [id, p] of targets) {
    const hit = nearest(p);
    if (!hit) continue;
    hit.seg.stops.push({ t: hit.t, at: hit.at });
    // Two pathways drawn over one corridor: the spot is on both, so the walk passes it on either (South River ES round 8:
    // GW-2-06 hung on one of two overlapping runs and the walk went west on the other, leaving it an arm of its own).
    for (const seg of segments) {
      if (seg === hit.seg) continue;
      const also = project(hit.at, seg.a, seg.b);
      if (also.off <= SAME_IN) seg.stops.push({ t: also.t, at: hit.at });
    }
    const own = `target:${id}`;
    graph.where.set(own, p);
    graph.edges.set(own, new Map());
    graph.link(own, graph.node(hit.at), hit.off);
    attached.set(id, own);
  }
  for (const seg of segments) {
    const stops = [{ t: 0, at: seg.a }, ...seg.stops, { t: 1, at: seg.b }].sort((m, n) => m.t - n.t);
    for (let i = 1; i < stops.length; i += 1) graph.link(graph.node(stops[i - 1]!.at), graph.node(stops[i]!.at), dist(stops[i - 1]!.at, stops[i]!.at));
  }
  return { graph, attached };
}

/** Shortest distances from one node, with each node's parent on the way back. */
function shortest(graph: Graph, from: string): { far: Map<string, number>; parent: Map<string, string> } {
  const far = new Map<string, number>([[from, 0]]);
  const parent = new Map<string, string>();
  const done = new Set<string>();
  for (;;) {
    let next: string | null = null;
    for (const [node, d] of far) if (!done.has(node) && (next === null || d < far.get(next)!)) next = node;
    if (next === null) break;
    done.add(next);
    for (const [to, length] of graph.edges.get(next) ?? []) {
      const d = far.get(next)! + length;
      if (d < (far.get(to) ?? Number.POSITIVE_INFINITY)) {
        far.set(to, d);
        parent.set(to, next);
      }
    }
  }
  return { far, parent };
}

const placedOn = (device: Device, sheetId: string): Point | null =>
  device.placement.kind === "placed" && device.placement.sheetId === sheetId ? { x: device.placement.xIn, y: device.placement.yIn } : null;

/** Arms out of the head, by the way each leaves it: those within a right angle of each other are one side. */
function sidesByWay(ways: readonly Point[]): number[] {
  const side = ways.map((_, i) => i);
  const top = (i: number): number => (side[i] === i ? i : (side[i] = top(side[i]!)));
  for (let i = 0; i < ways.length; i += 1) {
    for (let j = i + 1; j < ways.length; j += 1) if (ways[i]!.x * ways[j]!.x + ways[i]!.y * ways[j]!.y > 0) side[top(j)] = top(i);
  }
  return ways.map((_, i) => top(i));
}

/** A gateway door's spot: its lead, or the first member placed. */
function spotOf(door: JobDoor, sheetId: string): Point | null {
  return [door.lead, ...door.members].map((device) => placedOn(device, sheetId)).find((p) => p !== null) ?? null;
}

/**
 * The gateways in bus order along the drawn route from the panel. A gateway on the panel's Sheet but off the route hangs
 * on it by its nearest point and takes its place there, nearest first (blind test 5 job 02 round 4: GW-2-01, a corner
 * hub just off South River's drawn corridor route, was chained last, 140 ft back from the far end, so the bus ran 565 ft;
 * a designer runs it from the hub at that corner). Gateways on another Sheet keep their door order, after the rest. Null
 * when the route decides nothing (fewer than two gateways on it).
 */
export function busRouteOrder(panel: Device, gateways: readonly JobDoor[], sheets: readonly Sheet[]): JobDoor[] | null {
  return busRouteWalk(panel, gateways, sheets)?.order ?? null;
}

/**
 * A bus order and the side of the head each gateway hangs on. `deepFirst` takes the branch with the farthest gateway
 * first at each fork, for grouping hubs (hub-groups.ts tries both walks). `branch` numbers the arms of the route's first fork out
 * of the panel (-1: on the stretch before that fork, or off the route's Sheet). A chain with gateways on two arms runs
 * back past the head (blind test 5 job 02 round 8: GW-2-06's 210 ft link ran from by 207 back west past the MDF door).
 */
export type BusWalk = { readonly order: JobDoor[]; readonly branch: ReadonlyMap<JobDoor, number> };

export function busRouteWalk(panel: Device, gateways: readonly JobDoor[], sheets: readonly Sheet[], deepFirst = false): BusWalk | null {
  if (gateways.length < 2 || panel.placement.kind !== "placed") return null;
  const sheetId = panel.placement.sheetId;
  const sheet = sheets.find((one) => one.id === sheetId);
  const pathways = (sheet?.pathways ?? []).filter((path) => path.points.length > 1);
  if (pathways.length === 0) return null;
  const root = placedOn(panel, sheetId)!;
  const spots = new Map<string, Point>();
  for (const door of gateways) {
    const p = spotOf(door, sheetId);
    if (!p) continue;
    const listed = pathways.some((path) => door.members.some((device) => path.deviceIds.includes(device.id)));
    const near = pathways.some((path) => path.points.slice(1).some((b, i) => project(p, { x: path.points[i]!.xIn, y: path.points[i]!.yIn }, { x: b.xIn, y: b.yIn }).off <= ON_ROUTE_IN));
    if (listed || near) spots.set(door.id, p);
  }
  if (spots.size < 2) return null;
  // Off the route but on this Sheet: hung on the route at its nearest point (network does that for every target).
  for (const door of gateways) {
    const p = spotOf(door, sheetId);
    if (p && !spots.has(door.id)) spots.set(door.id, p);
  }
  const { graph, attached } = network(pathways, new Map([["#panel", root], ...spots]));
  const start = attached.get("#panel");
  if (!start) return null;
  const { far, parent } = shortest(graph, start);
  const children = new Map<string, string[]>();
  for (const [node, up] of parent) children.set(up, [...(children.get(up) ?? []), node]);
  const byNode = new Map(gateways.filter((door) => attached.has(door.id)).map((door) => [attached.get(door.id)!, door] as const));
  // The farthest gateway under each node, so the branch holding it goes last.
  const deepest = new Map<string, number>();
  const depth = (node: string): number => {
    if (deepest.has(node)) return deepest.get(node)!;
    const own = byNode.has(node) ? far.get(node)! : -1;
    const value = Math.max(own, ...(children.get(node) ?? []).map(depth));
    deepest.set(node, value);
    return value;
  };
  // A gateway hung on the route where the walk passes is picked up on the way, deep first or not.
  const bare = (node: string): boolean => byNode.has(node) && !(children.get(node) ?? []).some((kid) => depth(kid) >= 0);
  const out: JobDoor[] = [];
  const walk = (node: string): void => {
    const door = byNode.get(node);
    if (door) out.push(door);
    const kids = (children.get(node) ?? []).filter((kid) => depth(kid) >= 0).sort((m, n) => (deepFirst ? Number(!bare(m)) - Number(!bare(n)) || depth(n) - depth(m) : depth(m) - depth(n)));
    for (const kid of kids) walk(kid);
  };
  walk(start);
  if (out.length < 2) return null;
  // The head's fork: down from the panel while one stretch of route holds every gateway past it. A gateway hung on that
  // stretch is a leaf there and rides with any arm.
  const relevant = (node: string) => (children.get(node) ?? []).filter((kid) => depth(kid) >= 0);
  const leaf = bare;
  let fork = start;
  for (let guard = 0; guard < graph.edges.size; guard += 1) {
    const onward = relevant(fork).filter((kid) => !leaf(kid));
    if (onward.length !== 1 || byNode.has(onward[0]!)) break;
    fork = onward[0]!;
  }
  const branch = new Map<JobDoor, number>(gateways.map((door) => [door, -1] as const));
  const mark = (node: string, arm: number): void => {
    const door = byNode.get(node);
    if (door) branch.set(door, arm);
    for (const kid of children.get(node) ?? []) mark(kid, arm);
  };
  const arms = relevant(fork).filter((kid) => !leaf(kid));
  // Two pathways drawn over the same corridor make two arms the same way: within a right angle they are one side.
  const at = graph.where.get(fork)!;
  const sides = sidesByWay(arms.map((kid) => ({ x: graph.where.get(kid)!.x - at.x, y: graph.where.get(kid)!.y - at.y })));
  arms.forEach((kid, arm) => mark(kid, sides[arm]!));
  return { order: [...out, ...gateways.filter((door) => !out.includes(door))], branch };
}

/**
 * Sheet inches from one Device to the next along the routes drawn on its Sheet: a gateway chained from the one before it
 * runs along the drawn route, not square across the rooms (blind test 3 job 02, gap 3). Null when either is off the
 * route or on another Sheet. `hang`: an end off the route hangs on it by its nearest point, as `busRouteOrder` hangs a
 * gateway just off the route, so every hub on a bus the route takes measures the same way (blind test 5 job 02 round 7:
 * GW-2-12 read "no route drawn to the closet" while GW-2-13, chained behind it, read "along the drawn route").
 */
export function routeInchesBetween(sheet: Sheet, from: Device, to: Device, hang = false): number | null {
  const a = placedOn(from, sheet.id);
  const b = placedOn(to, sheet.id);
  const pathways = (sheet.pathways ?? []).filter((path) => path.points.length > 1);
  if (!a || !b || pathways.length === 0) return null;
  if (!hang && (!onDrawnRoute(pathways, a, from) || !onDrawnRoute(pathways, b, to))) return null;
  const { graph, attached } = network(pathways, new Map([["a", a], ["b", b]]));
  const start = attached.get("a");
  const end = attached.get("b");
  if (!start || !end) return null;
  const far = shortest(graph, start).far.get(end);
  return far === undefined ? null : far;
}

function onDrawnRoute(pathways: readonly Pathway[], p: Point, device: Device): boolean {
  return pathways.some((path) => path.deviceIds.includes(device.id) || path.points.slice(1).some((q, i) => project(p, { x: path.points[i]!.xIn, y: path.points[i]!.yIn }, { x: q.xIn, y: q.yIn }).off <= ON_ROUTE_IN));
}

/**
 * The drawn route takes a bus when two or more of its gateways sit on it (its one gateway, on a bus of one): then
 * `busRouteOrder` chains the bus along the route, and each leg of it measures along the route too (`routeInchesBetween`
 * with `hang`). Round 7's GW-2-13, alone on ACP-2-04, sat on the route that stopped short of the AC12.
 */
export function routeTakesBus(sheet: Sheet, devices: readonly Device[]): boolean {
  const pathways = (sheet.pathways ?? []).filter((path) => path.points.length > 1);
  if (pathways.length === 0) return false;
  return devices.length > 0 && devices.filter((device) => { const p = placedOn(device, sheet.id); return p !== null && onDrawnRoute(pathways, p, device); }).length >= Math.min(2, devices.length);
}

/**
 * Sheet inches between any two of these spots: along the drawn routes when the Sheet has any (each spot hung on the route
 * by its nearest point), else straight across. For grouping hubs by where they hang (hub-groups.ts).
 */
export function spotInches(sheet: Sheet | undefined, spots: ReadonlyMap<string, Point>): (a: string, b: string) => number {
  const pathways = (sheet?.pathways ?? []).filter((path) => path.points.length > 1);
  const straight = (a: string, b: string): number => dist(spots.get(a)!, spots.get(b)!);
  if (pathways.length === 0) return straight;
  const { graph, attached } = network(pathways, spots);
  const memo = new Map<string, Map<string, number>>();
  return (a, b) => {
    const from = attached.get(a);
    const to = attached.get(b);
    if (!from || !to) return straight(a, b);
    if (!memo.has(a)) memo.set(a, shortest(graph, from).far);
    return memo.get(a)!.get(to) ?? straight(a, b);
  };
}

/**
 * The gateways in the order a tree through their spots walks them from the panel, for a plan with no route drawn: each
 * joins the tree at its nearest spot (Prim), and the walk finishes the shorter branch first, as `busRouteOrder` does
 * along a drawn route. A stand-in for the corridor a designer would run the bus down.
 */
export function spotTreeOrder<T>(root: Point, items: readonly { readonly item: T; readonly at: Point }[]): T[] {
  return spotTreeWalk(root, items).order;
}

/**
 * `spotTreeOrder` with the side of the head each item hangs on: the tree's arms out of the panel, those within a right
 * angle of each other taken as one side, so a chain joining two sides runs back past the head.
 */
export function spotTreeWalk<T>(root: Point, items: readonly { readonly item: T; readonly at: Point }[], deepFirst = false): { order: T[]; branch: Map<T, number> } {
  const nodes = [{ at: root, item: null as T | null }, ...items.map((one) => ({ at: one.at, item: one.item as T | null }))];
  const parent = new Array<number>(nodes.length).fill(-1);
  const best = nodes.map((node) => dist(node.at, root));
  const inTree = new Set<number>([0]);
  for (let i = 1; i < nodes.length; i += 1) parent[i] = 0;
  while (inTree.size < nodes.length) {
    let next = -1;
    for (let i = 0; i < nodes.length; i += 1) if (!inTree.has(i) && (next < 0 || best[i]! < best[next]!)) next = i;
    inTree.add(next);
    for (let i = 0; i < nodes.length; i += 1) {
      if (inTree.has(i)) continue;
      const d = dist(nodes[i]!.at, nodes[next]!.at);
      if (d < best[i]!) { best[i] = d; parent[i] = next; }
    }
  }
  const kids = nodes.map((_, i) => nodes.map((__, j) => j).filter((j) => j !== 0 && parent[j] === i));
  const reach = new Map<number, number>();
  const deepest = (i: number, from: number): number => {
    if (!reach.has(i)) reach.set(i, Math.max(from, ...kids[i]!.map((k) => deepest(k, from + dist(nodes[i]!.at, nodes[k]!.at)))));
    return reach.get(i)!;
  };
  deepest(0, 0);
  const out: T[] = [];
  const walk = (i: number): void => {
    if (i !== 0) out.push(nodes[i]!.item as T);
    for (const k of [...kids[i]!].sort((m, n) => (deepFirst ? Number(kids[m]!.length > 0) - Number(kids[n]!.length > 0) || reach.get(n)! - reach.get(m)! : reach.get(m)! - reach.get(n)!))) walk(k);
  };
  walk(0);
  const arms = kids[0]!;
  const sides = sidesByWay(arms.map((k) => ({ x: nodes[k]!.at.x - root.x, y: nodes[k]!.at.y - root.y })));
  const branch = new Map<T, number>();
  const mark = (i: number, arm: number): void => {
    branch.set(nodes[i]!.item as T, arm);
    for (const k of kids[i]!) mark(k, arm);
  };
  arms.forEach((k, i) => mark(k, sides[i]!));
  return { order: out, branch };
}
