import type { Device } from "../device.ts";

/**
 * Which parts of which Devices a schedule read while it was worked out, so a
 * later job can tell whether that schedule would come out the same. A Device
 * edit (one camera's Description typed in its grid) then lays out only the
 * schedules that read what changed, not all eleven: they cost 45 ms on every
 * typed cell of the Sample School (control check, 2026-10-22).
 *
 * The reads are watched, not listed by hand: each Device is handed to the
 * schedule as a Proxy that notes every property it reads (a `fields` entry by
 * its own key). A whole-Device read (spread, keys, JSON) notes the Device
 * itself. Devices are never changed in place, so equal values mean equal reads.
 */

/** "*" is the whole Device; "fields" the whole fields object; "fields?" whether it has one; "fields.x" one field; else a top-level property. */
type Read = string;

export type DeviceReads = {
  /** Every Device id, in order: one added, removed or moved in the list is a change. */
  readonly ids: string;
  /** Per Device id, each read and the value it saw. */
  readonly seen: ReadonlyMap<string, ReadonlyMap<Read, unknown>>;
};

function valueOf(device: Device, read: Read): unknown {
  if (read === "*") return device;
  if (read === "fields?") return Boolean(device.fields);
  if (read.startsWith("fields.")) return device.fields?.[read.slice(7) as keyof NonNullable<Device["fields"]>];
  return (device as unknown as Record<string, unknown>)[read];
}

const idsOf = (devices: readonly Device[]): string => devices.map((device) => device.id).join("\u0001");

/** True when every read in `reads` sees the same value in these Devices. */
export function sameReads(reads: DeviceReads, devices: readonly Device[]): boolean {
  if (idsOf(devices) !== reads.ids) return false;
  const byId = new Map(devices.map((device) => [device.id, device]));
  for (const [id, seen] of reads.seen) {
    const device = byId.get(id);
    if (!device) return false;
    for (const [read, value] of seen) if (valueOf(device, read) !== value) return false;
  }
  return true;
}

/**
 * Work something out over watched Devices: `run` gets the Devices as Proxies
 * and what it read comes back with its answer. The Proxies stop noting once
 * `run` returns, so an answer that keeps one notes nothing later.
 */
export function watchDeviceReads<T>(devices: readonly Device[], run: (watched: readonly Device[]) => T): { value: T; reads: DeviceReads } {
  const seen = new Map<string, Map<Read, unknown>>();
  let on = true;
  const note = (device: Device, read: Read): void => {
    if (!on) return;
    let mine = seen.get(device.id);
    if (!mine) seen.set(device.id, (mine = new Map()));
    if (!mine.has(read)) mine.set(read, valueOf(device, read));
  };
  const fieldProxies = new Map<object, object>();
  const watchFields = (device: Device, fields: object): object => {
    let made = fieldProxies.get(fields);
    if (!made) fieldProxies.set(fields, (made = fieldsProxy(device, fields)));
    return made;
  };
  const fieldsProxy = (device: Device, fields: object): object =>
    new Proxy(fields, {
      get: (target, key, receiver) => {
        if (typeof key === "string") note(device, `fields.${key}`);
        return Reflect.get(target, key, receiver);
      },
      has: (target, key) => {
        if (typeof key === "string") note(device, `fields.${key}`);
        return Reflect.has(target, key);
      },
      ownKeys: (target) => {
        note(device, "fields");
        return Reflect.ownKeys(target);
      },
      getOwnPropertyDescriptor: (target, key) => {
        if (typeof key === "string") note(device, `fields.${key}`);
        return Reflect.getOwnPropertyDescriptor(target, key);
      },
    });
  const watched = devices.map(
    (device) =>
      new Proxy(device, {
        get: (target, key, receiver) => {
          const value = Reflect.get(target, key, receiver);
          if (typeof key !== "string") return value;
          if (key !== "fields") {
            note(target, key);
            return value;
          }
          // The fields object is watched key by key: a schedule that reads only Location keeps when Model changes.
          note(target, "fields?");
          return value && typeof value === "object" && on ? watchFields(target, value) : value;
        },
        has: (target, key) => {
          if (typeof key === "string") note(target, key);
          return Reflect.has(target, key);
        },
        ownKeys: (target) => {
          note(target, "*");
          return Reflect.ownKeys(target);
        },
        getOwnPropertyDescriptor: (target, key) => {
          if (typeof key === "string") note(target, key);
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      }),
  );
  try {
    const value = run(watched);
    return { value, reads: { ids: idsOf(devices), seen } };
  } finally {
    on = false;
  }
}
