import type { PlotDocument } from "../document/model.ts";
import { planGateways, type PlannedGateway } from "../document/gateway-plan.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { typicalCode } from "../document/typicals.ts";
import { arg, ArgsError, bool, flag, type Args } from "./args.ts";
import type { Command } from "./command-types.ts";
import { DEVICE_COMMANDS } from "./commands-device.ts";
import { findSheetRef } from "./refs.ts";
import { openJob } from "./session.ts";

/**
 * `plot gateway place`: one wireless lock gateway for each group of locks no gateway reaches (gateway-plan.ts),
 * dropped through `device add` so a gateway gets its tag, Typical and panel the same way a placed one does.
 */

/** The Block the job's gateways of that Typical use, else the stencil's GW Block. */
function gatewayBlock(doc: PlotDocument, typical: string): string {
  const same = doc.devices.find((device) => {
    const t = deviceTypical(doc as never, device);
    return t && typicalCode(t) === typical;
  });
  const block = doc.stencil.blocks.find((one) => one.id === (same?.blockId ?? "block-gw"));
  return block?.name ?? "GW";
}

const view = (one: PlannedGateway) => ({ sheet: one.sheet, at: `${one.at.xIn},${one.at.yIn}`, gateway: one.model, typical: one.typical, locks: one.locks, ...(one.location ? { location: one.location } : {}), ...(one.closet ? { closet: one.closet, panel: one.panel ?? "none yet" } : {}) });

