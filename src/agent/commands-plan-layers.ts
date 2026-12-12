import { PDFDocument } from "pdf-lib";
import { cleanLayersOff, nextLayersOff, planLayersOff, type PlanLayer } from "../document/plan-layers.ts";
import { pdfPlanLayers } from "../document/pdf-plan-layers.ts";
import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { arg, ArgsError, bool, flag } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { AgentError } from "./session.ts";

/**
 * Plan layers from the command line (plan-layers.ts), as PLANLAYERS does on the desk: the floor plan's own
 * CAD layers, listed, and switched off or on for one Page.
 */

const USAGE = "plot sheet plan-layers <job> <sheet> [--list] [--hide A-FURN,A-ANNO-DIMS] [--show A-FURN] [--all on|off]";

/** The plan's layers as its PDF names them, read off the placed page. */
async function layersOf(underlay: Underlay): Promise<PlanLayer[]> {
  const doc = await PDFDocument.load(decodeUnderlayBytes(underlay.source.bytesBase64), { updateMetadata: false, ignoreEncryption: true });
  const index = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), doc.getPageCount()) - 1;
  return pdfPlanLayers(doc, index);
}

function namesOf(value: string | undefined): string[] {
  return value === undefined ? [] : cleanLayersOff(value.split(","));
}

function pdfPlanOf(sheet: Sheet): Underlay {
  const underlay = sheet.viewport.underlay;
  if (!underlay) throw new AgentError(`${drawingNumber(sheet.id)} has no floor plan. Place one with plot sheet plan.`);
  if (underlay.source.kind !== "pdf") throw new AgentError(`${drawingNumber(sheet.id)}'s floor plan is a picture, which has no layers.`);
  return underlay;
}

/** Each layer with whether it shows on this Page, and why not. */
function report(layers: readonly PlanLayer[], off: readonly string[]) {
  return layers.map((layer) => ({ name: layer.name, shows: layer.on && !off.includes(layer.name), ...(!layer.on ? { why: "off in the plan's own file" } : off.includes(layer.name) ? { why: "switched off on this Page" } : {}) }));
}

export const PLAN_LAYERS_COMMANDS: Command[] = [
  {
    name: "sheet plan-layers",
    usage: USAGE,
    summary:
      "Plan layers: list a plan Sheet's floor plan layers (the CAD layers an architect's PDF keeps, or the DXF or DWG layers Plot wrote when it opened the file) and hide or show them on this Page (--hide and --show take names), as AutoCAD freezes an xref's furniture or dimensions. Names as --list gives them, comma separated; --all on|off sets every layer. Off layers do not show on the desk, give no snaps, and stay hidden in the issued set. One undo step. With no flag, or --list, gives the layers and which show.",
    run: async (ctx, args) => {
      const ref = arg(args, 1, "the Sheet, like B01");
      const offWords = flag(args, "hide");
      const onWords = flag(args, "show");
      const all = flag(args, "all")?.trim().toLowerCase();
      if (all !== undefined && all !== "on" && all !== "off") throw new ArgsError("--all takes on or off.");
      if (all !== undefined && (offWords !== undefined || onWords !== undefined)) throw new ArgsError("Give --all alone, or --hide and --show with names.");
      const underlay = read(ctx, args, (doc) => pdfPlanOf(findSheetRef(doc, ref)));
      const layers = await layersOf(underlay);
      const sheetId = read(ctx, args, (doc) => findSheetRef(doc, ref).id);
      const listOnly = bool(args, "list") || (offWords === undefined && onWords === undefined && all === undefined);
      if (listOnly) return { sheet: drawingNumber(sheetId), layers: report(layers, planLayersOff(underlay)) };
      if (layers.length === 0) throw new AgentError("This floor plan has no layers to switch.");
      const known = new Set(layers.map((layer) => layer.name));
      const off = namesOf(offWords);
      const on = namesOf(onWords);
      const unknown = [...off, ...on].filter((name) => !known.has(name));
      if (unknown.length > 0) throw new ArgsError(`The plan has no layer named ${unknown.join(", ")}. Its layers: ${[...known].join(", ")}.`);
      const switchable = layers.filter((layer) => layer.on).map((layer) => layer.name);
      const nextOff = (was: readonly string[]): string[] => (all !== undefined ? nextLayersOff(was, switchable, all === "on") : nextLayersOff(nextLayersOff(was, off, false), on, true));
      const next = nextOff(planLayersOff(underlay));
      const steps = (doc: PlotDocument): PlotAction[] => [{ type: "setPlanLayers", sheetId: findSheetRef(doc, ref).id, off: nextOff(planLayersOff(findSheetRef(doc, ref).viewport.underlay)) }];
      const result = write(ctx, args, steps, "Plan layers");
      return { ...result, sheet: drawingNumber(sheetId), layers: report(layers, next) };
    },
  },
];

