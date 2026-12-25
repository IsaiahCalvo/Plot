import { deviceField, type Device } from "../document/device.ts";
import { allowanceWords, rawRunAllowanceFt } from "../document/cable-allowances.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import {
  deviceRunOn,
  pathwayDeviceIds,
  PATHWAY_KINDS,
  PATHWAY_WORD,
  pathwayFeet,
  planScaleOf,
  roundingOf,
  spacingOf,
  type Pathway,
  type PathwayKind,
} from "../document/pathways.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { runOverText, runsOverOn, type RunOver } from "../document/max-run.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { deviceRunText, liveLengthAttr } from "./cable-length-live.ts";

/**
 * The right panel for cable pathways: the picked Pathway (kind, size, closet,
 * length and the Devices it serves, each with Remove), and the Cable section
 * on a Device a Pathway serves (its route and length).
 */

export const NO_SCALE = "Set the plan's scale to get cable lengths.";

function note(text: string): string {
  return `<p class="pp-note">${ppKit.esc(text)}</p>`;
}

/** The length, in red with how far over when the cable is too long for its run. A drag updates the plain one live. */
function lengthValue(length: string | null, over: RunOver | undefined, deviceId: string, ends: string, short = false): string {
  const { esc, stat } = ppKit;
  if (!over) return stat(length || "No length", `Cable to the closet end, with ${ends}`, liveLengthAttr("run", deviceId));
  // Over its limit, the length is the one G04 prints, backbone leg and all, so it matches "ft over" (bughunt 35).
  return `<span class="pp-static is-over" title="${esc(runOverText(over))}" data-run-over="${esc(over.deviceId)}">${esc(short ? `${over.lengthFt} ft` : `${over.lengthFt} ft · ${over.overFt} ft over`)}</span>`;
}

function overNotes(overs: readonly RunOver[]): string {
  return overs.map((over) => `<p class="pp-error" data-run-over-note="${ppKit.esc(over.deviceId)}">${ppKit.esc(runOverText(over))}</p>`).join("");
}

function deviceRow(document: PlotDocument, sheet: Sheet, pathway: Pathway, device: Device, over?: RunOver): string {
  const { esc, row, canEdit } = ppKit;
  const length = deviceRunText(sheet, device, roundingOf(document), document);
  // A cable existing conduit carries because its home run runs along it is not the conduit's to drop (pathwayDeviceIds).
  const remove = canEdit() && pathway.deviceIds.includes(device.id)
    ? `<button type="button" class="pp-btn pp-btn-inline" data-pathway-unlink="${esc(device.id)}" data-pathway-id="${esc(pathway.id)}" data-pathway-keep="${esc(pathway.deviceIds.filter((id) => id !== device.id).join(","))}" title="This pathway stops serving ${esc(device.name)}">Remove</button>`
    : "";
  // Beside Remove there is no room for "ft over" (it read "721 ft · 4…"); the red line under the row says it whole.
  return row(device.name, `<div class="pp-pair">${lengthValue(length, over, device.id, allowanceWords(document), true)}${remove}</div>`, `data-pathway-served="${esc(device.id)}"`);
}

function kindValue(pathway: Pathway): string {
  const { esc, selectBox, stat, canEdit } = ppKit;
  if (!canEdit()) return stat(PATHWAY_WORD[pathway.kind]);
  const options = PATHWAY_KINDS.map((kind) => ({ value: kind, label: PATHWAY_WORD[kind], on: kind === pathway.kind }));
  return selectBox(`data-pathway-kind-select data-pathway-id="${esc(pathway.id)}"`, options, "Kind");
}

function detailRow(pathway: Pathway): string {
  const { esc, row, input } = ppKit;
  const who = `data-pathway-id="${esc(pathway.id)}"`;
  if (pathway.kind === "homeRun") {
    return row("To", input({ edit: "pathway-to", value: pathway.toLabel ?? "", label: "Closet", placeholder: "IDF-1", data: `${who} title="The closet the home run ends at"` }));
  }
  if (pathway.kind === "jHooks") {
    return row("Every", input({ edit: "pathway-spacing", value: String(spacingOf(pathway)), label: "J-hook spacing", unit: "ft", numeric: true, data: who }));
  }
  const label = pathway.kind === "tray" ? "Width" : "Size";
  return row(label, input({ edit: "pathway-size", value: pathway.size ?? "", label, placeholder: pathway.kind === "tray" ? '12"' : '3/4"', data: who }));
}

