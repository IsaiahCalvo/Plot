import { homeClosetOf } from "../links/closets.ts";
import { closetPlanOf } from "../closets.ts";
import { deviceBuilding } from "../closet-homes.ts";
import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { familyOfDoors } from "./build.ts";
import { isPanelDevice, type PanelHost } from "./doors.ts";
import { panelJob } from "./index.ts";

/** One Panel field to write: the ACP or door it is on, and the ACP it names. */
export type PanelFieldEdit = { readonly type: "editScheduleField"; readonly deviceId: string; readonly field: "panel"; readonly value: string };

const namedTo = (deviceId: string, value: string): PanelFieldEdit => ({ type: "editScheduleField", deviceId, field: "panel", value });

/**
 * A new ACP in a second closet of a Mercury job holds MR52 boards on the first closet's controller, over RS-485, in
 * place of a controller of its own: EDC's OWNCS design hangs one MP1502 in MDF 106 and three MR52s in IDF 312 on a
 * 150 ft shielded RS-485 run (SEC-L01 p.1, p.5; blind test 2 job 09 gap 5), as Mountain Lakes HS hung its IDF's MR52s
 * off the MDF's LP1502. Mercury's MR52-S3B data sheet runs its host link "RS-485, 2-wire, 4,000' (twisted pair with
 * shield, Belden 9841)". Plot writes the new ACP's Panel field, so every page reads it; only a blank Model and Panel
 * field take it, within one Building, and `panel set <job> <ACP> --controller none` gives it a controller of its own.
 * The doors in its closet's area move onto its boards, by the closet Plot homes each door to (OWNCS: CR-3-01 and
 * CR-4-01 on IDF 312's MR52s), read before the command pinned the doors to their old panel; a door whose Panel field
 * was typed before stays where it was typed.
 */
export function subpanelEdits(next: PanelHost, ids: ReadonlySet<string>, typed: ReadonlySet<string>, homeBefore: (lead: Device) => string | undefined): PanelFieldEdit[] {
  const added = next.devices.filter((device) => ids.has(device.id) && isPanelDevice(next.stencil, device) && isWork(device) && makerOnly(deviceField(device, "model")) && !deviceField(device, "panel").trim());
  if (added.length === 0) return [];
  const job = panelJob(next);
  const ported = job.doors.filter((door) => !door.gateway && !door.exitOf);
  if (ported.length === 0 || boardFamilyOf(familyOfDoors(ported)) !== "mercury") return [];
  const closetOf = (device: Device) => homeClosetOf(next as never, device)?.closet;
  const main = closetPlanOf(next as never).mainId;
  const hosts = job.builds
    .filter((build) => !ids.has(build.panel.device.id) && !build.controller && boardFamilyOf(build.family) === "mercury" && isWork(build.panel.device) && !deviceField(build.panel.device, "panel").trim())
    .map((build) => build.panel.device)
    .sort((a, b) => Number(closetOf(b)?.id === main) - Number(closetOf(a)?.id === main));
  const building = (device: Device) => deviceBuilding(next as never, device);
  return added.flatMap((device) => {
    const mine = closetOf(device);
    if (!mine) return [];
    // Its own closet's controller first: a new ACP beside ACP-P1-02 in C1E.TR joined ACP-P1-01 in C1W.TR (blind test
    // 6 job 02 gap 4). It takes the doors past the first enclosure's eight boards (doors.ts assignDoors), so no
    // door's Panel field is written.
    const own = hosts.find((host) => closetOf(host)?.id === mine.id && building(host) === building(device));
    if (own) return [namedTo(device.id, own.name)];
    // The head-end closet's controller leads: placed after a panel in another closet, the MDF's ACP took MR52s on
    // Sub-Cellar 2's controller (blind test 6 job 04 bug 1). The panels Plot made controllers in other closets, with
    // a blank Model, become its subpanels, and theirs with them; a panel he typed a Model for keeps its controller.
    if (mine.id === main) {
      const led = hosts.filter((host) => closetOf(host) && closetOf(host)!.id !== mine.id && building(host) === building(device) && !deviceField(host, "model").trim());
      const names = new Set(led.map((host) => host.name.toLowerCase()));
      const theirs = next.devices.filter((one) => isPanelDevice(next.stencil, one) && names.has(deviceField(one, "panel").trim().toLowerCase()));
      return [...led, ...theirs].map((one) => namedTo(one.id, device.name));
    }
    const head = hosts.find((host) => closetOf(host) && closetOf(host)!.id !== mine.id && building(host) === building(device));
    if (!head) return [];
    const leads = (job.builds.find((build) => build.panel.device.id === head.id)?.landings ?? []).map((landing) => landing.door.lead).filter((lead) => !typed.has(lead.id) && homeBefore(lead) === mine.id);
    return [namedTo(device.id, head.name), ...leads.map((lead) => namedTo(lead.id, device.name))];
  });
}

/**
 * A Model that names a maker and no board ("Lenel", "Mercury", "LenelS2 OnGuard", "i-PRO") picks the family, not a
 * controller, so a new ACP with it joins its closet's controller as a blank one does (blind test 6 job 03 bug 3: rows
 * typed "model": "Lenel" each got an LNL-X3300, and the reply said nothing). A board's name keeps its own controller.
 */
export function makerOnly(model: string): boolean {
  return /^\s*((mercury|altronix|lenel(\s?s2)?|on\s?guard|lenel(\s?s2)? on\s?guard|i-?pro|monitor\s?cast|i-?pro monitor\s?cast|life\s?safety( power)?|lsp|fpo)\s*)?$/i.test(model);
}

export const boardFamilyOf = (family: string): string => (family === "ipro" ? "mercury" : family);
