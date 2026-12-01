import type { Device } from "../device.ts";
import { buildPanel, familyOfDoors } from "../panel-layout/build.ts";
import { type JobDoor, type JobPanel, type PanelHost } from "../panel-layout/doors.ts";
import { panelJob } from "../panel-layout/index.ts";
import { isWirelessDoor } from "../panel-layout/wireless.ts";
import { panelOffCloset } from "../panel-at-door.ts";
import type { Closet, WallFieldHost } from "../wall-fields/closets.ts";
import { hubClosetBoxes } from "../panel-layout/gateway-supply.ts";
import { accessBoxes, HUB_SUPPLY_EQUIPMENT, type AccessBox } from "./access.ts";
import { elevatorBoxesOf, elevatorCabs, elevatorClosetId, elevatorClosetPanel, elevatorEquipment } from "../panel-layout/elevator-boxes.ts";

/**
 * The access gear on one closet's wall, read from Section H's panel builds:
 * every ACP in the closet as Section H built it, door for door. Doors homed
 * here that land on no ACP at all (the job has none yet) get a stand-in
 * panel built by the same rules, so the wall still shows what they need,
 * with a warning to place the ACP.
 */

function panelHostOf(host: WallFieldHost): PanelHost {
  return (host.sections ? host : { ...host, sections: [] }) as unknown as PanelHost;
}

function doorLabel(n: number): string {
  return n === 1 ? "1 door" : `${n} doors`;
}