export const GATEWAY_COMMANDS: Command[] = [
  {
    name: "gateway place",
    usage: "plot gateway place <job> [--sheet B01] [--locks 8] [--dry-run]",
    summary:
      "Place wireless lock gateways where the locks need them, one undo step for each Sheet. Each wireless lock no gateway reaches joins the locks near it, up to the gateway's lock count and inside its reach (a PIM400-485: 16 locks, planned at 150 ft, though its circle shows the maker's 200 ft; an ENGAGE GWE: 5 locks, 30 ft; a Verkada WH32: 16 locks, 150 ft), and each group gets one gateway at the door nearest the group's other doors, so it hangs above the corridor ceiling by its locks, as EDC mounts them. When that door leaves a lock past three quarters of the reach (150 ft on a PIM), the gateway moves to the corridor run between the group's doors, central to its locks, with the job's gateway Typical (else the library's M4, M10 or M16; on Verkada panels Verkada's own hub, M18 for AD-400 locks and M17 for LE and NDE, over a Schlage hub Typical no gateway uses yet). A spot between doors stays inside the floor. One PIM a closet hangs in that closet beside the panel, when its locks all sit within its reach of it; the rest hang by their locks. A lock the 150 ft plan leaves alone on a PIM of its own joins a hub that reaches it inside the maker's 200 ft and has room, the closet's hub first, and a note says to test its radio on site. Each lock is pinned to its own group's hub (its Panel field, as device set --hub writes it), and each reply row names its hub's tag, in the order of placed. A lock whose Location names a separate building (a modular, portable or detached building) counts only a gateway on its side, so it gets one out there. --locks 8 loads each gateway with at most 8 locks: EDC loads about 4 a PIM (Hillsdale GGW: 71 doors on 19 PIM400s), and a PIM at its 16 gets a note; a GWE at its 5 gets one with --locks 4. The hub hangs a little off its spot only where every lock stays inside its reach, and a note names any lock it could not reach. Before any panel, a Verkada hub Typical or controller model in the job makes the plan Verkada's, as the lock family hint reads it. The Sheet needs a Drawing Scale. The reply lists each gateway with its locks, the nearest closet on its plan and that closet's panel, a note for a closet that serves gateways and holds no panel, and how many controllers or reader ports the gateways need (Verkada: 4 gateways and 16 locks a controller; Mercury: 8 gateways a reader port), counted for each site on a job of separate sites. --dry-run shows the plan and places nothing.",
    run: async (ctx, args) => {
      const job = arg(args, 0, "the job: a job folder or Folder/File.plt");
      const doc = openJob(ctx.root, job).document;
      const sheetRef = flag(args, "sheet");
      const locks = flag(args, "locks");
      const most = locks === undefined ? undefined : Number(locks);
      if (most !== undefined && (!Number.isInteger(most) || most < 1)) throw new ArgsError("Give --locks a whole number of locks a gateway, like --locks 8.");
      const plan = planGateways(doc, sheetRef ? findSheetRef(doc, sheetRef) : undefined, { most });
      const reply = { gateways: plan.placed.map(view), ...(plan.notes.length ? { notes: plan.notes } : {}), ...(plan.panels.length ? { panels: plan.panels } : {}) };
      if (plan.placed.length === 0) return { ...reply, note: "Every wireless lock is inside a gateway's reach. Nothing to place." };
      if (bool(args, "dry-run")) return { ...reply, dryRun: true };
      const add = DEVICE_COMMANDS.find((command) => command.name === "device add")!;
      const groups = new Map<string, PlannedGateway[]>();
      for (const one of plan.placed) groups.set(`${one.sheet}|${one.typical}|${one.location ?? ""}`, [...(groups.get(`${one.sheet}|${one.typical}|${one.location ?? ""}`) ?? []), one]);
      const before = new Set(doc.devices.map((device) => device.id));
      for (const list of groups.values()) {
        const now = openJob(ctx.root, job).document;
        const flags = new Map<string, string[]>([
          ["block", [gatewayBlock(now, list[0]!.typical)]],
          ["sheet", [list[0]!.sheet]],
          ["at", list.map((one) => `${one.at.xIn},${one.at.yIn}`)],
          ["typical", [list[0]!.typical]],
          ...(list[0]!.location ? [["location", [list[0]!.location]] as [string, string[]]] : []),
          ["label", [`Place ${list.length} ${list.length === 1 ? "gateway" : "gateways"}`]],
        ]);
        await add.run(ctx, { positional: [job], flags } satisfies Args);
      }
      // Each planned gateway is the new Device at its spot, so every row names its own tag, in the same order as placed.
      const fresh = openJob(ctx.root, job).document.devices.filter((device) => !before.has(device.id));
      const used = new Set<string>();
      const hits = plan.placed.map((one) => {
        const hit = fresh.find((device) => !used.has(device.id) && device.placement.kind === "placed" && device.placement.sheetId === one.sheetId && Math.abs(device.placement.xIn - one.at.xIn) < 0.01 && Math.abs(device.placement.yIn - one.at.yIn) < 0.01);
        if (hit) used.add(hit.id);
        return hit;
      });
      const tagOf = hits.map((hit) => hit?.name ?? "");
      // Each lock pairs with its own group's hub (its Panel field, as device set --hub writes it), not the nearest one:
      // hubs stacked on one spot sent all 23 lower level locks to GW-1-01 (blind test set 5 job 02, gap 2).
      const set = DEVICE_COMMANDS.find((command) => command.name === "device set")!;
      for (const [index, one] of plan.placed.entries()) {
        if (!tagOf[index] || one.locks.length === 0) continue;
        await set.run(ctx, { positional: [job, ...one.lockIds], flags: new Map([["hub", [hits[index]!.id]], ["label", [`Pair ${one.locks.length} ${one.locks.length === 1 ? "lock" : "locks"} with ${tagOf[index]}`]]]) } satisfies Args);
      }
      // In tag number order: a closet hub is added in its own step, so it took the last number but sat in plan order
      // (blind test set 5 job 02 round 4: "GW-2-10" before "GW-2-09").
      const byTag = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
      const rows = plan.placed.map((one, index) => ({ tag: tagOf[index]!, ...view(one) })).sort((a, b) => byTag(a.tag, b.tag));
      return { ...reply, gateways: rows, placed: tagOf.filter(Boolean).sort(byTag) };
    },
  },
];
