import type { PlotAction, PlotDocument } from "../document/model.ts";
import { areaBox, detailScale, floorAreaAt, floorAreasOf, type DetailPin, type FloorArea } from "../document/floor-areas.ts";
import { printedScalesIn } from "../document/printed-scale.ts";
import { floorLabel } from "../document/floor-label.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { ArgsError, arg, flag, floorFlag, need, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * Several floors on one plan Sheet (floor-areas.ts, KAL-717): a box on the plan with its own floor and, when the
 * page shows two, its own Building. EDC keeps one Sheet per source page (Bellmawr, blind test 02: Burke's basement,
 * first and second floors on p1). Areas are numbered on their Sheet from 1, in the order they were added.
 */

const round = (n: number) => Math.round(n * 1000) / 1000;

function describeArea(document: PlotDocument, sheet: Sheet, area: FloorArea, index: number) {
  const box = areaBox(sheet, area);
  return {
    area: index + 1,
    sheet: drawingNumber(sheet.id),
    floor: floorLabel(area.buildingFloor),
    ...(area.building ? { building: area.building } : {}),
    ...(area.name ? { name: area.name } : {}),
    rect: [round(box.xIn), round(box.yIn), round(box.widthIn), round(box.heightIn)],
    ...(area.viewId ? { view: area.viewId } : {}),
    ...(area.scale ? { scale: area.scale } : {}),
    ...(area.pin ? { pin: { at: [round(area.pin.atXIn), round(area.pin.atYIn)], ref: drawingNumber(area.pin.sheetId), to: [round(area.pin.toXIn), round(area.pin.toYIn)] } } : {}),
    // The Devices it holds, with the tags they carry now.
    devices: document.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet.id && floorAreaAt(sheet, d.placement)?.id === area.id).map((d) => d.name),
  };
}

export function floorAreaList(document: PlotDocument, sheetId?: string) {
  return allSheets(document)
    .filter((sheet) => (sheetId ? sheet.id === sheetId : floorAreasOf(sheet).length > 0))
    .map((sheet) => ({ sheet: drawingNumber(sheet.id), floor: floorLabel(sheet.buildingFloor), ...(sheet.building ? { building: sheet.building } : {}), areas: floorAreasOf(sheet).map((area, i) => describeArea(document, sheet, area, i)) }));
}

function rectArg(args: Args): { xIn: number; yIn: number; widthIn: number; heightIn: number } {
  const parts = need(args, "rect", "the part of the plan, x,y,width,height in Viewport inches").split(/[,\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError("--rect takes four numbers, x,y,width,height in Viewport inches, like 1,1,8,5");
  const [xIn, yIn, widthIn, heightIn] = parts as [number, number, number, number];
  if (widthIn <= 0 || heightIn <= 0) throw new ArgsError("--rect needs a width and height above 0");
  return { xIn, yIn, widthIn, heightIn };
}

function planSheet(document: PlotDocument, args: Args): Sheet {
  const sheet = findSheetRef(document, arg(args, 1, "the plan Sheet, like B01"));
  if (sheet.kind !== "plan") throw new ArgsError(`${drawingNumber(sheet.id)} is not a plan Sheet. Floors go on plan Sheets.`);
  return sheet;
}

/** --building, --name: "" takes it off. */
function textPatch(args: Args, key: "building" | "name", limit: number): { [k: string]: string | undefined } {
  const value = flag(args, key);
  if (value === undefined) return {};
  const text = value === "true" ? "" : value.trim().replace(/\s+/g, " ");
  if (text.length > limit) throw new ArgsError(`--${key} is ${limit} letters at most`);
  return { [key]: text || undefined };
}

/**
 * --scale: the detail's printed scale ("1/8\" = 1'-0\""), "none" takes it off. Checked against the page: the page must
 * have its own printed scale (sheet plan --printed), or nothing can tell how the detail differs.
 */
function scalePatch(sheet: Sheet, args: Args): { scale?: string } {
  const value = flag(args, "scale");
  if (value === undefined) return {};
  const text = value.trim();
  if (!text || text.toLowerCase() === "none") return { scale: undefined };
  if (!printedScalesIn(text)[0]) throw new ArgsError(`Plot can't read "${text}" as a scale. Type it as the drawing prints it, like 1/8" = 1'-0" or 1" = 20'-0".`);
  if (detailScale(sheet, { scale: text }) === null) throw new ArgsError(`${drawingNumber(sheet.id)} has no printed scale, so Plot can't tell how this detail's scale differs. Place its plan with sheet plan --printed first.`);
  return { scale: text };
}

/**
 * --pin x,y --ref B01 --to X,Y: a spot in this detail and the same spot on the reference plan; --pin none takes it off.
 * The reference may be this same Sheet, when one page holds several floor plans: the spot goes on the plan beside it
 * that shows the closet (KAL-612 fixes 177, blind test set 11 job 02 bug B5: Grafton's pages each draw one building's
 * basement and floors side by side, and every pin to the plan on the same page was refused, so every length was typed).
 */
function pinPatch(document: PlotDocument, sheet: Sheet, args: Args, box?: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number }): { pin?: DetailPin } {
  const value = flag(args, "pin");
  if (value === undefined) return {};
  if (value.trim().toLowerCase() === "none") return { pin: undefined };
  const point = (name: string, text: string): [number, number] => {
    const parts = text.split(/[,\s]+/).filter(Boolean).map(Number);
    if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) throw new ArgsError(`--${name} takes two numbers, x,y in Viewport inches, like 4,6`);
    return parts as [number, number];
  };
  const [atXIn, atYIn] = point("pin", value);
  const other = findSheetRef(document, need(args, "ref", "the reference plan Sheet the detail sits on, like B01"));
  if (other.kind !== "plan") throw new ArgsError(`${drawingNumber(other.id)} is not a plan Sheet.`);
  const [toXIn, toYIn] = point("to", need(args, "to", "the same spot on the reference plan, x,y in Viewport inches"));
  const inBox = box && toXIn >= box.xIn && toXIn <= box.xIn + box.widthIn && toYIn >= box.yIn && toYIn <= box.yIn + box.heightIn;
  if (other.id === sheet.id) {
    if (inBox) throw new ArgsError(`--to ${toXIn},${toYIn} is inside this same area. Give the same spot on the plan beside it on ${drawingNumber(sheet.id)}, the one that shows the closet's floor.`);
    // A detail at its own scale is no floor plan, nor is the page between details: there the pin needs another Sheet.
    const there = floorAreaAt(sheet, { xIn: toXIn, yIn: toYIn });
    const onPlan = there ? !there.scale : !floorAreasOf(sheet).some((area) => area.scale);
    if (!onPlan) throw new ArgsError(`--to ${toXIn},${toYIn} is on no floor plan of ${drawingNumber(sheet.id)}. --ref names another plan Sheet, or this Sheet when a floor plan beside this area shows the closet.`);
  }
  return { pin: { sheetId: other.id, atXIn, atYIn, toXIn, toYIn } };
}

