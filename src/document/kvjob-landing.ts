import { landingWords, panelJob, type PanelHost } from "./panel-layout/index.ts";
import { patchingRowsOf } from "./patching.ts";
import type { PlotDocument } from "./model.ts";
import { closetText, homeClosetOf } from "./set-schedules/where.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { closetsOf } from "./links/types.ts";
import type { Device } from "./device.ts";
import type { SystemHost } from "./systems/host.ts";
import { pagingZones } from "./systems/paging-zones.ts";

/** Where a Device's cable ends, in the words Plot's own Schedules print: its closet, its panel or switch, and the port. */
export type KvjobLanding = { readonly closet?: string; readonly panel?: string; readonly port?: string };

/** Each Device's landing, for the job file (KAL-1012). A Device with no closet, panel or port has none. */
export function landingsOf(document: PlotDocument): (device: Device) => KvjobLanding | undefined {
  const host = document as unknown as SetScheduleHost;
  const closets = closetsOf(host);
  const job = panelJob(document as unknown as PanelHost);
  const tags = job.builds.map((build) => build.panel.tag);
  const landed = new Map<string, KvjobLanding>();
  for (const door of job.doors) {
    const words = landingWords(job, door.id);
    if (!words) continue;
    const panel = tags.find((tag) => words.startsWith(`${tag}, `));
    const landing = panel ? { panel, port: words.slice(panel.length + 2) } : { port: words };
    for (const member of door.members) landed.set(member.id, landing);
  }
  // A speaker lands on its zone's amplifier channel, as the Cable Schedule and the riser say it (KAL-1013).
  for (const zone of pagingZones(document as unknown as SystemHost)) {
    const name = [zone.number, zone.name].filter(Boolean).join(" ");
    for (const { device, ip } of zone.speakers) {
      if (!ip && zone.amp) landed.set(device.id, { panel: zone.amp.device.name, port: `Ch ${zone.amp.channel}, Zone ${name}` });
    }
  }
  const rows = new Map(patchingRowsOf(document).map((row) => [row.deviceId, row]));
  return (device) => {
    const home = homeClosetOf(host, device);
    const row = rows.get(device.id);
    const port = row ? [row.switchPort && `Port ${row.switchPort}`, row.patchPanelPort && `patch panel ${row.patchPanelPort}`].filter(Boolean).join(", ") : "";
    const landing: KvjobLanding = {
      ...(home ? { closet: closetText(home, closets) } : {}),
      ...(landed.get(device.id) ?? { ...(row?.switch ? { panel: row.switch } : {}), ...(port ? { port } : {}) }),
    };
    return Object.keys(landing).length ? landing : undefined;
  };
}
