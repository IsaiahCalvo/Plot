import { deviceEntities } from "./dxf-devices.ts";
import { dxfLayerName, writeDxf, type DxfEntity, type DxfLayer, type DxfLinetype, type DxfLook, type DxfPoint } from "./dxf-out.ts";
import { shapeEntities, wallEntities, type DxfShapeCtx } from "./dxf-shapes.ts";
import type { Point } from "./geom.ts";
import { defaultLayers, isLayerHidden, isLayerLocked, isLayerNoPrint, layerColor } from "./layers.ts";
import { layerLine } from "./layer-style.ts";
import type { PlotDocument } from "./model.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { drawingScaleForSheet } from "./scale.ts";
import { drawingNumber, findSheet, viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Shape } from "./shapes.ts";
import { sheetPlanScale } from "./view-cone-resolve.ts";
import { wallScene, wordsAndGlyphs } from "./wall-scene.ts";

/**
 * One Page as a DXF an architect or engineer opens in AutoCAD (KAL-749).
 *
 * A Page with a Drawing Scale is written in real units: model space in
 * inches of the building, shown as feet and inches, so a 20 ft wall measures
 * 20'-0" in CAD. A Page with no scale is written in paper inches. Up is up
 * either way (Plot's y runs down the page). Each Plot Layer is a DXF layer,
 * off where the Page hides it. The floor plan (the PDF or picture under the
 * work) is not in the file: a note at the drawing's foot says so.
 */

export const DXF_NOTE_LAYER = "Plot export note";

export type DxfReport = {
  readonly sheet: string;
  readonly fileName: string;
  /** "real": inches of the building; "paper": inches on the Page. */
  readonly units: "real" | "paper";
  readonly scale: string | null;
  readonly shapes: number;
  readonly devices: number;
  readonly layers: number;
  /** What the file left out, in plain words. */
  readonly leftOut: readonly string[];
  /** Things the file could not carry, counted by kind: "picture", "Wipeout", "Block with no symbol". */
  readonly skipped: Readonly<Record<string, number>>;
};

export type PageDxf = { readonly text: string; readonly report: DxfReport };

/** Plot's dash (paper inches, on and off) as an LTYPE pattern in the file's units: dash plus, gap minus. */
function dashPattern(dash: readonly number[], len: (v: number) => number): number[] {
  const even = dash.length % 2 === 1 ? [...dash, ...dash] : [...dash];
  return even.map((v, i) => (i % 2 === 0 ? len(Math.max(v, 0)) : -len(Math.max(v, 1e-4))));
}

/** A job and Page name as a file name Windows takes. */
export function dxfFileName(document: PlotDocument, sheet: Sheet): string {
  const job = document.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  return `${job} ${drawingNumber(sheet.id)}.dxf`;
}

/** Whether a Page has a drawing to export: a floor plan or plain Page, or any Page with Shapes on it. */
export function canExportDxf(sheet: Sheet): boolean {
  return !sheet.generated && (sheet.kind === "plan" || sheet.shapes.length > 0);
}

/** The Page's frame: Viewport inches to file units. Real units divide by the scale; paper units keep the Page's inches. */
function frameOf(sheet: Sheet): { to: (p: Point) => DxfPoint; len: (v: number) => number; real: boolean } {
  const view = viewportBoxInches(sheet);
  const k = sheetPlanScale(sheet);
  if (k && k > 0 && Number.isFinite(k)) {
    return { to: (p) => ({ x: p.xIn / k, y: (view.h - p.yIn) / k }), len: (v) => v / k, real: true };
  }
  const paperH = sheet.template.paper.heightIn;
  return { to: (p) => ({ x: view.x + p.xIn, y: paperH - (view.y + p.yIn) }), len: (v) => v, real: false };
}

/**
 * Write one Page as R2000 DXF text, with a report of what went in and what was left out.
 * `planText` is the floor plan's own words (plan-text-read.ts): the tags keep off them on the desk and
 * in the PDF, so without them a tag lands in another spot here.
 */
