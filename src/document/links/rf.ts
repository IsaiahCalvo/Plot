import type { CableRun, RfPort, RunEnd } from "./types.ts";

type RfEnd = Extract<RunEnd, { kind: "port" }> & { readonly rf: RfPort };
type RfEdge = { readonly run: CableRun; readonly from: RfEnd; readonly to: RfEnd };

const rfEnd = (end: RunEnd): end is RfEnd => end.kind === "port" && !!end.rf;
const output = (end: RfEnd): boolean => ["out", "thru", "coupled"].includes(end.rf.role);

function portLoss(port: RfPort): number | undefined {
  const specified = port.role === "coupled" ? port.coupledLossDb : port.throughLossDb;
  return specified ?? (port.splitRatio ? -10 * Math.log10(port.splitRatio) : undefined);
}

/** Directed radiating branches. A missing loss leaves the total unknown. */
export function rfBranches(runs: readonly CableRun[]) {
  const edges = runs.flatMap((run): RfEdge[] => {
    if (!rfEnd(run.a) || !rfEnd(run.b)) return [];
    if (output(run.a) && !output(run.b)) return [{ run, from: run.a, to: run.b }];
    if (output(run.b) && !output(run.a)) return [{ run, from: run.b, to: run.a }];
    return [];
  });
  const incoming = new Set(edges.filter(({ to }) => to.rf.role === "in").map(({ to }) => to.equipmentId));
  const outgoing = new Map<string, RfEdge[]>();
  for (const edge of edges) {
    const id = edge.from.equipmentId;
    const list = outgoing.get(id) ?? [];
    list.push(edge);
    outgoing.set(id, list);
  }
  const branches: { path: readonly RfEdge[]; lossDb: number | null }[] = [];
  function visit(edge: RfEdge, path: readonly RfEdge[], loss: number | null): void {
    if (path.some((leg) => leg.run.id === edge.run.id)) return;
    const component = path.length ? portLoss(edge.from.rf) : 0;
    const cable = edge.run.rfLossDb;
    const total = loss === null || component === undefined || cable === undefined ? null : loss + component + cable;
    const next = [...path, edge];
    const children = edge.to.rf.role === "in" ? outgoing.get(edge.to.equipmentId) ?? [] : [];
    if (!children.length) branches.push({ path: next, lossDb: total });
    for (const child of children) {
      if (edge.to.rf.band && child.from.rf.band && edge.to.rf.band !== child.from.rf.band) continue;
      visit(child, next, total);
    }
  }
  for (const edge of edges) if (!incoming.has(edge.from.equipmentId)) visit(edge, [], 0);
  return branches;
}

/** Count physical RF runs and passive components once, including shared trunks. */
export function rfInventory(runs: readonly CableRun[]) {
  const physical = runs.filter(({ a, b }) => rfEnd(a) && rfEnd(b));
  const passive = new Map<string, "coupler" | "splitter">();
  for (const { a, b } of physical) {
    for (const end of [a, b]) {
      if (!rfEnd(end)) continue;
      if (end.rf.role === "coupled") passive.set(end.equipmentId, "coupler");
      else if (end.rf.splitRatio && !passive.has(end.equipmentId)) passive.set(end.equipmentId, "splitter");
    }
  }
  return { runs: physical, passive };
}
