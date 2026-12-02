import { deviceField, type Device } from "../device.ts";
import { rawRunAllowanceFt } from "../cable-allowances.ts";
import { closetSpotsOf, closetsOf, type Closet } from "../links/types.ts";
import { closetNamed, elevatorCabs, type ElevatorBox, type ElevatorCab } from "../panel-layout/elevator-boxes.ts";
import { panelJob, type PanelBuild, type PanelHost } from "../panel-layout/index.ts";
import { drawingNumber } from "../sheet.ts";
import type { CableSpec as WiringCable } from "../typical-gen/types.ts";
import { estimateFeet, withJobAllowance } from "./route-estimate.ts";
import type { SetScheduleHost } from "./table.ts";
import { closetText, panelClosetOf, runRoute } from "./where.ts";

/**
 * The cables of an AMAG elevator controller (M2150-ELEV) on the Cable Schedule (blind test set 6, job 04 round 5 bug 1:
 * after `panel set --elevator-room 38-04` the cabs' floor cables still ran to "ACP-P1-01, board A" and nothing joined the
 * controller to the system).
 *
 * - A G1 cab's floor select cable (E1) lands on the controller's floor relays, where it hangs: AMAG's elevator controller
 *   data sheet ("one relay for each floor to be secured"; floor select relays on the controller) and Schneider's points
 *   list (550 Madison SEC-I14 p.41: ACP-ELEV-38-01 "Relay Board 1" and "2", Relay 1 to 16, one floor each, cab F1).
 * - Each controller takes its own network cable (A1) to the switch where it hangs: AMAG's data sheet joins a controller
 *   to the system through its "NIC plug-in module to connect via a TCP/IP network", and Schneider's riser draws the EMR's
 *   elevator panel with its own A1 to the network switch (550 Madison SEC-C01 p.17, EMR SC2-18). AMAG's other way, a 20 mA
 *   current loop chain from controller to controller, is an owner's call (docs/research/rule-evidence-audit.md, fixes 105).
 */

/** The Pathway of a floor select cable in the elevator machine room, beside the elevator contractor's interface panel. */
export const IN_THE_MACHINE_ROOM = "Estimate: in the elevator machine room, from the elevator interface panel";

/** A cab's elevator controller, by any of its door's Devices. */
export function elevatorCabOf(host: SetScheduleHost, device: Device): ElevatorCab | null {
  return elevatorCabs(panelJob(host as unknown as PanelHost).builds).get(device.id) ?? null;
}

/** The closet a controller hangs in: the one his room words name, else its panel's own (beside it). Null: a room on no plan. */
export function elevatorBoxCloset(host: SetScheduleHost, build: PanelBuild): Closet | null {
  if (!build.elevatorRoom?.trim()) return panelClosetOf(host, build.panel.device);
  return closetNamed(host as never, build.elevatorRoom) as Closet | null;
}

/** "Red: Cab 1 floor relay NO, Black: Cab 1 floor relay C": the floor select pair on the controller's relays. */
export function floorRelayText(cable: Pick<WiringCable, "homeTerminals" | "conductors">, cab: number): string {
  const ends = cable.homeTerminals ?? {};
  const colors = Object.keys(ends).length ? Object.keys(ends) : cable.conductors.map((k) => k.color);
  return colors.map((color) => `${color}: Cab ${cab} floor relay${ends[color] ? ` ${ends[color]}` : ""}`).join(", ");
}

/**
 * Where a cab's floor select cable ends. Hung beside its panel, it measures from the cab to that closet, as before. Hung in
 * the room he named (the elevator machine room), it runs there from the elevator contractor's interface panel beside it:
 * Schneider's riser draws the EMR's elevator panel and the "Elevator Demarcation Panel (By Others)" in one room, joined by
 * "C1, 2C per floor" (550 Madison SEC-C01 p.17, EMR SC2-18), and the cab's own wires ride the travel cable by others.
 */
