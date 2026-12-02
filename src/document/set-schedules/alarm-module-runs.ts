import type { Device } from "../device.ts";
import { closetsOf } from "../links/types.ts";
import { deviceTypical } from "../links/resolve.ts";
import { typicalCode } from "../typicals.ts";
import { intrusionPlan } from "../systems/intrusion-points.ts";
import { backboneFeet, closetPointOn, estimateFeet } from "./route-estimate.ts";
import type { Closet } from "../links/types.ts";
import type { SetScheduleHost } from "./table.ts";
import { closetText, homeClosetOf, panelClosetOf, runRoute } from "./where.ts";

/**
 * The bus run of each alarm module Plot adds as a Bosch or DSC panel's points fill (a B208, a B299 for POPITs, an
 * HSM2108): Plot hangs it in a closet, so its SDI2 or Corbus run goes back to the panel as a placed BE Block's does.
 * Blind test set 9 job 03 bug 4: the auto-added B208s had no D3 on the Cable Schedule or the Bill of Materials, though the
 * riser drew "(4) D3 on to MDF"; placing BE Blocks by hand gave each its run (EDC's answer E401 p12 runs the bus to each
 * module). The first module in a closet runs to the panel's closet; the next ones in that closet chain on from the one
 * before, a short leg, as placed BE Blocks chain ("RS-485 bus from BE-2-01").
 */
export type AlarmModuleRun = {
  readonly device: Device;
  readonly tag: string;
  readonly code: string;
  readonly location: string;
  readonly closet: string;
  readonly to: string;
  readonly pathway: string;
  readonly feet: number | null;
  readonly typical: string;
  /**
   * The closet whose run this is, when it is the first module there and runs across to the panel's closet: its length
   * takes typing (Closet.alarmBusFt), and a blank one is a `job check` warning. Absent for a run inside one closet.
   */
  readonly across?: { readonly closetId: string; readonly closet: string; readonly panelCloset: string; readonly typed: boolean };
  /**
   * Its leg stays in a closet: it chains on from a module before it there, or hangs in the panel's own closet. False for
   * the first module in another closet (its run crosses to the panel's closet) and when Plot knows no closet.
   */
  readonly inCloset: boolean;
};

/** "BE-2-12" as its cable tag reads, by the expander rule BE-xx-yy: "BE-02-12". */
function cableTagOf(name: string): string {
  const m = /^([A-Z]+)-(\w+)-(\d+)$/i.exec(name);
  return m ? `${m[1]}-${m[2]!.padStart(2, "0")}-${m[3]}` : name;
}

/**
 * With no backbone length between the two closets, the run as a module placed at its closet's spot would measure it to
 * the panel's closet (a placed BE Block's "Estimate: no route drawn"). Null when the closet has no spot on a plan.
 */
function fromClosetSpot(host: SetScheduleHost, device: Device, closet: Closet, panelCloset: Closet): number | null {
  const sheets = host.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan");
  const ordered = [...sheets.filter((sheet) => sheet.buildingFloor === closet.buildingFloor), ...sheets.filter((sheet) => sheet.buildingFloor !== closet.buildingFloor)];
  for (const sheet of ordered) {
    const at = closetPointOn(host as never, closet, sheet);
    if (!at) continue;
    const there = { ...device, buildingFloor: closet.buildingFloor, placement: { kind: "placed", sheetId: sheet.id, xIn: at.xIn, yIn: at.yIn } } as Device;
    return runRoute(host, there, null, panelCloset).feet;
  }
  return null;
}

/** The leg between two closets as the backbone measures it, with slack in 5 ft steps; null when unknown. */
function closetLeg(host: SetScheduleHost, from: Closet, to: Closet): number | null {
  const feet = backboneFeet(host as never, from, to);
  return feet === null ? null : estimateFeet(feet);
}

export function alarmModuleRuns(host: SetScheduleHost): AlarmModuleRun[] {
  if (!host.typicals.some((typical) => typical.kind === "alarm")) return [];
  const plan = intrusionPlan(host as never);
  if (plan.added.length === 0) return [];
  const closets = closetsOf(host as never);
  const before = new Map<string, string>();
  return plan.added.map((one): AlarmModuleRun => {
    const head = host.devices.find((device) => device.name === one.panel);
    const panelCloset = head ? panelClosetOf(host, head) : null;
    const closet = closets.find((item) => item.id === one.closet) ?? homeClosetOf(host, one.device);
    const typical = deviceTypical(host as never, one.device);
    const code = typical?.wiring?.cables.find((cable) => cable.code)?.code ?? "D3";
    const key = `${one.panel}\u0000${closet?.id ?? ""}`;
    const prev = before.get(key);
    before.set(key, one.device.name);
    const crosses = !prev && !!closet && !!panelCloset && closet.id !== panelCloset.id;
    // The length he typed for this closet's bus wins (blind test set 9 job 03 round 3, KAL-612 fixes 151 item 2: IDF 1 and
    // IDF 2 on their own area plans, the MDF on a third, so no plan measured BE-02-01 or BE-02-06 and nothing took a length).
    const typed = crosses ? closet!.alarmBusFt ?? null : null;
    const across = crosses ? typed ?? closetLeg(host, closet!, panelCloset!) ?? fromClosetSpot(host, one.device, closet!, panelCloset!) : null;
    const feet = crosses ? across : estimateFeet(0);
    const pathway = prev ? `Estimate: ${one.bus} bus from ${prev}` : crosses ? (typed !== null ? `${one.bus} bus to ${panelCloset!.name}, typed length` : `Estimate: ${one.bus} bus to ${panelCloset!.name}`) : `Estimate: in the closet with ${one.panel}`;
    const inCloset = !!prev || (!!closet && !!panelCloset && closet.id === panelCloset.id);
    return {
      device: one.device,
      tag: cableTagOf(one.device.name),
      code,
      location: closet ? closetText(closet, closets) : "",
      closet: panelCloset ? closetText(panelCloset, closets) : "",
      to: `${one.panel} ${one.bus}`,
      pathway,
      feet,
      typical: typical ? typicalCode(typical) : "",
      ...(crosses ? { across: { closetId: closet!.id, closet: closetText(closet!, closets), panelCloset: closetText(panelCloset!, closets), typed: typed !== null } } : {}),
      inCloset,
    };
  });
}
