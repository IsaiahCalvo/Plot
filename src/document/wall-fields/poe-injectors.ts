import { deviceField, findBlock, type Device } from "../device.ts";
import { CAMERAS } from "../typical-gen/camera-catalog.ts";
import { modelOfStorageSku } from "../typical-gen/camera-lens.ts";
import { deviceTypical, typicalCamera } from "../view-cone-resolve.ts";
import { GEAR, type Equipment } from "./catalog.ts";
import type { Closet, WallFieldHost } from "./closets.ts";

/**
 * Verkada's four-head multisensors and PTZ take 802.3bt (PoE++) power: the
 * CH53-E and CH63-E 35 W with IR, 51 W in extended temperature; the CH52-E
 * 27.7 W with IR; the CP63-E 48 W (each datasheet, read 2026-11-03). EDC's
 * closet switches give 802.3at only (HPE Aruba JL675A and Meraki MS130 are
 * Class 4, 30 W a port), so each such camera takes Verkada's ACC-POE-90W-NA
 * injector on the closet wall, as YMCA Camp Mason's survey and Varisco's
 * calculator buy it; an exterior Type 3 camera takes the 60 W high-surge one (injectorFor). A pole's NetWay has 802.3bt ports itself, so a pole
 * enclosure takes none; a Typical that already keys an injector buys its own.
 */

const INJECTOR_PART = /^ACC-POE-/i;

/** The catalog camera a Device is: the Model he typed when Plot knows it, else its Typical's camera. */
function cameraModel(host: WallFieldHost, device: Device): string {
  const typed = deviceField(device, "model").trim().toUpperCase().replace(/^VERKADA\s+/, "");
  if (typed && CAMERAS[modelOfStorageSku(typed)]) return modelOfStorageSku(typed);
  const typical = deviceTypical(host as never, device);
  const product = typical ? typicalCamera(typical)?.product ?? "" : "";
  // A row that carries the order SKU (CH63-2TBE-HW) is still a CH63-E.
  return modelOfStorageSku(product.replace(/^(?:Verkada|i-PRO)\s+/i, "").trim());
}

/** The catalog camera a camera Device is (its typed Model, else its Typical's camera), or undefined. */
export function cameraProductOf(host: WallFieldHost, device: Device): (typeof CAMERAS)[string] | undefined {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return undefined;
  return CAMERAS[cameraModel(host, device)];
}

/** The PoE class the camera's maker names ("802.3at", "802.3bt Type 3"), or "" for a Device that is no catalog camera. */
export function cameraPoeClass(host: WallFieldHost, device: Device): string {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return "";
  return CAMERAS[cameraModel(host, device)]?.power ?? "";
}

/** True when the camera needs 802.3bt power (its catalog power names it). */
export function needsPoePlusPlus(host: WallFieldHost, device: Device): boolean {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return false;
  return /802\.3bt/i.test(CAMERAS[cameraModel(host, device)]?.power ?? "");
}

/**
 * The injector Plot hangs for an 802.3bt camera: an exterior camera that draws 802.3bt Type 3 (60 W at most: CH63-E,
 * CP63-E) takes Verkada's 60 W high-surge ACC-POE-60WHS-NA, as EDC's video calculator buys it for outdoor multisensors
 * (Haven at Davidson, hub job 119 gap 3); a Type 3 PTZ the plain ACC-POE-60W; anything else the 90 W ACC-POE-90W-NA.
 */
export function injectorFor(host: WallFieldHost, device: Device): Equipment {
  return injectorForCamera(cameraModel(host, device));
}

/** The injector for a catalog camera model ("CH53-E"): what a Typical's note names, so it matches the closet. */
export function injectorForCamera(model: string): Equipment {
  const camera = CAMERAS[model];
  // An i-PRO camera takes i-PRO's own power unit, not Verkada's (Randolph, hub job 159 gap 4).
  if (camera?.maker === "i-PRO") return GEAR.POEIPRO!;
  if (!camera || !/type 3/i.test(camera.power ?? "")) return GEAR.POE90!;
  // A PTZ (CP63-E, CP52-E) takes the plain 60 W, as EDC's Hardyston calculator buys six for six CP63s (hub job 129 gap 4).
  if (camera.form === "ptz") return GEAR.POE60!;
  return camera.exterior ? GEAR.POE60HS! : GEAR.POE90!;
}