export function floorSelectWhere(host: SetScheduleHost, device: Device, cab: ElevatorCab): { closet: string; length: string; feet: number | null; pathway: string; tbd?: true } {
  const closet = elevatorBoxCloset(host, cab.build);
  const where = closet ? closetText(closet, closetsOf(host)) : cab.box.room;
  // The job's cable allowances reach it too, as they reach the cab's other runs (#649).
  if (cab.box.byHand) {
    const feet = withJobAllowance(host, device, estimateFeet(0), true);
    return { closet: where, length: `${feet} ft`, feet, pathway: IN_THE_MACHINE_ROOM };
  }
  if (!closet) return { closet: where, length: "", feet: null, pathway: "", tbd: true };
  const route = runRoute(host, device, null, closet, rawRunAllowanceFt(host, deviceField(device, "mountHeight")));
  return { closet: closetText(closet, closetsOf(host)), length: route.length, feet: route.feet, pathway: route.pathway, ...(route.feet === null ? { tbd: true as const } : {}) };
}

/** One elevator controller's network cable. */
export type ElevatorDataRun = {
  readonly box: ElevatorBox;
  readonly build: PanelBuild;
  readonly code: string;
  /** The closet whose switch it lands on, as the Cable Schedule prints it. */
  readonly closet: string;
  readonly to: string;
  readonly pathway: string;
  readonly length: string;
  readonly feet: number | null;
  /** The plan page it hangs on, as the Cable Schedule's Page column prints it. */
  readonly sheet: string;
  /** Where it hangs, as the Cable Schedule's Location prints it: its closet's name, "IDF R (38-04)", when it hangs in one. */
  readonly location: string;
};

/**
 * The plan a closet sits on: its tag's plan, else the one plan of its floor (and building). Null: neither. A controller
 * hung in the roof EMR printed its panel's page, the Cellar plan, not the roof plan (blind test set 6 job 04 round 6 rough 3).
 */
export function closetPlanSheet(host: SetScheduleHost, closet: Closet): string | null {
  const plans = host.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan");
  const tagged = closetSpotsOf(closet).find((spot) => !spot.riser && plans.some((sheet) => sheet.id === spot.sheetId));
  if (tagged) return drawingNumber(tagged.sheetId);
  const building = closet.building?.trim().toLowerCase() ?? "";
  const floor = plans.filter((sheet) => sheet.buildingFloor === closet.buildingFloor && (sheet.building?.trim().toLowerCase() ?? "") === building);
  return floor.length === 1 ? drawingNumber(floor[0]!.id) : null;
}

/** Each elevator controller's A1 to the switch in the closet it hangs in, or its panel's closet for a room on no plan. */
export function elevatorDataRuns(host: SetScheduleHost): ElevatorDataRun[] {
  return panelJob(host as unknown as PanelHost).builds.flatMap((build) => {
    if (!build.elevators?.length) return [];
    const hung = elevatorBoxCloset(host, build);
    const closet = hung ?? panelClosetOf(host, build.panel.device);
    const name = closet ? closetText(closet, closetsOf(host)) : "";
    const feet = hung ? estimateFeet(0) : null;
    const panelSheet = build.panel.device.placement.kind === "placed" ? drawingNumber(build.panel.device.placement.sheetId) : "Unplaced";
    const sheet = (build.elevatorRoom?.trim() && hung && closetPlanSheet(host, hung)) || panelSheet;
    return (build.elevatorTags ?? []).map((tag, i) => ({
      box: { tag, product: build.elevators![i]!, room: build.elevatorRoom?.trim() || build.panel.room, byHand: Boolean(build.elevatorRoom?.trim()) },
      build,
      code: "A1",
      closet: name,
      to: closet ? `Network Switch, ${closet.name}` : "Network Switch",
      pathway: hung ? "Estimate: in the closet" : "",
      length: feet === null ? "" : `${feet} ft`,
      feet,
      sheet,
      // In a closet, the closet's name as every closet row prints it (fixes 110, job 04 rough 3: "38-04" beside "IDF R (38-04)").
      location: hung && name ? name : build.elevatorRoom?.trim() || build.panel.room,
    }));
  });
}
