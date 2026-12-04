import type { PlotAction, PlotDocument } from "../document/model.ts";
import { sitesSeparate } from "../document/site-split.ts";
import { cableSpecText, parseCableText, type CableItem } from "../document/device-links.ts";
import { closetPlanOf, isRiserSystem, riserStatusesOf, RISER_STATUS_DEFAULT, RISER_SYSTEMS, type Backbone, type RiserSystem } from "../document/closets.ts";
import { buildRiserModel, type RiserHost } from "../document/riser/riser-model.ts";
import { isRiserSheet } from "../document/riser/riser-sheets.ts";
import { rs485Count, rs485Links, rs485Words } from "../document/riser/riser-rs485.ts";
import { fiberChainHint } from "../document/riser/fiber-chain-hint.ts";
import type { SetScheduleHost } from "../document/set-schedules/table.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { DEVICE_STATUSES, statusFromWords, type DeviceStatus } from "../document/device-status.ts";
import { ArgsError, arg, bool, flag, flags, need, num, type Args } from "./args.ts";
import { openJob } from "./session.ts";
import { closetSpotsOf, closetsOf } from "../document/links/types.ts";
import { backboneFeet, backboneFeetKnown } from "../document/set-schedules/route-estimate.ts";
import { AgentRefError, closetName, findClosetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * The riser (Section C): which closet is the main one, the backbones between
 * closets, and which systems the drawing leaves off. Plot draws the riser
 * Sheets itself once a job has two closets.
 */

const cablesText = (document: PlotDocument, cables: readonly CableItem[]) => cableSpecText({ kind: "list", items: cables }, document.cableTypes);

/** "IDF 1 to MDF", or "IDF 1 to MDF #2" for the second backbone between the same two closets. */
function backboneName(document: PlotDocument, backbone: Backbone): string {
  const name = (id: string) => {
    const closet = (document.closets ?? []).find((item) => item.id === id);
    return closet ? closetName(closet) : id;
  };
  const twins = closetPlanOf(document).backbones.filter((b) => b.fromClosetId === backbone.fromClosetId && b.toClosetId === backbone.toClosetId);
  const number = twins.length > 1 ? ` #${twins.indexOf(backbone) + 1}` : "";
  return `${name(backbone.fromClosetId)} to ${name(backbone.toClosetId)}${number}`;
}

export function riserView(document: PlotDocument, job = "<job>") {
  const plan = closetPlanOf(document);
  const model = buildRiserModel(document as unknown as RiserHost);
  const name = (id: string) => {
    const closet = (document.closets ?? []).find((item) => item.id === id);
    return closet ? closetName(closet) : id;
  };
  const tags = new Map(document.devices.map((device) => [device.id, device.name]));
  const rs485 = plan.hiddenSystems.includes("access") ? [] : rs485Links(document as never, plan);
  return {
    main: plan.mainId ? name(plan.mainId) : null,
    sheets: allSheets(document).filter(isRiserSheet).map((sheet) => ({ sheet: drawingNumber(sheet.id), title: sheet.titleBlock.drawingTitle || sheet.name })),
    hidden: plan.hiddenSystems,
    statuses: riserStatusesOf(document),
    sites: sitesSeparate(document) ? "separate" : "campus",
    systems: RISER_SYSTEMS,
    buildings: model.buildings,
    closets: model.closets.map((info) => ({ closet: name(info.closet.id), floor: info.closet.buildingFloor, main: info.main, headEnd: info.headEnd, left: cablesText(document, info.bundles.left), right: cablesText(document, info.bundles.right) })),
    backbones: plan.backbones.map((backbone) => ({ backbone: backboneName(document, backbone), id: backbone.id, from: name(backbone.fromClosetId), to: name(backbone.toClosetId), cables: cablesText(document, backbone.cables), ...(backbone.existing ? { existing: true } : {}) })),
    // A controller's RS-485 to its subpanels in another closet, as C01 draws it: found from the subpanel's Panel field, never stored.
    ...(rs485.length ? { rs485: rs485.map((link) => ({ from: name(link.fromClosetId), to: name(link.toClosetId), cables: link.cables.length ? cablesText(document, link.cables) : rs485Count(link), runs: rs485Words(link) })) } : {}),
    // Every closet's own fiber home run to the main closet, where a chain closet to closet runs far less (fiber-chain-hint.ts).
    ...((chain) => (chain ? { fiberChain: { order: chain.order, links: chain.links, homeRunsFt: chain.starFt, chainedFt: chain.chainFt, hint: chain.hint } } : {}))(fiberChainHint(document as unknown as SetScheduleHost, job)),
    groups: model.groups.map((group) => ({ label: group.label, closet: name(group.closetId), floor: group.floor, system: group.system, side: group.side, cables: group.cableText, devices: group.deviceIds.map((id) => tags.get(id) ?? id), ...(group.doorBranches ? { doorBranches: group.doorBranches.map((branch) => ({ label: `${branch.head} ${branch.tags}`, cables: branch.codeText, devices: branch.deviceIds.map((id) => tags.get(id) ?? id) })) } : {}) })),
  };
}

/** --existing on|off: the owner's cable already in place, none to buy (S21-6). */
function existingArg(args: Args): boolean | undefined {
  const value = flag(args, "existing");
  if (value === undefined) return undefined;
  const word = value.trim().toLowerCase();
  if (word === "" || word === "on" || word === "yes" || word === "true") return true;
  if (word === "off" || word === "no" || word === "false") return false;
  throw new ArgsError('Say --existing on or --existing off');
}

function cablesArg(document: PlotDocument, args: Args): CableItem[] | undefined {
  const text = flag(args, "cables");
  if (text === undefined) return undefined;
  const spec = parseCableText(text, document.cableTypes);
  return spec.kind === "list" ? [...spec.items] : [];
}

/** The backbone `--from` (and `--to`, when two leave one closet) name. */
function findBackbone(document: PlotDocument, args: Args): Backbone {
  const plan = closetPlanOf(document);
  const from = findClosetRef(document, need(args, "from", "the closet the backbone leaves, like IDF 1")).id;
  const toRef = flag(args, "to");
  const to = toRef === undefined ? undefined : findClosetRef(document, toRef).id;
  const hits = plan.backbones.filter((b) => (b.fromClosetId === from && (!to || b.toClosetId === to)) || (to !== undefined && b.fromClosetId === to && b.toClosetId === from));
  const all = plan.backbones.map((b) => backboneName(document, b));
  if (hits.length === 0) throw new AgentRefError(`There is no backbone like that. This job has: ${all.join("; ") || "none yet"}.`);
  const number = num(args, "number");
  if (number !== undefined) {
    const hit = hits.find((b) => backboneName(document, b).endsWith(` #${number}`)) ?? (number === 1 && hits.length === 1 ? hits[0] : undefined);
    if (!hit) throw new AgentRefError(`There is no backbone #${number} there. This job has: ${hits.map((b) => backboneName(document, b)).join("; ")}.`);
    return hit;
  }
  if (hits.length > 1) throw new AgentRefError(`More than one backbone runs there. Add --to, or --number for the #: ${hits.map((b) => backboneName(document, b)).join("; ")}.`);
  return hits[0]!;
}

export const RISER_COMMANDS: Command[] = [
  { name: "riser show", usage: "plot riser show <job>", summary: "The riser: main closet, closets with their cable bundles, backbones, Device groups, hidden systems, and the C Sheets Plot drew. When three or more closets of one building each run their own new fiber to the main closet and a chain, each closet to the nearest one toward the main closet, saves a quarter of the fiber or more, fiberChain gives the chain's order, each closet's link (links), both lengths and the step to chain them.", run: (ctx, args) => read(ctx, args, (document) => riserView(document, arg(args, 0, "the job"))) },
  {
    name: "riser main",
    usage: "plot riser main <job> <closet>",
    summary: "Make a closet the main one (MDF): the riser draws it at the head and new IDFs run their backbone to it.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "setMainCloset", closetId: findClosetRef(doc, arg(args, 1, "the closet")).id }]),
  },
  {
    name: "riser backbone add",
    usage: 'plot riser backbone add <job> --from "IDF 1" --to MDF [--cables "N1, (2)A4"] [--existing on] [--from-port LABEL] [--to-port LABEL]',
    summary: "Add a backbone between two closets. With no --cables it is one CAT6 (A1) in a building and 6-strand OM3 fiber (N1) between buildings. --existing on: the owner's cable is already there (the riser says Existing (By Others), the Bill of Materials buys none).",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const from = findClosetRef(doc, need(args, "from", "the closet it leaves")).id;
        const to = findClosetRef(doc, need(args, "to", "the closet it runs to")).id;
        if (from === to) throw new ArgsError("A backbone runs between two different closets");
        const cables = cablesArg(doc, args);
        const existing = existingArg(args);
        return [{ type: "addBackbone", fromClosetId: from, toClosetId: to, ...(cables ? { cables } : {}), fromPort: flag(args, "from-port"), toPort: flag(args, "to-port"), ...(existing ? { existing } : {}) }];
      }),
  },
  {
    name: "riser backbone edit",
    usage: 'plot riser backbone edit <job> --from "IDF 1" [--to MDF] [--number 2] [--cables "N1, (2)A4"] [--new-to "IDF 2"] [--length 120|none] [--existing on|off] [--from-port LABEL] [--to-port LABEL]',
    summary: "Change a backbone's cables, the closet it runs to, or its length in feet (for two closets no plan shows together; the Cable Schedule adds it to the door cables that ride it). --length none clears it. --existing on marks the owner's cable already in place: the riser draws it and says Existing (By Others), the Bill of Materials buys none; off makes it yours again.",
    run: (ctx, args) => {
      let id = "";
      const result = write(ctx, args, (doc) => {
        const backbone = findBackbone(doc, args);
        id = backbone.id;
        const cables = cablesArg(doc, args);
        const newTo = flag(args, "new-to");
        const lengthText = flag(args, "length");
        const existing = existingArg(args);
        const fromPort = flag(args, "from-port");
        const toPort = flag(args, "to-port");
        if (fromPort === undefined && toPort === undefined && cables === undefined && newTo === undefined && lengthText === undefined && existing === undefined) throw new ArgsError("Say what to change: --cables, --new-to, --length, --existing, --from-port or --to-port");
        const lengthFt = lengthText === undefined ? undefined : backboneLengthArg(lengthText);
        const action: PlotAction = { type: "editBackbone", backboneId: backbone.id, fromPort, toPort, ...(cables ? { cables } : {}), ...(newTo ? { toClosetId: findClosetRef(doc, newTo).id } : {}), ...(lengthFt !== undefined ? { lengthFt } : {}), ...(existing !== undefined ? { existing } : {}) };
        return [action];
      });
      if (bool(args, "dry-run")) return result;
      const job = arg(args, 0, "the job");
      const warning = unmeasuredBackboneWarning(openJob(ctx.root, job).document, id, job);
      return warning ? { ...result, warning } : result;
    },
  },
  {
    name: "riser backbone remove",
    usage: 'plot riser backbone remove <job> --from "IDF 1" [--to MDF] [--number 2]',
    summary: "Take a backbone off the riser.",
    run: (ctx, args) => write(ctx, args, (doc) => [{ type: "deleteBackbone", backboneId: findBackbone(doc, args).id }]),
  },
  {
    name: "riser sites",
    usage: "plot riser sites <job> separate|campus",
    summary: "separate: each building is its own site with its own network (several schools under one job): no backbone runs between buildings, each building's first closet is its main one, and no Campus Backbone Riser. campus puts every building on one network, backbones to the MDF. Until you say, buildings whose plans each have their own site and address (sheet own-site), no two the same, are separate; buildings on the set's one site are a campus.",
    run: (ctx, args) =>
      write(ctx, args, () => {
        const word = arg(args, 1, "separate or campus").toLowerCase();
        if (word !== "separate" && word !== "campus") throw new ArgsError(`Say separate or campus, not "${word}"`);
        return [{ type: "setSeparateSites", on: word === "separate" }];
      }),
  },
  {
    name: "riser systems",
    usage: "plot riser systems <job> (--hide access,paging | --show all)",
    summary: `Leave systems off the riser drawing: ${RISER_SYSTEMS.join(", ")}. --show all brings every one back.`,
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const plan = closetPlanOf(doc);
        const hide = flags(args, "hide");
        const show = flags(args, "show");
        if (!hide.length && !show.length) throw new ArgsError("Say --hide access,paging or --show all");
        for (const word of [...hide, ...show]) if (word !== "all" && !isRiserSystem(word)) throw new ArgsError(`"${word}" is not a riser system. Use: ${RISER_SYSTEMS.join(", ")}`);
        const shown = show.includes("all") ? new Set<string>(RISER_SYSTEMS) : new Set(show);
        const hidden = new Set<RiserSystem>([...plan.hiddenSystems.filter((s) => !shown.has(s)), ...(hide as RiserSystem[])]);
        return [{ type: "setRiserSystems", hidden: RISER_SYSTEMS.filter((s) => hidden.has(s)) }];
      }),
  },
  {
    name: "riser statuses",
    usage: "plot riser statuses <job> (--show existing,remove | --hide existing | --show default) [--include remove] [--exclude future]",
    summary: `Pick which Devices the riser shows by status: ${DEVICE_STATUSES.join(", ")}. By default it shows ${RISER_STATUS_DEFAULT.join(", ")}; an existing Device draws as "To Existing ...". Head ends, and existing hubs new locks talk to, stay. --show default puts Plot's pick back. --include and --exclude are the same as --show and --hide.`,
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const show = [...flags(args, "show"), ...flags(args, "include")];
        const hide = [...flags(args, "hide"), ...flags(args, "exclude")];
        if (!show.length && !hide.length) throw new ArgsError("Say --show existing,remove, --hide existing or --show default");
        const read = (word: string): DeviceStatus => {
          const status = statusFromWords(word);
          if (!status) throw new ArgsError(`"${word}" is not a status. Use: ${DEVICE_STATUSES.join(", ")}, all or default`);
          return status;
        };
        const start = show.includes("default") ? RISER_STATUS_DEFAULT : show.includes("all") ? DEVICE_STATUSES : riserStatusesOf(doc);
        const shown = new Set<DeviceStatus>([...start, ...show.filter((w) => w !== "default" && w !== "all").map(read)]);
        for (const status of hide.includes("all") ? DEVICE_STATUSES : hide.map(read)) shown.delete(status);
        return [{ type: "setRiserStatuses", shown: DEVICE_STATUSES.filter((status) => shown.has(status)) }];
      }),
  },
];

