import { roundingOf } from "./pathways.ts";
import { parseHeightIn } from "./systems/clock-heights.ts";

/**
 * The job's cable allowances (KAL-856, Isaiah 2026-11-29: "make sure cable runs are possible"). Each one is what the
 * takeoff tools let an estimator set per job: D-Tools Wirepath's Rise and Fall and Extra, Bluebeam's Rise/Drop, STACK's
 * Linear with Drop, BICSI's slack at each end. Missing reads as Plot's way before: 10 ft of slack at the closet end,
 * none at the Device, no drop from the ceiling, 14 ft a floor, nothing extra on the order. So an old job's lengths
 * never move until he sets one.
 */
export type CableAllowances = {
  /** Slack left at the closet end of each run (BICSI: 3 m in the telecom room). Missing: 10 ft. */
  readonly closetSlackFt?: number;
  /** Slack left at the Device end (a 1 ft outlet loop, or a 10 ft service loop some specs ask for). Missing: none. */
  readonly deviceSlackFt?: number;
  /** Ceiling height: each run adds the drop from the ceiling down to the Device's typed Mount Height. Missing: no drop. */
  readonly ceilingFt?: number;
  /** Floor-to-floor height a run or backbone climbs per floor on the riser. Missing: 14 ft. */
  readonly floorToFloorFt?: number;
  /** Extra cable the Bill of Materials orders for waste and makeup, in percent (5 to 10 is usual). Missing: none. */
  readonly wastePct?: number;
};

export type CableAllowanceKey = keyof CableAllowances;

export const DEFAULT_CLOSET_SLACK_FT = 10;
export const DEFAULT_FLOOR_TO_FLOOR_FT = 14;

/** The most each allowance takes: past these it is a typing slip, not a job (no ceiling is 60 ft up, no floor 40 ft). */
export const ALLOWANCE_LIMITS: Readonly<Record<CableAllowanceKey, { readonly min: number; readonly max: number }>> = {
  closetSlackFt: { min: 0, max: 50 },
  deviceSlackFt: { min: 0, max: 50 },
  ceilingFt: { min: 6, max: 60 },
  floorToFloorFt: { min: 6, max: 40 },
  wastePct: { min: 0, max: 50 },
};

/** Each allowance's name in the settings, as the field reads. */
export const ALLOWANCE_LABELS: Readonly<Record<CableAllowanceKey, string>> = {
  closetSlackFt: "Closet slack",
  deviceSlackFt: "Device slack",
  ceilingFt: "Ceiling height",
  floorToFloorFt: "Floor height",
  wastePct: "Extra for waste",
};

export const ALLOWANCE_KEYS: readonly CableAllowanceKey[] = ["closetSlackFt", "deviceSlackFt", "ceilingFt", "floorToFloorFt", "wastePct"];

type Host = object;

function allowancesOf(host: Host): CableAllowances {
  return (host as { readonly cableAllowances?: CableAllowances }).cableAllowances ?? {};
}

export function closetSlackOf(host: Host): number {
  return allowancesOf(host).closetSlackFt ?? DEFAULT_CLOSET_SLACK_FT;
}

export function deviceSlackOf(host: Host): number {
  return allowancesOf(host).deviceSlackFt ?? 0;
}

export function ceilingOf(host: Host): number | null {
  return allowancesOf(host).ceilingFt ?? null;
}

export function floorToFloorOf(host: Host): number {
  return allowancesOf(host).floorToFloorFt ?? DEFAULT_FLOOR_TO_FLOOR_FT;
}

export function wasteOf(host: Host): number {
  return allowancesOf(host).wastePct ?? 0;
}

/** Slack at both ends of a run, in feet. */
export function runSlackOf(host: Host): number {
  return closetSlackOf(host) + deviceSlackOf(host);
}

/**
 * Feet from the ceiling down to a Device: the job's ceiling height less its typed Mount Height ("8'-0\"", "96 in").
 * None with no ceiling set, no height typed, or a Device mounted at or above the ceiling (a pole, a roof camera).
 */
