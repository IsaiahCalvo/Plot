import type { PlotDocument } from "../document/model.ts";
import type { PickItem } from "../document/select.ts";
import type { Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { symbolFlipped, symbolRotation, symbolSize, type SymbolGeom } from "../document/symbols.ts";
import { sheetScale } from "../document/wall-scene.ts";
import { isDisplayOnlyLayer, layerColor } from "../document/layers.ts";
import { librarySet } from "../library/catalog.ts";
import { icon } from "../shell/icons.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { installSymbolPanelListeners } from "./symbol-panel-bind.ts";
import { formatSpan } from "./wall-units.ts";

/**
 * The right panel for one picked library symbol, on Rayon's block layout:
 * Selection (name, library, Layer), Modify (turn and flip buttons, X,Y, W,H,
 * angle), Style (stroke), then Delete. Every field writes one `editSymbol`
 * action, so each change is one undo step.
 */

function symbolOf(sheet: Sheet, items: readonly PickItem[]): (Shape & { readonly geom: SymbolGeom }) | null {
  if (items.length !== 1 || items[0]!.kind !== "shape") {
    return null;
  }
  const shape = sheet.shapes.find((item) => item.id === items[0]!.id);
  return shape && shape.geom.kind === "symbol" ? (shape as Shape & { readonly geom: SymbolGeom }) : null;
}

function field(edit: string, value: string, label: string, unit: string, who: string): string {
  return ppKit.input({ edit: "symbol", value, label, unit, numeric: true, data: `data-symbol-edit="${edit}" ${who}` });
}

function layerSelect(document: PlotDocument, shape: Shape, who: string): string {
  const options = document.layers.filter((layer) => !isDisplayOnlyLayer(layer.id)).map((layer) => ({ value: layer.id, label: layer.name, on: layer.id === shape.layerId }));
  const pill = `<i class="pp-pill" style="background:${layerColor(shape.layerId, document.layers)}" aria-hidden="true"></i>`;
  const off = ppKit.canEdit() ? "" : "disabled";
  return `<div class="symbol-layer">${pill}${ppKit.selectBox(`data-symbol-select="layer" ${who} ${off}`, options, "Layer")}</div>`;
}

function turnButtons(who: string): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  const b = (action: string, glyph: string, label: string, cls = ""): string =>
    `<button type="button" class="p-btn is-icon ${cls}" data-symbol-action="${action}" ${who} ${off} aria-label="${label}" title="${label}">${glyph}</button>`;
  return `<div class="seg pp-align symbol-turns">${b("turn-left", icon("rotate", 14), "Rotate 90° left", "is-mirrored")}${b("turn-right", icon("rotate", 14), "Rotate 90° right")}${b("flip-h", icon("flip", 14), "Flip horizontal")}${b("flip-v", icon("flip", 14), "Flip vertical", "is-turned")}</div>`;
}

function strokeRow(shape: Shape): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  return ppKit.row("Stroke", ppKit.selectBox(`data-pp-stroke="weight" data-pp-shapes="${ppKit.esc(shape.id)}" ${off}`, ppKit.weightOptions(shape.stroke.weightIn), "Stroke weight"));
}

export function symbolPanelBody(document: PlotDocument, sheet: Sheet, items: readonly PickItem[]): string | null {
  const shape = symbolOf(sheet, items);
  if (!shape) {
    return null;
  }
  installSymbolPanelListeners();
  const geom = shape.geom;
  const scale = sheetScale(sheet);
  const size = symbolSize(geom);
  const who = `data-symbol-shape="${ppKit.esc(shape.id)}"`;
  const set = librarySet(geom.set);
  const selection = `
    ${ppKit.row("Name", ppKit.stat(geom.name))}
    ${ppKit.row("Layer", layerSelect(document, shape, who))}
    ${ppKit.row("Library", ppKit.stat(set ? set.name : "Saved with this Project", set ? `${set.author}, ${set.license}` : ""))}`;
  const modify = `
    ${ppKit.row("Rotate", turnButtons(who))}
    ${ppKit.row("X,Y", `<div class="pp-pair">${field("x", ppKit.num(geom.at.xIn), "Middle X", "in", who)}${field("y", ppKit.num(geom.at.yIn), "Middle Y", "in", who)}</div>`)}
    ${ppKit.sizeRows(field("w", formatSpan(size.widthIn, scale), "Width", "", who), field("h", formatSpan(size.heightIn, scale), "Height", "", who), [formatSpan(size.widthIn, scale), formatSpan(size.heightIn, scale)])}
    ${ppKit.row("Angle", field("angle", String(symbolRotation(geom)), "Angle", "°", who))}`;
  const flipped = symbolFlipped(geom) ? ppKit.row("Mirrored", ppKit.stat("Yes")) : "";
  const kind = `<span class="pp-kind">${ppKit.esc(geom.category || "Library")}</span>`;
  return `
    ${ppKit.section("selection", "Selection", selection, kind)}
    ${ppKit.section("modify", "Modify", modify + flipped)}
    ${ppKit.section("style", "Style", strokeRow(shape))}
    ${ppKit.deleteRow()}`;
}
