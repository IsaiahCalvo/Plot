import { pendingLibraryTypical } from "../block-defaults.ts";
import type { CableType } from "../cable-types.ts";
import { NO_HOME_CLOSET, type Device, type Stencil } from "../device.ts";
import type { CableSpec } from "../device-links.ts";
import type { Layer } from "../layers.ts";
import { typicalWiring } from "../typical-gen-input.ts";
import { typicalCode, type Typical } from "../typicals.ts";
import { closetsOf, equipmentOf, floorRulesOf, runsOf, type LinkLists, type RunEnd } from "./types.ts";

/**
 * The model checker's first half: every id that points at nothing. Words
 * follow docs/ui/writing-rules.md: a label, a colon, one plain sentence.
 */

/** The code a Typical's wiring gives a patch cord. */
export const PATCH_CORD_CODE = "PC";

export type FindingLabel =
  | "Missing"
  | "Not landed"
  | "No terminal"
  | "Port taken"
  | "No such port"
  | "Wrong closet"
  | "Wrong Typical"
  | "Cable differs"
  | "Tag";

export type ModelFinding = {
  /** Stable across runs, for Show and for keeping a finding open. */
  readonly key: string;
  readonly label: FindingLabel;
  /** "Missing: C-1-01 points at a Typical that is not in this job." */
  readonly text: string;
  /** A note is worth knowing; a problem is wrong. */
  readonly level: "problem" | "note";
  readonly deviceId?: string;
  readonly typicalId?: string;
  readonly equipmentId?: string;
  readonly runId?: string;
};

export type CheckHost = LinkLists & {
  readonly devices: readonly Device[];
  readonly cableTypes: readonly CableType[];
  readonly typicals: readonly Typical[];
  readonly stencil: Stencil;
  readonly layers: readonly Layer[];
  /** Every Sheet id in the job. */
  readonly sheetIds: ReadonlySet<string>;
  /** Door hardware the panel layout lands on a board port (Section H): its cables are landed, not open. */
  readonly panelLanded?: ReadonlySet<string>;
  /** The Sheets, so a tag is checked inside its Building (tag-buildings.ts). */
  readonly sections?: readonly { readonly sheets: readonly { readonly id: string; readonly building?: string }[] }[];
};

export function finding(label: FindingLabel, key: string, sentence: string, extra: Partial<ModelFinding> = {}): ModelFinding {
  return { key: `${label}:${key}`, label, text: `${label}: ${sentence}`, level: "problem", ...extra };
}

function missingCodes(spec: CableSpec | null | undefined, types: ReadonlySet<string>): boolean {
  return spec?.kind === "list" && spec.items.some((item) => !types.has(item.cableTypeId));
}