/**
 * Said right after an edit that leaves a backbone with no length Plot can trust (KAL-612 fixes 102, blind test set 6
 * job 01 bug 2): no plan shows both closets, or their floors' plans don't line up, so the Cable Schedule prints a blank
 * or the rise alone. Null for the owner's cable, a typed length, or a leg Plot measures.
 */
export function unmeasuredBackboneWarning(document: PlotDocument, backboneId: string, job: string): string | null {
  const line = closetPlanOf(document).backbones.find((one) => one.id === backboneId);
  if (!line || line.existing || line.lengthFt || line.cables.length === 0) return null;
  const host = document as never;
  const closets = closetsOf(host);
  const from = closets.find((one) => one.id === line.fromClosetId);
  const to = closets.find((one) => one.id === line.toClosetId);
  if (!from || !to || backboneFeetKnown(host, from, to) !== null) return null;
  const feet = backboneFeet(host, from, to);
  const jobWord = /[\s"'$&|;<>()]/.test(job) ? `"${job.replace(/"/g, '\\"')}"` : job;
  const a = closetName(from);
  const b = closetName(to);
  const what = feet === null ? "has no length: no plan shows both closets, so the Cable Schedule prints no feet" : `counts only the rise between floors, ${Math.round(feet)} ft: the closets' plans don't line up on the page, so the Cable Schedule comes up short`;
  const sameBuilding = (from.building ?? "").trim().toLowerCase() === (to.building ?? "").trim().toLowerCase();
  const planOf = (closet: typeof from): string => {
    const spot = closetSpotsOf(closet).find((one) => !one.riser);
    return spot ? drawingNumber(spot.sheetId) : "<sheet>";
  };
  const command = `plot sheet line-up ${jobWord} ${planOf(from)} --at x,y --to ${planOf(to)} --to-at x,y`;
  // No plan shows both closets (a building and its addition): a pin needs a spot both plans show, and plans drawn
  // turned need two (KAL-612 fixes 106, set 6 job 01 round 5: a pin on a spot only one plan showed misplaces the closet).
  const pin = !sameBuilding ? "" : feet === null ? ` A pin needs a spot both plans show, such as a column or a stair corner. If they share one, pin them together there: ${command}. Give --at and --to-at twice when one plan is drawn turned.` : ` Or pin the two plans together at a spot they share (a column or a stair): ${command}.`;
  return `The backbone from ${a} to ${b} ${what}. Type the measured length: plot riser backbone edit ${jobWord} --from "${a}" --to "${b}" --length 400.${pin}`;
}

/** "120", "120'", "120 ft": feet; "none" or "" clears it. */
export function backboneLengthArg(value: string): number | null {
  const words = value.trim().toLowerCase();
  if (words === "" || words === "none") return null;
  const feet = Number(words.replace(/\s*(ft|feet|')$/, ""));
  if (!Number.isFinite(feet) || feet <= 0 || feet > 5000) throw new ArgsError("Type the backbone's length in feet, like 120, or none to clear it");
  return feet;
}
