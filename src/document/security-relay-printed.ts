import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { doorHasNoLock } from "./door-takeover.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import { intercomWiresRelay, takesSecurityRelay, withSecurityRelay } from "./typical-gen/presets/security-relay.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { partQty, type Typical, type TypicalPart } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

type RelayHost = Parameters<typeof deviceTypical>[0] & { readonly devices: readonly Device[] };

/** The Verkada intercom a door Typical buys (TD53, TD33, TK74, TS12), or null. */
function boughtIntercom(typical: Typical | null | undefined): string | null {
  const row = typical?.parts.find((part) => /^verkada$/i.test(part.maker.trim()) && /^T[DKS]\d{2}\b/i.test(part.partNumber.trim()) && partQty(part) > 0 && !part.byOthers && !part.existing);
  return row ? row.partNumber.trim().toUpperCase() : null;
}

/**
 * True when the Bill of Materials buys Verkada's security relay (ACC-IOX-RELAY) for this Device: a Verkada intercom
 * door the job works on, whose Typical keys no IOX row of its own, on a door with a lock (Berje Carteret, hub job 136
 * gap 5; Hardyston 129: EDC buys one a door). Not for an intercom whose wiring releases nothing through its relay (an
 * intercom on PoE alone that unlocks a panel door through Command; blind test set 4 job 02 bug 1).
 */
export function buysSecurityRelay(host: RelayHost, device: Device): boolean {
  const typical = deviceTypical(host, device);
  if (!isWork(device) || typical?.kind !== "door" || !boughtIntercom(typical)) return false;
  const wiring = typicalWiring(typical);
  if (wiring && !intercomWiresRelay(wiring)) return false;
  // A45: the TD53 is the door's own controller and its relay 1 only triggers the lock supply in the closet, which sits
  // on the secure side; EDC's Norwood design and calculator buy no security relay for it (blind test set 4 job 02, gap 1).
  if (wiring?.noSecurityRelay) return false;
  return !typical.parts.some((row) => /^ACC-IOX/i.test(row.partNumber)) && !doorHasNoLock(device);
}

const RELAY_ROW: Omit<TypicalPart, "key"> = { description: "Security Relay, for the Intercom's Door Release", maker: "Verkada", partNumber: "ACC-IOX-RELAY", byOthers: false };

/**
 * The door Typical as its detail prints, with the security relay the Bill of Materials buys for it drawn in the door's
 * box and keyed in its parts list (blind test 2 job 09 bug 2: the BOM bought an ACC-IOX-RELAY that A9's detail did
 * not draw). Unchanged when no Device on it buys one, or its wiring has no release pair on the intercom's relay 1.
 */
export function withBoughtSecurityRelay(host: RelayHost, typical: Typical): Typical {
  const wiring = typicalWiring(typical);
  if (typical.kind !== "door" || !wiring || !takesSecurityRelay(wiring)) return typical;
  // A Device on its Block's own Typical counts too, when the host has the stencil to find it.
  const onIt = (device: Device) => (device.typical?.kind === "ref" ? device.typical.typicalId === typical.id : !device.typical && !!host.stencil && deviceTypical(host, device)?.id === typical.id);
  const users = (host.devices ?? []).filter(onIt);
  if (!users.some((device) => buysSecurityRelay(host, device))) return typical;
  const drawn = withSecurityRelay(wiring);
  const key = keyNumbers(drawn).get("SR");
  if (!key) return typical;
  const shifted = typical.parts.map((row) => (row.key >= key ? { ...row, key: row.key + 1 } : row));
  const parts = [...shifted.filter((row) => row.key < key), { key, ...RELAY_ROW }, ...shifted.filter((row) => row.key > key)];
  const notes = drawn.notes?.paragraphs.slice(wiring.notes?.paragraphs.length ?? 0) ?? [];
  return { ...typical, parts, notes: [...typical.notes, ...notes], wiring: drawn };
}
