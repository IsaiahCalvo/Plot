import type { CableType } from "../cable-types.ts";
import { cableTypeByCode, findCableType } from "../cable-types.ts";
import { findBlock, findSeries, type Device, type Stencil } from "../device.ts";
import type { CableRun } from "../links/types.ts";
import { deviceRuns, roundingOf } from "../pathways.ts";
import type { Sheet } from "../sheet.ts";
import type { Typical } from "../typicals.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import type { SystemName } from "./products.ts";

/**
 * What the system checks, schedules and risers read from a job: its Devices,
 * Blocks, Typicals and cables, and the Sheets whose Pathways measure runs.
 */
export type SystemHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
  readonly cableRuns?: readonly CableRun[];
  readonly overrides?: Readonly<Record<string, { readonly value: unknown }>>;
};

/** fail: the set is wrong; warn: check it; info: a fact the sheet should say. */
export type FindingLevel = "fail" | "warn" | "info";

/** The system a finding is filed under: a school system, or "poe" for a switch's PoE budget that feeds several. */
export type FindingSystem = SystemName | "poe";

export type SystemFinding = {
  readonly system: FindingSystem;
  readonly level: FindingLevel;
  /** Stable key: the rule and the Devices it names. */
  readonly key: string;
  /** One plain sentence, answer first (docs/ui/writing-rules.md). */
  readonly text: string;
  readonly deviceIds: readonly string[];
  /**
   * The set asks someone else for the answer on purpose (the owner's IT's PoE budget, on the Pending RFI Log), so Issue
   * lists it and job check passes it, as a TBD cable (agent/issue-warnings.ts).
   */
  readonly owed?: true;
  /** How to fix it, after the finding's own words: the numbers and the steps (gateway-drop-check.ts). */
  readonly hint?: string;
};

export function finding(system: FindingSystem, level: FindingLevel, rule: string, text: string, devices: readonly Device[] = []): SystemFinding {
  return { system, level, key: `${system}:${rule}:${devices.map((d) => d.id).join(",")}`, text, deviceIds: devices.map((d) => d.id) };
}

/** The tag text a Device's Series starts with: "ST-E", "LDB", "CW". */
export function seriesPrefix(host: Pick<SystemHost, "stencil">, device: Device): string {
  const series = findSeries(host.stencil, device.seriesId);
  return series?.pieces.find((piece) => piece.kind === "text")?.value ?? series?.name ?? "";
}

export function blockIdOf(device: Device): string {
  return device.blockId;
}

export function blockNameOf(host: Pick<SystemHost, "stencil">, device: Device): string {
  return findBlock(host.stencil, device.blockId)?.name ?? "";
}

/** The Typical a Device uses, if it names one. */
export function typicalOfDevice(host: Pick<SystemHost, "typicals" | "stencil">, device: Device): Typical | undefined {
  return deviceTypical(host, device) ?? undefined;
}

/** "X5" for a Device on LENS Type X5; blank when it names none. The library code, so a renumbered job's X2 copied from X5 still reads X5. */
export function typicalCodeOf(host: Pick<SystemHost, "typicals" | "stencil">, device: Device): string {
  const t = typicalOfDevice(host, device);
  return t ? libraryCodeOf(t) : "";
}

/**
 * Each Device's cable length in feet: a length set on its cable run wins,
 * else its drawn Pathway's. Devices with neither are left out.
 */
export function runLengths(host: SystemHost): Map<string, number> {
  const out = new Map<string, number>();
  const sheets = (host.sections ?? []).flatMap((s) => s.sheets);
  if (sheets.length) {
    for (const [id, run] of deviceRuns(sheets, host.devices, roundingOf(host))) if (run.lengthFt !== null) out.set(id, run.lengthFt);
  }
  for (const run of host.cableRuns ?? []) {
    if (run.a.kind === "device" && run.lengthFt !== undefined) out.set(run.a.deviceId, run.lengthFt);
  }
  return out;
}

/** The cable codes on a Device: its own, else its Typical's default list. */
export function cableCodesOf(host: SystemHost, device: Device): string[] {
  const own = device.cable;
  const spec = own ?? typicalOfDevice(host, device)?.defaultCable ?? null;
  if (!spec || spec.kind !== "list") return [];
  return spec.items.map((item) => findCableType(host.cableTypes, item.cableTypeId)?.code ?? "").filter(Boolean);
}

/** The gauge a code names ("18AWG – 2C" is 18), or null. */
export function gaugeOf(host: Pick<SystemHost, "cableTypes">, code: string): number | null {
  const hit = cableTypeByCode(host.cableTypes, code);
  const m = hit ? /(\d+)\s*AWG/.exec(hit.description) : null;
  return m ? Number(m[1]) : null;
}

/** Tags in words: "ST-E-1-01, ST-E-1-02 and 3 more". */
export function tagList(devices: readonly Device[], shown = 4): string {
  const names = devices.map((d) => d.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (names.length <= shown) return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");
  return `${names.slice(0, shown).join(", ")} and ${names.length - shown} more`;
}

/** Amps, volts and watts the way the sheet says them: 3.2 A, not 3.2000001 A. */
export const fmt = (value: number, digits = 1): string => String(Math.round(value * 10 ** digits) / 10 ** digits);
