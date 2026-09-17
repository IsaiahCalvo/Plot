import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { drawingScaleLabel } from "../document/sheet.ts";
import { selectionItems } from "../document/select.ts";
import { defaultStroke, type StrokeStyle } from "../document/shapes.ts";
import { selection } from "./contracts.ts";
import { icon, type IconName } from "./icons.ts";

/**
 * §2.5 — the Selection section at the top of the right rail. Labels above,
 * values in hairline fields, no cards, `tabular-nums` on every number.
 *
 * Fields that write are the two `desk.ts` already binds by selector — Stroke
 * weight and Dash. Everything a version 1 action cannot reach yet is rendered
 * read-only with a tooltip that says where it can be changed, rather than
 * pretending to be an input. Those gaps are listed in
 * `docs/ui/integration-requests/w1.md`.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function inches(value: number): string {
  return `${value.toFixed(2)} in`;
}

function field(label: string, value: string, why: string, wide = false): string {
  return `
    <div class="f ${wide ? "wide" : ""}">
      <span class="f-label">${escapeAttr(label)}</span>
      <span class="f-val is-ro" aria-readonly="true" title="${escapeAttr(why)}">${escapeAttr(value)}</span>
    </div>`;
}

const DASH_CHOICES: readonly { label: string; value: string }[] = [
  { label: "Solid", value: "solid" },
  { label: "Dashed", value: "dashed" },
  { label: "Dash-dot", value: "dashdot" },
];

const WEIGHT_CHOICES: readonly number[] = [0.008, 0.012, 0.015, 0.02, 0.03];

function dashKey(dash: readonly number[]): string {
  if (dash.length === 0) {
    return "solid";
  }
  return dash.length >= 4 ? "dashdot" : "dashed";
}

/** §3 row 28 — Stroke and Dash show while a draw tool is armed too, so the next Shape inherits them. */
export function renderStrokeFieldsHtml(stroke: StrokeStyle): string {
  const safe = defaultStroke(stroke);
  const weights = WEIGHT_CHOICES.map(
    (value) => `<option value="${value}" ${Math.abs(value - safe.weightIn) < 0.0005 ? "selected" : ""}>${value.toFixed(3)} in</option>`,
  ).join("");
  const dashes = DASH_CHOICES.map(
    (choice) => `<option value="${choice.value}" ${dashKey(safe.dash) === choice.value ? "selected" : ""}>${choice.label}</option>`,
  ).join("");
  return `
    <div class="f"><label class="f-label" for="sel-weight">Stroke weight</label><select id="sel-weight" data-stroke-weight>${weights}</select></div>
    <div class="f"><label class="f-label" for="sel-dash">Dash</label><select id="sel-dash" data-stroke-dash>${dashes}</select></div>`;
}

/** §5.4 — an arrowhead per end, on the Shape he has picked. */
function headField(shapeId: string, end: "start" | "end", on: boolean): string {
  const id = `sel-head-${end}`;
  return `
    <div class="f">
      <label class="f-label" for="${id}">Head, ${end}</label>
      <select id="${id}" data-arrowhead="${end}" data-arrowhead-shape="${escapeAttr(shapeId)}">
        <option value="none" ${on ? "" : "selected"}>None</option>
        <option value="solid" ${on ? "selected" : ""}>Solid</option>
      </select>
    </div>`;
}

function head(label: string, glyph: IconName): string {
  return `<div class="sel-head">${icon(glyph)}<span>${escapeAttr(label)}</span></div>`;
}

function deviceBody(document: PlotDocument, deviceId: string): string {
  const device = document.devices.find((item) => item.id === deviceId);
  if (!device) {
    return `<p class="empty-line">That Device is gone.</p>`;
  }
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  const series = document.stencil.series.find((item) => item.id === block?.seriesId);
  const category = document.stencil.categories.find((item) => item.id === block?.categoryId);
  const placed = device.placement.kind === "placed" ? device.placement : null;
  const rename = "Rename a Device on the plan. A rail edit lands with the Device actions.";
  return `
    ${head(device.name, "block")}
    <div class="fields">
      ${field("Tag", device.name, rename, true)}
      ${field("Block", block?.name ?? "—", "The Block this Device came from")}
      ${field("Category", category?.name ?? "—", "Set on the Block in the Stencil")}
      ${field("Series", series?.name ?? "—", "Set on the Block in the Stencil")}
      ${field("Layer", document.layers.find((layer) => layer.id === device.layerId)?.name ?? "—", "Layers are set per Block")}
      ${placed ? field("X", inches(placed.xIn), "Drag the Device on the plan to move it") : field("Placement", "Unplaced", "Drag it out of the Unplaced list onto the plan")}
      ${placed ? field("Y", inches(placed.yIn), "Drag the Device on the plan to move it") : ""}
      ${placed ? field("Size", `${inches(placed.widthIn)} × ${inches(placed.heightIn)}`, "Right-click the Device to resize it", true) : ""}
      ${field("Cable", "Reserved · not authored in v1", "A reserved Device field, not authored in version 1", true)}
      ${field("Typical", "Reserved · not authored in v1", "A reserved Device field, not authored in version 1", true)}
    </div>`;
}

