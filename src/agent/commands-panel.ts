import type { PlotAction, PlotDocument } from "../document/model.ts";
import { panelJob, panelModelHint, powerBudget, FAMILY_WORDS, type PanelBuild } from "../document/panel-layout/index.ts";
import { panelTypeSheet } from "../document/panel-sheets.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { ArgsError, arg, flag, need, type Args } from "./args.ts";
import { AgentRefError, findDeviceRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * Panel layouts (Section H): each ACP Device is a panel. Its Model field
 * (AC42, LP1502, MonitorCast, LENS) says what it is; each door lands on the
 * ACP its cable lands on, else the one its Panel field names, else the
 * nearest. Panels are named by their ACP tag.
 */

function typeOf(document: PlotDocument, build: PanelBuild): { type: string; sheet: string | null } {
  const type = panelJob(document).types.find((item) => item.builds.includes(build));
  const letter = type?.letter ?? "";
  return { type: letter, sheet: letter ? panelTypeSheet(document, letter, (id) => typicalSheetOf(document, id)) : null };
}

/** An ACP by its tag. A miss lists the ACPs. */
export function findPanelRef(document: PlotDocument, ref: string): PanelBuild {
  const builds = panelJob(document).builds;
  const hit = builds.find((build) => build.panel.tag.toUpperCase() === ref.trim().toUpperCase() || build.panel.device.id === ref.trim());
  if (hit) return hit;
  const have = builds.map((build) => build.panel.tag);
  throw new AgentRefError(`There is no ACP "${ref}". ${have.length ? `This job has: ${have.join(", ")}.` : "This job has no ACP yet; drop one with plot device add --block ACP."}`);
}

/** A Model that names no board Plot knows: one line saying which board Plot draws instead. */
function modelHint(build: PanelBuild): { hint?: string } {
  const hint = panelModelHint(build);
  return hint ? { hint } : {};
}

export function panelList(document: PlotDocument) {
  const job = panelJob(document);
  return {
    panels: job.builds.map((build) => ({
      panel: build.panel.tag,
      model: build.panel.model,
      family: FAMILY_WORDS[build.family],
      ...modelHint(build),
      ...typeOf(document, build),
      room: build.panel.room,
      doors: build.landings.map((landing) => landing.door.name),
      boards: build.boards.map((board) => board.product.model),
      supplies: build.supplies.map((supply) => supply.product.model),
    })),
    findings: job.findings.map((finding) => finding.text),
  };
}

export function panelShow(document: PlotDocument, build: PanelBuild) {
  return {
    panel: build.panel.tag,
    model: build.panel.model,
    family: FAMILY_WORDS[build.family],
    fixed: build.fixed,
    ...modelHint(build),
    ...typeOf(document, build),
    room: build.panel.room,
    enclosure: build.enclosure?.model ?? null,
    boards: build.boards.map((board) => ({ position: board.position, model: board.product.model, where: board.where })),
    supplies: build.supplies.map((supply) => ({ tag: supply.tag, model: supply.product.model, role: supply.role })),
    batteries: build.batteries.map((battery) => battery.model || `${battery.volts}V ${battery.ah}Ah`),
    landings: build.landings.map((landing) => ({
      door: landing.door.name,
      devices: landing.door.members.map((device) => device.name),
      board: landing.board?.position ?? null,
      port: landing.port,
      lock: landing.lockOutput ? `${landing.lockOutput.supply.tag} output ${landing.lockOutput.output}` : landing.dryLock ? "To Lock Power Supply" : null,
    })),
    // Wireless locks (C1) land by radio on a gateway, not on a port (decisions audit 3).
    wireless: build.wireless.map((w) => ({ door: w.door.name, gateway: w.gateway.name })),
    budget: powerBudget(build).map((row) => ({ supply: row.supply, product: row.product, totalMa: row.totalMa, capacityMa: row.capacityMa })),
    findings: panelJob(document).findings.filter((finding) => finding.panel === build.panel.tag).map((finding) => finding.text),
  };
}

function setField(deviceId: string, field: "model" | "location" | "panel", value: string): PlotAction {
  return { type: "editScheduleField", deviceId, field, value };
}

function panelActions(document: PlotDocument, args: Args): PlotAction[] {
  const build = findPanelRef(document, arg(args, 1, "the ACP, like ACP-1-01"));
  const out: PlotAction[] = [];
  const model = flag(args, "model");
  if (model !== undefined) out.push(setField(build.panel.device.id, "model", model === "true" ? "" : model));
  const room = flag(args, "room");
  if (room !== undefined) out.push(setField(build.panel.device.id, "location", room));
  if (!out.length) throw new ArgsError('Say what to change: --model AC42 (blank lets Plot pick) or --room "1-03"');
  return out;
}

export const PANEL_COMMANDS: Command[] = [
  { name: "panel list", usage: "plot panel list <job>", summary: "Every ACP panel: model, family, Panel Type and its H Sheet, the doors it lands, boards, supplies, and the panel findings.", run: (ctx, args) => read(ctx, args, panelList) },
  {
    name: "panel show",
    usage: "plot panel show <job> <ACP>",
    summary: "One panel as Section H draws it: enclosure, boards, supplies, batteries, each door's board and port, the power budget and findings.",
    run: (ctx, args) => read(ctx, args, (doc) => panelShow(doc, findPanelRef(doc, arg(args, 1, "the ACP, like ACP-1-01")))),
  },
  {
    name: "panel set",
    usage: 'plot panel set <job> <ACP> [--model AC42|AC41|LP1502|MonitorCast|LENS|""] [--room 1-03]',
    summary: "Set what an ACP is (its Model field) or its room. A blank model lets Plot pick from the doors' Typicals.",
    run: (ctx, args) => {
      const result = write(ctx, args, (doc) => panelActions(doc, args));
      if (flag(args, "model") === undefined) return result;
      const hint = read(ctx, args, (doc) => panelModelHint(findPanelRef(doc, arg(args, 1, "the ACP"))));
      return hint ? { ...result, hints: [hint] } : result;
    },
  },
  {
    name: "panel assign",
    usage: "plot panel assign <job> <door device...> --panel <ACP>|none  |  plot panel assign <job> --pairs \"D-1-01=AC12-1-01,D-1-02=AC12-1-02\"",
    summary: "Land doors on an ACP through their Panel field, or none to go back to the nearest ACP. --pairs lands many doors, each on its own panel, in one undo step.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        // Many doors on many panels at once: 23 doors on 23 AC12s took 23 commands (Cape May gap 18).
        const pairs = flag(args, "pairs");
        if (pairs !== undefined) {
          const items = pairs.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
          if (!items.length) throw new ArgsError('Give --pairs as "D-1-01=AC12-1-01,D-1-02=AC12-1-02"');
          return items.map((item) => {
            const [door, panel] = item.split("=").map((word) => word?.trim() ?? "");
            if (!door || !panel) throw new ArgsError(`"${item}" is not door=panel, like D-1-01=AC12-1-01`);
            return setField(findDeviceRef(doc, door).id, "panel", /^none$/i.test(panel) ? "" : findPanelRef(doc, panel).panel.tag);
          });
        }
        const refs = args.positional.slice(1);
        if (!refs.length) throw new ArgsError("Name at least one door Device by its tag");
        const want = need(args, "panel", "the ACP tag, or none");
        const tag = /^none$/i.test(want) ? "" : findPanelRef(doc, want).panel.tag;
        return refs.map((ref) => setField(findDeviceRef(doc, ref).id, "panel", tag));
      }),
  },
];
