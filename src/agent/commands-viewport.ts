import type { PlotAction, PlotDocument } from "../document/model.ts";
import { applyEnlargedPlanAction, type EnlargedPlanOp } from "../document/enlarged-plan-actions.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { isLayerHidden, isDeviceHidden } from "../document/layers.ts";
import { parseViewScale, sheetViewports, viewportRef, viewportScaleLabel, viewportTitle, viewShows, type PlotViewport } from "../document/viewports.ts";
import { cornerOf, notchShape } from "../document/view-shape.ts";
import { planFurniture } from "../document/plan-furniture.ts";
import { calloutTag } from "../document/view-callout.ts";
import { ArgsError, arg, bool, flag, flags, need, parsePairArg, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { viewFloorStep } from "./commands-floor-area.ts";
import { floorAreasOf } from "../document/floor-areas.ts";
import { floorLabel } from "../document/floor-label.ts";

/**
 * Several viewports on one Sheet (docs/ui/viewports/DESIGN.md), named by the
 * Sheet and their number: "B01/1" is the main view, "B01/2" the first view
 * added. --crop and --center are Viewport inches, like Device spots; --at and
 * --size are paper inches.
 */

const round = (n: number) => Math.round(n * 1000) / 1000;

function describe(document: PlotDocument, sheet: Sheet, vp: PlotViewport) {
  return {
    viewport: viewportRef(sheet, vp),
    id: vp.id,
    sheet: drawingNumber(sheet.id),
    kind: vp.kind,
    title: viewportTitle(vp),
    name: vp.title,
    scale: viewportScaleLabel(vp),
    zoom: round(vp.k),
    at: [round(vp.frame.xIn), round(vp.frame.yIn)],
    size: [round(vp.frame.widthIn), round(vp.frame.heightIn)],
    center: [round(vp.center.xIn), round(vp.center.yIn)],
    rotationDeg: vp.rotationDeg,
    locked: vp.locked,
    hiddenLayers: vp.hiddenLayerIds,
    // Each Layer's opacity in this view only, percent (Rayon's view overrides); a Layer not listed shows at its own.
    layerOpacity: Object.fromEntries(Object.entries(vp.layerOpacity).map(([id, value]) => [id, Math.round(value * 100)])),
    // The frame's outline: "rectangle", or its points in paper inches.
    // Its callout on the main plan, and the tag the callout and the view's title both carry.
    callout: vp.callout ?? "none",
    ...(vp.kind === "main" ? {} : { tag: calloutTag(sheet, vp) }),
    // The floor (and Building) the part it shows is on, when `viewport set --floor` tied it to one (floor-areas.ts).
    ...floorOfView(sheet, vp),
    shape: vp.clip.kind === "polygon" ? vp.clip.points.map((p) => [round(p.xIn), round(p.yIn)]) : "rectangle",
    // The Devices it shows. Each is still one Device: schedules and counts read the job, not the views.
    devices: document.devices
      .filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, d) && !vp.hiddenLayerIds.includes(d.layerId) && viewShows(vp, d.placement))
      .map((d) => d.name),
  };
}

function floorOfView(sheet: Sheet, vp: PlotViewport): { floor?: string; building?: string } {
  if (vp.kind === "main") return { floor: floorLabel(sheet.buildingFloor), ...(sheet.building ? { building: sheet.building } : {}) };
  const area = floorAreasOf(sheet).find((item) => item.viewId === vp.id);
  return area ? { floor: floorLabel(area.buildingFloor), ...(area.building ? { building: area.building } : {}) } : {};
}

/** The key plan's view of the floor (key-plan-view.ts), when the Sheet has one: worked out, not stored, so it has no set. */
function describeKey(document: PlotDocument, sheet: Sheet) {
  const view = planFurniture(document, sheet)?.keyView;
  if (!view) return [];
  const vp = view.vp;
  return [
    {
      viewport: `${drawingNumber(sheet.id)}/key`,
      sheet: drawingNumber(sheet.id),
      kind: "key" as const,
      title: "Key Plan",
      scale: viewportScaleLabel(vp),
      at: [round(vp.frame.xIn), round(vp.frame.yIn)],
      size: [round(vp.frame.widthIn), round(vp.frame.heightIn)],
      // Each Sheet of the floor and the part of the floor plan it shows, Viewport inches of this Sheet; "here" is hatched.
      parts: view.areas.map((a) => ({ sheet: a.number, here: a.here, area: [round(a.rect.xIn), round(a.rect.yIn), round(a.rect.widthIn), round(a.rect.heightIn)] })),
    },
  ];
}

