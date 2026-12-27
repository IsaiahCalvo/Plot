import { findCableType } from "../cable-types.ts";
import { withCatalogRoles } from "../circuit/catalog.ts";
import { deviceField, lockPowerAtDoor } from "../device.ts";
import { hasLatchRetraction } from "../panel-layout/budget.ts";
import { isLock24 } from "../panel-layout/build.ts";
import { cableRunsOf } from "../set-schedules/cable.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { drawOf } from "../part-ratings.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import { voltageDrop } from "./lens-power.ts";
import { finding, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";

/**
 * A lock whose pull-in current is high, at the end of a long lock run (Ringwood Ryerson, hub job 96 gap 2: a 24 VDC
 * QEL with a 1.0 A inrush at about 300 ft of composite). Ohm's law on the run's measured length and gauge
 * (out and back, the copper table LENS uses): past a tenth of the lock's voltage, the lock may not pull in, so say so
 * and name the cure the maker gives (a local supply at the door, as Von Duprin's PS914 for a QEL).
 */

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);
/** Below this a lock's draw drops too little on any run EDC pulls to matter. */
const HIGH_MA = 500;

/** The lock's working voltage: 24 when its words or its Specs say only that, else 12 (EDC sets strikes and maglocks to 12 V). */
function lockVolts(part: PartSpec): 12 | 24 {
  if (isLock24(part)) return 24;
  return /\b24\s?V(DC)?\b/i.test(`${part.keyText ?? ""} ${part.productId ?? ""} ${part.label}`) ? 24 : 12;
}

/** The gauge a Cable Type's words give ("18/2", "18 AWG"), else 18, EDC's lock pair. */
function gaugeOf(host: SystemHost, code: string): number {
  const type = findCableType((host as unknown as SetScheduleHost).cableTypes, code) as { readonly name?: string; readonly description?: string } | undefined;
  const words = `${type?.name ?? ""} ${type?.description ?? ""}`;
  const m = /\b(1[0-9]|2[0-4])\s?(?:\/\d|AWG|ga)\b/i.exec(words);
  return m ? Number(m[1]) : 18;
}

export function lockDropChecks(host: SystemHost): SystemFinding[] {
  const out: SystemFinding[] = [];
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  let runs: ReturnType<typeof cableRunsOf>;
  try {
    runs = cableRunsOf(host as unknown as SetScheduleHost);
  } catch {
    return out;
  }
  for (const run of runs) {
    if (run.feet === null || run.byOthers) continue;
    const device = devices.get(run.deviceId);
    const typed = device ? typicalOfDevice(host, device)?.wiring : undefined;
    const cable = typed?.cables.find((one) => one.code === run.code && one.home);
    if (!device || !typed || !cable) continue;
    // A supply at the door powers the lock, so no long lock run is left to drop (Frankford, hub job 140 gap 2): a
    // latch-retraction exit device keeps its own PS914 unless Exit Device Supply says Off, and Lock Power "at door".
    if (lockPowerAtDoor(device)) continue;
    if (hasLatchRetraction(typed) && !/^(off|no|none|main)/i.test(deviceField(device, "exitSupply").trim())) continue;
    const wiring = withCatalogRoles(typed);
    // Only the conductors that power the lock count: a QEL's RX switch pair lands on the exit device too
    // (Frankford gap 1). A terminal's own role says so, else the run's home role for that colour.
    const lock = cable.conductors
      .flatMap((k) => k.to.map((to) => ({ to, homeRole: cable.homeRoles?.[k.color] })))
      .map(({ to, homeRole }) => {
        const part = wiring.parts.find((one) => one.id === to.part);
        const role = part?.terminals.find((t) => t.name === to.terminal)?.role;
        return role ? (/^power/.test(role) ? part : undefined) : homeRole && /^source/.test(homeRole) ? part : undefined;
      })
      .find((part) => part && LOCK_KINDS.has(part.kind) && (drawOf(part, `${lockVolts(part)}`) ?? 0) >= HIGH_MA);
    if (!lock) continue;
    const volts = lockVolts(lock);
    const drawMa = drawOf(lock, `${volts}`)!;
    const gauge = gaugeOf(host, run.code);
    const drop = voltageDrop(drawMa / 1000, run.feet, gauge);
    if (drop <= volts * 0.1) continue;
    const at = Math.round((volts - drop) * 10) / 10;
    out.push(finding("access", "warn", "lockdrop", `${device.name}'s ${run.code} runs ${run.feet} ft of ${gauge} AWG to a ${drawMa} mA ${lock.label.toLowerCase()}: it drops ${Math.round(drop * 10) / 10} V, so the lock sees ${at} V of its ${volts} V. Put a lock power supply at the door${/QEL/i.test(`${lock.productId} ${lock.keyText ?? ""}`) ? " (Von Duprin PS914 with 900-2RS for a QEL)" : ""}, or run a heavier pair.`, [device]));
  }
  return out;
}
