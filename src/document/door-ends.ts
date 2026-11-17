import { findCableType, type CableType } from "./cable-types.ts";
import type { CableItem } from "./device-links.ts";
import type { Device } from "./device.ts";
import { findTypical, type Typical } from "./typicals.ts";
import { exitReaderCableCodes } from "./exit-readers.ts";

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

/**
 * A door leg that starts in its junction box (SE-011 B4's D1 and E1, to the push button or motion sensor): it runs a few
 * feet at the door, never to a closet. The bubble still names it ("L,D1"); the riser's count (blind test 01, round 3
 * bug 3) and its branch tick (round 4 bug 4) do not.
 */
export function startsAtTheBox(host: { readonly typicals: readonly Typical[] }, device: Device, code: string): boolean {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const named = (typical?.wiring?.cables ?? []).filter((cable) => cable.code.toUpperCase() === code.toUpperCase());
  return named.length > 0 && named.every((cable) => cable.inBox === true);
}

/**
 * The cables a Device runs to its closet: not those that end at its door or start in its box. An exit reader runs only
 * the cables that reach its reader (exit-readers.ts); a composite its wiring does not name ("L") still runs.
 */
export function homeRunItems(host: { readonly typicals: readonly Typical[]; readonly cableTypes: readonly CableType[] }, device: Device, items: readonly CableItem[], exitReader = false): CableItem[] {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const reader = exitReader ? exitReaderCableCodes(typical) : null;
  const named = new Set((typical?.wiring?.cables ?? []).map((cable) => cable.code.toUpperCase()));
  return homeBound(host, device, items).filter((item) => {
    const code = findCableType(host.cableTypes, item.cableTypeId)?.code ?? "";
    if (startsAtTheBox(host, device, code)) return false;
    // An existing twin (D1X) stands for the cable it was made from (D1).
    const base = /X$/i.test(code) && named.has(code.slice(0, -1).toUpperCase()) ? code.slice(0, -1) : code;
    if (base !== code && startsAtTheBox(host, device, base)) return false;
    return !reader || !named.has(base.toUpperCase()) || reader.has(base);
  });
}