export function viewportList(document: PlotDocument, sheetId?: string) {
  return allSheets(document)
    .filter((sheet) => (sheetId ? sheet.id === sheetId : sheet.kind === "plan"))
    .flatMap((sheet) => [...sheetViewports(sheet).map((vp) => describe(document, sheet, vp)), ...describeKey(document, sheet)]);
}

/** "B01/2" (or a view's id) to its Sheet and view. */
export function findViewportRef(document: PlotDocument, ref: string): { sheet: Sheet; vp: PlotViewport } {
  const [sheetPart, numberPart] = ref.split("/");
  for (const sheet of allSheets(document)) {
    for (const vp of sheetViewports(sheet)) {
      if (vp.id !== "main" && vp.id === ref) return { sheet, vp };
    }
  }
  if (numberPart?.trim().toLowerCase() === "key") throw new ArgsError(`The key plan follows the floor's Sheets by itself. Move a Sheet's plan (plot sheet plan --at) to change what it shows.`);
  if (sheetPart && numberPart) {
    const sheet = findSheetRef(document, sheetPart);
    const vp = sheetViewports(sheet).find((item) => String(item.number) === numberPart.trim());
    if (vp) return { sheet, vp };
    throw new ArgsError(`${drawingNumber(sheet.id)} has no view ${numberPart}. It has: ${sheetViewports(sheet).map((item) => viewportRef(sheet, item)).join(", ")}.`);
  }
  throw new ArgsError(`Name a view like B01/2 (the Sheet, then its number), not "${ref}"`);
}