export function pageDxf(document: PlotDocument, sheetId: string, planText?: readonly PlanTextBox[]): PageDxf {
  const sheet = findSheet(document, sheetId);
  if (!sheet) throw new Error("That Page is not in this job.");
  const frame = frameOf(sheet);
  // A line's weight on the printed set: canvas inches print at 11/24 on 11x17.
  const printShare = document.printPaper === "ansiB" ? 11 / 24 : 1;
  const weightMm = (paperIn: number): number => paperIn * 25.4 * printShare;

  const linetypes: DxfLinetype[] = [];
  const dashNames = new Map<string, string>();
  const linetype = (dash: readonly number[]): string | undefined => {
    if (!dash.length || dash.every((v) => v <= 0)) return undefined;
    const key = dash.join(",");
    let name = dashNames.get(key);
    if (!name) {
      name = `PLOT_DASH_${dashNames.size + 1}`;
      dashNames.set(key, name);
      linetypes.push({ name, description: `Plot dash ${dash.map((v) => v.toFixed(3)).join(" ")} in`, pattern: dashPattern(dash, frame.len) });
    }
    return name;
  };
  // A Layer whose line an outline follows carries that weight and dash in the layer table, and the outline is written BYLAYER (layer-style.ts).
  const byLayer = (part: "weight" | "dash"): Set<string> => new Set(sheet.shapes.filter((shape) => shape.stroke.byLayer?.[part]).map((shape) => shape.layerId));
  const byWeight = byLayer("weight");
  const byDash = byLayer("dash");

  const names = new Map<string, string>();
  const used = new Set<string>(["0", DXF_NOTE_LAYER.toUpperCase()]);
  const layers: DxfLayer[] = [];
  const known = [...document.layers, ...defaultLayers().filter((one) => !document.layers.some((own) => own.id === one.id))];
  const layer = (id: string): string => {
    const have = names.get(id);
    if (have) return have;
    const plot = known.find((one) => one.id === id);
    const base = dxfLayerName(plot?.name ?? id.replace(/^layer-/, ""));
    let name = base;
    for (let n = 2; used.has(name.toUpperCase()); n += 1) name = `${base} ${n}`;
    used.add(name.toUpperCase());
    names.set(id, name);
    const line = layerLine(document.layers, id);
    const type = byDash.has(id) || plot?.dash ? linetype(line.dash) : undefined;
    layers.push({
      name,
      color: layerColor(id, document.layers),
      ...(byWeight.has(id) || plot?.weightIn !== undefined ? { weightMm: weightMm(line.weightIn) } : {}),
      ...(type ? { linetype: type } : {}),
      ...(isLayerHidden(sheet.layerStates, id) ? { off: true } : {}),
      ...(isLayerLocked(sheet.layerStates, id) ? { locked: true } : {}),
      ...(isLayerNoPrint(document.layers, id) ? { noPlot: true } : {}),
    });
    return name;
  };
  for (const one of document.layers) layer(one.id);

  const look = (shape: Shape, undashed?: boolean): DxfLook => {
    // An entity with no color, lineweight or linetype of its own is BYLAYER in DXF.
    const by = shape.stroke.byLayer;
    const type = by?.dash ? (undashed ? "Continuous" : undefined) : undashed ? undefined : linetype(shape.stroke.dash);
    return {
      layer: layer(shape.layerId),
      ...(by?.color ? {} : { color: shape.stroke.color }),
      ...(by?.weight ? {} : { weightMm: weightMm(shape.stroke.weightIn) }),
      ...(type ? { linetype: type } : {}),
    };
  };
  // A room's name sits where the Page prints it: clear of the plan's words. A name the plan already says is left off the
  // print; the plan is not in this file, so it stays at the room's middle.
  const spots = new Map(wallScene(sheet, wordsAndGlyphs(sheet, planText, document.devices)).zones.filter((zone) => !zone.hidden).map((zone) => [zone.shapeId, zone.at]));
  const zoneAt = (shape: Shape): Point | undefined => spots.get(shape.id);
  const ctx: DxfShapeCtx = { to: frame.to, len: frame.len, look, layer, scale: sheetPlanScale(sheet), zoneAt };

  const entities: DxfEntity[] = [];
  const skipped = new Map<string, number>();
  const skip = (what: string): void => void skipped.set(what, (skipped.get(what) ?? 0) + 1);
  let shapes = 0;
  const wallsByLayer = new Map<string, Shape[]>();
  for (const shape of sheet.shapes) {
    if (shape.geom.kind === "wall") {
      wallsByLayer.set(shape.layerId, [...(wallsByLayer.get(shape.layerId) ?? []), shape]);
      shapes += 1;
      continue;
    }
    const out = shapeEntities(shape, ctx);
    if (out === null) {
      skip(shape.wipeout ? "Wipeout" : "picture");
      continue;
    }
    if (out.length) shapes += 1;
    entities.push(...out);
  }
  for (const walls of wallsByLayer.values()) entities.push(...wallEntities(walls, ctx));
  // Cable pathways (conduit, tray, home runs) as plain polylines on their Layer.
  for (const run of sheet.pathways ?? []) {
    if (run.points.length >= 2) entities.push({ layer: layer(run.layerId), color: layerColor(run.layerId, document.layers), kind: "polyline", points: run.points.map(frame.to), closed: false });
  }
  const devices = deviceEntities(document, sheet, { to: frame.to, len: frame.len, layer, weightMm }, planText);
  entities.push(...devices.entities);
  for (let i = 0; i < devices.noSymbol; i += 1) skip("Block with no symbol");
  return finish(document, sheet, { frame, layers, linetypes, entities, blocks: devices.blocks, shapes, devices: devices.placed - devices.noSymbol, skipped });
}

