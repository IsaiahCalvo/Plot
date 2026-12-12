import { deviceField, poeMasterStation, type Device, type Stencil } from "./device.ts";
import type { CableType } from "./cable-types.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { productNamedIn } from "./systems/products.ts";
import { isVerkadaDeskModel } from "./desk-station.ts";

/**
 * The cable a Device on no Typical takes by default when its Model names a PoE product: one CAT 6 (A1) home to the
 * closet switch. A Nyquist NQ-ZPMS-G2 gooseneck mic placed on a hand-made PH Block (`block add --figure deskStation`)
 * had no Typical and no cable, so the riser printed "Cable not set" (blind test 2 job 08, round 2 bug 2). EDC runs a
 * CAT 6 to the gooseneck from the head-end switch (OWNCS Nyquist PA, Rev G, p.6 and p.7), and Bogen powers it by PoE
 * (NQ-ZPMS-G2 information sheet). CAT 6 is A1 (Isaiah's cabling rules). Verkada's iPad desk station runs on Wi-Fi and
 * takes none. An intercom master station (Aiphone IX-MV7-W) takes its cable from the door station's instead
 * (stationCableStep in commands-device.ts: CAT 6A when the IX-DV runs on CAT 6A). Null: no default.
 */
export function poeStationCable(host: { readonly stencil: Stencil; readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[] }, device: Device): string | null {
  if (device.cable && device.cable.kind !== "blank") return null;
  if (deviceTypical(host, device)) return null;
  const model = deviceField(device, "model");
  if (!model.trim() || isVerkadaDeskModel(model) || poeMasterStation(model)) return null;
  const product = productNamedIn(model);
  if (!product?.poeW) return null;
  const cat6 = host.cableTypes.find((type) => type.code.toUpperCase() === "A1" && !type.existing);
  return cat6 ? cat6.code : null;
}
