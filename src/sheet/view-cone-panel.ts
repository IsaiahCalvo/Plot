import type { Device } from "../document/device.ts";
import { isLayerHidden, LAYER_VIEW_CONES } from "../document/layers.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { allSheets } from "../document/sheet.ts";
import { lensRange, lensZooms } from "../document/typical-gen/camera-lens.ts";
import { DEFAULT_HEADING_DEG, DORI_PURPOSES, headHeadingsDeg, isViewPurpose, purposeOf, viewAngleDeg } from "../document/view-cone.ts";
import { floorReachM } from "../document/view-cone-geometry.ts";
import { aimOptics, deviceViewCone, sheetPlanScale } from "../document/view-cone-resolve.ts";
import { ppKit } from "../shell/selection-panel.ts";

/**
 * The right panel's View section for a camera Device (docs/spec/v2/view-cones.md):
 * Heading, View angle (typed on a varifocal lens) and Purpose, and how far it reaches. Plain
 * words when something is missing: no Typical, no lens figures, no scale.
 */

const FT_PER_M = 3.28084;

function note(text: string): string {
  return `<p class="pp-note">${ppKit.esc(text)}</p>`;
}

function isCameraBlock(document: PlotDocument, device: Device): boolean {
  return document.stencil.blocks.find((block) => block.id === device.blockId)?.categoryId === "cameras";
}

export function viewConeSection(document: PlotDocument, device: Device): string {
  const { esc, row, section, selectBox, input, stat, canEdit, num } = ppKit;
  const optics = aimOptics(document, device);
  if (optics.kind === "none") {
    return isCameraBlock(document, device) ? section("view", "View", note("Give this camera a Typical to see its view.")) : "";
  }
  if (optics.kind === "noLens") {
    return section("view", "View", `${row("Camera", stat(optics.product))}${note("Plot has no lens figures for this camera yet.")}`);
  }
  const who = `data-device-id="${esc(device.id)}"`;
  const lens = optics.lens;
  const angle = viewAngleDeg(lens, device.view);
  const purpose = purposeOf(device.view?.purpose);
  const { wide, tele } = lensRange(lens);
  const zoomRow = lensZooms(lens)
    ? row("View angle", input({ edit: "cone-zoom", value: num(angle), label: "View angle", unit: "°", numeric: true, placeholder: `${num(tele)} to ${num(wide)}`, data: `${who} data-cone-wide="${wide}" data-cone-tele="${tele}" title="${num(tele)}° to ${num(wide)}°"` }))
    : row("View angle", stat(lens.layout === "fisheye" ? "360° fisheye" : `${num(angle)}°`));
  const options = DORI_PURPOSES.map((item) => ({ value: item.id, label: `${item.label} (${item.pxPerM} px/m)`, on: item.id === purpose.id }));
  const purposeValue = canEdit() ? selectBox(`data-cone-purpose ${who}`, options, "Purpose") : stat(purpose.label);
  const lensReach = floorReachM(lens, angle, purpose.pxPerM, optics.heightM);
  const typed = device.view?.reachFt;
  const reach = typed !== undefined ? Math.min(lensReach, typed / FT_PER_M) : lensReach;
  const sheet = device.placement.kind === "placed" ? allSheets(document).find((item) => item.id === (device.placement as { sheetId: string }).sheetId) : undefined;
  const scaled = sheet ? sheetPlanScale(sheet) !== null : false;
  const coneOff = sheet ? isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES) : false;
  const reachText = reach > 0 ? `${Math.round(reach * FT_PER_M)} ft` : "Out of reach from this height";
  const height = optics.heightM ? `, mounted at ${Math.round(optics.heightM * FT_PER_M * 10) / 10} ft` : "";
  const showCones = sheet && scaled && coneOff;
  // All four DORI distances (IEC 62676-4), the figures the plan's DORI bands are drawn from.
  const dori = DORI_PURPOSES.map((item) => {
    const m = floorReachM(lens, angle, item.pxPerM, optics.heightM);
    return `${item.label} ${m > 0 ? `${Math.round(m * FT_PER_M)} ft` : "out of reach"}`;
  }).join(", ");
  const reachValue = stat(reachText, `Where the picture still holds ${purpose.pxPerM} px per meter${height}. ${dori}.`);
  // A reach in feet leaves room for the button on its own row: 34 px back, so a pole camera's Typical stays out of More at 1366 x 768 (bughunt 21 follow-up).
  const inline = showCones && reach > 0;
  // A plan with no Walls draws the cone short so it does not bury the drawing: say so, and how to draw it whole.
  const drawn = sheet && !coneOff ? deviceViewCone(document, sheet, device)?.drawnM : undefined;
  const hints = [
    drawn !== undefined ? note(coneShortNote(Math.round(drawn * FT_PER_M), Math.round(reach * FT_PER_M))) : "",
    sheet && !scaled ? note("Set the plan's scale to see this camera's view.") : "",
    showCones && !inline ? `<div class="pp-actions"><button type="button" class="pp-btn" data-cone-show="${esc(sheet.id)}">Show view cones</button></div>` : "",
  ].join("");
  const reachRow = inline
    ? `<div class="pp-inline-actions">${reachValue}<button type="button" class="pp-btn pp-btn-inline" data-cone-show="${esc(sheet.id)}" title="Show the view cones on this plan">Show cones</button></div>`
    : reachValue;
  // A multisensor's heads, each on its own aim (YMCA Camp Mason 6), typed in order like the survey marks them.
  const heads = lens.layout === "heads" ? headHeadingsDeg(lens, device.view) : [];
  const headsRow = heads.length > 1
    ? row("Heads", input({ edit: "cone-heads", kind: "degrees-list", value: heads.map((d) => num(Math.round(d * 10) / 10)).join(", "), label: "Each head's heading", unit: "°", data: `${who} data-cone-heads="${heads.length}" title="Each head's heading in order, 0 up, 90 right. Empty spreads them evenly round the Heading."` }))
    : "";
  const rows = `
    ${row("Camera", stat(optics.product))}
    ${row("Heading", input({ edit: "cone-heading", value: num(device.view?.headingDeg ?? device.rotationDeg ?? DEFAULT_HEADING_DEG), label: "Heading", unit: "°", numeric: true, data: `${who} title="0 points up the page, 90 right"` }))}
    ${headsRow}
    ${zoomRow}
    ${row("Purpose", purposeValue)}
    ${row("Reach", reachRow)}
    ${row("Stop at", input({ edit: "cone-reach", value: typed !== undefined ? num(typed) : "", label: "Stop the cone at", unit: "ft", numeric: true, placeholder: lensReach > 0 ? `${Math.round(lensReach * FT_PER_M)}` : "", data: `${who} title="Stop the cone short of the lens's reach, in feet. Empty: the lens's reach. Drawn Walls stop it too."` }))}
    ${hints}`;
  return section("view", "View", rows);
}