export function closetAccess(host: WallFieldHost, closet: Closet, doorDevices: readonly Device[], warnings: string[]): AccessBox[] {
  const job = panelJob(panelHostOf(host));
  const heads = new Set(closet.headEnds.map((d) => d.id));
  const mine = job.builds.filter((b) => heads.has(b.panel.device.id));
  const out: AccessBox[] = [];
  for (const build of mine) {
    out.push(...accessBoxes(build, false));
    if (build.landings.length === 0 && build.ownController.length === 0 && build.wireless.length === 0 && build.family !== "lens") warnings.push(`${build.panel.tag} has no doors landing on it.`);
  }
  // An AMAG panel's elevator controllers: each its own box, beside its panel or in the closet he named (elevator-boxes.ts).
  // Each lists the cabs whose floor relays land on it, so its Terminations row shows them (job 04 round 5 bug 1). Hung in
  // another closet, it takes that closet's panel for its Panel Type and drawing, not the cabs' home panel's (rough 2).
  const cabs = [...new Map([...elevatorCabs(job.builds).values()].map((one) => [`${one.box.tag}\u0000${one.door.id}`, one])).values()];
  for (const build of job.builds) {
    if (!build.elevators?.length) continue;
    const own = heads.has(build.panel.device.id) ? closet.key : null;
    const home = elevatorClosetId(host as never, build, own);
    if (home !== closet.key) continue;
    const there = own ? null : elevatorClosetPanel(host, job.builds, build.elevatorRoom);
    for (const box of elevatorBoxesOf(build)) {
      const lands = cabs.filter((one) => one.box.tag === box.tag).map((one) => ({ deviceId: one.door.lead.id, tag: one.door.name, at: `Cab ${one.cab} floor relays` }));
      out.push({ equipment: elevatorEquipment(box), tag: box.tag, lands, panelTag: (there ?? build).panel.tag });
    }
  }
  // The hubs' closet supply the BOM buys and H01 places, one hub an output, beside the panels it serves.
  for (const box of hubClosetBoxes(mine)) {
    const lands = box.feeds.map((l, i) => ({ deviceId: l.door.lead.id, tag: l.door.name, at: `Output ${i + 1}` }));
    out.push({ equipment: HUB_SUPPLY_EQUIPMENT, tag: box.name, lands, panelTag: box.panel.panel.tag });
  }
  // An existing panel in this closet hangs as itself: one box, nothing new inside it, so G01 and the wall
  // still show where its doors land (bughunt 15), with no boards or supplies to buy (River Edge gap 2).
  for (const kept of job.existing.filter((item) => heads.has(item.panel.device.id))) {
    const equipment = { id: "existing-acp", kind: "unified" as const, label: "ACP", maker: "", description: "Existing Access Control Panel, field verify", partNumber: "", size: { h: 24, w: 20, d: 6 }, power: "Existing", doors: kept.doors.length };
    out.push({ equipment, tag: kept.panel.tag, deviceId: kept.panel.device.id, lands: kept.doors.map((door) => ({ deviceId: door.lead.id, tag: door.name, at: "Field verify" })), panelTag: kept.panel.tag });
  }
  // Doors homed here: where do they land?
  const here = new Set(doorDevices.map((d) => d.id));
  const ofCloset = job.doors.filter((door) => door.members.some((m) => here.has(m.id)));
  const landedOn = new Map<string, string>();
  // An intercom door that is its own controller (a Verkada TD53) takes no port on the panel it is filed under, so a
  // panel in another closet is no fault: St John's D-LL-01 in the IDF warned it landed on the MDF's ACP (gap 5).
  const ownController = new Set<string>();
  const poweredFrom = new Set<string>();
  for (const build of job.builds) {
    for (const l of build.landings) landedOn.set(l.door.id, build.panel.device.id);
    // One whose strike takes this panel's lock supply (intercomLocks) does run a cable to it: that one still warns.
    const powered = new Set((build.intercomLocks ?? []).map((item) => item.door.id));
    for (const door of build.ownController) {
      landedOn.set(door.id, build.panel.device.id);
      if (!powered.has(door.id)) ownController.add(door.id);
      else poweredFrom.add(door.id);
    }
    // A wireless lock lands by radio on its gateway; the gateway takes the port (audit 3 C1).
    for (const w of build.wireless) landedOn.set(w.door.id, build.panel.device.id);
  }
  // A door on an existing panel lands there: no stand-in panel for it, and no boxes (River Edge gap 2).
  for (const kept of job.existing) for (const door of kept.doors) landedOn.set(door.id, kept.panel.device.id);
  const leftover: JobDoor[] = [];
  const panelFree: JobDoor[] = [];
  const gatewayIds = new Set(job.gateways.map((g) => g.id));
  // A wireless lock with no gateway has no port to stand in for: the panel check says "No gateway".
  const noGateway = (door: JobDoor) => !gatewayIds.has(door.id) && isWirelessDoor(door) && !landedOn.has(door.id);
  for (const door of [...ofCloset, ...job.gateways.filter((g) => here.has(g.id) && !ofCloset.includes(g))]) {
    if (noGateway(door)) continue;
    const at = landedOn.get(door.id);
    if (at === undefined) (noPanelDoor(door) ? panelFree : leftover).push(door);
    // A door whose AC12 hangs over it lands at the door, not in a closet (S21-3).
    else if (!heads.has(at) && !ownController.has(door.id) && !job.builds.some((b) => b.panel.device.id === at && panelOffCloset(host, b.panel.device))) {
      const tag = job.builds.find((b) => b.panel.device.id === at)?.panel.tag ?? job.existing.find((kept) => kept.panel.device.id === at)?.panel.tag ?? "";
      warnings.push(
        poweredFrom.has(door.id)
          ? `${door.name} is homed to ${closet.name}, but its lock takes power from ${tag}'s lock supply, which is not in this closet. The intercom is its own controller: only the lock power runs there.`
          : `${door.name} is homed to ${closet.name}, but it lands on ${tag}, which is not in this closet.`,
      );
    }
  }
  // Stand-ins: Verkada doors and the others apart, as two panels would be.
  const groups = [leftover.filter((d) => familyOfDoors([d]) === "verkada"), leftover.filter((d) => familyOfDoors([d]) !== "verkada")];
  let n = mine.length;
  for (const doors of groups.filter((g) => g.length > 0)) {
    n += 1;
    const panel: JobPanel = { device: doors[0]!.lead, tag: `ACP ${n}`, model: "", family: null, room: closet.name };
    const boxes = accessBoxes(buildPanel(panel, doors), true);
    for (const box of boxes) {
      if (box.equipment.kind === "lockPower") continue;
      warnings.push(`${box.equipment.partNumber} for ${doorLabel(box.lands.length)} has no ACP on the plan. Put an ACP in ${closet.name} to give it a tag.`);
    }
    out.push(...boxes.map((box) => withDoorLands(box, doors)));
  }
  // Doors no panel runs still need their lock power: the stand-in's lock supply alone, no ACP or board supply.
  if (panelFree.length) {
    const panel: JobPanel = { device: panelFree[0]!.lead, tag: `ACP ${n + 1}`, model: "", family: null, room: closet.name };
    out.push(...accessBoxes(buildPanel(panel, panelFree), true).filter((box) => box.equipment.kind === "lockPower" && box.equipment.label === "Lock Power").map((box) => withDoorLands(box, panelFree)));
  }
  return out;
}

/**
 * A stand-in's lock supply lists the doors whose locks it powers: an intercom door's strike (a TD53, its own controller)
 * landed on no port, so the supply showed no doors and Issue could not count them (Spectrum 360, hub job 153 gap 1).
 */
function withDoorLands(box: AccessBox, doors: readonly JobDoor[]): AccessBox {
  if (box.equipment.kind !== "lockPower" || box.lands.length > 0) return box;
  return { ...box, lands: doors.map((door) => ({ deviceId: door.lead.id, tag: door.name, at: "Lock power" })) };
}

/**
 * A door no access panel runs (Covenant House, hub job 70: rim strikes on a lock power supply's relay, released by
 * an Aiphone door station or the front desk; gate contacts on the supply's alarm input): no card reader, and no cable
 * of its detail ends on a panel or controller. It takes no stand-in ACP; its cables end where the detail says.
 */
export function noPanelDoor(door: Pick<JobDoor, "wiring">): boolean {
  const wiring = door.wiring;
  if (!wiring || wiring.cables.length === 0) return false;
  if (wiring.parts.some((part) => part.kind === "cardReader")) return false;
  return wiring.cables.every((cable) => !!cable.home?.trim() && !/\b(access control|panel|controller|acp)\b/i.test(cable.home));
}
