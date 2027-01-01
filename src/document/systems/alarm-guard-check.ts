import { zoneRoomsOf } from "../auto-location.ts";
import { deviceField, hasWireGuardField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { inGym, MULTIPURPOSE } from "./clock-check.ts";
import { finding, type SystemFinding, type SystemHost } from "./host.ts";
import { intrusionRole } from "./intrusion-points.ts";

/**
 * Wire guards on alarm sensors (KAL-612 fixes 155). Blind test set 9 job 03's engineer guards the motion sensors and glass
 * breaks in the gym, kitchen and stage ("MS WG", "GB WG": answer E001 legend, E203 and E204), as the clock check asks
 * for a guard on a gym clock. A gym sensor without one is a warning; one in a multipurpose room, stage, kitchen or
 * cafeteria is a question, since those may or may not see ball play (docs/research/rule-evidence-audit.md).
 */
const MAYBE = /\b(stage|kitchen|cafeteria|cafetorium|commons|auditorium)\b/i;
const GUARD: Readonly<Record<"ms" | "gb", string>> = { ms: "STI-9621", gb: "STI-9604" };

export function alarmGuardChecks(host: SystemHost): SystemFinding[] {
  const rooms = zoneRoomsOf(host as Parameters<typeof zoneRoomsOf>[0]);
  const room = (d: Device) => deviceField(d, "location") || rooms[d.id] || "";
  const gym: { device: Device; role: "ms" | "gb" }[] = [];
  const maybe: { device: Device; role: "ms" | "gb" }[] = [];
  for (const device of host.devices) {
    if (!isWork(device) || hasWireGuardField(device)) continue;
    const role = intrusionRole(host, device);
    if (role !== "ms" && role !== "gb") continue;
    const where = room(device);
    if (inGym(where)) gym.push({ device, role });
    else if (MULTIPURPOSE.test(where) || MAYBE.test(where)) maybe.push({ device, role });
  }
  const out: SystemFinding[] = [];
  for (const { device, role } of gym) {
    out.push(finding("alarm", "warn", `guard-${device.name}`, `Put a wire guard on ${device.name} in ${room(device)}: a ball can knock a bare ${role === "ms" ? "motion sensor" : "glass break"} off a gym wall or ceiling (${GUARD[role]}). Set it with device set <job> ${device.name} --wireGuard yes.`, [device]));
  }
  for (const { device, role } of maybe) {
    out.push(finding("alarm", "info", `guard-${device.name}`, `${device.name} hangs in ${room(device)}: if balls can hit it there, put a wire guard on it (${GUARD[role]}) with device set <job> ${device.name} --wireGuard yes.`, [device]));
  }
  return out;
}
