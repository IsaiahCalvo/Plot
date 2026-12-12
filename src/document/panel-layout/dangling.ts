import { deviceField, type Device } from "../device.ts";
import { jobDoors, jobPanels, sheetBuildingOf, type PanelHost } from "./doors.ts";
import { jobGateways } from "./wireless.ts";

/**
 * A door's Panel field that names no panel (control sweep 3): typed in the Access grid before it refused
 * such a name, "ACP-1-01 2" printed a new, empty "ACP 2" on H02 and G01 and took the door off its board.
 * On open, a job that has panels clears such a name, so the door lands on the nearest panel again. A job
 * with no panel yet keeps what he typed: Issue says no ACP has that tag (panel-layout/index.ts).
 * The same list back when nothing changes.
 */
export function withoutDanglingPanelNames(host: PanelHost): readonly Device[] {
  const panels = jobPanels(host);
  if (panels.length === 0) return host.devices;
  // Tags restart per building (KAL-632), so "Main/ACP-1-01" names a panel as surely as "ACP-1-01" does.
  const buildingOf = sheetBuildingOf(host);
  const placed = panels.flatMap((panel) => (buildingOf(panel.device) ? [`${buildingOf(panel.device)}/${panel.tag}`] : []));
  const names = new Set([...panels.map((panel) => panel.tag), ...placed, ...jobGateways(host).map((gateway) => gateway.lead.name)].map((name) => name.trim().toLowerCase()));
  const doors = new Set(jobDoors(host).flatMap((door) => door.members.map((member) => member.id)));
  let changed = false;
  const devices = host.devices.map((device) => {
    const named = deviceField(device, "panel").trim();
    if (!doors.has(device.id) || !named || names.has(named.toLowerCase()) || !device.fields) return device;
    changed = true;
    const { panel: _gone, ...fields } = device.fields as Record<string, string>;
    void _gone;
    return { ...device, fields } as Device;
  });
  return changed ? devices : host.devices;
}
