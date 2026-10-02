import type { Device } from "../device.ts";
import type { CableSpec as WiringCable } from "../typical-gen/types.ts";
import {
  blockOf,
  bubbleCable,
  cableCodesOf,
  cableTag,
  cableTypeOf,
  groupByFloor,
  homeRuns,
  homeTerminalsText,
  homeText,
  locationOf,
  sheetOf,
  typicalOf,
  typicalText,
  type SetScheduleHost,
  type SetTable,
} from "./table.ts";
import { findCableType } from "../cable-types.ts";
import { cableParts, cableTag as linkTag, deviceTypical, endText, runsOfDevice as linkRunsOf, wiringCablesOf, type ResolveHost } from "../links/resolve.ts";

/**
 * The Cable Schedule: one row per cable run, read from the bubble's cables
 * and the Typical's wiring. The bubble says which cables run (a composite L
 * opens into L1 to L4, as its Cable Type lists them); the Typical's wiring
 * adds each cable's printed tag, where it goes home and the terminals it
 * lands on there. A cable the wiring does not know still gets its row.
 *
 * Integration: when the job's links hold the Device's cable runs
 * (model-linking, links/resolve.ts), the rows come from those runs: one per
 * run, a composite opened into its parts, the tag from model-linking's
 * cableTag (a tag he typed wins), and "To" from where the run really lands
 * (SW1 port 12, ACP-2) once it is landed, else the Typical's home.
 */

export type CableRun = {
  readonly deviceId: string;
  readonly device: string;
  readonly floor: number;
  readonly code: string;
  /** The composite it came from on the bubble ("L"), when it did. */
  readonly composite: string;
  readonly tag: string;
  readonly to: string;
  readonly terminations: string;
  readonly typical: string;
  readonly fromWiring: boolean;
};

/** The codes a composite Cable Type stands for ("L1, L2, L3, L4"), or null when it is a plain cable. */
export function compositeParts(host: SetScheduleHost, code: string): string[] | null {
  const type = cableTypeOf(host, code);
  const parts = type?.description.split(/\s*,\s*/).filter(Boolean) ?? [];
  if (parts.length < 2 || !parts.every((part) => /^[A-Z]{1,2}\d{1,2}$/.test(part) && cableTypeOf(host, part))) return null;
  return parts;
}

/** The bubble's cables with composites opened, each with the composite it came from. */
export function bubbleCodes(host: SetScheduleHost, device: Device): { code: string; composite: string }[] {
  const spec = bubbleCable(host, device);
  if (spec.kind === "tbd") return [{ code: "TBD", composite: "" }];
  return cableCodesOf(host, spec).flatMap((code) => {
    const parts = compositeParts(host, code);
    return parts ? parts.map((part) => ({ code: part, composite: code })) : [{ code, composite: "" }];
  });
}

/** The label rule's tail on the wiring's own label head, as the detail prints it (typical-gen-input.ts). */
function labelOf(cable: WiringCable, rule: string): string {
  const label = cable.label ?? "";
  const tail = /^[^-]+-(.+)$/.exec(rule.trim())?.[1];
  if (!label || !tail) return label;
  return `${label.split("-")[0]}-${tail}`;
}

/** The rows from model-linking's runs, or null when the links hold none for this Device. */
function linkedRows(host: SetScheduleHost, device: Device, base: Omit<CableRun, "code" | "composite" | "tag" | "to" | "terminations" | "fromWiring">, rule: string): CableRun[] | null {
  const runs = linkRunsOf(host, device.id);
  if (runs.length === 0) return null;
  const resolve = host as unknown as ResolveHost;
  const typical = deviceTypical(resolve, device);
  return runs.flatMap((run) => {
    const type = run.cableTypeId ? findCableType(host.cableTypes, run.cableTypeId) : undefined;
    if (!type) return [];
    const parts = cableParts(type, host.cableTypes);
    const wiring = wiringCablesOf(resolve, run, typical) ?? [];
    const landed = run.b.kind !== "open";
    const whole = linkTag(resolve, run);
    return parts.map((code): CableRun => {
      const cable = wiring.find((item) => item.code.toUpperCase() === code.toUpperCase());
      const partTag = parts.length > 1 && !run.label && cable && labelOf(cable, rule) ? cableTag(labelOf(cable, rule), device) : whole;
      return {
        ...base,
        code,
        composite: parts.length > 1 ? type.code : "",
        tag: partTag,
        to: landed ? endText(host, run.b) : homeText(cable?.home),
        terminations: cable ? homeTerminalsText(cable) : "",
        fromWiring: !!cable,
      };
    });
  });
}

