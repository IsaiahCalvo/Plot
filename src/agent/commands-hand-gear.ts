import type { PlotAction, PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { freeSpot } from "../document/hand-gear-snap.ts";
import { boxPart, boxRects, findBox, HAND_SCALES, scaleWords, type HandLayout, type HandScale } from "../document/hand-gear.ts";
import { handTables, type AmpTable } from "../document/hand-gear-tables.ts";
import { findPart, partOf, HAND_KINDS, stencilParts, STENCIL_GROUPS, type HandKind, type HandTyped, type PartRef } from "../document/hand-parts.ts";
import { arg, ArgsError, bool, flag, num, words, type Args } from "./args.ts";
import { AgentError, applySteps, openJob } from "./session.ts";
import { findClosetRef, findSheetRef } from "./refs.ts";
import type { Command, Ctx } from "./command-types.ts";

/**
 * `plot hand-gear`: a wall or panel layout drawn by hand from the Equipment
 * Stencil (BUILD-PLAN slice 18), so an agent can draw an owner's rack the
 * way the desk does: make the Sheet, add boxes at real inches (rack gear by
 * rack and U), move them, and read back the key and the summed tables.
 * Every write is one undo step.
 */

const JOB = "<job>";
const r1 = (n: number) => Math.round(n * 100) / 100;

function handSheet(document: PlotDocument, ref: string): Sheet & { handLayout: HandLayout } {
  const sheet = findSheetRef(document, ref);
  if (!sheet.handLayout) throw new AgentError(`${drawingNumber(sheet.id)} is not a layout you draw yourself. Make one with plot hand-gear new.`);
  return sheet as Sheet & { handLayout: HandLayout };
}

const ampsOut = (t: AmpTable | null) => (t ? { title: t.title, rows: t.rows.map((r) => ({ equipment: r.name, amps: r.amps ?? r.words })), total: r1(t.total), totalLabel: t.totalLabel } : null);

/** One Sheet as an agent reads it: each box and where it sits, the key, and the tables with their totals. */
export function handSheetReport(sheet: Sheet & { handLayout: HandLayout }, document?: Pick<PlotDocument, "closets">) {
  const layout = sheet.handLayout;
  const closet = layout.closet ? document?.closets?.find((c) => c.id === layout.closet) : undefined;
  const rects = boxRects(layout);
  const tables = handTables(layout);
  return {
    sheet: drawingNumber(sheet.id),
    title: sheet.titleBlock.drawingTitle || sheet.name,
    kind: layout.kind,
    scale: scaleWords(layout.scale),
    // The closet whose gear this is: G01 and the riser list it there. Null: G01 lists it under this page.
    closet: closet?.name ?? null,
    boxes: layout.boxes.map((b) => {
      const p = boxPart(b);
      const at = rects.get(b.id);
      const rack = b.rack ? layout.boxes.find((one) => one.id === b.rack!.box) : undefined;
      return {
        box: b.id, tag: b.tag, part: p?.typed ? p.partNumber : p?.id, partNumber: p?.partNumber ?? "", label: p?.label ?? "", maker: p?.maker ?? "",
        ...(b.rack ? { rack: rack?.tag || rack?.id, u: b.rack.u } : {}), x: r1(at?.x ?? b.xIn), y: r1(at?.y ?? b.yIn),
        size: p ? { w: p.size.w, h: p.size.h } : null, ...(p?.units ? { units: p.units } : {}), ...(b.byOthers ? { byOthers: true } : {}),
      };
    }),
    key: tables.key.map((e) => ({ key: e.key, text: e.text })),
    current: ampsOut(tables.current),
    racks: tables.racks.map(ampsOut),
  };
}

function kindOf(value: string | undefined): HandKind {
  const kind = (value ?? "wall").trim().toLowerCase();
  if (!HAND_KINDS.includes(kind as HandKind)) throw new ArgsError(`--kind takes wall or panel, not "${value}"`);
  return kind as HandKind;
}

function scaleOf(value: string | undefined): HandScale | undefined {
  if (value === undefined) return undefined;
  const s = value.replace(/["”]|\s*=.*$/g, "").trim() as HandScale;
  if (!HAND_SCALES.includes(s)) throw new ArgsError(`--scale takes ${HAND_SCALES.join(", ")} (inches to the foot), not "${value}"`);
  return s;
}

/** The part to add: a catalog id or part number, or --typed with its facts. */
function partArg(args: Args): PartRef {
  const typed = words(args, "typed", "the part number you typed");
  if (typed !== undefined) {
    const t: HandTyped = { partNumber: typed, maker: flag(args, "maker"), description: flag(args, "description"), widthIn: num(args, "w"), heightIn: num(args, "h"), units: num(args, "units"), amps: num(args, "amps") };
    return Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined)) as HandTyped;
  }
  const ref = arg(args, 2, "the part: a catalog id or part number (see plot hand-gear parts), or --typed <part number>");
  const part = findPart(ref);
  if (!part) throw new AgentError(`Plot has no part "${ref}". See plot hand-gear parts, or type it with --typed "${ref}" --w 12 --h 16 (or --units 2) --amps 1.5.`);
  return { id: part.id };
}

function step(ctx: Ctx, args: Args, sheetAt: number, make: (document: PlotDocument, sheet: Sheet & { handLayout: HandLayout }) => PlotAction) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const sheet = handSheet(job.document, arg(args, sheetAt, "the Sheet, like G05"));
  const action = make(job.document, sheet);
  const { document, ...result } = applySteps(job, [action], { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  const target = action.type === "moveHandBox" && action.toSheet ? action.toSheet : sheet.id;
  const after = allSheets(document).find((one) => one.id === target);
  return { ...result, layout: after?.handLayout ? handSheetReport(after as Sheet & { handLayout: HandLayout }, document) : null };
}

function boxRef(sheet: Sheet & { handLayout: HandLayout }, ref: string): string {
  const box = findBox(sheet.handLayout, ref);
  if (!box) throw new AgentError(`There is no box "${ref}" on ${drawingNumber(sheet.id)}. It has: ${sheet.handLayout.boxes.map((b) => b.tag || b.id).join(", ") || "no boxes yet"}.`);
  return box.id;
}

function newLayout(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const kind = kindOf(flag(args, "kind"));
  const section = (flag(args, "section") ?? (kind === "wall" ? "G" : "H")).trim().toUpperCase();
  const scale = scaleOf(flag(args, "scale"));
  const title = words(args, "title", 'its title, like "Owner Rack, Room 104"');
  const before = new Set(allSheets(job.document).map((s) => s.id));
  const { document, ...result } = applySteps(job, [{ type: "addHandLayout", section, kind, ...(title ? { title } : {}), ...(scale ? { scale } : {}) }], { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  const made = allSheets(document).find((s) => !before.has(s.id) && s.handLayout);
  return { ...result, sheet: made ? drawingNumber(made.id) : null, layout: made ? handSheetReport(made as Sheet & { handLayout: HandLayout }, document) : null };
}

function freeSpotFor(sheet: Sheet & { handLayout: HandLayout }, ref: PartRef) {
  const part = partOf(ref);
  return part ? freeSpot(sheet.handLayout, part, viewportBoxInches(sheet)) : null;
}

function parts(_ctx: Ctx, args: Args) {
  const kind = kindOf(flag(args, "kind"));
  return STENCIL_GROUPS[kind].map((group) => ({
    group,
    parts: stencilParts(kind).filter((p) => p.group === group).map((p) => ({ part: p.id, label: p.label, maker: p.maker, partNumber: p.partNumber, description: p.description, size: p.size, ...(p.units ? { units: p.units } : {}), ...(p.amps !== undefined ? { amps: p.amps } : p.power ? { amps: p.power } : {}) })),
  }));
}

function list(ctx: Ctx, args: Args) {
  const document = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt")).document;
  const ref = args.positional[1];
  const sheets = ref ? [handSheet(document, ref)] : (allSheets(document).filter((s) => s.handLayout) as (Sheet & { handLayout: HandLayout })[]);
  return sheets.map((one) => handSheetReport(one, document));
}

const at = (args: Args) => ({ x: num(args, "x"), y: num(args, "y") });

export const HAND_GEAR_COMMANDS: Command[] = [
  { name: "hand-gear new", usage: `plot hand-gear new ${JOB} [--kind wall|panel] [--section G] [--title "Owner Rack, Room 104"] [--scale 1]`, summary: "Add a wall or panel layout you draw yourself, on its own Sheet (scale in inches to the foot).", run: newLayout },
  { name: "hand-gear parts", usage: "plot hand-gear parts [--kind wall|panel]", summary: "List the Equipment Stencil: catalog parts by group, with size, rack units and amps.", run: parts },
  { name: "hand-gear list", usage: `plot hand-gear list ${JOB} [<sheet>]`, summary: "List each hand layout's boxes, key, current table and Rack Power tables with their totals.", run: list },
  {
    name: "hand-gear add",
    usage: `plot hand-gear add ${JOB} <sheet> <part> [--x 24 --y 12] [--rack RACK-1 [--u 5]] [--tag UPS-1] [--by-others]  |  --typed <part number> [--maker] [--description] [--w 12 --h 16 | --units 2] [--amps 1.5]`,
    summary: "Add a box at real inches from the drawing's top-left (none given: the first clear spot, rack gear in the first rack with room); --rack and --u put rack gear in a rack (no --u: its top free row).",
    run: (ctx, args) => step(ctx, args, 1, (_d, sheet) => {
      const p = at(args);
      let rack = words(args, "rack", "a rack's tag, like RACK-1");
      const tag = words(args, "tag", "the box's tag");
      const ref = partArg(args);
      // No spot given: the first free one, as a tap on a Stencil tile does.
      const spot = p.x === undefined && p.y === undefined && !rack ? freeSpotFor(sheet, ref) : null;
      if (spot?.rack) rack = sheet.handLayout.boxes.find((b) => b.id === spot.rack!.box)!.id;
      return { type: "addHandBox", sheetId: sheet.id, part: ref, xIn: p.x ?? spot?.xIn ?? 0, yIn: p.y ?? spot?.yIn ?? 0, ...(tag !== undefined ? { tag } : {}), ...(bool(args, "by-others") ? { byOthers: true } : {}), ...(rack ? { rack, ...(num(args, "u") !== undefined ? { u: num(args, "u") } : spot?.rack ? { u: spot.rack.u } : {}) } : {}) };
    }),
  },
  {
    name: "hand-gear move",
    usage: `plot hand-gear move ${JOB} <sheet> <box> [--x 30 --y 10] [--rack RACK-1 [--u 7]] [--to G06]`,
    summary: "Move a box on its Sheet, into a rack at a U, or to another hand layout (a rack takes its gear along).",
    run: (ctx, args) => step(ctx, args, 1, (document, sheet) => {
      const p = at(args);
      const to = words(args, "to", "another hand layout Sheet, like G06");
      const rack = words(args, "rack", "a rack's tag");
      if (p.x === undefined && p.y === undefined && !to && !rack) throw new ArgsError("Give --x and --y, --rack, or --to");
      return { type: "moveHandBox", sheetId: sheet.id, box: boxRef(sheet, arg(args, 2, "the box: its tag or id")), ...(p.x !== undefined ? { xIn: p.x } : {}), ...(p.y !== undefined ? { yIn: p.y } : {}), ...(to ? { toSheet: handSheet(document, to).id } : {}), ...(rack ? { rack, ...(num(args, "u") !== undefined ? { u: num(args, "u") } : {}) } : {}) };
    }),
  },
  {
    name: "hand-gear edit",
    usage: `plot hand-gear edit ${JOB} <sheet> <box> [--tag UPS-2] [--by-others on|off]`,
    summary: "Change a box's tag, or mark it furnished by others.",
    run: (ctx, args) => step(ctx, args, 1, (_d, sheet) => {
      const tag = words(args, "tag", "the new tag");
      const by = flag(args, "by-others");
      if (tag === undefined && by === undefined) throw new ArgsError("Give --tag or --by-others on|off");
      return { type: "editHandBox", sheetId: sheet.id, box: boxRef(sheet, arg(args, 2, "the box")), ...(tag !== undefined ? { tag } : {}), ...(by !== undefined ? { byOthers: by === "true" || by === "on" } : {}) };
    }),
  },
  { name: "hand-gear delete", usage: `plot hand-gear delete ${JOB} <sheet> <box>`, summary: "Delete a box; a rack leaves its gear on the wall where it hung.", run: (ctx, args) => step(ctx, args, 1, (_d, sheet) => ({ type: "deleteHandBox", sheetId: sheet.id, box: boxRef(sheet, arg(args, 2, "the box")) })) },
  {
    name: "hand-gear closet",
    usage: `plot hand-gear closet ${JOB} <sheet> --closet MDF|none`,
    summary: "Tie a hand layout to a closet: its enclosures list under that closet on G01, and its racks, boxes and panels show in that closet's box on the riser. --closet none unties it.",
    run: (ctx, args) => step(ctx, args, 1, (document, sheet) => {
      const ref = words(args, "closet", "the closet, like MDF, or none");
      if (ref === undefined) throw new ArgsError("Give --closet MDF, or --closet none to untie it");
      return { type: "setHandCloset", sheetId: sheet.id, closetId: /^none$/i.test(ref.trim()) ? null : findClosetRef(document, ref).id };
    }),
  },
  { name: "hand-gear scale", usage: `plot hand-gear scale ${JOB} <sheet> <${HAND_SCALES.join("|")}>`, summary: "Set a hand layout's scale, inches to the foot; boxes keep their real size and spot.", run: (ctx, args) => step(ctx, args, 1, (_d, sheet) => ({ type: "setHandScale", sheetId: sheet.id, scale: scaleOf(arg(args, 2, "the scale, like 1 or 3/4"))! })) },
];