export function checkRefs(host: CheckHost, runName: (runId: string) => string): ModelFinding[] {
  const out: ModelFinding[] = [];
  const typeIds = new Set(host.cableTypes.map((type) => type.id));
  const codes = new Set(host.cableTypes.map((type) => type.code));
  const typicalIds = new Set(host.typicals.map((typical) => typical.id));
  const closetIds = new Set(closetsOf(host).map((closet) => closet.id));
  const equipmentIds = new Set(equipmentOf(host).map((item) => item.id));
  const deviceIds = new Set(host.devices.map((device) => device.id));
  const blocks = new Set(host.stencil.blocks.map((block) => block.id));
  const series = new Set(host.stencil.series.map((item) => item.id));
  const layers = new Set(host.layers.map((layer) => layer.id));
  for (const d of host.devices) {
    const at = { deviceId: d.id };
    const tag = d.name;
    if (!blocks.has(d.blockId)) out.push(finding("Missing", `block:${d.id}`, `${tag}'s symbol is not in the Template.`, at));
    if (!series.has(d.seriesId)) out.push(finding("Missing", `series:${d.id}`, `${tag}'s numbering Series is gone.`, at));
    if (!layers.has(d.layerId)) out.push(finding("Missing", `layer:${d.id}`, `${tag} sits on a Layer that is gone.`, at));
    if (d.placement.kind === "placed" && !host.sheetIds.has(d.placement.sheetId)) out.push(finding("Missing", `sheet:${d.id}`, `${tag} sits on a Page that is gone.`, at));
    if (d.typical?.kind === "ref" && !typicalIds.has(d.typical.typicalId)) out.push(finding("Missing", `typical:${d.id}`, `${tag} points at a Typical that is not in this job.`, at));
    if (missingCodes(d.cable, typeIds)) out.push(finding("Missing", `cable:${d.id}`, `${tag}'s cable list has a code that is not in Cable Types.`, at));
    if (d.homeClosetId && d.homeClosetId !== NO_HOME_CLOSET && !closetIds.has(d.homeClosetId)) out.push(finding("Missing", `closet:${d.id}`, `${tag} is sent to a closet that is gone.`, at));
  }
  for (const t of host.typicals) {
    const at = { typicalId: t.id };
    const name = `Typical ${typicalCode(t)}`;
    if (missingCodes(t.defaultCable, typeIds)) out.push(finding("Missing", `tcable:${t.id}`, `${name}'s cable list has a code that is not in Cable Types.`, at));
    // PC is a patch cord: it plugs in at the Device and is never a pulled cable on the legend.
    // GND is a surge protector's ground wire (#10 AWG to the ground bar), not a cable type either (first-use ruling 2026-10-03).
    // PWR is line power by others (120 VAC at a pole, Q10's cellular gateway): EDC pulls no cable for it.
    const unknown = [...new Set((typicalWiring(t)?.cables ?? []).map((cable) => cable.code).filter((code) => code && code !== PATCH_CORD_CODE && code !== "GND" && code !== "PWR" && !codes.has(code)))];
    if (unknown.length > 0) out.push(finding("Missing", `twiring:${t.id}`, `${name}'s wiring uses ${unknown.join(", ")}, which ${unknown.length === 1 ? "is" : "are"} not in Cable Types.`, at));
  }
  for (const block of host.stencil.blocks) {
    // A library default waiting for its first Device (block-defaults.ts) is not missing.
    if (block.defaultTypicalId && !typicalIds.has(block.defaultTypicalId) && !pendingLibraryTypical(block.defaultTypicalId, host.typicals)) out.push(finding("Missing", `bdefault:${block.id}`, `the ${block.name} symbol's default Typical is not in this job.`));
  }
  for (const run of runsOf(host)) {
    const name = runName(run.id);
    const at = { runId: run.id, ...(run.a.kind === "device" ? { deviceId: run.a.deviceId } : {}) };
    if (run.cableTypeId !== null && !typeIds.has(run.cableTypeId)) out.push(finding("Missing", `rcode:${run.id}`, `${name} has a code that is not in Cable Types.`, at));
    const gone = (end: RunEnd): boolean =>
      (end.kind === "device" && !deviceIds.has(end.deviceId)) || ((end.kind === "port" || end.kind === "equipment") && !equipmentIds.has(end.equipmentId));
    if (gone(run.a) || gone(run.b)) out.push(finding("Missing", `rend:${run.id}`, `${name} lands on something that is gone.`, at));
    if (run.pathway?.legs.some((leg) => !host.sheetIds.has(leg.sheetId))) out.push(finding("Missing", `rpath:${run.id}`, `${name}'s pathway is drawn on a Page that is gone.`, at));
  }
  for (const item of equipmentOf(host)) {
    const at = { equipmentId: item.id };
    const name = item.name || "Unnamed equipment";
    if (item.closetId && !closetIds.has(item.closetId)) out.push(finding("Missing", `eqcloset:${item.id}`, `${name} sits in a closet that is gone.`, at));
    if (item.deviceId && !deviceIds.has(item.deviceId)) out.push(finding("Missing", `eqdevice:${item.id}`, `${name} is tied to a Block that is gone.`, at));
  }
  for (const rule of floorRulesOf(host)) {
    if (!closetIds.has(rule.closetId)) out.push(finding("Missing", `rule:${rule.buildingFloor}`, `floor ${rule.buildingFloor} is sent to a closet that is gone.`));
  }
  return out;
}
