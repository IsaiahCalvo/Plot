import type { PlotDocument } from "./model.ts";
import { closetsOn, panelIn } from "./gateway-plan.ts";
import { panelJob, type PanelBuild, type PanelHost } from "./panel-layout/index.ts";
import { CHAIN_REACH_FT, hubGroupsByPlace, namesListed, panelsForGroups } from "./panel-layout/hub-groups.ts";
import { VERKADA_GATEWAYS } from "./panel-layout/wireless.ts";
import { busRouteWalk } from "./panel-layout/bus-route.ts";
import { estimateFeet } from "./set-schedules/route-estimate.ts";
import { planScaleOf } from "./pathways.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import { cliWord } from "./cli-word.ts";

/**
 * A panel in a closet nearer the gateways (blind test 3 job 02 round 3, gap 1: two panels ran gateways up to 820 ft of
 * chain, and nothing said a panel in a nearer closet would shorten it). EDC homes each closet's gateways on a controller
 * in that closet and wires each closet as its own short bus: East Rockaway HS-MS scope, "Gateway and controller cabling
 * shall originate in the assigned network closet shown on the issued design; no common MDF home-run is assumed", five
 * AC12s in five of the nine closets, about 1,500 ft of shielded cable for 15 runs (about 100 ft a run). The words name no
 * job: Plot is sold to any contractor.
 *
 * - A closet on the gateway's plan with no panel, at most half as far from the gateway as its panel and 100 ft nearer,
 *   is named.
 * - With no such closet, a gateway past 500 ft of chain from its panel gets the soft line: add the nearer closet if
 *   there is one. 500 ft is five of EDC's average runs (Plot's pick; an owner's call in docs/research/rule-evidence-audit.md).
 */

const FAR_CHAIN_FT = CHAIN_REACH_FT;
const NEARER_BY_FT = 100;

export type NearerCloset = { readonly closet: string; readonly sheet: string; readonly panel: string; readonly gateways: readonly { readonly name: string; readonly closetFt: number; readonly panelFt: number }[] };
/** `offRoute`: the gateways on its bus that no drawn route reaches, so Plot cannot chain them in route order. */
export type FarGateway = { readonly name: string; readonly panel: string; readonly chainFt: number; readonly sheet: string; readonly offRoute: readonly string[] };

const listed = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));

/** A hub whose link from the hub before it runs back past the panel's closet: the chain has hubs on two sides of it. */
export type BackLink = { readonly panel: string; readonly closet: string; readonly hub: string; readonly from: string; readonly feet: number };

/** Closets with no panel that sit much nearer some gateways than those gateways' panel, and gateways far down a chain. */
export function gatewayClosets(doc: PlotDocument): { nearer: NearerCloset[]; far: FarGateway[]; back: BackLink[] } {
  const nearer = new Map<string, { closet: string; sheet: string; panel: string; gateways: NearerCloset["gateways"][number][] }>();
  const far: FarGateway[] = [];
  const back: BackLink[] = [];
  let job: ReturnType<typeof panelJob>;
  let runs: ReturnType<typeof cableRunsOf>;
  try {
    job = panelJob(doc as unknown as PanelHost);
    if (!job.builds.some((build) => build.landings.some((landing) => landing.pimBus !== undefined))) return { nearer: [], far, back };
    runs = cableRunsOf(doc as unknown as SetScheduleHost);
  } catch {
    return { nearer: [], far, back };
  }
  const sheets = allSheets(doc);
  for (const build of job.builds) {
    const panel = build.panel.device;
    const buses = new Map<string, typeof build.landings[number][]>();
    for (const landing of build.landings) {
      if (landing.pimBus === undefined) continue;
      const key = `${landing.board?.position ?? ""}|${landing.port}`;
      buses.set(key, [...(buses.get(key) ?? []), landing]);
    }
    for (const bus of buses.values()) {
      let chain = 0;
      const offRoute: string[] = [];
      const sorted = [...bus].sort((a, b) => a.pimBus! - b.pimBus!);
      // Along the drawn route, a chain with hubs on two sides of its closet runs back past it (blind test 5 job 02
      // round 8: ACP-2-02 ran GW-2-09, 10 and 11 east of the MDF, then GW-2-06 210 ft back west past the MDF door).
      const sides = busRouteWalk(panel, sorted.map((l) => l.door), sheets)?.branch;
      let side = -1;
      let before = "";
      for (const landing of sorted) {
        const lead = landing.door.lead;
        const ids = new Set(landing.door.members.map((member) => member.id));
        const homes = new Set((landing.door.wiring?.cables ?? []).filter((cable) => cable.home).map((cable) => cable.code));
        // The bus is the chain: a hub's 12 VDC home run to a hub supply (a PIM's E2 to the closet AL600) is no part of it.
        const own = runs.filter((run) => ids.has(run.deviceId) && homes.has(run.code) && !/^(Hub Supply in|Supply at) /.test(run.to ?? ""));
        const feet = own.reduce((most, run) => Math.max(most, run.feet ?? 0), 0);
        chain += feet;
        const arm = sides?.get(landing.door) ?? -1;
        if (arm >= 0 && side >= 0 && arm !== side && !back.some((one) => one.panel === build.panel.tag)) back.push({ panel: build.panel.tag, closet: build.panel.room, hub: lead.name, from: before, feet: Math.round(feet) });
        if (arm >= 0) side = arm;
        before = lead.name;
        // Only on a plan with a route drawn: a plan with none keeps the closet line alone (kal612-fixes-56 pins it).
        const routes = lead.placement.kind === "placed" && (sheets.find((one) => one.id === (lead.placement as { sheetId: string }).sheetId)?.pathways ?? []).some((path) => path.points.length > 1);
        if (routes && own.some((run) => /^Estimate: no route drawn/.test(run.pathway ?? ""))) offRoute.push(lead.name);
        if (lead.placement.kind !== "placed") continue;
        const at = lead.placement;
        const sheet = sheets.find((one) => one.id === at.sheetId);
        const scale = sheet ? planScaleOf(sheet) : null;
        if (!sheet || !scale || !Number.isFinite(scale) || scale <= 0) continue;
        const ft = (x: number, y: number): number => Math.hypot(x - at.xIn, y - at.yIn) / (scale * 12);
        const panelFt = panel.placement.kind === "placed" && panel.placement.sheetId === sheet.id ? ft(panel.placement.xIn, panel.placement.yIn) : Infinity;
        const bare = closetsOn(doc, sheet).filter((closet) => !panelIn(doc, sheet, closet)).map((closet) => ({ closet, d: ft(closet.x, closet.y) })).sort((a, b) => a.d - b.d)[0];
        if (bare && bare.d <= panelFt / 2 && panelFt - bare.d >= NEARER_BY_FT) {
          const key = `${sheet.id}|${bare.closet.name}`;
          const entry = nearer.get(key) ?? { closet: bare.closet.name, sheet: drawingNumber(sheet.id), panel: build.panel.tag, gateways: [] };
          entry.gateways.push({ name: lead.name, closetFt: Math.round(bare.d), panelFt: Number.isFinite(panelFt) ? Math.round(panelFt) : Math.round(chain) });
          nearer.set(key, entry);
        } else if (chain > FAR_CHAIN_FT) far.push({ name: lead.name, panel: build.panel.tag, chainFt: Math.round(chain), sheet: drawingNumber(sheet.id), offRoute });
      }
    }
  }
  return { nearer: [...nearer.values()], far, back };
}

