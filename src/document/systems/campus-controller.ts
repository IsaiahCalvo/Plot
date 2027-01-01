import { deviceBuilding } from "../closet-homes.ts";
import { homeClosetOf } from "../links/closets.ts";
import { isWork } from "../device-status.ts";
import type { Device } from "../device.ts";
import type { PlotDocument } from "../model.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";

/**
 * Two Nyquist system controllers in two buildings of one site, where one controller pages the campus over the network
 * and the other building takes only amplifiers (blind test set 4, job 04: EDC's Brigantine design puts one Nyquist
 * controller and one I/O box in the elementary school and only 2 amplifiers and a pre-amp in the middle school, both on
 * one site, nyquist_Brigantine_MS+ES.pdf pp1-2; Hawthorne Christian's YMC and Pavilion are paged by the one campus
 * controller, blind test set 3 job 04). Schools on sites of their own each keep a controller, as EDC buys one per school
 * there (Amity's two campuses, blind test 04; Linwood's and New Hanover's two schools, clickup-rebuilds gaps 112 and
 * 107), so the hint asks only about buildings on the set's one site. A hint, never a fault: the owner may want a
 * controller in each building.
 */
export function campusControllerHint(doc: PlotDocument): string | null {
  const host = doc as unknown as SystemHost;
  const sheets = doc.sections.flatMap((section) => section.sheets);
  const controllers = doc.devices.filter((device) => isWork(device) && device.placement.kind === "placed" && (typicalOfDevice(host, device)?.parts ?? []).some((part) => part.partNumber.trim().toUpperCase() === "NQ-SYSCTRL" && !part.byOthers && part.qty !== 0));
  // Only Devices on plans that share the set's site: a plan with its own site is a school of its own.
  const shared = controllers.filter((device) => device.placement.kind === "placed" && !sheets.find((sheet) => sheet.id === (device.placement as { sheetId: string }).sheetId)?.ownSite);
  const buildingOf = (device: Device) => deviceBuilding(doc as never, device).trim();
  const buildings = [...new Set(shared.map(buildingOf).filter(Boolean))];
  if (buildings.length < 2) return null;
  const inBuildings = shared.filter((device) => buildingOf(device));
  // Keep the controller in the main closet (MDF) if one is there, else the first one listed.
  const main = inBuildings.find((device) => /\bMDF\b/i.test(homeClosetOf(doc as never, device)?.closet.name ?? "")) ?? inBuildings[0]!;
  const others = inBuildings.filter((device) => device !== main);
  const ref = (device: Device) => (doc.devices.filter((one) => one.name === device.name).length > 1 ? `${buildingOf(device)}/${device.name}` : device.name);
  const list = (items: readonly string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
  const dropped = others.map(ref);
  return `${list(inBuildings.map(ref))} each buy a Nyquist system controller, but ${buildings.length === 2 ? "both" : "all"} their buildings share one site. One controller can page every building on a site over the network. If the buildings share a network, delete ${list(dropped)} and keep ${dropped.length === 1 ? "its" : "their"} amplifiers. ${dropped.length === 1 ? "That building" : "Each of those buildings"} then needs only its amplifiers and one pre-amp for a local mic or input: Plot keeps the pre-amp with the amplifiers and buys one software bundle for all the zones.`;
}
