import type { Device } from "../device.ts";
import { deviceTypical } from "../view-cone-resolve.ts";
import { isWork } from "../device-status.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import type { WallFieldHost } from "../wall-fields/closets.ts";

/**
 * A door's security relay in the closet: Verkada's ACC-IOX-RELAY, which A39 puts in the IDF on the secure side (EDC's
 * Beaufort County Schools design, first issue: "Two (2) Verkada ACC-IOX-RELAY installed here [the IDF]", WHS Design.pdf
 * IDF note, SOW 3A and 4A). The intercom's G1 (RS-485) and the strike's L4 (18/2) end on it, so the wall layout, G01's
 * Equipment to fit and Terminations, and the riser show where they land (blind test 2 round 2, gap 1). Its 12 VDC supply
 * hangs beside it, by others: EDC's issue has the wiring sub "Provide 12V power feed as required for the relays".
 *
 * The Bill of Materials buys the relay with the intercom and lists the supply (bom.ts), so both boxes are `inTypical`:
 * the wall shows where they hang and buys nothing twice.
 */

/** Verkada ACC-IOX-RELAY datasheet p.1: 3.1 x 1.2 in, 1.9 in long; 10 to 13.6 VDC in, 20 W max. */
export const SECURITY_RELAY: Equipment = {
  id: "ACC-IOX-RELAY", kind: "relay", label: "Security Relay", maker: "Verkada", description: "Security Relay, for the Intercom's Door Release",
  // No power words: it runs on its own 12 VDC supply, which takes the 120 VAC row (it draws 20 W at most).
  partNumber: "ACC-IOX-RELAY", size: { h: 3.1, w: 1.2, d: 1.9 },
};

/** The relay's 12 VDC supply (relay install guide p.6: ACC-WA-30W/12V or another 12 VDC 30 W supply). A plug-in brick. */
export const RELAY_SUPPLY: Equipment = {
  id: "RELAY-12VDC", kind: "dcSupply", label: "12 VDC Supply", maker: "", description: "12 VDC Supply for the Security Relay, 30 W, such as Verkada's ACC-WA-30W/12V",
  partNumber: "", size: { h: 0, w: 0, d: 0 }, power: "Plug-in, 120 VAC",
};

const TO_RELAY = /ACC-IOX-RELAY|security relay/i;

/** The cables of a Device's Typical that end on a security relay, each with the relay terminals it lands on. */
export function relayCables(host: Pick<WallFieldHost, "typicals" | "stencil">, device: Device): { code: string; at: string }[] {
  const typical = deviceTypical(host as Parameters<typeof deviceTypical>[0], device);
  return (typical?.wiring?.cables ?? []).filter((cable) => TO_RELAY.test(cable.home ?? "")).map((cable) => ({ code: cable.code, at: Object.values(cable.homeTerminals ?? {}).join(", ") }));
}

export type RelayBox = { readonly equipment: Equipment; readonly tag: string; readonly key: string; readonly byOthers: boolean; readonly lands: readonly { deviceId: string; tag: string; code: string; at: string }[] };

/** One relay and one supply for each door homed here whose Typical ends cables on a security relay (one relay a TD53). */
export function relayBoxes(host: Pick<WallFieldHost, "typicals" | "stencil">, doors: readonly Device[]): RelayBox[] {
  const out: RelayBox[] = [];
  let n = 0;
  for (const device of doors) {
    if (!isWork(device)) continue;
    const cables = relayCables(host, device);
    if (cables.length === 0) continue;
    n += 1;
    out.push({ equipment: SECURITY_RELAY, tag: `SR-${n}`, key: `relay:${device.id}`, byOthers: false, lands: cables.map((cable) => ({ deviceId: device.id, tag: device.name, code: cable.code, at: cable.at })) });
    out.push({ equipment: RELAY_SUPPLY, tag: `PS-SR-${n}`, key: `relay-ps:${device.id}`, byOthers: true, lands: [] });
  }
  return out;
}
