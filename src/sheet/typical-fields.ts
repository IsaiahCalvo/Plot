import type { PlotAction, PlotDocument } from "../document/model.ts";
import type { Device } from "../document/device.ts";
import { cableSpecText, defaultCableFor, defaultTypicalSlot, typicalSlotText, type TypicalSlot } from "../document/device-links.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO } from "../document/typicals.ts";
import { ppKit } from "../shell/selection-panel.ts";
import { verkadaModelHint } from "../document/model-hint.ts";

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

export function deviceLinksSection(document: PlotDocument, device: Device): string {
  const { esc, row, section, selectBox, input, stat, canEdit } = ppKit;
  const who = `data-device-id="${esc(device.id)}"`;
  const defaults = defaultsOf(document, device);
  const typicalOverride = device.typical?.override === true;
  const cableOverride = device.cable?.override === true;
  const selected = !typicalOverride ? "default" : device.typical!.kind === "ref" ? device.typical!.typicalId : device.typical!.kind;
  const picker = canEdit()
    ? selectBox(`data-link-select="typical" ${who}`, typicalOptions(document, selected, `Same as the Block${defaults.typical ? `: ${defaults.typical}` : " (none)"}`), "Typical")
    : stat(typicalSlotText(device.typical, document.typicals) || "Blank");
  const cable = cableSpecText(device.cable, document.cableTypes);
  const reset = (field: "typical" | "cable", from: string): string =>
    `<button type="button" class="pp-btn pp-btn-inline pp-link-reset" data-link-reset="${field}" ${who} title="Take the ${from} again">Use default</button>`;
  const mark = (on: boolean): string => (on ? `<span class="pp-override" title="Set by hand, not the default">Set by hand</span>` : "");
  const typicalRef = device.typical?.kind === "ref" ? typicalSheetOf(document, device.typical.typicalId) : null;
  // A typed Verkada Model on another camera Block: say which Block has its Typical; never switch it (decisions audit 4).
  const modelHint = verkadaModelHint(document, device);
  const rows = `
    ${row("Typical", picker, typicalOverride ? `data-override` : "")}
    ${typicalOverride ? row("", `${mark(true)}${reset("typical", `Block's Typical (${defaults.typical || "blank"})`)}`, "data-override-note") : ""}
    ${canEdit() && document.typicals.length === 0 ? row("", `<span class="pp-hint">No Typicals in this job yet. Add them in the Typicals panel.</span>`, "data-override-note") : ""}
    ${modelHint ? row("", `<span class="pp-hint" data-model-hint>${esc(modelHint)}</span>`, "data-override-note") : ""}
    ${typicalRef ? row("Detail", stat(`${typicalSlotText(device.typical, document.typicals)} on ${typicalRef}`, "The detail Sheet this Typical prints on")) : ""}
    ${row("Cable", input({ edit: "device-cable", value: cable, label: "Cable", placeholder: CABLE_HINT, data: `${who} list="pp-cable-codes" title="${CABLE_HELP}"` }), cableOverride ? `data-override` : "")}
    ${cableOverride ? row("", `${mark(true)}${reset("cable", `Typical's cable (${defaults.cable || "blank"})`)}`, "data-override-note") : ""}
    ${cableDatalistHtml(document)}`;
  return section("links", "Typical and cable", rows);
}

/** A reset button, a Typical picked, or the cable typed, into one action. */
export function linkResetAction(button: HTMLElement): { action: PlotAction; done: string } | null {
  const deviceId = button.dataset.deviceId;
  const field = button.dataset.linkReset;
  if (!deviceId || (field !== "typical" && field !== "cable")) return null;
  return field === "typical"
    ? { action: { type: "setDeviceTypical", deviceIds: [deviceId], value: "default" }, done: "Typical follows the Block again" }
    : { action: { type: "setDeviceCable", deviceIds: [deviceId], value: "default" }, done: "Cable follows the Typical again" };
}

export function linkSelectAction(field: HTMLSelectElement): { action: PlotAction; done: string } | null {
  const deviceId = field.dataset.deviceId;
  if (!deviceId || field.dataset.linkSelect !== "typical") return null;
  const value = field.value;
  const choice: TypicalSlot | "default" = value === "default" ? "default" : value === "tbd" ? { kind: "tbd" } : value === "blank" ? { kind: "blank" } : { kind: "ref", typicalId: value };
  return { action: { type: "setDeviceTypical", deviceIds: [deviceId], value: choice }, done: value === "default" ? "Typical follows the Block" : "Typical set" };
}
