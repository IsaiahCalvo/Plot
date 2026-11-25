import type { PlotDocument } from "./model.ts";
import { closetsOn, panelIn } from "./gateway-plan.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";
import { planScaleOf } from "./pathways.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { allSheets, drawingNumber } from "./sheet.ts";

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

const FAR_CHAIN_FT = 500;
const NEARER_BY_FT = 100;

export type NearerCloset = { readonly closet: string; readonly sheet: string; readonly panel: string; readonly gateways: readonly { readonly name: string; readonly closetFt: number; readonly panelFt: number }[] };
/** `offRoute`: the gateways on its bus that no drawn route reaches, so Plot cannot chain them in route order. */
export type FarGateway = { readonly name: string; readonly panel: string; readonly chainFt: number; readonly sheet: string; readonly offRoute: readonly string[] };

const listed = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));

/** Closets with no panel that sit much nearer some gateways than those gateways' panel, and gateways far down a chain. */
export function gatewayClosets(doc: PlotDocument): { nearer: NearerCloset[]; far: FarGateway[] } {
  const nearer = new Map<string, { closet: string; sheet: string; panel: string; gateways: NearerCloset["gateways"][number][] }>();
  const far: FarGateway[] = [];
  let job: ReturnType<typeof panelJob>;
  let runs: ReturnType<typeof cableRunsOf>;
  try {
    job = panelJob(doc as unknown as PanelHost);
    if (!job.builds.some((build) => build.landings.some((landing) => landing.pimBus !== undefined))) return { nearer: [], far };
    runs = cableRunsOf(doc as unknown as SetScheduleHost);
  } catch {
    return { nearer: [], far };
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
      for (const landing of [...bus].sort((a, b) => a.pimBus! - b.pimBus!)) {
        const lead = landing.door.lead;
        const ids = new Set(landing.door.members.map((member) => member.id));
        const homes = new Set((landing.door.wiring?.cables ?? []).filter((cable) => cable.home).map((cable) => cable.code));
        const own = runs.filter((run) => ids.has(run.deviceId) && homes.has(run.code));
        chain += own.reduce((most, run) => Math.max(most, run.feet ?? 0), 0);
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
  return { nearer: [...nearer.values()], far };
}

/** The job check hint, or null when every gateway runs a short bus from its own closet. */
export function gatewayClosetHint(doc: PlotDocument, job?: string): string | null {
  const { nearer, far } = gatewayClosets(doc);
  const lines = nearer.map((one) => {
    const names = one.gateways.map((g) => g.name);
    const closetFt = Math.max(...one.gateways.map((g) => g.closetFt));
    const panelFt = Math.min(...one.gateways.map((g) => g.panelFt));
    return `${one.closet} has no panel, and ${listed(names)} ${names.length === 1 ? "is" : "are"} about ${closetFt} ft from it, and at least ${panelFt} ft from ${one.panel}. Put an ACP in ${one.closet} (plot device add <job> --block ACP --sheet ${one.sheet} --location ${one.closet} ...), so ${names.length === 1 ? "it runs" : "they run"} a short bus from there. A controller in each closet that serves locks keeps each bus short.`;
  });
  // The farthest gateway of each panel: one line a panel, not one a gateway.
  const byPanel = new Map<string, FarGateway>();
  for (const one of far) if ((byPanel.get(one.panel)?.chainFt ?? 0) < one.chainFt) byPanel.set(one.panel, one);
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