/** A closet's hubs regrouped over its own controllers by where they hang, every chain inside the far line. */
export type ClosetRegroup = { readonly closet: string; readonly routed: boolean; readonly longestFt: number; readonly groups: readonly { readonly panel: string; readonly hubs: readonly string[] }[]; readonly moves: readonly { readonly panel: string; readonly hubs: readonly string[] }[] };

/**
 * Regroup before a new closet (blind test 5 job 02 round 7, item 1: the hint named GW-2-12 at 550 ft and asked for a
 * closet, while the MDF's four AC12s, their hubs grouped by place along the drawn route, all ran short chains). EDC groups
 * each closet's hubs by place, four to an AC12 (South River ES design p.1, MDF B206: "AC12 (1) GWE-13 -> 12 -> 11 -> 10",
 * "AC12 (3) GWE-14 -> 1 -> 2"; p.2, IDF near 106: "AC12 (9) GWE-16 -> 24 -> 23 -> 22"), and adds a closet only where its
 * buses would run long (East Rockaway HS-MS: "Gateway and controller cabling shall originate in the assigned network
 * closet"). Each closet with a far chain whose Verkada one-board panels can hold its hubs gets the regroup that keeps
 * the longest chain shortest, when that chain is inside 500 ft.
 */
export function closetRegroups(doc: PlotDocument, farPanels: ReadonlySet<string>): ClosetRegroup[] {
  let builds: readonly PanelBuild[];
  try {
    builds = panelJob(doc as unknown as PanelHost).builds;
  } catch {
    return [];
  }
  const sheets = allSheets(doc);
  const bus = (build: PanelBuild) => build.landings.filter((l) => l.pimBus !== undefined).sort((a, b) => a.pimBus! - b.pimBus!);
  const byCloset = new Map<string, PanelBuild[]>();
  for (const build of builds) {
    const at = build.panel.device.placement;
    if (build.family !== "verkada" || build.boards.length !== 1 || at.kind !== "placed" || bus(build).length === 0 || !bus(build).every((l) => l.door.gateway)) continue;
    const key = `${at.sheetId}|${build.panel.room}`;
    byCloset.set(key, [...(byCloset.get(key) ?? []), build]);
  }
  const out: ClosetRegroup[] = [];
  for (const list of byCloset.values()) {
    if (!list.some((build) => farPanels.has(build.panel.tag))) continue;
    const doors = list.flatMap((build) => bus(build).map((l) => l.door));
    if (doors.length > VERKADA_GATEWAYS * list.length) continue;
    const lead = list[0]!.panel.device;
    const sheet = lead.placement.kind === "placed" ? sheets.find((one) => one.id === (lead.placement as { sheetId: string }).sheetId) : undefined;
    const scale = sheet ? planScaleOf(sheet) : null;
    if (!sheet || !scale || !Number.isFinite(scale) || scale <= 0) continue;
    const split = hubGroupsByPlace(lead, doors, sheets, VERKADA_GATEWAYS, list.length, (inches) => estimateFeet(inches / scale / 12), FAR_CHAIN_FT);
    if (!split) continue;
    const longestFt = Math.max(...split.chains);
    if (longestFt > FAR_CHAIN_FT) continue;
    const now = new Map(list.map((build) => [build.panel.tag, bus(build).map((l) => l.door.name)] as const));
    const names = split.groups.map((group) => group.map((door) => door.name));
    const panels = panelsForGroups(names, now);
    const groups = names.map((hubs, i) => ({ panel: panels[i]!, hubs })).sort((a, b) => a.panel.localeCompare(b.panel));
    const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((name) => b.includes(name));
    const moves = groups.filter((group) => group.panel && !same(group.hubs, now.get(group.panel) ?? []));
    if (moves.length === 0 || groups.some((group) => !group.panel)) continue;
    out.push({ closet: list[0]!.panel.room, routed: (sheet.pathways ?? []).some((path) => path.points.length > 1), longestFt, groups, moves });
  }
  return out;
}