export function ceilingDropFt(host: Host, mountHeight: string): number {
  const ceiling = ceilingOf(host);
  if (ceiling === null) return 0;
  const heightIn = parseHeightIn(mountHeight);
  if (heightIn === null || heightIn <= 0) return 0;
  return Math.max(0, ceiling - heightIn / 12);
}

/**
 * What a run to a closet gains over Plot's old 10 ft of slack, unrounded: the closet slack's change, the Device
 * slack and the drop. Zero on a job that sets none.
 */
export function rawRunAllowanceFt(host: Host, mountHeight: string): number {
  const raw = closetSlackOf(host) - DEFAULT_CLOSET_SLACK_FT + deviceSlackOf(host) + ceilingDropFt(host, mountHeight);
  return Math.abs(raw) < 1e-9 ? 0 : raw;
}

/**
 * What a run to a closet gains over Plot's old 10 ft of slack: the closet slack's change, the Device slack and the drop.
 * Zero on a job that sets none. A run measured off a drawn route rounds the job's way, an estimate to 5 ft steps
 * (a tenth of a foot over stays, as estimateFeet does).
 */
export function runAllowanceFt(host: Host, mountHeight: string, estimate = false): number {
  const raw = rawRunAllowanceFt(host, mountHeight);
  if (raw === 0) return 0;
  if (estimate) return Math.ceil((raw - 0.1 - 1e-9) / 5) * 5 || 0;
  const rounding = roundingOf(host);
  if (rounding === "nearest") return Math.round(raw) || 0;
  return Math.ceil(raw - (rounding === "upTenth" ? 0.1 + 1e-9 : 1e-9)) || 0;
}

/** The feet the Bill of Materials orders for `feet` of cable, with the job's waste, to the whole foot. */
export function withWasteFt(host: Host, feet: number): number {
  const pct = wasteOf(host);
  return pct > 0 ? Math.ceil(feet * (1 + pct / 100) - 1e-9) : feet;
}

/** Words for the panel and the Cable Schedule's settings: "10 ft of slack at the closet, 1 ft at the Device, the drop from a 10 ft ceiling". */
export function allowanceWords(host: Host): string {
  const parts = [`${closetSlackOf(host)} ft of slack at the closet`];
  if (deviceSlackOf(host) > 0) parts.push(`${deviceSlackOf(host)} ft at the Device`);
  const ceiling = ceilingOf(host);
  if (ceiling !== null) parts.push(`the drop from a ${ceiling} ft ceiling`);
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** One allowance as stored: a number in its range, to a tenth. Null for anything else. */
export function checkAllowance(key: CableAllowanceKey, value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const { min, max } = ALLOWANCE_LIMITS[key];
  if (value < min || value > max) return null;
  return Math.round(value * 10) / 10;
}

/** The saved allowances, keeping only good values; nothing when none is set. */
export function parseCableAllowances(raw: unknown): { cableAllowances?: CableAllowances } {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const key of ALLOWANCE_KEYS) {
    const value = checkAllowance(key, (raw as Record<string, unknown>)[key]);
    if (value !== null) out[key] = value;
  }
  return Object.keys(out).length ? { cableAllowances: out as CableAllowances } : {};
}

/**
 * The allowances after setting one (null clears it back to Plot's default). A value equal to the default is
 * cleared too, so the job saves only what he changed. Undefined when nothing is left.
 */
export function withAllowance(now: CableAllowances | undefined, key: CableAllowanceKey, value: number | null): CableAllowances | undefined {
  const next: Record<string, number> = { ...(now ?? {}) };
  const isDefault = (key === "closetSlackFt" && value === DEFAULT_CLOSET_SLACK_FT) || (key === "floorToFloorFt" && value === DEFAULT_FLOOR_TO_FLOOR_FT) || ((key === "deviceSlackFt" || key === "wastePct") && value === 0);
  if (value === null || isDefault) delete next[key];
  else next[key] = value;
  return Object.keys(next).length ? (next as CableAllowances) : undefined;
}
