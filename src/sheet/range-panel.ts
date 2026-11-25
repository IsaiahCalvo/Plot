import type { Device } from "../document/device.ts";
import { isLayerHidden, LAYER_COVERAGE } from "../document/layers.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { coverageGapsOn, coverageGapText } from "../document/range-checks.ts";
import { deviceCoverage, feetBetween, isWirelessLock, paperInPerFt, type Coverage } from "../document/range-resolve.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { ppKit } from "../shell/selection-panel.ts";

/**
 * The right panel's Coverage section (docs/ui/build-v4/TOOLS-2.md): a
 * gateway's circle or a radio's beam, its reach from the product with a typed
 * override, and Aim at for radios. A wireless lock shows its nearest gateway.
 */

function note(text: string, attrs = ""): string {
  return `<p class="pp-note"${attrs ? ` ${attrs}` : ""}>${ppKit.esc(text)}</p>`;
}

function sheetOf(document: PlotDocument, device: Device): Sheet | undefined {
  const placement = device.placement;
  return placement.kind === "placed" ? allSheets(document).find((item) => item.id === placement.sheetId) : undefined;
}

const ft = (n: number): string => `${Math.round(n).toLocaleString("en-US")} ft`;

function sheetHints(sheet: Sheet | undefined): string {
  if (!sheet) return note("Place it on a plan to see its coverage.");
  if (!paperInPerFt(sheet)) return note("Set the plan's scale to see coverage.");
  return isLayerHidden(sheet.layerStates, LAYER_COVERAGE)
    ? `<div class="pp-actions"><button type="button" class="pp-btn" data-range-show="${ppKit.esc(sheet.id)}">Show coverage</button></div>`
    : "";
}

export function rangeSection(document: PlotDocument, device: Device): string {
  const coverage = deviceCoverage(document, device);
  if (coverage) return gearSection(document, device, coverage);
  return isWirelessLock(document, device) ? lockSection(document, device) : "";
}

function gearSection(document: PlotDocument, device: Device, coverage: Coverage): string {
  const { esc, row, section, selectBox, input, stat, canEdit, num } = ppKit;
  const who = `data-device-id="${esc(device.id)}"`;
  const sheet = sheetOf(document, device);
  const own = device.range ?? {};
  const beam = coverage.kind === "beam";
  const what = coverage.role === "gateway" ? "Gateway" : coverage.role === "radio" ? "Radio" : coverage.role === "motion" ? "Motion sensor" : "Typed by you";
  const kinds = [{ value: "circle", label: "Circle", on: !beam }, { value: "beam", label: "Beam", on: beam }];
  const base = coverage.base;
  const rows: string[] = [
    row("Kind", stat(what)),
    ...(coverage.product ? [row("Product", stat(coverage.product))] : []),
    row("Annotation", canEdit() ? selectBox(`data-range-kind ${who}`, kinds, "Coverage shape") : stat(beam ? "Beam" : "Circle")),
    row("Reach", input({ edit: "range-reach", value: own.reachFt === undefined ? "" : num(own.reachFt), label: "Reach", unit: "ft", numeric: true, placeholder: base ? num(base.reachFt) : "", data: `${who} title="${esc(base ? `Blank uses ${num(base.reachFt)} ft. ${base.source}` : "Reach in feet")}"` })),
  ];
  if (beam) {
    const width = own.angleDeg === undefined ? "" : num(own.angleDeg);
    rows.push(row("Beam width", input({ edit: "range-angle", value: width, label: "Beam width", unit: "°", numeric: true, placeholder: num(coverage.angleDeg), data: who })));
    rows.push(row("Heading", input({ edit: "range-heading", value: num(coverage.headingDeg), label: "Heading", unit: "°", numeric: true, data: `${who} title="0 points up the page, 90 right"` })));
    rows.push(aimRow(document, device, sheet));
  }
  if (base) rows.push(note(base.source.startsWith("Plot") ? base.source : `From ${base.source}.`));
  if (!(coverage.reachFt > 0)) rows.push(note("The reach is 0 ft, so nothing draws. Type a reach or clear it."));
  rows.push(statusNote(document, device, sheet));
  const back = base?.source.startsWith("Plot") ? "Use Plot's starting figures" : "Use the maker's figures";
  if (coverage.typed && base && canEdit()) rows.push(`<div class="pp-actions"><button type="button" class="pp-btn" data-range-reset ${who}>${back}</button></div>`);
  rows.push(sheetHints(sheet));
  return section("coverage", "Coverage", rows.join(""));
}

/** "Aim at": every other beam on this Sheet. */
function aimRow(document: PlotDocument, device: Device, sheet: Sheet | undefined): string {
  const { esc, row, selectBox, stat, canEdit } = ppKit;
  const others = sheet
    ? document.devices.filter((item) => item.id !== device.id && item.placement.kind === "placed" && item.placement.sheetId === sheet.id && deviceCoverage(document, item)?.kind === "beam")
    : [];
  if (others.length === 0) return row("Aim at", stat("No other radio on this Page"));
  const linked = device.range?.linkTo;
  const options = [{ value: "", label: "Pick a radio", on: !others.some((item) => item.id === linked) }, ...others.map((item) => ({ value: item.id, label: item.name, on: item.id === linked }))];
  return row("Aim at", canEdit() ? selectBox(`data-range-aim data-device-id="${esc(device.id)}"`, options, "Aim at") : stat(others.find((item) => item.id === linked)?.name ?? "None"));
}

