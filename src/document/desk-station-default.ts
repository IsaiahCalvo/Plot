import { blockOf, typicalOf, type SetScheduleHost } from "./set-schedules/table.ts";
import { isOwnerFurnished, isWork } from "./device-status.ts";
import { deviceSite } from "./closet-homes.ts";
import { sitesSeparate } from "./site-split.ts";
import { isSchoolJob } from "./paging-speaker-default.ts";
import type { Device } from "./device.ts";

/**
 * The intercom desk station Plot buys when none is drawn: an iPad on its stand with one desk station license, for each
 * site with new Verkada intercoms and no desk station Device (blind test set 4 job 01, gap 3).
 *
 * EDC buys one at most sites with Verkada intercoms: New Hanover (both school calculators, ACCX-TBL-3, ACCX-TBL-STD-1,
 * LIC-TX-5Y-CAP), Hillsdale (S26-7), St Leo's, OLSS, Hardyston, Lavallette, Davion, Precision Textiles (job 91) and the
 * Church and Mercy Hall calculators (one a building). Some jobs buy none (Somerset's calc, 3 doors + 1 intercom; Kent
 * Place). So the default is on for a school job, where the front office answers the door, and the job can turn it on
 * for any job or off (`plot schedule desk-stations <job> on|off`). The split is an owner's call in
 * docs/research/rule-evidence-audit.md.
 *
 * Buildings on one campus share one; separate sites each take one, as New Hanover's two schools do.
 */

type Host = SetScheduleHost & { readonly deskStations?: "on" | "off" };

/** A new Verkada intercom: its Typical buys a Verkada TD intercom. */
function isVerkadaIntercom(host: SetScheduleHost, device: Device): boolean {
  const typical = typicalOf(host, device);
  return !!typical && typical.parts.some((part) => /^verkada$/i.test(part.maker.trim()) && /^TD\d/i.test(part.partNumber.trim()) && !part.byOthers && !part.existing);
}

/** The sites that take a desk station Plot buys, each with the intercoms that call for it. Empty when none or turned off. */
export function defaultDeskStations(host: Host, devices: readonly Device[]): { readonly site: string; readonly intercoms: readonly Device[] }[] {
  const mode = host.deskStations;
  if (mode === "off" || (mode !== "on" && !isSchoolJob(host as never))) return [];
  const separate = sitesSeparate(host as never);
  const siteOf = (device: Device): string => (separate ? deviceSite(host as never, device).trim().toUpperCase() : "");
  const desks = new Set(host.devices.filter((device) => blockOf(host, device)?.figure === "deskStation").map(siteOf));
  const sites = new Map<string, Device[]>();
  for (const device of devices) {
    if (!isWork(device) || isOwnerFurnished(device) || !isVerkadaIntercom(host, device)) continue;
    const site = siteOf(device);
    if (desks.has(site)) continue;
    sites.set(site, [...(sites.get(site) ?? []), device]);
  }
  return [...sites].map(([site, intercoms]) => ({ site, intercoms }));
}
