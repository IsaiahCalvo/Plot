import type { Device } from "../device.ts";
import { licenseYearsOf, type LicenseYears } from "./license-years.ts";
import { typicalCode } from "../typicals.ts";
import { typicalSystem, type BomSystem } from "./bom-systems.ts";
import { typicalOf, type SetScheduleHost } from "./table.ts";

/**
 * Verkada's cloud licenses, which every Verkada camera, door, intercom and
 * alarm panel needs and which EDC buys on every Verkada job. Sources: EDC's
 * Davion calculators (verkada-calc.xlsm Parts Calculator and Bill of
 * Materials, ac-calc.xlsx and alarms.xlsx Hardware+ BOM, 2026): 27 single-sensor
 * cameras take LIC-CAM-3Y-CAP, 18 CY53 dual-sensor cameras LIC-CAM-MLT2-3Y-CAP,
 * 4 CH53 four-sensor cameras LIC-CAM-MLT4-3Y-CAP, 11 card-reader doors
 * LIC-AC-3Y-CAP, the TD53 intercom door LIC-TD-3Y-CAP (not a door license
 * too), the BP52 panel LIC-BX-MA-3Y-CAP, and its ACC-CEL-LTE-2 communicator
 * LIC-BX-CEL-3Y-CAP ("Cellular Backup License for BP32 or ACC-CEL-LTE-2").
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
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical) continue;
    const code = typicalCode(typical);
    const system = typicalSystem(typical);
    const verkada = typical.parts.filter((part) => isVerkada(part.maker) && !part.byOthers);
    const found = verkada.flatMap((part) => partLicense(part.partNumber) ?? []);
    for (const license of new Set(found)) add(forTerm(license, years), device, code, system);
    // A door on Verkada access control takes a door license, unless its intercom is the door's controller (A9).
    if (typical.kind === "door" && verkada.length > 0 && !found.includes(LIC.intercom)) add(forTerm(LIC.door, years), device, code, system);
  }
  const order: string[] = Object.values(LIC).map((license) => forTerm(license, years).part);
  return [...lines.values()].sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part));
}
