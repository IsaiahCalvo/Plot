import { deviceBuilding } from "../closet-homes.ts";
import { onOwnGateway, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { finding, type CheckHost, type ModelFinding } from "./check-refs.ts";
import { homeClosetOf, type HomeClosetDoc } from "./closets.ts";
import { deviceTypical } from "./resolve.ts";
import { closetsOf, sameBuildingName } from "./types.ts";
import { tiesIntoExistingPaging } from "../systems/paging-tie-in.ts";

/**
 * Plot homes a Device only to a closet in its own Building (KAL-672: Orange's speakers ran to Bethany's MDF in blind
 * test 04, Ag Ed's to the Main Building in 05). A Building with no closet leaves its cabled Devices with no home, and
 * this says so once per Building, so the designer adds a closet there or sends them to one by hand.
 */
export function buildingsWithNoCloset(host: CheckHost): ModelFinding[] {
  const closets = closetsOf(host);
  if (closets.length === 0 || !host.sections) return [];
  const doc = host as CheckHost & HomeClosetDoc & { readonly sections: NonNullable<HomeClosetDoc["sections"]> };
  const left = new Map<string, { building: string; devices: Device[] }>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || !isWork(device) || device.homeClosetId || onOwnGateway(device)) continue;
    if (!deviceTypical(host, device)) continue;
    // A speaker-only add-on's speaker ties into the owner's paging near it, not into a closet (KAL-695).
    if (tiesIntoExistingPaging(host as never, device)) continue;
    const building = deviceBuilding(doc, device).trim();
    if (!building || closets.some((closet) => !(closet.building ?? "").trim() || sameBuildingName(closet.building, building))) continue;
    if (homeClosetOf(doc, device)) continue;
    const key = building.toUpperCase();
    const group = left.get(key) ?? { building, devices: [] };
    group.devices.push(device);
    left.set(key, group);
  }
  return [...left.values()].map(({ building, devices }) => {
    const one = devices.length === 1;
    const tags = devices.length > 4 ? `${devices.slice(0, 3).map((d) => d.name).join(", ")} and ${devices.length - 3} more` : devices.map((d) => d.name).join(", ");
    return finding("Missing", `building-closet:${building.toUpperCase()}`, `${building} has no closet, so ${tags} ${one ? "runs" : "run"} to none. Plot does not send ${one ? "it" : "them"} to another building's closet. Add a closet in ${building}, or pick one for ${one ? "it" : "them"} with plot device set --closet.`, { deviceId: devices[0]!.id });
  });
}