function clean(area: FloorArea & { [k: string]: unknown }): FloorArea {
  return Object.fromEntries(Object.entries(area).filter(([, value]) => value !== undefined)) as FloorArea;
}

/** The step that puts this list of areas on the Sheet. */
export function areasStep(sheet: Sheet, areas: readonly FloorArea[]): PlotAction {
  return { type: "setSheetBuildingFloor", sheetId: sheet.id, buildingFloor: sheet.buildingFloor, floorAreas: areas };
}

function areaIndex(sheet: Sheet, args: Args): number {
  const text = need(args, "area", "the area's number, from sheet area list");
  const n = Number(text);
  const count = floorAreasOf(sheet).length;
  if (!Number.isInteger(n) || n < 1 || n > count) throw new ArgsError(count ? `${drawingNumber(sheet.id)} has areas 1 to ${count}, not "${text}"` : `${drawingNumber(sheet.id)} has no floor areas yet. Add one with sheet area add.`);
  return n - 1;
}

/** A floor area tied to an added view (`viewport set B01/2 --floor 2`): what the view shows is on that floor. */
export function viewFloorStep(sheet: Sheet, viewId: string, args: Args): PlotAction | null {
  const text = flag(args, "floor");
  if (text === undefined && flag(args, "building") === undefined) return null;
  const areas = floorAreasOf(sheet);
  const at = areas.findIndex((area) => area.viewId === viewId);
  if (text?.trim().toLowerCase() === "none") return at < 0 ? null : areasStep(sheet, areas.filter((_, i) => i !== at));
  const was = at >= 0 ? areas[at]! : undefined;
  const floor = floorFlag(args) ?? was?.buildingFloor;
  if (floor === undefined) throw new ArgsError("Give --floor too: the floor this view shows, like 2 or P1");
  const plan = (sheet.enlargedPlans ?? []).find((item) => item.id === viewId);
  const box = plan ? { xIn: plan.centerXIn, yIn: plan.centerYIn, widthIn: 0.01, heightIn: 0.01 } : { xIn: 0, yIn: 0, widthIn: 0.01, heightIn: 0.01 };
  const next = clean({ ...(was ?? { id: crypto.randomUUID(), ...box }), buildingFloor: floor, viewId, ...textPatch(args, "building", 40) });
  return areasStep(sheet, at >= 0 ? areas.map((area, i) => (i === at ? next : area)) : [...areas, next]);
}

