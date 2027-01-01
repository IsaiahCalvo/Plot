import type { SystemFinding, SystemHost } from "./host.ts";
import { alarmChecks } from "./intrusion-points.ts";
import { alarmPowerChecks } from "./intrusion-power.ts";
import { lensChecks } from "./lens-check.ts";
import { pagingChecks } from "./paging-check.ts";
import { poeChecks } from "./poe-check.ts";
import { clockChecks } from "./clock-check.ts";
import { alarmGuardChecks } from "./alarm-guard-check.ts";
import { lockDropChecks } from "./lock-drop-check.ts";
import { gatewayDropChecks } from "./gateway-drop-check.ts";

/**
 * Every school-system check on a job (LENS lockdown, paging, clocks): what
 * Issue lists beside the set's own warnings and what `plot check` prints.
 * Never a stop: Issue warns, he decides.
 */
export function systemChecks(host: SystemHost): SystemFinding[] {
  return [...lensChecks(host), ...pagingChecks(host), ...clockChecks(host), ...poeChecks(host), ...alarmChecks(host), ...alarmGuardChecks(host), ...alarmPowerChecks(host), ...lockDropChecks(host), ...gatewayDropChecks(host)];
}

export const SYSTEM_WORDS = { lens: "LENS", paging: "Paging", clock: "Clocks", alarm: "Intrusion alarm", access: "Access control", poe: "PoE" } as const;

/** One line for the Issue dialog: "LENS: Add a LENS expansion …". */
export function systemFindingText(f: Pick<SystemFinding, "system" | "level" | "text" | "hint">): string {
  return `${SYSTEM_WORDS[f.system]}${f.level === "fail" ? " (must fix)" : f.level === "info" ? " (note)" : ""}: ${f.text}${f.hint ? ` ${f.hint}` : ""}`;
}

export type { SystemFinding, SystemHost } from "./host.ts";
