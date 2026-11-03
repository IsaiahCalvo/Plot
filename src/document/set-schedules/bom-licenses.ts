import type { Device } from "../device.ts";
import { licenseYearsOf, type LicenseYears } from "./license-years.ts";
import { typicalCode } from "../typicals.ts";
import { typicalSystem, type BomSystem } from "./bom-systems.ts";
import { blockOf, typicalOf, type SetScheduleHost } from "./table.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";

/**
 * Verkada's cloud licenses, which every Verkada camera, door, intercom and
 * alarm panel needs and which EDC buys on every Verkada job. Sources: EDC's
 * Davion calculators (verkada-calc.xlsm Parts Calculator and Bill of
 * Materials, ac-calc.xlsx and alarms.xlsx Hardware+ BOM, 2026): 27 single-sensor
 * cameras take LIC-CAM-3Y-CAP, 18 CY53 dual-sensor cameras LIC-CAM-MLT2-3Y-CAP,
 * 4 CH53 four-sensor cameras LIC-CAM-MLT4-3Y-CAP, 11 card-reader doors
 * LIC-AC-3Y-CAP, the TD53 intercom door LIC-TD-3Y-CAP (Davion's calc bought no
 * door license for it; Hillsdale's scope does, and the rule follows it), the BP52 panel LIC-BX-MA-3Y-CAP, and its ACC-CEL-LTE-2 communicator
 * LIC-BX-CEL-3Y-CAP ("Cellular Backup License for BP32 or ACC-CEL-LTE-2"), and each
 * iPad desk station LIC-TX-3Y-CAP (Hillsdale's calc buys LIC-TX-10Y-CAP).
 * EDC's term is three years unless the job picks another (`plot schedule licenses`); the names and descriptions are Verkada's.
 */
type License = { readonly part: string; readonly description: string };

const LIC = {
  camera: { part: "LIC-CAM-3Y-CAP", description: "Verkada 3-Year Camera License, Capacity Increase" },
  two: { part: "LIC-CAM-MLT2-3Y-CAP", description: "Verkada 3-Year Two-Camera Multisensor License, Capacity Increase" },
  four: { part: "LIC-CAM-MLT4-3Y-CAP", description: "Verkada 3-Year Four-Camera Multisensor License, Capacity Increase" },
  door: { part: "LIC-AC-3Y-CAP", description: "Verkada 3-Year Door License, Capacity Increase" },
  intercom: { part: "LIC-TD-3Y-CAP", description: "Verkada 3-Year Intercom License, Capacity Increase" },
  alarms: { part: "LIC-BX-MA-3Y-CAP", description: "Verkada 3-Year Advanced Video Alarms License" },
  desk: { part: "LIC-TX-3Y-CAP", description: "Verkada 3-Year Desk Station License, Capacity Increase" },
  cellular: { part: "LIC-BX-CEL-3Y-CAP", description: "Verkada 3-Year Cellular Backup License for BP32 or ACC-CEL-LTE-2, Capacity Increase" },
} as const satisfies Record<string, License>;

/** A license at the job's term: LIC-CAM-3Y-CAP becomes LIC-CAM-5Y-CAP, "3-Year" "5-Year". */
function forTerm(license: License, years: LicenseYears): License {
  if (years === 3) return license;
  return { part: license.part.replace(/-3Y-/, `-${years}Y-`), description: license.description.replace(/\b3-Year\b/, `${years}-Year`) };
}

/** The license a Verkada part takes, by its part number; a door's own license comes from the door, below. */
export function partLicense(partNumber: string): License | null {
  const part = partNumber.trim().toUpperCase();
  if (/^CY\d/.test(part)) return LIC.two;
  if (/^CH\d/.test(part)) return LIC.four;
  if (/^C[BDFMP]\d/.test(part)) return LIC.camera;
  if (/^TD\d/.test(part)) return LIC.intercom;
  if (/^BP\d/.test(part)) return LIC.alarms;
  if (part === "ACC-CEL-LTE-2") return LIC.cellular;
  return null;
}

const isVerkada = (maker: string) => maker.trim().toLowerCase() === "verkada";

export type LicenseLine = { readonly part: string; readonly description: string; readonly qty: number; readonly codes: ReadonlySet<string>; readonly ids: ReadonlySet<string>; readonly systems: ReadonlySet<BomSystem> };

/** The licenses the bought Devices need, one line per license, in Verkada's order above. */
export function licenseLines(host: SetScheduleHost, devices: readonly Device[]): LicenseLine[] {
  const lines = new Map<string, { part: string; description: string; qty: number; codes: Set<string>; ids: Set<string>; systems: Set<BomSystem> }>();
  // The job's license term (Camden gap 5); EDC's default is three years.
  const years = licenseYearsOf(host as { readonly licenseYears?: LicenseYears });
  const add = (license: License, device: Device, code: string, system: BomSystem): void => {
    const line = lines.get(license.part) ?? { ...license, qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>() };
    line.qty += 1;
    line.codes.add(code);
    line.ids.add(device.id);
    line.systems.add(system);
    lines.set(license.part, line);
  };
  // Every door on a Verkada panel takes a door license, whoever furnishes its reader or lock: a wired door
  // on a port, a wireless lock on a gateway, an intercom door that is its own controller. Hillsdale's scope
  // buys 90: 71 Schlage AD-400s on PIM400s on AC12s, 17 doors with AD34s by the door contractor, and the two
  // TD53 intercom doors, besides 3 intercom licenses (ClickUp rebuild S26-6, Avon 13).
  const onVerkada = new Set<string>();
  for (const build of panelJob(host as unknown as PanelHost).builds) {
    if (build.family !== "verkada") continue;
    const gateways = new Set(build.wireless.map((lock) => lock.gateway.id));
    for (const landing of build.landings) if (!gateways.has(landing.door.id) && landing.door.typical?.kind !== "misc") onVerkada.add(landing.door.lead.id);
    for (const lock of build.wireless) onVerkada.add(lock.door.lead.id);
    // An intercom that releases its own strike or lock (A2, A9) is an opening too; one beside a wireless lock
    // door (A3, no strike of its own) is not, since that door already took its license.
    for (const door of build.ownController) if (door.wiring?.parts.some((part) => part.kind === "strike" || part.kind === "lock")) onVerkada.add(door.lead.id);
  }
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical) {
      if (onVerkada.has(device.id)) add(forTerm(LIC.door, years), device, "", "Access Control");
      // The iPad desk station runs Verkada's Desk Station app, one license each (Hillsdale's calc, S26-7).
      if (blockOf(host, device)?.figure === "deskStation") add(forTerm(LIC.desk, years), device, blockOf(host, device)?.name ?? "DS", "Intercom");
      continue;
    }
    const code = typicalCode(typical);
    const system = typicalSystem(typical);
    const verkada = typical.parts.filter((part) => isVerkada(part.maker) && !part.byOthers);
    const found = verkada.flatMap((part) => partLicense(part.partNumber) ?? []);
    for (const license of new Set(found)) add(forTerm(license, years), device, code, system);
    // A door with Verkada hardware EDC buys takes one even with no panel drawn yet; an intercom that is its
    // door's controller (A9) takes one only on a panel's count above.
    if (onVerkada.has(device.id) || (typical.kind === "door" && verkada.length > 0 && !found.includes(LIC.intercom))) add(forTerm(LIC.door, years), device, code, system || "Access Control");
  }
  const order: string[] = Object.values(LIC).map((license) => forTerm(license, years).part);
  return [...lines.values()].sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part));
}