function quad(args: Args, name: string, hint: string): { x: number; y: number; w: number; h: number } {
  const parts = need(args, name, hint).split(/[,\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError(`--${name} takes four numbers, x,y,width,height, like 28,16,4,3`);
  return { x: parts[0]!, y: parts[1]!, w: parts[2]!, h: parts[3]! };
}

function scaleArg(args: Args): number | undefined {
  const text = flag(args, "scale");
  if (text === undefined) return undefined;
  const scale = parseViewScale(text);
  if (!scale) throw new ArgsError(`--scale takes a scale like 1/4" or 1/4" = 1'-0", not "${text}"`);
  return scale;
}

function action(sheet: Sheet, op: EnlargedPlanOp): PlotAction {
  return { type: "enlargedPlan", sheetId: sheet.id, ...op } as PlotAction;
}

/** "x,y x,y x,y" (or ; between points) to paper points. */
function pointsArg(text: string): { xIn: number; yIn: number }[] {
  const nums = text.split(/[,;\s]+/).filter(Boolean).map(Number);
  if (nums.length < 6 || nums.length % 2 !== 0 || nums.some((n) => !Number.isFinite(n))) {
    throw new ArgsError(`--shape takes three or more points in paper inches, like "20,12 26,12 26,16 20,16", not "${text}"`);
  }
  return Array.from({ length: nums.length / 2 }, (_, i) => ({ xIn: nums[i * 2]!, yIn: nums[i * 2 + 1]! }));
}

/** --shape, --notch or --rect: the frame's outline (view-shape.ts). */
function shapeOp(args: Args, vp: PlotViewport): EnlargedPlanOp | null {
  const asked = [flag(args, "shape") !== undefined, flag(args, "notch") !== undefined, bool(args, "rect")].filter(Boolean).length;
  if (asked > 1) throw new ArgsError("Give one of --shape, --notch or --rect, not more");
  if (bool(args, "rect")) return { op: "shape", id: vp.id, points: null };
  const shape = flag(args, "shape");
  if (shape !== undefined) return { op: "shape", id: vp.id, points: pointsArg(shape) };
  const notch = flag(args, "notch");
  if (notch === undefined) return null;
  const [cornerText, w, h] = notch.split(",").map((part) => part.trim());
  const corner = cornerOf(cornerText ?? "");
  if (!corner) throw new ArgsError(`--notch takes a corner (top-left, top-right, bottom-right, bottom-left, or tl, tr, br, bl), then an optional width and height in paper inches, like tr,2,1.5. Not "${notch}"`);
  const size = [w, h].map((part) => (part === undefined || part === "" ? undefined : Number(part)));
  if (size.some((n) => n !== undefined && !Number.isFinite(n))) throw new ArgsError(`The notch's width and height are numbers in paper inches, like tr,2,1.5`);
  try {
    return { op: "shape", id: vp.id, points: notchShape(vp.frame, corner, size[0], size[1]) };
  } catch (error) {
    throw new ArgsError(error instanceof Error ? error.message : String(error));
  }
}

/** The ops `viewport set` asks for, in the order they apply: unlock first, lock last, so a locked view can be changed and locked again in one call. */
function setOps(document: PlotDocument, args: Args, vp: PlotViewport): EnlargedPlanOp[] {
  const id = vp.id;
  const ops: EnlargedPlanOp[] = [];
  let frame = vp.frame;
  if (bool(args, "unlock")) ops.push({ op: "lock", id, locked: false });
  if (flag(args, "title") !== undefined) ops.push({ op: "rename", id, title: flag(args, "title")! });
  const scale = scaleArg(args);
  if (scale !== undefined) ops.push({ op: "scale", id, paperInPerWorldIn: scale });
  if (flag(args, "at") !== undefined || flag(args, "size") !== undefined) {
    const at = flag(args, "at") !== undefined ? parsePairArg(args, "at", "the frame's top left, paper inches") : { x: vp.frame.xIn, y: vp.frame.yIn };
    const size = flag(args, "size") !== undefined ? parsePairArg(args, "size", "the frame's width and height, paper inches") : { x: vp.frame.widthIn, y: vp.frame.heightIn };
    ops.push({ op: "frame", id, xIn: at.x, yIn: at.y, widthIn: size.x, heightIn: size.y });
    frame = { xIn: at.x, yIn: at.y, widthIn: size.x, heightIn: size.y };
  }
  if (flag(args, "center") !== undefined) {
    const c = parsePairArg(args, "center", "the plan point at the view's middle, Viewport inches");
    ops.push({ op: "center", id, centerXIn: c.x, centerYIn: c.y });
  }
  if (flag(args, "rotate") !== undefined) {
    const deg = Number(flag(args, "rotate"));
    if (!Number.isFinite(deg)) throw new ArgsError(`--rotate takes degrees, like 90, not "${flag(args, "rotate")}"`);
    ops.push({ op: "rotate", id, rotationDeg: deg });
  }
  const hide = flags(args, "hide-layer");
  const show = flags(args, "show-layer");
  if (hide.length || show.length) {
    const known = new Set((document.layers ?? []).map((layer) => layer.id));
    for (const layer of [...hide, ...show]) if (!known.has(layer)) throw new ArgsError(`There is no layer "${layer}". This job has: ${[...known].join(", ")}.`);
    const hidden = new Set(vp.hiddenLayerIds);
    for (const layer of hide) hidden.add(layer);
    for (const layer of show) hidden.delete(layer);
    ops.push({ op: "layers", id, hiddenLayerIds: [...hidden] });
  }
  // Rayon's view overrides: a Layer's opacity in this view only. "--fade cameras=100,walls=25"; "own" takes one off.
  const fades = flags(args, "fade");
  if (fades.length || bool(args, "clear-overrides")) {
    const known = new Set((document.layers ?? []).map((layer) => layer.id));
    const next: Record<string, number> = bool(args, "clear-overrides") ? {} : { ...vp.layerOpacity };
    for (const pair of fades) {
      const [layer = "", value = ""] = pair.split("=").map((part) => part.trim());
      if (!known.has(layer)) throw new ArgsError(`There is no layer "${layer}". This job has: ${[...known].join(", ")}.`);
      if (value.toLowerCase() === "own") {
        delete next[layer];
        continue;
      }
      const pct = Number(value.replace(/%$/, ""));
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new ArgsError(`--fade takes layer=percent from 0 to 100, or layer=own, not "${pair}"`);
      next[layer] = pct / 100;
    }
    if (bool(args, "clear-overrides")) ops.push({ op: "clearOverrides", id });
    if (fades.length || !bool(args, "clear-overrides")) ops.push({ op: "opacity", id, layerOpacity: next });
  }
  // A notch cuts the frame as this call leaves it.
  const shape = shapeOp(args, { ...vp, frame });
  if (shape) ops.push(shape);
  const callout = flag(args, "callout");
  if (callout !== undefined) {
    const style = callout.trim().toLowerCase();
    if (style !== "box" && style !== "cloud" && style !== "none" && style !== "off") throw new ArgsError(`--callout takes box, cloud or none, not "${callout}"`);
    ops.push({ op: "callout", id, callout: style === "box" || style === "cloud" ? style : null });
  }
  if (bool(args, "lock")) ops.push({ op: "lock", id, locked: true });
  return ops;
}

export const VIEWPORT_COMMANDS: Command[] = [
  {
    name: "viewport list",
    usage: "plot viewport list <job> [--sheet B01]",
    summary: "Every view on the plan Sheets: B01/1 is the main view, B01/2 on are added views. Its title, scale, frame, middle, turn, lock, hidden layers, outline, callout and tag, and the Devices it shows. A floor cut from one floor plan across two or more Sheets (sheet plan --at) adds B01/key: the key plan's view of the whole floor, each Sheet's part, this one hatched. It follows the plan by itself.",
    run: (ctx, args) => read(ctx, args, (doc) => viewportList(doc, flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!).id : undefined)),
  },
  {
    name: "viewport add",
    usage: `plot viewport add <job> --sheet B01 --crop x,y,w,h [--scale 1/4"] [--title "MDF (120)"] [--at x,y] [--size w,h] [--rotate 90] [--shape "x,y x,y x,y .." | --notch tr[,w,h]] [--callout box|cloud]`,
    summary: "Add a view of part of the plan: --crop is the part to show, in Viewport inches. It lands in clear paper inside the frame, off the plan notes, other views and key plan, nearest the title block, at 1/2\" = 1'-0\" (or the largest scale that fits) unless --scale, --at or --size say otherwise.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, need(args, "sheet", "the plan Sheet, like B01"));
        if (sheet.kind !== "plan") throw new ArgsError(`${drawingNumber(sheet.id)} is not a plan Sheet. Views go on plan Sheets.`);
        const crop = quad(args, "crop", "the part of the plan to show, x,y,width,height in Viewport inches");
        const id = crypto.randomUUID();
        const addOp: EnlargedPlanOp = { op: "add", id, title: flag(args, "title") ?? "", crop: { xIn: crop.x, yIn: crop.y, widthIn: crop.w, heightIn: crop.h }, ...(scaleArg(args) ? { paperInPerWorldIn: scaleArg(args)! } : {}) };
        // The new view as the add makes it, so --at alone keeps the size the crop and scale give.
        const made = applyEnlargedPlanAction(sheet, addOp);
        const added = sheetViewports(made).find((item) => item.id === id)!;
        const steps: PlotAction[] = [action(sheet, addOp)];
        const more = setOps(doc, args, added).filter((op) => op.op === "frame" || op.op === "rotate" || op.op === "shape" || op.op === "callout");
        return [...steps, ...more.map((op) => action(sheet, op))];
      }, "Add a view"),
  },
  {
    name: "viewport set",
    usage: `plot viewport set <job> <B01/2> [--title ..] [--scale 1/4"] [--at x,y] [--size w,h] [--center x,y] [--rotate 90] [--lock|--unlock] [--hide-layer L,..] [--show-layer L,..] [--fade L=25,..] [--clear-overrides] [--shape "x,y x,y x,y .." | --notch tr[,w,h] | --rect] [--callout box|cloud|none] [--floor 2|none] [--building X]`,
    summary: "Change an added view: its name, scale, frame on the paper, the plan point at its middle, its turn, its lock, the layers it hides, each layer's opacity in this view only (--fade layer-cameras=100,layer-walls=25; =own takes one off; --clear-overrides shows every layer at its own opacity again), its outline (--shape points in paper inches, --notch a corner, --rect back to a rectangle; the plan holds still on the paper), and its callout on the main plan (--callout box or cloud: drawn around what the view shows, tagged like 1/B01, the same tag its title carries; none takes it off), and the floor the part it shows is on (--floor 2, with --building when the page shows another Building: the Devices it shows take that floor, as with sheet area add; --floor none unties it). The main view (B01/1) keeps the template's frame and the plan's own scale.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const { sheet, vp } = findViewportRef(doc, arg(args, 1, "the view, like B01/2"));
        if (vp.kind === "main" && (flag(args, "floor") !== undefined || flag(args, "building") !== undefined)) throw new ArgsError(`${viewportRef(sheet, vp)} is the main view: it shows the Sheet's floor. Set it with sheet floor and sheet building, or mark part of it with sheet area add.`);
        if (vp.kind === "main") throw new ArgsError(`${viewportRef(sheet, vp)} is the main view. Its frame is the template's and its scale is the plan's own; change the plan's scale with calibrate, or add a view.`);
        const ops = setOps(doc, args, vp);
        const floor = viewFloorStep(sheet, vp.id, args);
        if (ops.length === 0 && !floor) throw new ArgsError("Say what to change: --title, --scale, --at, --size, --center, --rotate, --lock, --unlock, --hide-layer, --show-layer, --fade, --clear-overrides, --shape, --notch, --rect, --callout, --floor or --building");
        return [...ops.map((op) => action(sheet, op)), ...(floor ? [floor] : [])];
      }, "Change a view"),
  },
  {
    name: "viewport remove",
    usage: "plot viewport remove <job> <B01/2...>",
    summary: "Delete added views. Their Devices stay on the plan: a view only shows them.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const refs = args.positional.slice(1);
        if (!refs.length) throw new ArgsError("Name at least one view, like B01/2");
        const found = refs.map((ref) => findViewportRef(doc, ref));
        const main = found.find((item) => item.vp.kind === "main");
        if (main) throw new ArgsError(`${viewportRef(main.sheet, main.vp)} is the main view. You can remove an added view, not the main one.`);
        return found.map(({ sheet, vp }) => action(sheet, { op: "delete", id: vp.id }));
      }, "Delete a view"),
  },
];