type Built = {
  readonly frame: ReturnType<typeof frameOf>;
  readonly layers: DxfLayer[];
  readonly linetypes: DxfLinetype[];
  readonly entities: DxfEntity[];
  readonly blocks: ReturnType<typeof deviceEntities>["blocks"];
  readonly shapes: number;
  readonly devices: number;
  readonly skipped: ReadonlyMap<string, number>;
};

/** The words, the note at the drawing's foot, and the file. */
function finish(document: PlotDocument, sheet: Sheet, b: Built): PageDxf {
  const number = drawingNumber(sheet.id);
  const scale = b.frame.real ? drawingScaleForSheet(sheet) : null;
  const leftOut = [
    ...(sheet.viewport.underlay ? ["the floor plan (its PDF or picture is not inside)"] : []),
    ...[...b.skipped].map(([what, n]) => `${n} ${what}${n === 1 ? "" : "s"}`),
    "the title block, Notes, Markers and view cones",
  ];
  const units = b.frame.real ? `real units: inches of the building, shown in feet and inches (${scale ?? "the Page's scale"})` : "paper inches: this Page has no scale";
  const lines = [
    `Plot ${number}: ${sheet.titleBlock.drawingTitle || sheet.name}. Written in ${units}.`,
    `Not in this file: ${leftOut.join("; ")}.`,
  ];
  const entities = [...b.entities];
  const layers = [...b.layers, { name: DXF_NOTE_LAYER, color: "#666666" }];
  // The note sits under the drawing, one line high per line, so it never covers the work.
  const xs: number[] = [];
  const ys: number[] = [];
  for (const e of entities) {
    if (e.kind === "line") xs.push(e.a.x, e.b.x), ys.push(e.a.y, e.b.y);
    else if (e.kind === "polyline" || e.kind === "solid") e.points.forEach((p) => (xs.push(p.x), ys.push(p.y)));
    else if (e.kind === "circle" || e.kind === "arc") xs.push(e.center.x), ys.push(e.center.y - e.r);
    else if (e.kind !== "hatch") xs.push(e.at.x), ys.push(e.at.y);
  }
  const textH = b.frame.len(0.1);
  const left = xs.reduce((a, v) => Math.min(a, v), xs.length ? Infinity : 0);
  const bottom = ys.reduce((a, v) => Math.min(a, v), ys.length ? Infinity : 0);
  entities.push({ layer: DXF_NOTE_LAYER, color: "#666666", kind: "mtext", at: { x: left, y: bottom - textH * 3 }, height: textH, width: b.frame.len(10), text: lines.join("\n"), attach: 1 });
  const text = writeDxf({
    units: b.frame.real ? "architectural" : "decimal",
    layers,
    linetypes: b.linetypes,
    blocks: b.blocks,
    entities,
    comments: ["Made by Plot (Eastern DataComm shop drawings).", ...lines],
  });
  return {
    text,
    report: { sheet: number, fileName: dxfFileName(document, sheet), units: b.frame.real ? "real" : "paper", scale, shapes: b.shapes, devices: b.devices, layers: layers.length + 1, leftOut, skipped: Object.fromEntries(b.skipped) },
  };
}
