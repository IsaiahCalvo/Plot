import { deviceField, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { typicalCode, type Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import type { PartSpec } from "./typical-gen/types.ts";

type Host = Parameters<typeof deviceTypical>[0] & { readonly devices: readonly Device[] };

/**
 * A Device whose Model names another intercom than its Typical draws: a TD52 typed on A45, which draws, keys and mounts
 * a TD53. The Bill of Materials buys the Model with the Typical's TD53 mounts, and the detail draws the TD53 (blind test
 * set 4 job 02, bug 2). `device set` and job check say so.
 */
export type ModelClash = { readonly tag: string; readonly deviceId: string; readonly model: string; readonly drawn: string; readonly typical: string };

/** The model code in a product's words: "Verkada TD53" is TD53, "TD52-HW" is TD52. */
function modelCode(words: string): string {
  const token = words.trim().split(/\s+/).find((word) => /[A-Za-z]/.test(word) && /\d/.test(word)) ?? "";
  return token.toUpperCase().replace(/-HW$/, "").replace(/[^A-Z0-9-]/g, "");
}

/** The intercom part a door Typical draws, when it draws one. */
function drawnIntercom(typical: Typical | null): PartSpec | undefined {
  const wiring = typical ? typicalWiring(typical) : null;
  return wiring?.parts.find((part) => part.kind === "intercom" && !part.existing && !part.byOthers);
}

export function intercomModelClash(host: Host, device: Device): ModelClash | null {
  const model = modelCode(deviceField(device, "model"));
  if (!model) return null;
  const typical = deviceTypical(host, device);
  const part = drawnIntercom(typical);
  const drawn = modelCode(part?.productId ?? "");
  if (!typical || !drawn || model === drawn || model.startsWith(drawn) || drawn.startsWith(model)) return null;
  return { tag: device.name, deviceId: device.id, model, drawn, typical: typicalCode(typical) };
}

export function intercomModelClashes(host: Host): ModelClash[] {
  return host.devices.filter(isWork).flatMap((device) => intercomModelClash(host, device) ?? []);
}

export function modelClashText(clash: ModelClash): string {
  return `${clash.tag}'s Model says ${clash.model}, but its Typical ${clash.typical} draws a ${clash.drawn}, so the Bill of Materials buys a ${clash.model} with ${clash.drawn} parts. Set the Model to ${clash.drawn}, or give it a Typical made for the ${clash.model}.`;
}

/**
 * A reader and an intercom on one door, each on a Typical that buys the door's lock: an intercom on A45 is the door's
 * own controller, with its strikes, REX and contacts, so a reader on A44 at the same door buys them all again, and a
 * door license besides (blind test set 4 job 02, bug 3: four strikes, two REX and two supply outputs for one pair).
 */
export type DoubleDoor = { readonly door: string; readonly reader: string; readonly intercom: string; readonly deviceId: string };

const LOCK_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);

/** True when the Typical buys a new lock for its door (a strike, lock, maglock or exit device of its own). */
function buysLock(typical: Typical | null): boolean {
  const wiring = typical ? typicalWiring(typical) : null;
  return !!wiring && wiring.parts.some((part) => LOCK_KINDS.has(part.kind) && !part.existing && !part.byOthers);
}

const hasPart = (typical: Typical | null, kind: string) => !!typical && !!typicalWiring(typical)?.parts.some((part) => part.kind === kind && !part.existing);

export function doubleControlledDoors(host: Host): DoubleDoor[] {
  const byDoor = new Map<string, Device[]>();
  for (const device of host.devices) {
    const door = deviceField(device, "door").trim();
    if (!door || !isWork(device)) continue;
    const typical = deviceTypical(host, device);
    if (typical?.kind !== "door" || !buysLock(typical)) continue;
    const key = door.toLowerCase();
    byDoor.set(key, [...(byDoor.get(key) ?? []), device]);
  }
  const out: DoubleDoor[] = [];
  for (const devices of byDoor.values()) {
    const intercom = devices.find((device) => hasPart(deviceTypical(host, device), "intercom"));
    const reader = devices.find((device) => device !== intercom && hasPart(deviceTypical(host, device), "cardReader") && !hasPart(deviceTypical(host, device), "intercom"));
    if (intercom && reader) out.push({ door: deviceField(intercom, "door").trim(), reader: reader.name, intercom: intercom.name, deviceId: intercom.id });
  }
  return out;
}

export function doubleDoorText(item: DoubleDoor): string {
  return `${item.reader} and ${item.intercom} both control door ${item.door}, and each Typical buys its lock, so the Bill of Materials buys the door's hardware twice. Keep one: the intercom runs the door on its own, or give the intercom a Typical with no lock.`;
}
