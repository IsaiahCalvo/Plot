import type { PlotAction, PlotDocument } from "../document/model.ts";
import { deviceField, extenderValue, hasExtender, NO_HOME_CLOSET, reachValue, type Device } from "../document/device.ts";
import { deviceMaxRun } from "../document/max-run.ts";
import type { SetScheduleHost } from "../document/set-schedules/table.ts";
import { closetLabelIn, closetPlanOf } from "../document/closets.ts";
import { deviceHome, placedFloorHome, type HomeHost } from "../document/closet-homes.ts";
import { modelReach, type DiagramHost } from "../document/system-page/diagram-model.ts";
import { cableSpecText, defaultCableFor, defaultTypicalSlot, typicalSlotText, type TypicalSlot } from "../document/device-links.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO } from "../document/typicals.ts";
import { holdLate } from "../shell/hold-late.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { verkadaModelHint } from "../document/model-hint.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { currentLibrary } from "./typicals-library-client.ts";
import { allIntercoms, LIBRARY_VALUE, libraryChoices, libraryTypicalFor, typicalKindsOf, typicalLabel } from "./rail-typical.ts";

/**
 * A Device's Typical and Cable in the right panel: a picker for the Typical,
 * a typed cable with the Project's codes offered, and a plain mark when he
 * set either by hand instead of taking the Block's or the Typical's default.
 */

/** The cable box's example: one code, or several split by commas. "(2)E1" and "--" are in its tooltip. */
export const CABLE_HINT = "Like A1, or L, D1";
/** What the cable box takes, in full: the tooltip. */
export const CABLE_HELP = "Type a cable code like A1. Split two or more with commas: L, D1. (2)E1 means two E1 cables. -- means no cable. TBD means not known yet.";

/** The Project's cable codes plus the two words, for the Cable field's picker. */
export function cableDatalistHtml(document: PlotDocument): string {
  const codes = [...document.cableTypes.map((type) => ({ value: type.code, label: `${type.description} · ${type.application}` })), { value: "--", label: "None, no cable" }, { value: "TBD", label: "Not decided yet" }];
  return `<datalist id="pp-cable-codes">${codes.map((code) => `<option value="${ppKit.esc(code.value)}" label="${ppKit.esc(code.label)}"></option>`).join("")}</datalist>`;
}

function defaultsOf(document: PlotDocument, device: Device): { typical: string; cable: string } {
  const block = document.stencil.blocks.find((item) => item.id === device.blockId);
  const slot = defaultTypicalSlot(block?.defaultTypicalId, document.typicals);
  return {
    typical: typicalSlotText(slot, document.typicals),
    cable: cableSpecText(defaultCableFor(device.typical ?? slot, document.typicals), document.cableTypes),
  };
}

export function typicalOptions(document: PlotDocument, selected: string, defaultLabel: string | null): { value: string; label: string; on: boolean }[] {
  const typicals = [...document.typicals].sort(compareTypicals).map((typical) => ({
    value: typical.id,
    label: `${typicalCode(typical)}  ${TYPICAL_KIND_INFO[typical.kind].label}${typical.subtitle ? `, ${typical.subtitle}` : ""}`,
    on: typical.id === selected,
  }));
  return [
    ...(defaultLabel === null ? [] : [{ value: "default", label: defaultLabel, on: selected === "default" }]),
    ...typicals,
    { value: "tbd", label: "TBD, not decided yet", on: selected === "tbd" },
    { value: "blank", label: "Blank, not used here", on: selected === "blank" },
  ];
}

/**
 * The Typical picker: the job's Typicals, then the library's for this kind in
 * their own group (rail-typical.ts). An empty `selected` reads "Mixed".
 */
