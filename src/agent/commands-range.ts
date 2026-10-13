import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { DeviceRangePatch } from "../document/range.ts";
import { deviceCoverage, isWirelessLock } from "../document/range-resolve.ts";
import { coverageGapsOn, coverageGapText } from "../document/range-checks.ts";
import { isLayerHidden, isLayerLocked, LAYER_COVERAGE } from "../document/layers.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, num, type Args } from "./args.ts";
import { findDeviceRef, findSheetRef, AgentRefError } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { openJob } from "./session.ts";

/**
 * Coverage and Layers from the command line (CLI-E2E): a wireless lock
 * gateway's circle, a point-to-point radio's beam and "Aim at" (TOOLS-2), and
 * showing or hiding a Layer on a Sheet (the Coverage Layer starts hidden).
 */

/** What a Device's coverage is now, and the gaps on its Sheet. */
export function coverageView(document: PlotDocument, ref: string) {
  const device = findDeviceRef(document, ref);
  const coverage = deviceCoverage(document, device);
  const sheet = device.placement.kind === "placed" ? allSheets(document).find((s) => s.id === (device.placement.kind === "placed" ? device.placement.sheetId : "")) : undefined;
  const aimed = device.range?.linkTo ? document.devices.find((d) => d.id === device.range!.linkTo)?.name ?? null : null;
  return {
    device: device.name,
    wirelessLock: isWirelessLock(document, device),
    coverage: coverage
      ? { role: coverage.role, product: coverage.product || null, kind: coverage.kind, reachFt: coverage.reachFt, angleDeg: coverage.angleDeg, headingDeg: Math.round(coverage.headingDeg * 10) / 10, typed: coverage.typed, source: coverage.base?.source ?? null, aimedAt: aimed }
      : null,
    ...(coverage || isWirelessLock(document, device) ? {} : { hint: "This Device's Typical names no gateway, radio or wireless lock. Give it one (M4 gateway, M8 or M9 radio, C1 or C2 lock), or type --reach to draw a circle anyway." }),
    gaps: sheet ? coverageGapsOn(document, sheet).map(coverageGapText) : [],
    coverageLayer: sheet ? (isLayerHidden(sheet.layerStates, LAYER_COVERAGE) ? "hidden" : "shown") : null,
  };
}

function rangePatch(args: Args): DeviceRangePatch {
  const patch: { -readonly [K in keyof DeviceRangePatch]: DeviceRangePatch[K] } = {};
  if (bool(args, "reset")) return { kind: null, reachFt: null, angleDeg: null, headingDeg: null };
  const kind = flag(args, "kind");
  if (kind !== undefined) {
    if (kind !== "circle" && kind !== "beam") throw new ArgsError("--kind takes circle or beam.");
    patch.kind = kind;
  }
  if (num(args, "reach") !== undefined) patch.reachFt = num(args, "reach")!;
  if (num(args, "angle") !== undefined) patch.angleDeg = num(args, "angle")!;
  if (num(args, "heading") !== undefined) patch.headingDeg = num(args, "heading")!;
  return patch;
}

function layerOf(document: PlotDocument, ref: string) {
  const want = ref.trim().toLowerCase();
  const hit = document.layers.find((layer) => layer.id.toLowerCase() === want || layer.name.toLowerCase() === want || layer.id.toLowerCase() === `layer-${want}`);
  if (!hit) throw new AgentRefError(`There is no Layer "${ref}". This job has: ${document.layers.map((layer) => layer.name).join(", ")}.`);
  return hit;
}

function layerList(document: PlotDocument, sheet: Sheet) {
  const kept = sheet.layerIsolation?.layerIds ?? [];
  return document.layers.map((layer) => ({
    layer: layer.name,
    id: layer.id,
    hidden: isLayerHidden(sheet.layerStates, layer.id),
    locked: isLayerLocked(sheet.layerStates, layer.id),
    prints: layer.noPrint !== true,
    ...(kept.length ? { isolated: kept.includes(layer.id) } : {}),
  }));
}

export const RANGE_COMMANDS: Command[] = [
  {
    name: "device range",
    usage: "plot device range <job> <device> [--reach 200] [--angle 10] [--heading 90] [--kind circle|beam] [--aim <other radio>] [--reset]",
    summary:
      "A wireless lock gateway's circle or a point-to-point radio's beam (feet, degrees; heading 0 is up, 90 right), as the Device card's Coverage does. With no flags it shows the coverage and the lock and radio gaps on its Sheet. --aim turns two radios on one Sheet to face each other. --reset goes back to the product's figures.",
    run: (ctx, args) => {
      const ref = arg(args, 1, "the Device, like GW-1-01");
      const patch = rangePatch(args);
      const aim = flag(args, "aim");
      if (Object.keys(patch).length === 0 && aim === undefined) return read(ctx, args, (doc) => coverageView(doc, ref));
      const result = write(ctx, args, (doc) => {
        const device = findDeviceRef(doc, ref);
        const steps: PlotAction[] = [];
        if (Object.keys(patch).length) steps.push({ type: "setDeviceRange", deviceId: device.id, range: patch });
        if (aim !== undefined) steps.push({ type: "aimRadios", deviceId: device.id, targetId: findDeviceRef(doc, aim).id });
        return steps;
      });
      return { ...result, ...coverageView(openJob(ctx.root, arg(args, 0, "the job")).document, ref) };
    },
  },
  {
    name: "sheet layer",
    usage: "plot sheet layer <job> <sheet> [<layer> --show|--hide|--lock|--unlock|--print|--no-print|--isolate] [--unisolate]",
    summary: "Show or hide a Layer on one Sheet (Coverage and View cones start hidden), or lock it. --no-print keeps a Layer on the desk and off every printed page (--print undoes it). --isolate hides every other Layer on the Sheet but the floor plan; --unisolate puts them back as they were. With no layer, lists the Sheet's Layers.",
    run: (ctx, args) => {
      const layerRef = args.positional[2];
      if (layerRef === undefined && bool(args, "unisolate")) {
        return write(ctx, args, (doc) => [{ type: "unisolateLayers", sheetId: findSheetRef(doc, arg(args, 1, "the Sheet, like B01")).id }]);
      }
      if (layerRef === undefined) return read(ctx, args, (doc) => layerList(doc, findSheetRef(doc, arg(args, 1, "the Sheet, like B01"))));
      return write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const layer = layerOf(doc, layerRef);
        const steps: PlotAction[] = [];
        if (flag(args, "show") !== undefined || flag(args, "hide") !== undefined) steps.push({ type: "setSheetLayerHidden", sheetId: sheet.id, layerId: layer.id, hidden: flag(args, "hide") !== undefined });
        if (bool(args, "lock") || bool(args, "unlock")) steps.push({ type: "setSheetLayerLocked", sheetId: sheet.id, layerId: layer.id, locked: bool(args, "lock") });
        if (bool(args, "print") || bool(args, "no-print")) steps.push({ type: "setLayerPrint", layerId: layer.id, print: bool(args, "print") });
        if (bool(args, "isolate")) steps.push({ type: "isolateLayers", sheetId: sheet.id, layerIds: [layer.id] });
        if (bool(args, "unisolate")) steps.push({ type: "unisolateLayers", sheetId: sheet.id });
        if (!steps.length) throw new ArgsError(`Say --show, --hide, --lock, --unlock, --print, --no-print or --isolate for ${layer.name} on ${drawingNumber(sheet.id)}.`);
        return steps;
      });
    },
  },
];