/** The picked Pathway's panel, or null when the pick is not one Pathway. */
export function pathwayPanelBody(document: PlotDocument, sheet: Sheet, items: readonly { kind: string; id: string }[]): string | null {
  if (items.length !== 1 || items[0]!.kind !== "pathway") return null;
  const { row, section, stat, deleteRow, layerValue } = ppKit;
  const pathway = (sheet.pathways ?? []).find((item) => item.id === items[0]!.id);
  if (!pathway) return `<p class="pp-empty">That pathway is gone.</p>`;
  const feet = pathwayFeet(pathway.points, planScaleOf(sheet));
  const selectionRows = `
    ${row("Kind", kindValue(pathway))}
    ${detailRow(pathway)}
    ${row("Layer", layerValue(document, pathway.layerId))}
    ${row("Length", stat(feet === null ? "No scale" : `${feet} ft`, "Along the route, end to end", liveLengthAttr("pathway", pathway.id)))}
    ${row("Points", stat(String(pathway.points.length)))}
    ${feet === null ? note(NO_SCALE) : ""}`;
  const served = pathwayDeviceIds(sheet.pathways ?? [], pathway)
    .map((id) => document.devices.find((device) => device.id === id))
    .filter((device): device is Device => Boolean(device));
  const overs = runsOverOn(document, sheet).filter((over) => pathway.deviceIds.includes(over.deviceId));
  const deviceRows = served.length
    ? served.map((device) => deviceRow(document, sheet, pathway, device, overs.find((over) => over.deviceId === device.id))).join("") + overNotes(overs)
    : note(pathway.kind === "existingConduit" ? "No cable runs in it yet. Draw a home run along it." : "It serves no Blocks. Draw it through a Block, or click one while you draw.");
  return `
    ${section("selection", "Selection", selectionRows, `<span class="pp-kind">Pathway</span>`)}
    ${section("pathway-devices", `Blocks (${served.length})`, deviceRows)}
    ${deleteRow()}`;
}

/** A Device's Cable section: the route that serves it and its length. Empty when none does. */
export function deviceCableSection(document: PlotDocument, device: Device): string {
  if (device.placement.kind !== "placed") return "";
  const sheetId = device.placement.sheetId;
  const sheet = allSheets(document).find((item) => item.id === sheetId);
  const run = sheet ? deviceRunOn(sheet, device, roundingOf(document), rawRunAllowanceFt(document, deviceField(device, "mountHeight"))) : null;
  if (!sheet || !run) return "";
  const { esc, row, section, stat } = ppKit;
  const over = runsOverOn(document, sheet).find((item) => item.deviceId === device.id);
  const pick = `<button type="button" class="pp-btn pp-btn-inline" data-pathway-pick="${esc(run.pathwayId)}" title="Pick this pathway">${esc(run.label)}</button>`;
  const rows = `
    ${row("Pathway", pick)}
    ${row("Length", over ? lengthValue(`${run.lengthFt} ft`, over, device.id, allowanceWords(document)) : stat(run.lengthFt === null ? "No scale" : `${run.lengthFt} ft`, `To the closet end, with ${allowanceWords(document)}`, liveLengthAttr("run", device.id)))}
    ${run.lengthFt === null ? note(NO_SCALE) : ""}${over ? overNotes([over]) : ""}`;
  return section("cable-run", "Cable run", rows);
}

type Edit = { action: PlotAction; done: string };

function sheetIdNow(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

/** A typed size, closet or spacing into one action, or why it was refused. */
export function pathwayFieldAction(field: HTMLInputElement): Edit | string | null {
  const pathwayId = field.dataset.pathwayId ?? "";
  const sheetId = sheetIdNow();
  const text = field.value.trim();
  const send = (patch: Extract<PlotAction, { type: "editPathway" }>["patch"], done: string): Edit => ({ action: { type: "editPathway", sheetId, pathwayId, patch }, done });
  switch (field.dataset.ppEdit) {
    case "pathway-to":
      return send({ toLabel: text }, text ? `Home run goes to ${text}` : "Home run closet cleared");
    case "pathway-size":
      return send({ size: text }, text ? `Size set to ${text}` : "Size cleared");
    case "pathway-spacing": {
      const feet = Number(text.replace(/\s*(ft|')\s*$/i, ""));
      if (!Number.isFinite(feet) || feet < 1 || feet > 100) return "Type a spacing from 1 to 100 ft";
      return send({ spacingFt: feet }, `J-hooks every ${feet} ft`);
    }
    default:
      return null;
  }
}

/** The Kind select into one action. */
export function pathwaySelectAction(field: HTMLSelectElement): Edit | null {
  const pathwayId = field.dataset.pathwayId;
  if (field.dataset.pathwayKindSelect === undefined || !pathwayId) return null;
  const kind = field.value as PathwayKind;
  if (!PATHWAY_KINDS.includes(kind)) return null;
  return { action: { type: "editPathway", sheetId: sheetIdNow(), pathwayId, patch: { kind } }, done: `Now ${PATHWAY_WORD[kind]}` };
}

/** Remove, a Device's tag, or a Device's pathway, clicked in the panel. */
export function pathwayClickAction(target: Element): Edit | null {
  const sheetId = sheetIdNow();
  const unlink = target.closest<HTMLElement>("[data-pathway-unlink]");
  if (unlink?.dataset.pathwayId) {
    const deviceIds = (unlink.dataset.pathwayKeep ?? "").split(",").filter(Boolean);
    return { action: { type: "editPathway", sheetId, pathwayId: unlink.dataset.pathwayId, patch: { deviceIds } }, done: "Block removed from the pathway" };
  }
  const pick = target.closest<HTMLElement>("[data-pathway-pick]")?.dataset.pathwayPick;
  if (pick) return { action: { type: "selectItems", sheetId, items: [{ kind: "pathway", id: pick }] }, done: "Pathway picked" };
  return null;
}