/** What the checks say about this Device, or a short all-clear. */
function statusNote(document: PlotDocument, device: Device, sheet: Sheet | undefined): string {
  if (!sheet || !paperInPerFt(sheet)) return "";
  const gaps = coverageGapsOn(document, sheet).filter((gap) => (gap.kind === "lockOut" || gap.kind === "lockOutdoors" ? false : gap.radio === device.name || gap.other === device.name));
  if (gaps.length > 0) return gaps.map((gap) => note(coverageGapText(gap), `data-range-warn`)).join("");
  const other = device.range?.linkTo ? document.devices.find((item) => item.id === device.range?.linkTo) : undefined;
  const feet = other ? feetBetween(sheet, device, other) : null;
  return other && feet !== null ? note(`Aimed at ${other.name}, ${ft(feet)} away. Each sits in the other's beam.`) : "";
}

function lockSection(document: PlotDocument, device: Device): string {
  const { row, section, stat } = ppKit;
  const sheet = sheetOf(document, device);
  if (!sheet || !paperInPerFt(sheet)) return section("coverage", "Coverage", sheetHints(sheet));
  let near: { name: string; feet: number; reachFt: number } | null = null;
  for (const item of document.devices) {
    const coverage = item.id === device.id ? null : deviceCoverage(document, item);
    const feet = coverage?.role === "gateway" ? feetBetween(sheet, device, item) : null;
    if (coverage && feet !== null && (!near || feet - coverage.reachFt < near.feet - near.reachFt)) near = { name: item.name, feet, reachFt: coverage.reachFt };
  }
  const own = deviceCoverage(document, device);
  if (!near && !own) return section("coverage", "Coverage", note("No gateway on this Page. Place one to check this lock.") + sheetHints(sheet));
  const body = near
    ? row("Gateway", stat(`${near.name}, ${ft(near.feet)}`, `It reaches ${ft(near.reachFt)}`)) +
      note(near.feet <= near.reachFt ? `In reach: ${near.name} reaches ${ft(near.reachFt)}.` : `Out of reach. ${near.name} reaches ${ft(near.reachFt)}.`, near.feet <= near.reachFt ? "" : "data-range-warn")
    : "";
  return section("coverage", "Coverage", body + sheetHints(sheet));
}

/** A typed Reach, Beam width or Heading into one action, or why it was refused. */
export function rangeFieldAction(field: HTMLInputElement): { action: PlotAction; done: string } | string | null {
  const deviceId = field.dataset.deviceId ?? "";
  const text = field.value.replace(/(°|ft)\s*$/i, "").trim();
  const value = Number(text);
  const blank = text === "";
  switch (field.dataset.ppEdit) {
    case "range-reach":
      if (!blank && !(Number.isFinite(value) && value >= 0)) return "Type the reach in feet, like 60";
      return { action: { type: "setDeviceRange", deviceId, range: { reachFt: blank ? null : value } }, done: blank ? "Reach follows the Typical" : `Reach ${value} ft` };
    case "range-angle":
      if (!blank && !(Number.isFinite(value) && value > 0 && value <= 360)) return "Type a beam width in degrees, up to 360";
      return { action: { type: "setDeviceRange", deviceId, range: { angleDeg: blank ? null : value } }, done: blank ? "Beam width follows the Typical" : `Beam ${value}°` };
    case "range-heading":
      if (blank || !Number.isFinite(value)) return "Type a heading in degrees";
      return { action: { type: "setDeviceRange", deviceId, range: { headingDeg: value } }, done: "Radio turned" };
  }
  return null;
}

/** The Shape and Aim at selects into one action. */
export function rangeSelectAction(field: HTMLSelectElement): { action: PlotAction; done: string } | null {
  const deviceId = field.dataset.deviceId;
  if (!deviceId) return null;
  if (field.dataset.rangeKind !== undefined && (field.value === "circle" || field.value === "beam")) {
    return { action: { type: "setDeviceRange", deviceId, range: { kind: field.value } }, done: field.value === "beam" ? "Coverage is a beam" : "Coverage is a circle" };
  }
  if (field.dataset.rangeAim !== undefined && field.value) {
    return { action: { type: "aimRadios", deviceId, targetId: field.value }, done: "Radios aimed at each other" };
  }
  return null;
}

/** "Show coverage" and "Use the maker's figures". */
export function rangeClickAction(target: Element): { action: PlotAction; done: string } | null {
  const show = target.closest<HTMLElement>("[data-range-show]");
  if (show?.dataset.rangeShow) return { action: { type: "setSheetLayerHidden", sheetId: show.dataset.rangeShow, layerId: LAYER_COVERAGE, hidden: false }, done: "Coverage on" };
  const reset = target.closest<HTMLElement>("[data-range-reset]");
  if (reset?.dataset.deviceId) return { action: { type: "setDeviceRange", deviceId: reset.dataset.deviceId, range: { kind: null, reachFt: null, angleDeg: null } }, done: "Coverage follows the Typical" };
  return null;
}
