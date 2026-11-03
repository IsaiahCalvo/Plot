import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { cableSpecText, defaultCableFor, defaultTypicalSlot, typicalSlotText, type TypicalSlot } from "../document/device-links.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO } from "../document/typicals.ts";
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

export function typicalOptions(
  document: PlotDocument,
  selected: string,
  defaultLabel: string | null,
  kinds?: ReadonlySet<string>,
): { value: string; label: string; on: boolean; other?: boolean }[] {
  // With the picked Devices' kinds, their own kind's Typicals come first and the rest are marked
  // other: a camera's list opened on A6 Door and I1 Intrusion (editing walk, Nov 3).
  const fits = (kind: string): boolean => !kinds || kinds.size === 0 || kinds.has(kind);
  const sorted = [...document.typicals].sort(compareTypicals);
  const typicals = [...sorted.filter((t) => fits(t.kind)), ...sorted.filter((t) => !fits(t.kind))].map((typical) => ({
    value: typical.id,
    label: `${typicalCode(typical)}  ${TYPICAL_KIND_INFO[typical.kind].label}${typical.subtitle ? `, ${typical.subtitle}` : ""}`,
    on: typical.id === selected,
    ...(fits(typical.kind) ? {} : { other: true }),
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
  const kinds = typicalKindsOf(document, devices);
  const options = typicalOptions(document, selected, defaultLabel, kinds);
  const others = options.filter((o) => o.other);
  const own = options.filter((o) => !o.other).map(option).join("") + (others.length > 0 ? `<optgroup label="Other kinds">${others.map(option).join("")}</optgroup>` : "");
  const library = libraryChoices(document, kinds, allIntercoms(document, devices));
  const fromLibrary = library.length === 0 ? "" : `<optgroup label="From the EDC library (adds it to this job)">${library.map((typical) => option({ value: `${LIBRARY_VALUE}${libraryIdOf(typical)}`, label: typicalLabel(typical), on: false })).join("")}</optgroup>`;
  const mixed = selected === "" ? `<option value="" selected disabled>Mixed</option>` : "";
  return `<span class="pp-select"><select ${attrs} aria-label="Typical">${mixed}${own}${fromLibrary}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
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
  const defaultLabel = blocks.size > 1 ? "Same as each Block" : `Same as the Block${defaults.typical ? `: ${defaults.typical}` : " (none)"}`;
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
    ${canEdit() && document.typicals.length === 0 ? row("", `<span class="pp-hint">No Typicals in this job yet. Add them in the Typicals panel.</span>`, "data-override-note") : ""}
    ${modelHint ? row("", `<span class="pp-hint" data-model-hint>${esc(modelHint)}</span>`, "data-override-note") : ""}
    ${typicalRef ? row("Detail", stat(`${typicalSlotText(device.typical, document.typicals)} on ${typicalRef}`, "The detail Sheet this Typical prints on")) : ""}
    ${row("Cable", input({ edit: "device-cable", value: cable, label: "Cable", placeholder: cables.size > 1 ? "Mixed" : CABLE_HINT, data: `${who} list="pp-cable-codes" title="${CABLE_HELP}"` }), cableOverride ? `data-override` : "")}
    ${cableOverride ? row("", `${mark(true)}${reset("cable", `Typical's cable (${defaults.cable || "blank"})`)}`, "data-override-note") : ""}
    ${cableDatalistHtml(document)}`;
  // A group's count shows once, in the Selection head (UI audit 26).
  return section("links", "Typical and cable", rows);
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