/** The job check hint, or null when every gateway runs a short bus from its own closet. */
export function gatewayClosetHint(doc: PlotDocument, job?: string): string | null {
  const { nearer, far, back } = gatewayClosets(doc);
  const regroups = closetRegroups(doc, new Set([...far, ...back].map((one) => one.panel)));
  const regrouped = new Set(regroups.flatMap((one) => one.groups.map((group) => group.panel)));
  const name = job ? `"${job}"` : "<job>";
  const lines = regroups.map((one) => {
    const turn = back.find((link) => one.groups.some((group) => group.panel === link.panel));
    const why = turn ? ` Now ${turn.hub}'s ${turn.feet} ft link from ${turn.from} runs back past ${turn.closet}, where ${turn.panel}'s chain starts.` : "";
    return `Regroup the hubs in ${one.closet} by where they hang${one.routed ? " along the drawn route" : ""}, and every chain stays under ${FAR_CHAIN_FT} ft (the longest about ${one.longestFt} ft), with no new closet: ${one.groups.map((group) => `${group.panel} takes ${namesListed(group.hubs)}`).join("; ")}.${why} Run ${one.moves.map((move) => `plot panel assign ${name} ${move.hubs.join(" ")} --panel ${move.panel}`).join(", then ")}.`;
  });
  lines.push(...nearer.map((one) => {
    const names = one.gateways.map((g) => g.name);
    const closetFt = Math.max(...one.gateways.map((g) => g.closetFt));
    const panelFt = Math.min(...one.gateways.map((g) => g.panelFt));
    return `${one.closet} has no panel, and ${listed(names)} ${names.length === 1 ? "is" : "are"} about ${closetFt} ft from it, and at least ${panelFt} ft from ${one.panel}. Put an ACP in ${one.closet} (plot device add <job> --block ACP --sheet ${one.sheet} --location ${cliWord(one.closet)} ...), so ${names.length === 1 ? "it runs" : "they run"} a short bus from there. A controller in each closet that serves locks keeps each bus short.`;
 }));
  // The farthest gateway of each panel: one line a panel, not one a gateway.
  const byPanel = new Map<string, FarGateway>();
  for (const one of far) if (!regrouped.has(one.panel) && (byPanel.get(one.panel)?.chainFt ?? 0) < one.chainFt) byPanel.set(one.panel, one);
  // The reorder comes before a new closet (blind test 5 job 02 round 4: GW-2-01, off the drawn route, ran last on its
  // chain, and the hint only asked for a closet). Plot chains the hubs along the drawn route, nearest the panel first, so
  // a hub no route reaches is the one to fix first.
  for (const one of byPanel.values()) {
    const off = [...new Set(one.offRoute)];
    const reorder = off.length
      ? ` No drawn route reaches ${listed(off)}, so Plot can't chain ${off.length === 1 ? "it" : "them"} in route order. Draw the route from ${one.panel} past ${off.length === 1 ? "it" : "them"} (plot pathway add ${job ? `"${job}"` : "<job>"} --sheet ${one.sheet} ...), and Plot chains the hubs along it, nearest the panel first. If the chain is still long and a closet is nearer, add that closet (plot closet add) and put an ACP there.`
      : " If a closet is nearer it, add that closet (plot closet add) and put an ACP there, so its gateways run a short bus from there.";
    lines.push(`${one.name} is about ${one.chainFt} ft of cable down the gateway chain from ${one.panel}.${reorder}`);
  }
  return lines.length ? lines.join(" ") : null;
}

/** For the drop warning's hint: " (WC4 is nearer them and has none)", or nothing. */
export function nearerClosetFor(doc: PlotDocument, gateways: readonly string[]): string {
  const hit = gatewayClosets(doc).nearer.find((one) => one.gateways.some((g) => gateways.includes(g.name)));
  return hit ? ` (${hit.closet} is nearer them and has none)` : "";
}