function typicalSelectHtml(document: PlotDocument, attrs: string, selected: string, defaultLabel: string, devices: readonly Device[]): string {
  const { esc } = ppKit;
  const option = (o: { value: string; label: string; on: boolean }): string => `<option value="${esc(o.value)}" ${o.on ? "selected" : ""}>${esc(o.label)}</option>`;
  // The job's Typicals of the picked Devices' own kind lead; the rest wait in a group at the end. Thirteen doors
  // on a job with cameras, speakers and Wi-Fi were offered N1, N14, V11 and W1 above every door Typical (hard walk, 2026-11-10).
  const kinds = typicalKindsOf(document, devices);
  const kindOf = new Map(document.typicals.map((typical) => [typical.id, typical.kind]));
  const fits = (o: { value: string }): boolean => kinds.size === 0 || !kindOf.has(o.value) || kinds.has(kindOf.get(o.value)!) || o.value === selected;
  const all = typicalOptions(document, selected, defaultLabel);
  const others = all.filter((o) => !fits(o));
  const own = all.filter(fits).map(option).join("");
  const otherKinds = others.length === 0 ? "" : `<optgroup label="Other Typicals in this job">${others.map(option).join("")}</optgroup>`;
  const library = libraryChoices(document, kinds, allIntercoms(document, devices));
  const fromLibrary = library.length === 0 ? "" : `<optgroup label="From the library (adds it to this job)">${library.map((typical) => option({ value: `${LIBRARY_VALUE}${libraryIdOf(typical)}`, label: typicalLabel(typical), on: false })).join("")}</optgroup>`;
  const mixed = selected === "" ? `<option value="" selected disabled>Mixed</option>` : "";
  return `<span class="pp-select"><select ${attrs} aria-label="Typical">${mixed}${own}${fromLibrary}${otherKinds}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
}

function slotKey(device: Device): string {
  return device.typical?.override !== true ? "default" : device.typical.kind === "ref" ? device.typical.typicalId : device.typical.kind;
}

/**
 * Typical and cable for one Device, or for several of one kind at once
 * (bughunt 21 follow-up): a change goes to every picked Device in one undo
 * step, and a value they do not share reads "Mixed".
 */
export function deviceLinksSection(document: PlotDocument, picked: Device | readonly Device[]): string {
  const { esc, row, section, input, stat, canEdit } = ppKit;
  const devices: readonly Device[] = Array.isArray(picked) ? picked : [picked as Device];
  const device = devices[0]!;
  const group = devices.length > 1;
  const who = group ? `data-device-ids="${esc(devices.map((item) => item.id).join(","))}"` : `data-device-id="${esc(device.id)}"`;
  const defaults = defaultsOf(document, device);
  const keys = new Set(devices.map(slotKey));
  const typicalOverride = !group && device.typical?.override === true;
  const cableOverride = !group && device.cable?.override === true;
  const selected = keys.size === 1 ? [...keys][0]! : "";
  const blocks = new Set(devices.map((item) => item.blockId));
  const defaultLabel = blocks.size > 1 ? "Same as each Block" : (defaults.typical ? `${defaults.typical} (Block's)` : "Same as the Block (none)");
  const picker = canEdit()
    ? typicalSelectHtml(document, `data-link-select="typical" ${who}`, selected, defaultLabel, devices)
    : stat(selected === "" ? "Mixed" : typicalSlotText(device.typical, document.typicals) || "Blank");
  const cables = new Set(devices.map((item) => cableSpecText(item.cable, document.cableTypes)));
  const cable = cables.size === 1 ? [...cables][0]! : "";
  const reset = (field: "typical" | "cable", from: string): string =>
    `<button type="button" class="pp-btn pp-btn-inline pp-link-reset" data-link-reset="${field}" ${who} title="Take the ${from} again">Use default</button>`;
  const mark = (on: boolean): string => (on ? `<span class="pp-override" title="Set by hand, not the default">Set by hand</span>` : "");
  const typicalRef = !group && device.typical?.kind === "ref" ? typicalSheetOf(document, device.typical.typicalId) : null;
  // A typed Verkada Model on another camera Block: say which Block has its Typical; never switch it (decisions audit 4).
  const modelHint = group ? null : verkadaModelHint(document, device);
  const rows = `
    ${row("Typical", picker, typicalOverride ? `data-override` : "")}
    ${typicalOverride ? row("", `${mark(true)}${reset("typical", `Block's Typical (${defaults.typical || "blank"})`)}`, "data-override-note") : ""}
    ${canEdit() && document.typicals.length === 0 ? row("", `<span class="pp-hint">No Typicals in this job yet. Pick one here and Plot adds it to the job.</span>`, "data-override-note") : ""}
    ${modelHint ? row("", `<span class="pp-hint" data-model-hint>${esc(modelHint)}</span>`, "data-override-note") : ""}
    ${typicalRef ? row("Detail", stat(`${typicalSlotText(device.typical, document.typicals)} on ${typicalRef}`, "The detail Page this Typical prints on")) : ""}
    ${row("Cable", input({ edit: "device-cable", value: cable, label: "Cable", placeholder: cables.size > 1 ? "Mixed" : CABLE_HINT, data: `${who} list="pp-cable-codes" title="${CABLE_HELP}"` }), cableOverride ? `data-override` : "")}
    ${cableOverride ? row("", `${mark(true)}${reset("cable", `Typical's cable (${defaults.cable || "blank"})`)}`, "data-override-note") : ""}
    ${closetRow(document, devices, who)}
    ${reachRow(document, devices, who)}
    ${extenderRow(document, devices, who)}
    ${cableDatalistHtml(document)}`;
  // A group's count shows once, in the Selection head (UI audit 26).
  return section("links", "Typical and cable", rows);
}

/**
 * The closet the Devices run to: Plot's pick (the floor rule, else the nearest closet), a closet he
 * names, or none. The same choice as the plan's "Send to closet" and a riser group dropped on a
 * closet, so the riser, the schedules and the wall layouts all follow it.
 */
function closetRow(document: PlotDocument, devices: readonly Device[], who: string): string {
  const ids = new Set(devices.map((device) => device.id));
  const key = [document.closets, document.closetFloorRules, who, ppKit.canEdit(), ...devices.flatMap((device) => [device.id, device.homeClosetId])];
  return holdLate("closet row", document, key, (job) => closetRowNow(job, job.devices.filter((device) => ids.has(device.id)), who));
}

function closetRowNow(document: PlotDocument, devices: readonly Device[], who: string): string {
  const { row, selectBox, stat, canEdit } = ppKit;
  const plan = closetPlanOf(document);
  if (plan.closets.length === 0) return "";
  const host = document as unknown as HomeHost;
  const label = (id: string): string => {
    const closet = plan.closets.find((item) => item.id === id);
    return closet ? closetLabelIn(closet, plan.closets) : "";
  };
  const own = new Set(devices.map((device) => (device.homeClosetId && (device.homeClosetId === NO_HOME_CLOSET || plan.closets.some((c) => c.id === device.homeClosetId)) ? device.homeClosetId : "")));
  const set = own.size === 1 ? [...own][0]! : null;
  // What Plot picks with no choice of his: the floor rule or the nearest closet.
  const plots = new Set(devices.map((device) => placedFloorHome(host, plan, device)?.closet.id ?? ""));
  const plotWord = plots.size === 1 ? (label([...plots][0]!) || "none") : "each its own";
  const now = new Set(devices.map((device) => deviceHome(host, device)?.closet.id ?? NO_HOME_CLOSET));
  const shown = now.size === 1 ? [...now][0]! : null;
  if (!canEdit()) return row("Closet", stat(shown === null ? "Mixed" : shown === NO_HOME_CLOSET ? "No closet" : label(shown), "The closet the cable runs to"));
  const options = [
    ...(set === null ? [{ value: "mixed", label: "Mixed", on: true }] : []),
    { value: "", label: `Plot's pick: ${plotWord}`, on: set === "" },
    ...plan.closets.map((closet) => ({ value: closet.id, label: closetLabelIn(closet, plan.closets), on: set === closet.id })),
    { value: NO_HOME_CLOSET, label: "No closet", on: set === NO_HOME_CLOSET },
  ];
  return row("Closet", selectBox(`data-link-select="closet" ${who} title="The closet each cable runs to. Plot's pick follows the floor rule, else the nearest closet. The riser and the schedules follow this."`, options, "The closet the cable runs to"), set ? "data-override" : "");
}

/** "Reaches the network by": Cable or Cell. Blank follows the model; the System Diagram draws a cell Device under a cell cloud, off the LAN bar. */
function reachRow(document: PlotDocument, devices: readonly Device[], who: string): string {
  const { row, selectBox, stat, canEdit } = ppKit;
  // One Device, or several picked at once: a value they do not share reads "Mixed", and a change goes to all of them in one undo step.
  const sets = new Set(devices.map((device) => reachValue(deviceField(device, "reach"))));
  const models = new Set(devices.map((device) => modelReach(document as unknown as DiagramHost, device)));
  const set = sets.size === 1 ? [...sets][0]! : null;
  const fromModel = models.size === 1 ? `By ${[...models][0]!.toLowerCase()} (model's)` : "Each model's own";
  // The row's label is short for the narrow panel; the control's name and tooltip say it whole.
  if (!canEdit()) return row("Network", stat(set === null ? "Mixed" : set ? `By ${set.toLowerCase()}` : fromModel, "Reaches the network by"));
  const options = [
    ...(set === null ? [{ value: "mixed", label: "Mixed", on: true }] : []),
    { value: "", label: fromModel, on: set === "" },
    { value: "Cable", label: "By cable", on: set === "Cable" },
    { value: "Cell", label: "By cell", on: set === "Cell" },
  ];
  return row("Network", selectBox(`data-link-select="reach" ${who} title="Reaches the network by cable (the owner's network) or by cell (an LTE modem straight to the cloud). The System Diagram draws it that way."`, options, "Reaches the network by"), set ? "data-override" : "");
}

/** A PoE extender midway on a long CAT6 run (hub job 111 gap 2). Only on Devices whose cable is Ethernet, or one already set. */
function extenderRow(document: PlotDocument, devices: readonly Device[], who: string): string {
  const { row, selectBox, stat, canEdit } = ppKit;
  const host = document as unknown as SetScheduleHost;
  if (!devices.some((device) => hasExtender(device) || deviceMaxRun(host, device)?.ethernet)) return "";
  const sets = new Set(devices.map((device) => hasExtender(device)));
  const set = sets.size === 1 ? [...sets][0]! : null;
  if (!canEdit()) return row("Extender", stat(set === null ? "Mixed" : set ? "PoE extender midway" : "None", "PoE extender"));
  const options = [
    ...(set === null ? [{ value: "mixed", label: "Mixed", on: true }] : []),
    { value: "", label: "None", on: set === false },
    { value: "Yes", label: "PoE extender midway", on: set === true },
  ];
  return row("Extender", selectBox(`data-link-select="extender" ${who} title="A PoE extender midway lets a CAT6 run go 590 ft, not 295. The BOM buys a TRENDnet TPE-P521ES for each one."`, options, "PoE extender"), set ? "data-override" : "");
}

/** The Devices a field or button acts on: one, or a group's list. */
export function linkDeviceIds(field: HTMLElement): string[] {
  const ids = field.dataset.deviceIds?.split(",").filter(Boolean) ?? [];
  return ids.length > 0 ? ids : field.dataset.deviceId ? [field.dataset.deviceId] : [];
}

/** A reset button, a Typical picked, or the cable typed, into one action. */
export function linkResetAction(button: HTMLElement): { action: PlotAction; done: string } | null {
  const deviceIds = linkDeviceIds(button);
  const field = button.dataset.linkReset;
  if (deviceIds.length === 0 || (field !== "typical" && field !== "cable")) return null;
  return field === "typical"
    ? { action: { type: "setDeviceTypical", deviceIds, value: "default" }, done: "Typical follows the Block again" }
    : { action: { type: "setDeviceCable", deviceIds, value: "default" }, done: "Cable follows the Typical again" };
}

export function linkSelectAction(field: HTMLSelectElement): { action: PlotAction; done: string } | null {
  const deviceIds = linkDeviceIds(field);
  if (field.dataset.linkSelect === "closet") {
    if (deviceIds.length === 0 || field.value === "mixed") return null;
    const closetId = field.value === "" ? null : field.value;
    const who = deviceIds.length === 1 ? "1 Block" : `${deviceIds.length} Blocks`;
    const name = field.selectedOptions[0]?.textContent ?? "that closet";
    return { action: { type: "setHomeCloset", deviceIds, closetId }, done: closetId === null ? `${who} back to Plot's pick` : closetId === NO_HOME_CLOSET ? `${who} run to no closet` : `Sent ${who} to ${name}` };
  }
  if (field.dataset.linkSelect === "reach") {
    if (deviceIds.length === 0 || field.value === "mixed") return null;
    const value = reachValue(field.value);
    const who = deviceIds.length === 1 ? "" : ` on ${deviceIds.length} Blocks`;
    return { action: { type: "setDevicesField", deviceIds, field: "reach", value }, done: value ? `Reaches the network by ${value.toLowerCase()}${who}` : `Network follows the model again${who}` };
  }
  if (field.dataset.linkSelect === "extender") {
    if (deviceIds.length === 0 || field.value === "mixed") return null;
    const value = extenderValue(field.value);
    const who = deviceIds.length === 1 ? "" : ` on ${deviceIds.length} Blocks`;
    return { action: { type: "setDevicesField", deviceIds, field: "extender", value }, done: value ? `PoE extender added${who}` : `PoE extender taken off${who}` };
  }
  if (deviceIds.length === 0 || field.dataset.linkSelect !== "typical" || field.value === "") return null;
  const value = field.value;
  const source = libraryTypicalFor(value);
  if (source) {
    const id = `typical-${crypto.randomUUID()}`;
    return { action: { type: "copyLibraryTypical", typical: source, cableTypes: currentLibrary().cableTypes, id, deviceIds }, done: `${typicalCode(source)} added to this job and set` };
  }
  const choice: TypicalSlot | "default" = value === "default" ? "default" : value === "tbd" ? { kind: "tbd" } : value === "blank" ? { kind: "blank" } : { kind: "ref", typicalId: value };
  return { action: { type: "setDeviceTypical", deviceIds, value: choice }, done: value === "default" ? "Typical follows the Block" : "Typical set" };
}

const TYPICAL_SHEET_ACTIONS = new Set([
  "setDeviceTypical",
  "copyLibraryTypical",
  "copyLibraryTypicals",
  "setTypicalWiring",
  "addTypical",
  "editTypical",
  "editBlock",
]);

/** Sheets auto-added by an action, as drawing numbers and titles. */
export function addedSheetsSince(before: PlotDocument, after: PlotDocument): { readonly sheet: string; readonly title: string }[] {
  const had = new Set(allSheets(before).map((sheet) => sheet.id));
  return allSheets(after)
    .filter((sheet) => !had.has(sheet.id))
    .map((sheet) => ({
      sheet: drawingNumber(sheet.id),
      title: sheet.titleBlock.drawingTitle || sheet.name || "",
    }));
}

/**
 * Append any Sheets Plot auto-added during a Typical action to its toast (#607).
 * Unchanged when no new Sheets were added or for non-Typical actions.
 */
export function toastWithAddedSheets(action: PlotAction, before: PlotDocument, after: PlotDocument, done: string): string {
  if (!TYPICAL_SHEET_ACTIONS.has(action.type)) return done;
  const added = addedSheetsSince(before, after);
  if (added.length === 0) return done;
  const names = added.length === 1 && added[0]!.title
    ? `${added[0]!.sheet} (${added[0]!.title})`
    : added.map((one) => one.sheet).join(", ");
  return `${done} · Added ${names}`;
}