function runsOfDevice(host: SetScheduleHost, device: Device): CableRun[] {
  if (blockOf(host, device)?.categoryId === "furniture") return [];
  const linked = linkedRows(host, device, { deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: typicalText(host, device) }, typicalOf(host, device)?.cableLabelRule ?? "");
  if (linked) return linked;
  const typical = typicalOf(host, device);
  const wiring = homeRuns(typical);
  const rule = typical?.cableLabelRule ?? "";
  const code = typicalText(host, device);
  const base = { deviceId: device.id, device: device.name, floor: device.buildingFloor, typical: code };
  const fromCable = (cable: WiringCable, composite: string): CableRun => ({
    ...base,
    code: cable.code,
    composite,
    tag: labelOf(cable, rule) ? cableTag(labelOf(cable, rule), device) : "",
    to: homeText(cable.home),
    terminations: homeTerminalsText(cable),
    fromWiring: true,
  });
  const left = [...wiring];
  const runs: CableRun[] = [];
  for (const item of bubbleCodes(host, device)) {
    const at = left.findIndex((cable) => cable.code.toUpperCase() === item.code.toUpperCase());
    if (at >= 0) {
      runs.push(fromCable(left[at]!, item.composite));
      left.splice(at, 1);
      continue;
    }
    // An extra run of a cable the wiring knows goes where that cable goes. A
    // second run under one tag gets -2, -3 after it, so every cable keeps its own label.
    const like = wiring.find((cable) => cable.code.toUpperCase() === item.code.toUpperCase());
    const plain = like ? fromCable(like, item.composite).tag : item.code !== "TBD" && rule ? cableTag(rule, device) : "";
    let tag = plain;
    for (let n = 2; tag && runs.some((run) => run.tag === tag); n += 1) tag = `${plain}-${n}`;
    runs.push(like ? { ...fromCable(like, item.composite), tag } : { ...base, code: item.code, composite: item.composite, tag, to: "", terminations: "", fromWiring: false });
  }
  // A bubble he set by hand says what runs; one that follows the Typical takes all its wiring.
  if (!device.cable?.override && device.cable?.kind !== "none") runs.push(...left.map((cable) => fromCable(cable, "")));
  return runs;
}

export function cableRunsOf(host: SetScheduleHost): CableRun[] {
  return host.devices.flatMap((device) => runsOfDevice(host, device));
}

const COLUMNS = [
  { key: "tag", header: "Cable Tag", weight: 1.5 },
  { key: "code", header: "Cable", weight: 0.7 },
  { key: "type", header: "Cable Type", weight: 2.4 },
  { key: "from", header: "From", weight: 1 },
  { key: "location", header: "Location", weight: 1.4 },
  { key: "to", header: "To", weight: 2 },
  { key: "terminations", header: "Terminations", weight: 2.2 },
  { key: "typical", header: "Typical", weight: 0.8 },
  { key: "sheet", header: "Sheet", weight: 0.7 },
] as const;

export function cableTypeText(host: SetScheduleHost, code: string): string {
  const type = cableTypeOf(host, code);
  return type ? `${type.application}, ${type.description}` : code === "TBD" ? "Not chosen yet" : "Not in this job's Cable Types";
}

export function cableSchedule(host: SetScheduleHost): SetTable {
  const byDevice = new Map<string, CableRun[]>();
  for (const run of cableRunsOf(host)) byDevice.set(run.deviceId, [...(byDevice.get(run.deviceId) ?? []), run]);
  const devices = host.devices.filter((device) => byDevice.has(device.id));
  const groups = groupByFloor(devices, (device) =>
    (byDevice.get(device.id) ?? []).map((run) => ({
      deviceIds: [device.id],
      cells: [run.tag, run.composite ? `${run.code} (${run.composite})` : run.code, cableTypeText(host, run.code), device.name, locationOf(device), run.to, run.terminations, run.typical, sheetOf(device)],
    })),
  );
  return { title: "Cable Schedule", columns: COLUMNS, groups };
}
