import { deviceField, findBlock, type Device } from "../device.ts";
import { CAMERAS } from "../typical-gen/camera-catalog.ts";
import { modelOfStorageSku } from "../typical-gen/camera-lens.ts";
import { deviceTypical, typicalCamera } from "../view-cone-resolve.ts";
import type { Closet, WallFieldHost } from "./closets.ts";

/**
 * Verkada's four-head multisensors and PTZ take 802.3bt (PoE++) power: the
 * CH53-E and CH63-E 35 W with IR, 51 W in extended temperature; the CH52-E
 * 27.7 W with IR; the CP63-E 48 W (each datasheet, read 2026-11-03). EDC's
 * closet switches give 802.3at only (HPE Aruba JL675A and Meraki MS130 are
 * Class 4, 30 W a port), so each such camera takes Verkada's ACC-POE-90W-NA
 * injector on the closet wall, as YMCA Camp Mason's survey and Varisco's
 * calculator buy it. A pole's NetWay has 802.3bt ports itself, so a pole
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
  return modelOfStorageSku(product.replace(/^Verkada\s+/i, "").trim());
}

/** True when the camera needs 802.3bt power (its catalog power names it). */
export function needsPoePlusPlus(host: WallFieldHost, device: Device): boolean {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return false;
  return /802\.3bt/i.test(CAMERAS[cameraModel(host, device)]?.power ?? "");
}

function keysOwnInjector(host: WallFieldHost, device: Device): boolean {
  const typical = deviceTypical(host as never, device);
  return !!typical && (typical.parts.some((row) => INJECTOR_PART.test(row.partNumber)) || (typical.wiring?.parts ?? []).some((part) => INJECTOR_PART.test(part.productId.replace(/^Verkada\s+/i, ""))));
}

/** The cameras in this closet that get an injector on its wall, in tag order. */
export function injectedCameras(host: WallFieldHost, closet: Closet): Device[] {
  if (closet.enclosure) return [];
  return closet.field.filter((device) => needsPoePlusPlus(host, device) && !keysOwnInjector(host, device)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/** Issue's words for an 802.3bt camera whose injector he hid. */
export function poePlusPlusWarning(device: Device): string {
  return `${device.name} needs 802.3bt (PoE++) power, more than the closet switch's 802.3at ports give (30 W). Show its PoE injector, or land it on an 802.3bt switch port.`;
}