const FLOOR_WORDS = "A Device in it takes that floor and Building: its tag (a tag Plot made gets the new floor; a typed tag stays), its cable tag, its closet, the schedules and the Legend follow. Outside every area a Device takes the Sheet's floor.";

const DETAIL_WORDS = "For a page of details at their own scales: --scale gives the detail's printed scale, so cables in it measure at that scale, and --pin x,y --ref B01 --to X,Y ties a spot in it to the same spot on the reference plan, so a cable from it measures across that plan to a closet shown there or in another detail pinned to it, and up or down the riser to the closet's floor. The reference may be this same Sheet when the page holds several floor plans: pin each floor's area to the plan beside it that shows the closet. The page between two details is never measured across.";

export const FLOOR_AREA_COMMANDS: Command[] = [
  {
    name: "sheet area list",
    usage: "plot sheet area list <job> [--sheet B01]",
    summary: "Each plan Sheet's floor areas: number, floor, Building, name, box in Viewport inches, the view it follows, and the Devices in it.",
    run: (ctx, args) => read(ctx, args, (doc) => floorAreaList(doc, flag(args, "sheet") ? findSheetRef(doc, flag(args, "sheet")!).id : undefined)),
  },
  {
    name: "sheet area add",
    usage: 'plot sheet area add <job> <sheet> --rect x,y,w,h --floor P1 [--building "Annex"] [--name "Basement Floor Plan"] [--scale "1/8\" = 1\'-0\""] [--pin x,y --ref B01 --to X,Y]',
    summary: `Mark part of a plan Sheet as another floor, for a page that holds several floor plans (one Sheet per source page). --rect is in Viewport inches, like a Device's spot. ${FLOOR_WORDS} ${DETAIL_WORDS}`,
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = planSheet(doc, args);
        const detail = { ...scalePatch(sheet, args), ...pinPatch(doc, sheet, args, rectArg(args)) };
        const floor = floorFlag(args) ?? (Object.keys(detail).length ? sheet.buildingFloor : undefined);
        if (floor === undefined) throw new ArgsError("Give --floor: the floor this part of the plan shows, like 2 or P1. A detail at its own scale (--scale or --pin) takes the Sheet's floor.");
        const area = clean({ id: crypto.randomUUID(), ...rectArg(args), buildingFloor: floor, ...textPatch(args, "building", 40), ...textPatch(args, "name", 80), ...detail });
        return [areasStep(sheet, [...floorAreasOf(sheet), area])];
      }, "Add a floor area"),
  },
  {
    name: "sheet area set",
    usage: 'plot sheet area set <job> <sheet> --area 2 [--rect x,y,w,h] [--floor 2] [--building "Annex"|""] [--name ...] [--scale "1/8\" = 1\'-0\""|none] [--pin x,y --ref B01 --to X,Y|--pin none]',
    summary: `Change a floor area: its box, floor, Building ("" for the Sheet's), name, scale or pin. ${FLOOR_WORDS} ${DETAIL_WORDS}`,
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = planSheet(doc, args);
        const at = areaIndex(sheet, args);
        const areas = floorAreasOf(sheet);
        const was = areas[at]!;
        const box = flag(args, "rect") !== undefined ? rectArg(args) : areaBox(sheet, was);
        const patch = { ...(flag(args, "rect") !== undefined ? rectArg(args) : {}), ...(floorFlag(args) !== undefined ? { buildingFloor: floorFlag(args)! } : {}), ...textPatch(args, "building", 40), ...textPatch(args, "name", 80), ...scalePatch(sheet, args), ...pinPatch(doc, sheet, args, box) };
        if (Object.keys(patch).length === 0) throw new ArgsError("Say what to change: --rect, --floor, --building, --name, --scale or --pin");
        // A new box unties the area from its view.
        const next = clean({ ...was, ...patch, ...(patch.xIn !== undefined ? { viewId: undefined } : {}) });
        return [areasStep(sheet, areas.map((area, i) => (i === at ? next : area)))];
      }, "Change a floor area"),
  },
  {
    name: "sheet area remove",
    usage: "plot sheet area remove <job> <sheet> --area 2|all",
    summary: "Take a floor area off, or all of them. Its Devices take the Sheet's floor again, with new tags where Plot made them.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const sheet = planSheet(doc, args);
        if (need(args, "area", "the area's number, or all").trim().toLowerCase() === "all" && floorAreasOf(sheet).length) return [areasStep(sheet, [])];
        const at = areaIndex(sheet, args);
        return [areasStep(sheet, floorAreasOf(sheet).filter((_, i) => i !== at))];
      }, "Remove a floor area"),
  },
];