/** The injector a camera's own Typical keys ("ACC-POE-60W"), or "" when it keys none. */
export function typicalInjector(host: WallFieldHost, device: Device): string {
  const typical = deviceTypical(host as never, device);
  if (!typical) return "";
  const keyed = typical.parts.find((row) => INJECTOR_PART.test(row.partNumber.trim()))?.partNumber.trim();
  if (keyed) return keyed.toUpperCase();
  const wired = (typical.wiring?.parts ?? []).map((part) => part.productId.replace(/^Verkada\s+/i, "").trim()).find((id) => INJECTOR_PART.test(id));
  return wired ? wired.toUpperCase() : "";
}

function keysOwnInjector(host: WallFieldHost, device: Device): boolean {
  return typicalInjector(host, device) !== "";
}

/** Another maker's injector a Typical keys (TP-Link TL-POE170S): it sits at the camera on local power, not in the closet. */
const LOCAL_INJECTOR = /\binjector\b|^TL-POE|^POE\d{2,3}/i;

/**
 * True when the camera is powered where it hangs, so the closet hangs no injector for it: its Typical keys a non-Verkada
 * injector (local 120 V at the camera), or it runs on an existing coax line through an EC-Link, which carries no
 * closet PoE++ (Collier NYC, hub job 135 gap 2: two CH53-E on EC-Link Plus with their own injector got two in the MDF).
 */
export function poweredAtCamera(host: WallFieldHost, device: Device): boolean {
  const typical = deviceTypical(host as never, device);
  if (typical?.parts.some((row) => !INJECTOR_PART.test(row.partNumber.trim()) && (LOCAL_INJECTOR.test(row.partNumber.trim()) || LOCAL_INJECTOR.test(row.description)))) return true;
  const spec = device.cable?.kind === "list" && device.cable.items.length > 0 ? device.cable : typical?.defaultCable;
  if (spec?.kind !== "list") return false;
  return spec.items.some((item) => {
    const cable = host.cableTypes?.find((type) => type.id === item.cableTypeId);
    return Boolean(cable?.existing && /coax|rg-?59|rg-?6\b|ec-?link/i.test(`${cable.description} ${cable.application ?? ""}`));
  });
}

/**
 * The cameras whose own Typical keys an injector, in tag order. The Typical buys it, and it still hangs in the
 * closet: the wall, the rack's power table and the Terminations show it (YMCA Camp Mason G01, look pass 11: R2's
 * ACC-POE-60W was in the Bill of Materials and on no wall).
 */
export function typicalInjectedCameras(host: WallFieldHost, closet: Closet): Device[] {
  if (closet.enclosure) return [];
  return closet.field.filter((device) => findBlock(host.stencil, device.blockId)?.categoryId === "cameras" && keysOwnInjector(host, device)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** The cameras in this closet that get an injector on its wall, in tag order. */
export function injectedCameras(host: WallFieldHost, closet: Closet): Device[] {
  if (closet.enclosure) return [];
  return closet.field.filter((device) => needsPoePlusPlus(host, device) && !keysOwnInjector(host, device) && !poweredAtCamera(host, device)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/**
 * The i-PRO cameras in this closet that need an 802.3at (PoE+) port: the WV-S8574L multi-sensor takes 25.4 W at most,
 * heater on, and the WV-X15302-Z1L plate camera 24.8 W (Class 4; i-PRO data sheets, whose figure is the maximum). A PoE+
 * switch port powers them, so Plot buys no power unit. EDC's Randolph design bought an i-PRO WJ-PU201P for each one on
 * the owner's switch, 9 + 2 and 9 + 1 with the PTZs (hub job 159 gap 4): the owner's switch row asks for that check.
 */
export function poePlusIproCameras(host: WallFieldHost, closet: Closet): string[] {
  const models = closet.field.filter((device) => findBlock(host.stencil, device.blockId)?.categoryId === "cameras" && !needsPoePlusPlus(host, device)).map((device) => cameraModel(host, device));
  return [...new Set(models.filter((model) => {
    const camera = CAMERAS[model];
    return camera?.maker === "i-PRO" && /802\.3at/i.test(camera.power ?? "");
  }))].sort();
}

/** Issue's words for an 802.3bt camera whose injector he hid. */
export function poePlusPlusWarning(device: Device): string {
  return `${device.name} needs 802.3bt (PoE++) power, more than the closet switch's 802.3at ports give (30 W). Show its PoE injector, or land it on an 802.3bt switch port (an existing switch that gives PoE++: say so in its words with gear set).`;
}
