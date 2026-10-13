import { findCableType, type CableType } from "./cable-types.ts";
import type { CableItem } from "./device-links.ts";
import type { Device } from "./device.ts";
import { findTypical, type Typical } from "./typicals.ts";

/**
 * Cables that end on the Device itself, at the door: A9's door contact and REX land on the
 * intercom's own inputs ("To Video Intercom"), so they never reach a closet (bughunt 16). The
 * Cable Schedule already says so; the riser's groups and the closet's Incoming Cables leave them
 * out too (bughunt 17). A code the Typical's wiring does not name (a composite "L") still runs home.
 */
export function endsAtTheDoor(host: { readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[] }, device: Device, code: string): boolean {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const named = (typical?.wiring?.cables ?? []).filter((cable) => cable.code.toUpperCase() === code.toUpperCase());
  // D2's relay pair runs from the intercom to the gate operator beside it (bughunt 23): it ends at the gate too.
  return named.length > 0 && named.every((cable) => /^\s*(to\s+)?((video\s+)?intercom|(slide\s+)?gate\s+operator)\b/i.test(cable.home ?? ""));
}

/** A Device's cable items, less the ones that end at its door. */
export function homeBound(host: { readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[] }, device: Device, items: readonly CableItem[]): CableItem[] {
  return items.filter((item) => !endsAtTheDoor(host, device, findCableType(host.cableTypes, item.cableTypeId)?.code ?? ""));
}