function shapeBody(document: PlotDocument, sheet: Sheet, shapeId: string): string {
  const shape = sheet.shapes.find((item) => item.id === shapeId);
  if (!shape) {
    return `<p class="empty-line">That Shape is gone.</p>`;
  }
  const kind = shape.geom.kind;
  const arrow = shape.geom.kind === "arrow" ? shape.geom : null;
  const noHeads = "Only an Arrow carries arrowheads.";
  return `
    ${head(kind.charAt(0).toUpperCase() + kind.slice(1), "line")}
    <div class="fields">
      ${renderStrokeFieldsHtml(shape.stroke)}
      ${arrow ? headField(shape.id, "start", arrow.heads.start) : field("Head, start", "—", noHeads)}
      ${arrow ? headField(shape.id, "end", arrow.heads.end) : field("Head, end", "—", noHeads)}
      ${field("Layer", document.layers.find((layer) => layer.id === shape.layerId)?.name ?? "—", "Layers are set per Shape kind", true)}
    </div>`;
}

function underlayBody(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay) {
    return "";
  }
  const source = underlay.source;
  const where = source.kind === "pdf" ? `${source.fileName} · page ${source.page} of ${source.pageCount}` : source.fileName;
  return `
    ${head("Underlay", "image")}
    <div class="fields">
      ${field("File", where, "Place a different file from the tool bar", true)}
      ${field("Drawing Scale", drawingScaleLabel(sheet), "Calibrate sets this off two points on the Underlay", true)}
      <div class="f wide"><button type="button" class="btn-text" data-forward="[data-calibrate-start]">${icon("ruler")}Calibrate Drawing Scale</button></div>
    </div>`;
}

/** §2.5 — the verbs that act on what is selected, at the foot of the section. */
function selectionActionsHtml(count: number): string {
  if (count === 0) {
    return "";
  }
  return `
    <div class="rail-actions">
      <button type="button" class="btn-text" data-forward="[data-delete-selected]">${icon("trash", 14)}Delete</button>
      <button type="button" class="btn-text" data-forward="[data-group-pick]">${icon("group")}Group</button>
      <button type="button" class="btn-text" data-forward="[data-ungroup-pick]">${icon("ungroup")}Ungroup</button>
    </div>`;
}

export function renderSelectionSectionHtml(input: { document: PlotDocument; sheet: Sheet | null; tool: string }): string {
  const current = selection.get() ?? input.document.selection;
  const items = current ? selectionItems(current) : [];
  const sheet = input.sheet;
  let body: string;
  if (!sheet) {
    body = `<p class="empty-line">No Sheet is open.</p>`;
  } else if (current?.kind === "note") {
    body = `${head("Note", "notes")}<div class="fields">${field("Notes frame", sheet.notes ? "On this Sheet" : "Not placed", "Place it from the tool bar", true)}</div>`;
  } else if (current?.kind === "marker") {
    body = `${head("Marker", "marker")}<div class="fields">${field("Points at", "A numbered Note", "Edit the Marker number on the paper", true)}</div>`;
  } else if (items.length === 1 && items[0]!.kind === "device") {
    body = deviceBody(input.document, items[0]!.id);
  } else if (items.length === 1 && items[0]!.kind === "shape") {
    body = shapeBody(input.document, sheet, items[0]!.id);
  } else if (items.length > 1) {
    const devices = items.filter((item) => item.kind === "device").length;
    const shapes = items.filter((item) => item.kind === "shape").length;
    const parts = [devices ? `${devices} Device${devices === 1 ? "" : "s"}` : "", shapes ? `${shapes} Shape${shapes === 1 ? "" : "s"}` : ""].filter(Boolean);
    body = `${head(parts.join(" · "), "select")}<div class="fields">${renderStrokeFieldsHtml(defaultStroke())}</div>`;
  } else if (input.tool !== "select" && input.tool !== "erase" && input.tool !== "trim") {
    body = `${head("Next Shape", "pen")}<div class="fields">${renderStrokeFieldsHtml(defaultStroke())}</div>`;
  } else {
    body = `<p class="empty-line">Nothing selected. Click something on the Sheet, or drag a Block from the Stencil.</p>${underlayBody(sheet)}`;
  }
  return `<section class="rail-sect" data-selection-section aria-label="Selection">${body}${selectionActionsHtml(items.length)}</section>`;
}
