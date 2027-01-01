import type { PlotAction, PlotDocument } from "../document/model.ts";
import { symbolPlacement } from "../document/device.ts";
import { beyondFtOf, isPathwayKind, kindTakesByOthers, kindTakesConduit, materialOf, pathwayDeviceIds, pathwayFeet, pathwayLabel, planScaleOf, routeLengthIn, PATHWAY_KINDS, PATHWAY_MATERIALS, type Pathway, type PathwayKind } from "../document/pathways.ts";
import type { PathwayPatch } from "../document/pathway-actions.ts";
import { squaredRoute } from "../document/pathway-square.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { HANDHOLE_ADD, insideRunOf, siteWork, siteWorkRows } from "../document/site-work.ts";
import { conduitNeeds, sameTradeSize } from "../document/conduit-size.ts";
import { closetFloorLineUpWords, homeRunParts } from "../document/set-schedules/route-estimate.ts";
import { ArgsError, arg, bool, flag, flags, need, num, parsePairArg, type Args } from "./args.ts";
import { deviceRefWords, findDeviceOnSheet, findDeviceRef, findPathwayRef, findPlanSheetRef, findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { settleNotesForIssue } from "./notes-settle-cli.ts";
import { applySteps, openJob, type Step } from "./session.ts";
import { readFileSync } from "node:fs";
import { runOverText, runsOverOn } from "../document/max-run.ts";
import { closetsOn } from "../document/gateway-plan.ts";
import { paperTagsFor, sheetBubbleIn, tagDropFor } from "../document/print-devices.ts";
import { loadPlanText } from "../document/plan-text-read.ts";
import type { PlanTextBox } from "../document/plan-text.ts";
import { tagPaperName, tagPrintFactor } from "../document/tag-print.ts";
import { deviceHome } from "../document/closet-homes.ts";
import type { Sheet } from "../document/sheet.ts";
import { isPoleTypical, poleOnStructure } from "../document/pole-rise.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { isWork } from "../document/device-status.ts";

/**
 * A Device's cable takes one home run: naming it on a new or edited home run takes it off the Sheet's other home runs
 * (blind test 6 job 02 gap 8: C2 devices left on the first run to C1W.TR and named on a new one to C1E.TR chained both,
 * 553 ft for a 231 ft run).
 */
function offOtherHomeRuns(sheet: Sheet, keepId: string, deviceIds: readonly string[]): PlotAction[] {
  const named = new Set(deviceIds);
  if (named.size === 0) return [];
  return (sheet.pathways ?? [])
    .filter((other) => other.id !== keepId && other.kind === "homeRun" && other.deviceIds.some((id) => named.has(id)))
    .map((other) => ({ type: "editPathway", sheetId: sheet.id, pathwayId: other.id, patch: { deviceIds: other.deviceIds.filter((id) => !named.has(id)) } }) as PlotAction);
}

/**
 * "C-5-12 and C-5-13 now run to 5W.TR": Devices a new route moved to another closet. Those it names move with it, their
 * cables onto that closet's switch (blind test set 6 job 01 bug 1: the reply named none of the four cameras a home run to
 * the MDF took from IDF 1); the others it only passed get the line that sends them back.
 */
function rehomedBy(before: PlotDocument, after: PlotDocument, named: ReadonlySet<string>): string {
  const was = new Map(before.devices.map((device) => [device.id, deviceHome(before as never, device)?.closet.name ?? null] as const));
  const own = new Map<string, string[]>();
  const to = new Map<string, string[]>();
  for (const device of after.devices) {
    if (!was.has(device.id)) continue;
    const now = deviceHome(after as never, device)?.closet.name ?? null;
    if (!now || now === was.get(device.id)) continue;
    const into = named.has(device.id) ? own : to;
    into.set(now, [...(into.get(now) ?? []), device.name]);
  }
  const and = (tags: string[]) => (tags.length < 2 ? tags.join("") : `${tags.slice(0, -1).join(", ")} and ${tags.at(-1)}`);
  const runs = (tags: string[]) => `${and(tags)} now run${tags.length === 1 ? "s" : ""}`;
  const mine = [...own].map(([closet, tags]) => `${runs(tags)} to ${closet}, as this home run says.`);
  const passed = [...to].map(([closet, tags]) => `${runs(tags)} to ${closet}. Send ${tags.length === 1 ? "it" : "them"} back with plot device set <job> ${tags.join(" ")} --closet "<closet>".`);
  return [...mine, ...passed].join(" ");
}

/**
 * Cable pathways on a plan Sheet (home run, conduit, J-hooks, cable tray),
 * named "B01/2": the Sheet, then the pathway's number on it. Points are
 * Viewport inches, like Device spots. Also the plan's tag and match-line
 * edits the floor-plan work added.
 */

const round = (n: number) => Math.round(n * 1000) / 1000;

type TagSaid = { device: string; landed?: [number, number]; prints: [number, number]; paper: string; centersIn: number; clearIn: number; leader: boolean; note?: string };

/** Where a pinned tag will print: the settled spot, and its distances on the set's paper (Specialty Steel: "a pin of 1.1 printed about 0.5 in from the symbol"). */
function tagSaid(document: PlotDocument, device: PlotDocument["devices"][number], at: { dxIn: number; dyIn: number; exact?: true; knee?: { dxIn: number; dyIn: number } }): TagSaid[] {
  if (device.placement.kind !== "placed") return [];
  const placement = device.placement;
  const sheet = allSheets(document).find((item) => item.id === placement.sheetId);
  const drop = sheet ? tagDropFor(document, sheet, device.id, at) : null;
  if (!drop) return [];
  const k = tagPrintFactor(document);
  const dist = Math.hypot(drop.at.dxIn, drop.at.dyIn);
  const half = (sheetBubbleIn(document, document.devices) ?? 0) / 2;
  const cos = dist > 1e-6 ? Math.abs(drop.at.dxIn) / dist : 0;
  const sin = dist > 1e-6 ? Math.abs(drop.at.dyIn) / dist : 1;
  const symbol = Math.min(cos > 1e-6 ? placement.widthIn / 2 / cos : Infinity, sin > 1e-6 ? placement.heightIn / 2 / sin : Infinity);
  const moved = Math.hypot(drop.at.dxIn - at.dxIn, drop.at.dyIn - at.dyIn) > 0.002;
  return [{
    device: device.name,
    prints: [round(drop.at.dxIn), round(drop.at.dyIn)],
    paper: tagPaperName(document),
    centersIn: round(dist * k),
    clearIn: round(Math.max(0, dist - half - symbol) * k),
    leader: Boolean(drop.leader),
    ...(moved ? { note: "That spot is on its symbol, so the bubble sits against the symbol with no leader. Set it farther out for a leader." } : {}),
  }];
}

export function pathwayList(document: PlotDocument, sheetId?: string, job = "<job>") {
  const tags = new Map(document.devices.map((device) => [device.id, device.name]));
  return allSheets(document)
    .filter((sheet) => !sheetId || sheet.id === sheetId)
    .flatMap((sheet) =>
      (sheet.pathways ?? []).map((pathway, index) => ({
        pathway: `${drawingNumber(sheet.id)}/${index + 1}`,
        id: pathway.id,
        sheet: drawingNumber(sheet.id),
        kind: pathway.kind,
        label: pathwayLabel(pathway),
        ...(pathway.size ? { size: pathway.size } : {}),
        ...(pathway.toLabel ? { to: pathway.toLabel } : {}),
        ...(pathway.labelAt ? { labelAt: [round(pathway.labelAt.xIn), round(pathway.labelAt.yIn)] } : {}),
        ...(pathway.spacingFt ? { spacingFt: pathway.spacingFt } : {}),
        ...(pathway.beyondFt ? { beyondFt: pathway.beyondFt } : {}),
        ...(pathway.byOthers ? { by: "others" } : {}),
        ...(pathway.material ? { material: pathway.material } : {}),
        ...(pathway.pullBoxes ? { pullBoxes: pathway.pullBoxes } : {}),
        points: pathway.points.map((point) => [round(point.xIn), round(point.yIn)]),
        // Existing conduit names the cables that run in it, the same ones its fill counts (pathways.ts existingConduitCables).
        devices: pathwayDeviceIds(sheet.pathways ?? [], pathway).map((id) => tags.get(id) ?? id),
        // Real feet along the route at the plan's scale; null with no scaled plan.
        lengthFt: pathwayFeet(pathway.points, planScaleOf(sheet)),
        ...riserParts(document, sheet, pathway, job),
      })),
    );
}

/**
 * A home run to a closet on another floor: how Plot measures it, each part once (KAL-612 fixes 131, blind test 8 job 02:
 * feet typed off the Page that took in the riser counted the floor rise twice). The riser is Plot's own; --beyond is
 * only the leg past the Page's edge.
 */
function riserParts(document: PlotDocument, sheet: Sheet, pathway: Pathway, job: string) {
  const parts = homeRunParts(document, sheet, pathway);
  if (!parts) return {};
  // The plans to pin, by number (KAL-612 fixes 136, set 8 job 02: area plans never stack, and the note named none).
  const pins = parts.closetFloorFt === null ? closetFloorLineUpWords(document, sheet, pathway, job) : null;
  const note = parts.closetFloorFt === null
    ? `Plot can't find where the riser lands on ${parts.closet}'s floor, so it counts no leg there. Line the two plans up with plot sheet line-up, or type that leg with --beyond.${pins ? ` ${pins}` : ""}`
    : "Plot adds the riser itself. Give --beyond only the feet past the Page's edge, not the riser.";
  return { toCloset: parts, note };
}

/** "1,1 5,1 5,4" (or "1,1;5,1;5,4") as Viewport points. */
function pointsArg(text: string): { xIn: number; yIn: number }[] {
  return text
    .split(/[;\s]+/)
    .filter(Boolean)
    .map((pair) => {
      const [x, y, extra] = pair.split(",").map(Number);
      if (x === undefined || y === undefined || extra !== undefined || !Number.isFinite(x) || !Number.isFinite(y)) throw new ArgsError(`--points takes x,y pairs, like "1,1 5,1 5,4" (not "${pair}")`);
      return { xIn: x, yIn: y };
    });
}

function kindArg(args: Args): PathwayKind | undefined {
  const kind = flag(args, "kind");
  if (kind === undefined) return undefined;
  // The refusal names the kinds you draw new; the owner's existing conduit (existingConduit) is in the agent guide.
  if (!isPathwayKind(kind)) throw new ArgsError(`--kind is one of ${PATHWAY_KINDS.filter((one) => one !== "existingConduit").join(", ")}, not "${kind}"`);
  return kind;
}

/** --square, or --square 32 for a building turned 32 degrees on its plan; undefined when not asked. */
function squareArg(args: Args): number | undefined {
  const value = flag(args, "square");
  if (value === undefined) return undefined;
  const deg = Number(value);
  if (value.trim() !== "" && value !== "true" && !Number.isFinite(deg)) throw new ArgsError(`--square takes the building's angle in degrees, like --square 32 (not "${value}")`);
  return Number.isFinite(deg) && value.trim() !== "" ? deg : 0;
}

/**
 * The feet a run goes on along a route on another Sheet: from where it joins (that route's first point, or the
 * x,y after @) to that route's closet end, at that Sheet's scale, plus that route's own feet beyond.
 */
/** The reply says how far a --continues run goes on, so the feet are not a surprise on the Cable Schedule. */
function withContinues<T extends object>(ctx: Parameters<Command["run"]>[0], args: Args, result: T): T | (T & { continues: string }) {
  const text = flag(args, "continues");
  if (text === undefined) return result;
  const on = read(ctx, args, (doc) => continuedFeet(doc, text));
  return { ...result, continues: `Goes on ${on.feet} ft along ${text.split("@")[0]!.trim()} to its closet. Each cable on it counts those feet.` };
}

export function continuedFeet(document: PlotDocument, text: string): { feet: number; toLabel: string } {
  const [ref, at] = text.split("@");
  const { sheet, pathway, name } = findPathwayRef(document, ref!.trim());
  if (pathway.kind !== "homeRun") throw new ArgsError(`${name} is a ${pathway.kind}, not a home run. --continues follows a home run to its closet.`);
  const scale = planScaleOf(sheet);
  if (!scale) throw new ArgsError(`${drawingNumber(sheet.id)} has no Drawing Scale, so ${name} has no length. Set one with plot sheet scale.`);
  const join = at ? (([x, y]) => ({ xIn: Number(x), yIn: Number(y) }))(at.split(",")) : pathway.points[0]!;
  if (!Number.isFinite(join.xIn) || !Number.isFinite(join.yIn)) throw new ArgsError(`--continues takes a route and where the run joins it, like B01/2@4.5,3.2. "${text}" is not one.`);
  const feet = routeLengthIn(pathway.points, join) / scale / 12 + beyondFtOf(sheet.pathways ?? [], pathway);
  const to = pathway.toLabel?.trim() ?? "";
  return { feet: Math.round(feet * 10) / 10, toLabel: to ? `${to} (cont. on ${drawingNumber(sheet.id)})` : `cont. on ${drawingNumber(sheet.id)}` };
}

/**
 * What a route just drawn makes too long, said when it is drawn, not first at job check: a J-hook route drawn from the
 * closet outward ran an AC12 beside its switch 394 ft along the whole route, and nothing said so (blind test set 5 job
 * 02, other bugs). A route that starts at a closet and ends away from it gets the fix: give its points far end first.
 */
export function drawnRouteWarnings(doc: PlotDocument, drawn: { id: string; sheetId: string; points: readonly { xIn: number; yIn: number }[] }): string[] {
  const sheet = allSheets(doc).find((one) => one.id === drawn.sheetId);
  if (!sheet) return [];
  const over = runsOverOn(doc as never, sheet).filter((one) => one.pathwayId === drawn.id);
  if (!over.length) return [];
  const out = over.map((one) => runOverText(one));
  const scale = planScaleOf(sheet);
  const first = drawn.points[0];
  const last = drawn.points[drawn.points.length - 1];
  const near = (p: { xIn: number; yIn: number }) => closetsOn(doc, sheet).find((closet) => scale && Math.hypot(closet.x - p.xIn, closet.y - p.yIn) / scale / 12 <= 15);
  const start = first && last ? near(first) : undefined;
  if (start && last && !near(last)) {
    const reversed = [...drawn.points].reverse().map((p) => `${p.xIn},${p.yIn}`).join(" ");
    out.push(`This route starts at ${start.name}. Plot takes a route's last point as its closet end, so its cables measure to the far end. List the points far end first: plot pathway edit <job> ${findPathwayRef(doc, drawn.id).name} --points "${reversed}".`);
  }
  return out;
}

function patchArgs(document: PlotDocument, args: Args, sheetId: string, drawn?: readonly { xIn: number; yIn: number }[]): PathwayPatch {
  const patch: { -readonly [K in keyof PathwayPatch]: PathwayPatch[K] } = {};
  const kind = kindArg(args);
  if (kind) patch.kind = kind;
  // --size none: no conduit on a home run (Harrison Rec Center, blind test set 8 job 03 bug 3: "none" was kept as a size
  // and billed as 3/4" conduit).
  if (flag(args, "size") !== undefined) patch.size = /^\s*(none|no|-)?\s*$/i.test(flag(args, "size")!) ? "" : flag(args, "size");
  // --by others: the electrician's conduit (blind test set 8 job 03, the EC furnishes conduit); --by contractor (or the older edc) takes it back.
  const by = flag(args, "by");
  if (by !== undefined) {
    if (/^\s*others\s*$/i.test(by)) patch.byOthers = true;
    else if (/^\s*(contractor|edc|us|plot|none)\s*$/i.test(by)) patch.byOthers = null;
    else throw new ArgsError(`--by takes others or contractor, not "${by}".`);
  }
  // --material rgs: the conduit's material, bought by the Bill of Materials (blind test set 8 job 04, all in RGS).
  const material = flag(args, "material");
  if (material !== undefined) {
    if (/^\s*(none|-)?\s*$/i.test(material)) patch.material = null;
    else if (materialOf(material)) patch.material = materialOf(material)!;
    else throw new ArgsError(`--material takes ${PATHWAY_MATERIALS.join(", ")} or none, not "${material}".`);
  }
  const boxes = flag(args, "pull-boxes");
  if (boxes !== undefined) {
    const n = /^\s*(none|-)\s*$/i.test(boxes) ? 0 : Number(boxes);
    if (!Number.isInteger(n) || n < 0 || n > 999) throw new ArgsError(`--pull-boxes takes a whole number, like 2, or none, not "${boxes}".`);
    patch.pullBoxes = n === 0 ? null : n;
  }
  // --to none takes the closet label off the run (Noor-Ul-Iman 3: it printed "TO NONE").
  if (flag(args, "to") !== undefined) patch.toLabel = /^\s*(none|-)?\s*$/i.test(flag(args, "to")!) ? "" : flag(args, "to");
  // --label 12.4,6.1 puts the closet label's middle there by hand; --label auto gives it back to Plot (Rutgers Prep 16).
  const label = flag(args, "label");
  if (label !== undefined) patch.labelAt = /^\s*(auto|none|-)?\s*$/i.test(label) ? null : (({ x, y }) => ({ xIn: x, yIn: y }))(parsePairArg(args, "label", "the label's middle, like 12.4,6.1"));
  const spacing = num(args, "spacing");
  if (spacing !== undefined) patch.spacingFt = spacing;
  // --beyond 150: the run goes on that many feet past its last point, off a cropped plan. none clears it.
  const beyond = flag(args, "beyond");
  if (beyond !== undefined) {
    if (/^\s*(none|0)?\s*$/i.test(beyond)) patch.beyondFt = null;
    else if (Number.isFinite(Number(beyond))) patch.beyondFt = Number(beyond);
    else throw new ArgsError(`--beyond takes feet, like 150, or none. "${beyond}" is neither.`);
  }
  // --continues B01/2: the run leaves this Sheet and goes on along a route on another (St John's gap 6: the church's
  // runs to the MDF on B01 measured only to the Sheet edge). It joins that route at its first point, or at @x,y.
  const continues = flag(args, "continues");
  if (continues !== undefined) {
    if (beyond !== undefined) throw new ArgsError("Give --continues or --beyond, not both: --continues works out the feet beyond.");
    const on = continuedFeet(document, continues);
    patch.beyondFt = on.feet;
    if (flag(args, "to") === undefined && on.toLabel) patch.toLabel = on.toLabel;
  }
  if (flag(args, "points") !== undefined) patch.points = pointsArg(flag(args, "points")!);
  const square = squareArg(args);
  if (square !== undefined && (patch.points ?? drawn)) patch.points = squaredRoute(patch.points ?? drawn!, square);
  // --devices none: the route carries no Device's cable (the Cable Schedule names no pathway for them).
  if (flag(args, "devices") !== undefined) patch.deviceIds = flag(args, "devices")!.trim().toLowerCase() === "none" ? [] : flags(args, "devices").map((tag) => findDeviceOnSheet(document, tag, sheetId).id);
  return patch;
}

const KINDS = PATHWAY_KINDS.join("|");

type Spot = { xIn: number; yIn: number };

/**
 * A short leg carried on to the closet along a route already drawn: from the leg's last point straight to the
 * nearest point of the trunk (a trunk leg it meets square on before a nearer corner), then down the trunk to its end. Ten outlets off one corridor run each needed the
 * whole route typed again with the shared legs laid on top of each other (hub, Rahway Roosevelt B04, 2026-11-12).
 */
export function joinedRoute(leg: readonly Spot[], trunk: readonly Spot[]): Spot[] {
  const from = leg[leg.length - 1]!;
  // A leg that meets a trunk leg square on wins over a nearer corner, so the stub is not drawn at a slant.
  let best = { d: Infinity, at: from, next: trunk.length, square: false };
  for (let i = 0; i + 1 < trunk.length; i += 1) {
    const a = trunk[i]!;
    const b = trunk[i + 1]!;
    const len2 = (b.xIn - a.xIn) ** 2 + (b.yIn - a.yIn) ** 2;
    const raw = len2 < 1e-12 ? 0 : ((from.xIn - a.xIn) * (b.xIn - a.xIn) + (from.yIn - a.yIn) * (b.yIn - a.yIn)) / len2;
    const t = Math.min(1, Math.max(0, raw));
    const square = len2 >= 1e-12 && raw >= 0 && raw <= 1;
    const at = { xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t };
    const d = Math.hypot(at.xIn - from.xIn, at.yIn - from.yIn);
    if (square === best.square ? d < best.d - 1e-9 : square) best = { d, at, next: i + 1, square };
  }
  const out: Spot[] = [...leg];
  for (const point of [best.at, ...trunk.slice(best.next)]) {
    const last = out[out.length - 1]!;
    if (Math.hypot(point.xIn - last.xIn, point.yIn - last.yIn) > 1e-6) out.push({ xIn: round(point.xIn), yIn: round(point.yIn) });
  }
  return out;
}

/**
 * Why `pathway gc` asks for another size, in the words of the rule each run takes. It said "at least 1-1/2\" branch
 * and 2-1/2\" trunk" while asking for 3/4\" on a garage's indoor home runs (blind test set 6, job 01 bug 4):
 * `pathway size` sizes a run inside a building as EMT for CAT 6, at least 3/4\" (TIA-569), and a site run for
 * direct-burial CAT 6, at least 1-1/2\" a branch and 2-1/2\" a trunk (conduit-size.ts).
 */
function resizeHintFor(doc: PlotDocument, resize: readonly { readonly pathway: string }[]): string {
  const indoor = new Set(allSheets(doc).flatMap((sheet) => {
    const inside = insideRunOf(doc, sheet);
    return (sheet.pathways ?? []).flatMap((pathway, at) => (inside(pathway) ? [`${drawingNumber(sheet.id)}/${at + 1}`] : []));
  }));
  const inBuilding = resize.some((one) => indoor.has(one.pathway));
  const onSite = resize.some((one) => !indoor.has(one.pathway));
  const rules = [
    ...(onSite ? ["a site run fits direct-burial CAT 6, at least 1-1/2\" for one pole's branch and 2-1/2\" for a trunk"] : []),
    ...(inBuilding ? ["a run inside a building is EMT for CAT 6, at least 3/4\""] : []),
  ];
  return `These conduits are drawn at another size than their cables need. Plot sizes them by NEC Chapter 9 fill: ${rules.join("; ")}. Run plot pathway size <job> to set each one.`;
}

/**
 * The hand-hole hint when the job has none: one at each pole on grade. Poles that all stand on a roof or parking deck take
 * none, their conduit runs on the slab (poleOnStructure; KAL-612 fixes 100, Battery Parking Garage roof light poles).
 */
function handholeHint(doc: PlotDocument): { hint: string } | { note: string } {
  const poleBlocks = new Set(doc.stencil.blocks.filter((block) => block.figure === "cameraPole").map((block) => block.id));
  const poles = doc.devices.filter((device) => device.placement.kind === "placed" && isWork(device) && (poleBlocks.has(device.blockId) || isPoleTypical(deviceTypical(doc as never, device))));
  if (poles.length > 0 && poles.every((pole) => poleOnStructure(doc, pole))) return { note: "Your poles stand on a roof or parking deck, so they take no hand-hole: their conduit runs on the slab." };
  return { hint: `No hand-hole yet. ${doc.stencil.blocks.some((block) => block.figure === "handhole") ? "" : `Make its Block with ${HANDHOLE_ADD}. `}Place one at each pole on grade with plot device add <job> --block "Hand-hole (by GC)" --sheet B01 --at x,y, and the Legend lists the site work for the GC. A pole on a roof or parking deck takes none.` };
}

type Drawn = { id: string; sheetId: string; points: readonly { xIn: number; yIn: number }[]; named: readonly string[]; bareLeg: boolean };

/**
 * One route's actions, built on the job as it stands when the step runs, so a route in a list can join one drawn
 * before it. `where` names the route in a refusal ("Route 3 of routes.json: ..."), as `device add --from` names its row.
 */
function routeStep(args: Args, done: (route: Drawn) => void, where: string | null): Step {
  return (doc) => {
    try {
      return routeActions(doc, args, done);
    } catch (error) {
      if (where && error instanceof Error) error.message = `${where}: ${error.message}`;
      throw error;
    }
  };
}

/** --material and --pull-boxes fit a conduit or a home run; --by fits any route but existing conduit. A flag that does nothing is refused. */
function refuseConduitFlags(args: Args, kind: PathwayKind): void {
  const conduitOnly = ["material", "pull-boxes"].filter((name) => flag(args, name) !== undefined);
  if (conduitOnly.length && !kindTakesConduit(kind)) throw new ArgsError(`Only a conduit or a home run takes ${conduitOnly.map((name) => `--${name}`).join(" or ")}.`);
  if (flag(args, "by") !== undefined && !kindTakesByOthers(kind)) throw new ArgsError("Existing conduit is the owner's: it takes no --by.");
}

function routeActions(doc: PlotDocument, args: Args, done: (route: Drawn) => void): PlotAction[] {
  const sheet = findPlanSheetRef(doc, need(args, "sheet", "the plan Sheet, like B01"), "Pathways go");
  // --joins B04/1: the leg ends on that route and rides it to the closet, with the trunk's kind, size and closet label.
  const trunk = flag(args, "joins") !== undefined ? findPathwayRef(doc, flag(args, "joins")!) : null;
  if (trunk && trunk.sheet.id !== sheet.id) throw new ArgsError(`${flag(args, "joins")} is on another Sheet. A leg joins a route on its own Sheet.`);
  const kind = kindArg(args) ?? trunk?.pathway.kind;
  if (!kind) throw new ArgsError(`Give --kind (${KINDS})`);
  // Only a home run carries a closet label and feet past its end: on a conduit they were dropped without a word
  // (bughunt nov17: --kind conduit --to "IDF 1" saved no closet). A flag that does nothing is refused.
  if (kind !== "homeRun") {
    const homeOnly = ["to", "beyond", "continues"].filter((name) => flag(args, name) !== undefined);
    if (homeOnly.length) throw new ArgsError(`Only a home run takes ${homeOnly.map((name) => `--${name}`).join(" or ")}. Draw it with --kind homeRun to name its closet, or leave ${homeOnly.length === 1 ? "it" : "them"} off.`);
  }
  refuseConduitFlags(args, kind);
  const patch = patchArgs(doc, args, sheet.id);
  if (!patch.points) throw new ArgsError('Give --points, like "1,1 5,1 5,4"');
  const points = trunk ? joinedRoute(patch.points, trunk.pathway.points) : patch.points;
  const id = crypto.randomUUID();
  // A leg that rides a trunk passes every Device on it, and they have routes of their own: it serves the Devices named
  // and no other, none when none are named (DO-2-03, only passed, joined DO-2-04's run; Galaxy, blind test set 7 job 01:
  // a leg drawn with no --devices took CR-9-05 and C-9-03 off the corridor trunk).
  // Devices named are the Devices served: C-1-04, only passed, was joined to every route on Hoboken B01 (hub, 2026-11-12).
  const deviceIds = patch.deviceIds ?? (trunk ? [] : undefined);
  const byOthers = patch.byOthers === undefined ? trunk?.pathway.byOthers : patch.byOthers ?? undefined;
  const material = patch.material === undefined ? trunk?.pathway.material : patch.material ?? undefined;
  const action: PlotAction = { type: "drawPathway", id, sheetId: sheet.id, kind, points, size: patch.size ?? (trunk ? trunk.pathway.size : undefined), toLabel: patch.toLabel ?? trunk?.pathway.toLabel, spacingFt: patch.spacingFt ?? trunk?.pathway.spacingFt, ...(patch.beyondFt ? { beyondFt: patch.beyondFt } : {}), ...(byOthers ? { byOthers } : {}), ...(material ? { material } : {}), ...(patch.pullBoxes ? { pullBoxes: patch.pullBoxes } : {}), deviceIds };
  done({ id, sheetId: sheet.id, points, named: deviceIds ?? [], bareLeg: Boolean(trunk) && deviceIds?.length === 0 });
  return deviceIds !== undefined ? [action, { type: "editPathway", sheetId: sheet.id, pathwayId: id, patch: { deviceIds } }, ...(kind === "homeRun" ? offOtherHomeRuns(sheet, id, deviceIds) : [])] : [action];
}

/**
 * The routes in a --from list (JSON, or - for stdin), each as the flags one `pathway add` takes: "points" may be a
 * string ("1,1 5,1") or a list of [x, y] pairs, "devices" a string or a list of tags, "only" and "square" true. The
 * other flags given on the command line (--sheet, --kind, --to) fill what a route leaves out (Community School 35,
 * blind test set 7 job 02: 18 home runs took 18 calls and 18 undo steps).
 */
function routeArgs(args: Args, from: string): Args[] {
  let text: string;
  try {
    text = readFileSync(from === "-" ? 0 : from, "utf8").replace(/^\uFEFF/, "");
  } catch {
    throw new ArgsError(`There is no file ${from}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ArgsError(`${from} is not JSON. Give a list of routes, like [{"sheet":"B01","kind":"homeRun","to":"MDF","points":"1,1 5,1"}]`);
  }
  const list = Array.isArray(parsed) ? parsed : null;
  if (!list || list.length === 0 || list.some((row) => typeof row !== "object" || row === null || Array.isArray(row))) {
    throw new ArgsError(`${from} must hold a list of routes, like [{"sheet":"B01","kind":"homeRun","to":"MDF","points":"1,1 5,1"}]`);
  }
  const shared = new Map([...args.flags].filter(([name]) => name !== "from" && name !== "dry-run" && name !== "label"));
  return (list as Record<string, unknown>[]).map((row) => {
    const flags = new Map(shared);
    for (const [raw, value] of Object.entries(row)) {
      const name = raw.replace(/^--/, "");
      if (value === null || value === undefined || value === false) continue;
      const text = name === "points" && Array.isArray(value) ? value.map((pair) => (Array.isArray(pair) ? pair.join(",") : String(pair))).join(" ") : Array.isArray(value) ? value.join(",") : value === true ? "true" : String(value);
      flags.set(name, [text]);
    }
    return { positional: args.positional, flags };
  });
}

export const PATHWAY_COMMANDS: Command[] = [
  {
    name: "pathway list",
    usage: "plot pathway list <job> [--sheet B01]",
    summary: "Every cable pathway: B01/1, kind, label, points, the Devices it serves, and its length in feet.",
    run: (ctx, args) => read(ctx, args, (doc) => pathwayList(doc, flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!).id : undefined, arg(args, 0, "the job"))),
  },
  {
    name: "pathway gc",
    usage: "plot pathway gc <job>",
    summary: "The site work for the GC to price: the hand-holes (count and tags) and the conduit drawn, size by size, with its feet. With no hand-hole it hints at one for each pole on grade; poles that all stand on a roof or parking deck take none, and a note says so. A stretch of conduit that runs along another (a --joins branch on its trunk) counts once. The Legend prints the same rows under Site Work by GC once the job has a hand-hole.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const work = siteWork(doc, allSheets(doc));
        const legend = siteWorkRows(work).map(([item, qty, notes]) => ({ item, qty, notes }));
        return {
          handholes: { count: work.handholes.length, tags: work.handholes },
          conduit: work.conduit,
          ...(work.unmeasured.length ? { unmeasured: work.unmeasured, unmeasuredHint: "Those plans have no scale, so Plot cannot measure their conduit. Give each plan its scale." } : {}),
          legend,
          ...(work.existing?.length ? { existing: work.existing, existingHint: `Existing conduit is the owner's: the GC neither builds nor resizes it.${work.existing.some((one) => one.overFill) ? " Some runs are too full for their cables: check the size in the field, or draw new conduit beside them." : ""}${work.existing.some((one) => one.fillPct === null) ? " Give each one its size with plot pathway edit to see how full it runs." : ""}` } : {}),
          ...(work.resize?.length ? { resize: work.resize, resizeHint: resizeHintFor(doc, work.resize) } : {}),
          ...(work.handholes.length === 0 ? handholeHint(doc) : {}),
        };
      }),
  },
  {
    name: "pathway size",
    usage: "plot pathway size <job> [--sheet B01]",
    summary: "Size each site conduit, and each home run drawn with a size, by what it carries: NEC Chapter 9 fill on 0.300 in direct-burial CAT 6, at least 1-1/2\" for one pole's branch and 2-1/2\" for a trunk of two or more runs. A home run with Devices on a building plan (no hand-hole, no pole) is sized as EMT for 0.235 in CAT 6, at least 3/4\". Run it after the branches are drawn: a trunk grows as branches join it.",
    run: (ctx, args) => {
      const actions = read(ctx, args, (doc) => {
        const only = flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!).id : undefined;
        return allSheets(doc)
          .filter((sheet) => !only || sheet.id === only)
          .flatMap((sheet) => {
            const byId = new Map((sheet.pathways ?? []).map((pathway) => [pathway.id, pathway]));
            return conduitNeeds(sheet, insideRunOf(doc, sheet))
              .filter((need) => !sameTradeSize(byId.get(need.pathwayId)?.size ?? "", need.size))
              .map((need): PlotAction => ({ type: "editPathway", sheetId: sheet.id, pathwayId: need.pathwayId, patch: { size: need.size } }));
          });
      });
      if (actions.length === 0) return { changed: false, note: "Each site conduit is already the size its cables need." };
      return write(ctx, args, actions, "Size the site conduit");
    },
  },
  {
    name: "pathway add",
    usage: `plot pathway add <job> --sheet B01 --kind ${KINDS} --points "1,1 5,1 5,4" [--square [deg]] [--size 3/4"|none] [--material rgs|emt|pvc] [--pull-boxes 2] [--by others] [--to IDF-1] [--spacing 4] [--beyond 150 | --continues B01/2[@x,y]] [--devices C-1-01,C-1-02 [--only]] [--joins B01/1] | plot pathway add <job> --from routes.json`,
    summary: "Draw a pathway on a plan Sheet. A home run's last point is its closet end: cable lengths run from each Device to it, so list the points from the far end to the closet. With no --devices, the Devices the route passes join it (existing conduit instead carries the cables of the home runs drawn along it); with --devices the route serves just the Devices named, whatever it passes (--only says the same). --joins B01/1 draws a short leg: give its points from the Device, and it runs straight to the nearest point of that route and on along it to the closet, with that route's kind, size and closet label (no --kind needed) and only the Devices named (none when you name none). --square draws every leg up or across, with an elbow where a leg ran at a slant, so no run cuts a room corner to corner; --square 32 squares it to a building that sits turned 32 degrees on its plan. --from routes.json draws many routes in one undo step: a list of routes, each with the same names as the flags, like [{\"sheet\":\"B01\",\"kind\":\"homeRun\",\"to\":\"MDF\",\"points\":\"1,1 5,1\",\"devices\":\"C-1-01,C-1-02\"}]; a route may join one drawn before it in the list.",
    run: (ctx, args) => {
      const from = flag(args, "from");
      const routes = from === undefined ? [args] : routeArgs(args, from);
      const drawn: Drawn[] = [];
      let before: PlotDocument | null = null;
      const named = new Set<string>();
      const steps: Step[] = [(doc) => ((before = doc), []), ...routes.map((one, i) => routeStep(one, (route) => {
        drawn.push(route);
        for (const id of route.named) named.add(id);
      }, from === undefined ? null : `Route ${i + 1} of ${from === "-" ? "the list on stdin" : from}`))];
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const label = flag(args, "label") ?? (routes.length > 1 ? `Draw ${routes.length} pathways` : undefined);
      const { document: after, ...applied } = applySteps(job, steps, { label, dryRun: bool(args, "dry-run") });
      const result = from === undefined ? withContinues(ctx, args, applied) : applied;
      if (drawn.length === 0 || bool(args, "dry-run")) return result;
      const warnings = drawn.flatMap((route) => drawnRouteWarnings(after, route));
      const moved = before ? rehomedBy(before, after, named) : "";
      // A leg on a trunk serves only the Devices named: with none named it serves none, and says so (blind test set 7 job 01).
      const bare = drawn.filter((route) => route.bareLeg).map((route) => findPathwayRef(after, route.id).name);
      const notes = bare.length ? [`${bare.join(", ")} ${bare.length === 1 ? "serves" : "serve"} no Device. Name the Devices with plot pathway edit <job> ${bare[0]} --devices C-1-01.`] : [];
      return { ...result, ...(drawn.length > 1 ? { pathways: drawn.map((route) => findPathwayRef(after, route.id).name) } : {}), ...(warnings.length ? { warnings } : {}), ...(moved ? { rehomed: moved } : {}), ...(notes.length ? { notes } : {}) };
    },
  },
  {
    name: "pathway edit",
    usage: `plot pathway edit <job> <B01/1> [--kind ${KINDS}] [--size 1"|none] [--material rgs|emt|pvc|none] [--pull-boxes 2|none] [--by others|contractor] [--to IDF-2|none] [--label x,y|auto] [--spacing 5] [--beyond 150|none | --continues B01/2[@x,y]] [--points "..."] [--square [deg]] [--devices C-1-01,...|none]`,
    summary: "Change a pathway: its kind, size (--size none: a home run in no conduit), conduit material and pull boxes (bought on the Bill of Materials), --by others for the electrician's conduit (the cable measures along it; no conduit is bought or priced), closet end (--to none takes the closet label off), where the closet label prints (--label x,y puts the middle of its words there, in Viewport inches like the points; --label auto gives it back to Plot, which keeps it off Devices, Text and the plan's own words), J-hook spacing, feet past a cropped plan (--beyond), or --continues B01/2 for a run that leaves this Sheet and goes on along a home run on another (it joins that route at its first point, or @x,y; the feet from there to its closet count, and the closet label reads MDF (cont. on B01)), route or Devices. --square alone squares the route it has (see pathway add).",
    run: (ctx, args) =>
      withContinues(ctx, args, write(ctx, args, (doc) => {
        const { sheet, pathway } = findPathwayRef(doc, arg(args, 1, "the pathway, like B01/1"));
        const patch = patchArgs(doc, args, sheet.id, pathway.points);
        refuseConduitFlags(args, kindArg(args) ?? pathway.kind);
        if (Object.keys(patch).length === 0) throw new ArgsError("Say what to change: --kind, --size, --by, --material, --pull-boxes, --to, --label, --spacing, --beyond, --points, --square or --devices");
        const homeRun = (patch.kind ?? pathway.kind) === "homeRun";
        return [{ type: "editPathway", sheetId: sheet.id, pathwayId: pathway.id, patch }, ...(homeRun && patch.deviceIds ? offOtherHomeRuns(sheet, pathway.id, patch.deviceIds) : [])];
      })),
  },
  {
    name: "pathway delete",
    usage: "plot pathway delete <job> <B01/1...>",
    summary: "Delete pathways, as Delete does with them picked.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const refs = args.positional.slice(1);
        if (!refs.length) throw new ArgsError("Name at least one pathway, like B01/1");
        const found = refs.map((ref) => findPathwayRef(doc, ref));
        const sheets = [...new Set(found.map((item) => item.sheet.id))];
        return sheets.flatMap((sheetId): PlotAction[] => [
          { type: "selectItems", sheetId, items: found.filter((item) => item.sheet.id === sheetId).map((item) => ({ kind: "pathway", id: item.pathway.id })) },
          { type: "deleteSelection" },
        ]);
      }),
  },
  {
    name: "device tag",
    usage: "plot device tag <job> <device...> (--at dx,dy [--knee kx,ky] | --back)",
    summary: "Pin a Device's tag bubble at an offset from it: Viewport inches (the units device --at and shape points use, not paper inches) from the symbol's middle to the bubble's middle, as device --at counts them (within 6 in), or --back to let Plot place it again. --knee kx,ky bends the leader there on its way to the bubble (counted from the symbol's middle too), to take it round a room name or a wall; with none the leader runs straight. The reply gives landed, where the bubble's middle sits once the Sheet is laid out (a spot on another bubble, on another Device's symbol or past the frame is not kept, and the note says so), how far that is on the set's paper, and whether the bubble stands off with a leader or sits against its symbol (only a spot that would lap the symbol does: an offset that clears it is drawn as typed).",
    run: async (ctx, args) => {
      let said: TagSaid[] = [];
      const result = write(ctx, args, (doc) => {
        const refs = args.positional.slice(1);
        if (!refs.length) throw new ArgsError("Name at least one Device by its tag");
        const at = flag(args, "back") !== undefined ? null : parsePairArg(args, "at", "the offset, like 0.4,-0.3, or --back");
        const devices = refs.map((ref) => findDeviceRef(doc, ref));
        // --knee: where the leader bends, counted from the symbol's middle as --at is. His path round a room name or a wall.
        const bend = flag(args, "knee") !== undefined ? parsePairArg(args, "knee", "where the leader bends, like 0.4,0 (from the symbol's middle, as --at)") : null;
        if (bend && !at) throw new ArgsError("--knee goes with --at: the bubble's spot, then where its leader bends on the way.");
        const spot = at ? { dxIn: at.x, dyIn: at.y, exact: true as const, ...(bend ? { knee: { dxIn: bend.x, dyIn: bend.y } } : {}) } : null;
        if (spot) said = devices.flatMap((device) => tagSaid(doc, device, spot));
        return [{ type: "setDeviceTag", deviceIds: devices.map((device) => device.id), at: spot }];
      });
      if (!said.length) return result;
      if (flag(args, "dry-run")) return { ...result, tags: said };
      // Where each bubble sits once the whole Sheet is laid out. A spot on another bubble, on another
      // Device's symbol or past the frame is not kept: Plot finds the bubble a clear spot, and the reply says so
      // (St Leos round 2: 0.95,0 printed 0.52 in away and nothing said why).
      // The floor plan's own words and the notes push a bubble as they do on the print, so both are read first.
      const doc = await settleNotesForIssue(read(ctx, args, (now) => now));
      const words = new Map<string, readonly PlanTextBox[]>();
      const sheetOf = (name: string): Sheet | undefined => {
        const device = doc.devices.find((item) => item.name === name);
        return device?.placement.kind === "placed" ? allSheets(doc).find((item) => item.id === (device.placement as { sheetId: string }).sheetId) : undefined;
      };
      for (const one of said) {
        const sheet = sheetOf(one.device);
        if (sheet && !words.has(sheet.id)) words.set(sheet.id, await loadPlanText(sheet).catch(() => []));
      }
      const tags = said.map((one) => {
        const device = doc.devices.find((item) => item.name === one.device);
        const sheet = sheetOf(one.device);
        const box = device && sheet ? paperTagsFor(doc, sheet, words.get(sheet.id)).get(device.id)?.box : undefined;
        if (!box) return one;
        const landed: [number, number] = [round((box.left + box.right) / 2), round((box.top + box.bottom) / 2)];
        const off = Math.hypot(landed[0] - one.prints[0], landed[1] - one.prints[1]) > 0.01;
        return { ...one, landed, ...(off ? { note: `That spot is taken (another bubble, another Device's symbol, or the frame), so Plot put the bubble at ${landed[0]},${landed[1]} instead. Pick a clear spot to have it kept.` } : {}) };
      });
      return { ...result, tags };
    },
  },
  {
    name: "device symbol",
    usage: "plot device symbol <job> <device...> (--by=dx,dy | --at=dx,dy | --back) [--no-mark | --show-mark]",
    summary: "Move a Device's symbol off its real spot so it does not cover a room name, or --back to put it on the spot again. --by moves the symbol from where it is now, so a second --by adds to the first; --at sets how far the symbol sits from the real spot, whatever it was (inches on the Sheet; right and down are plus; within 6 in of the spot; write a minus value as --by=-0.2,0). The Device stays where it is: device list still gives its real spot as at (and the symbol as symbolAt), a dot prints on the real spot with a leader to the symbol (--no-mark leaves both off, for head-end gear in a small closet whose marker already says where it is; --show-mark draws them again; either works alone on a symbol already moved), and cable lengths, the speaker chain, its room and its closet do not change. A bubble pinned with device tag stays where it is on the paper. The reply names any other symbol the moved one now covers. As AutoCAD moves a block's attribute apart from its insertion point. To move the Device itself use device move.",
    run: (ctx, args) => {
      const refs = args.positional.slice(1);
      const steps = (doc: PlotDocument): PlotAction[] => {
        if (!refs.length) throw new ArgsError("Name at least one Device by its tag");
        const back = flag(args, "back") !== undefined;
        const at = !back && flag(args, "at") !== undefined ? parsePairArg(args, "at", "how far from the real spot, like 0.4,-0.3") : null;
        const mark = bool(args, "no-mark") ? false : bool(args, "show-mark") ? true : undefined;
        const by = back || at || (mark !== undefined && flag(args, "by") === undefined) ? null : parsePairArg(args, "by", "how far to move the symbol, like 0.4,-0.3, or --at, or --back");
        const devices = deviceRefWords(doc, refs).map((ref) => findDeviceRef(doc, ref));
        const bySheet = new Map<string, string[]>();
        for (const device of devices) {
          if (device.placement.kind !== "placed") throw new ArgsError(`${device.name} is not on a plan yet`);
          bySheet.set(device.placement.sheetId, [...(bySheet.get(device.placement.sheetId) ?? []), device.id]);
        }
        return [...bySheet].map(([sheetId, deviceIds]): PlotAction => ({ type: "offsetDeviceSymbol", sheetId, deviceIds, ...(at ? { to: { dxIn: at.x, dyIn: at.y } } : by ? { by: { dxIn: by.x, dyIn: by.y } } : back ? { reset: true as const } : {}), ...(mark !== undefined ? { mark } : {}) }));
      };
      const result = write(ctx, args, steps, "Move symbol off its spot");
      if (flag(args, "dry-run")) return result;
      // What the moved symbols now sit on: another Device's symbol under one is worth a word.
      const covers = read(ctx, args, (doc) => {
        const moved = refs.map((ref) => findDeviceRef(doc, ref));
        const out: string[] = [];
        for (const device of moved) {
          const a = symbolPlacement(device);
          if (a.kind !== "placed") continue;
          for (const other of doc.devices) {
            const b = symbolPlacement(other);
            if (other.id === device.id || b.kind !== "placed" || b.sheetId !== a.sheetId) continue;
            if (Math.abs(a.xIn - b.xIn) < (a.widthIn + b.widthIn) / 2 && Math.abs(a.yIn - b.yIn) < (a.heightIn + b.heightIn) / 2) out.push(`${device.name}'s symbol now covers ${other.name}'s`);
          }
        }
        return out;
      });
      return { ...result, symbols: read(ctx, args, (doc) => refs.map((ref) => findDeviceRef(doc, ref)).map((device) => ({ device: device.name, offset: device.symbolAt ? [Math.round(device.symbolAt.dxIn * 1000) / 1000, Math.round(device.symbolAt.dyIn * 1000) / 1000] : null }))), ...(covers.length ? { warnings: covers } : {}) };
    },
  },
  {
    name: "matchline add",
    usage: "plot matchline add <job> --sheet B01 --from x,y --to x,y [--target B02]",
    summary: "Draw a match line on a plan Sheet, pointed at the Sheet the plan carries on to.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = findPlanSheetRef(doc, need(args, "sheet", "the plan Sheet"), "Match lines go");
        const a = parsePairArg(args, "from", "one end");
        const b = parsePairArg(args, "to", "the other end");
        const target = flag(args, "target");
        return [{ type: "drawMatchLine", sheetId: sheet.id, a: { xIn: a.x, yIn: a.y }, b: { xIn: b.x, yIn: b.y }, targetSheetId: target ? findSheetRef(doc, target).id : null }];
      }),
  },
  {
    name: "matchline list",
    usage: "plot matchline list <job>",
    summary: "Every match line: its Sheet, number there (B01/1), ends and target Sheet.",
    run: (ctx, args) => read(ctx, args, matchLines),
  },
  {
    name: "matchline target",
    usage: "plot matchline target <job> <B01/1> --target B02|none",
    summary: "Point a match line at another Sheet.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the match line, like B01/1");
        const hit = matchLines(doc).find((line) => line.matchline.toUpperCase() === ref.toUpperCase() || line.id === ref);
        if (!hit) throw new ArgsError(`There is no match line "${ref}". This job has: ${matchLines(doc).map((line) => line.matchline).join(", ") || "none yet"}.`);
        const want = need(args, "target", "the Sheet, or none");
        return [{ type: "setMatchLineTarget", sheetId: findSheetRef(doc, hit.sheet).id, shapeId: hit.id, targetSheetId: /^none$/i.test(want) ? null : findSheetRef(doc, want).id }];
      }),
  },
];

export function matchLines(document: PlotDocument) {
  return allSheets(document).flatMap((sheet) =>
    sheet.shapes
      .filter((shape) => shape.geom.kind === "matchline")
      .map((shape, index) => {
        const geom = shape.geom as { a: { xIn: number; yIn: number }; b: { xIn: number; yIn: number }; targetSheetId: string | null };
        return { matchline: `${drawingNumber(sheet.id)}/${index + 1}`, id: shape.id, sheet: drawingNumber(sheet.id), from: [round(geom.a.xIn), round(geom.a.yIn)], to: [round(geom.b.xIn), round(geom.b.yIn)], target: geom.targetSheetId ? drawingNumber(geom.targetSheetId) : null };
      }),
  );
}