/** A typed Heading or View angle into one action, or why it was refused. */
export function viewConeFieldAction(field: HTMLInputElement): { action: PlotAction; done: string } | string | null {
  const deviceId = field.dataset.deviceId ?? "";
  const value = Number(field.value.replace(/°\s*$/, "").trim());
  if (field.dataset.ppEdit === "cone-heading") {
    if (!Number.isFinite(value)) return "Type a heading in degrees";
    return { action: { type: "setDeviceView", deviceId, view: { headingDeg: value } }, done: "Camera turned" };
  }
  if (field.dataset.ppEdit === "cone-heads") {
    const count = Number(field.dataset.coneHeads);
    if (field.value.replace(/°\s*$/, "").trim() === "") return { action: { type: "setDeviceView", deviceId, view: { headsDeg: null } }, done: "Heads spread evenly" };
    const list = field.value.split(",").map((part) => Number(part.replace(/°\s*$/, "").trim()));
    if (list.length !== count || !list.every(Number.isFinite)) return `Type ${count} headings, one per head, like ${Array.from({ length: count }, (_, k) => (360 * k) / count).join(", ")}`;
    return { action: { type: "setDeviceView", deviceId, view: { headsDeg: list } }, done: "Heads aimed" };
  }
  if (field.dataset.ppEdit === "cone-reach") {
    if (field.value.replace(/ft\s*$/i, "").trim() === "") return { action: { type: "setDeviceView", deviceId, view: { reachFt: null } }, done: "Cone reaches as far as the lens" };
    const feet = Number(field.value.replace(/(ft|')\s*$/i, "").trim());
    if (!Number.isFinite(feet) || feet <= 0) return "Type a reach in feet, or leave it empty for the lens's reach";
    return { action: { type: "setDeviceView", deviceId, view: { reachFt: feet } }, done: `Cone stops at ${feet} ft` };
  }
  if (field.dataset.ppEdit === "cone-zoom") {
    const wide = Number(field.dataset.coneWide);
    const tele = Number(field.dataset.coneTele);
    if (!Number.isFinite(value) || value < tele - 1e-6 || value > wide + 1e-6) return `Type ${tele}° to ${wide}°`;
    return { action: { type: "setDeviceView", deviceId, view: { zoomDeg: Math.abs(value - wide) < 1e-6 ? null : value } }, done: "View angle set" };
  }
  return null;
}

/** The Purpose select into one action. */
export function viewConeSelectAction(field: HTMLSelectElement): { action: PlotAction; done: string } | null {
  if (field.dataset.conePurpose === undefined || !field.dataset.deviceId || !isViewPurpose(field.value)) return null;
  return { action: { type: "setDeviceView", deviceId: field.dataset.deviceId, view: { purpose: field.value } }, done: `Purpose: ${purposeOf(field.value).label}` };
}

/** The "Show view cones" button turns the Layer on for that Sheet. */
export function viewConeClickAction(button: HTMLElement): { action: PlotAction; done: string } | null {
  const sheetId = button.dataset.coneShow;
  return sheetId ? { action: { type: "setSheetLayerHidden", sheetId, layerId: LAYER_VIEW_CONES, hidden: false }, done: "View cones on" } : null;
}

/** The cone drawn short on a plan with no Walls, in words a new user can act on (KAL-614: "type Stop at" read as nonsense). */
export function coneShortNote(drawnFt: number, reachFt: number): string {
  return `The plan shows the first ${drawnFt} ft of this view so the drawing stays clear. To show all ${reachFt} ft, trace the walls, or type ${reachFt} in Stop at.`;
}
