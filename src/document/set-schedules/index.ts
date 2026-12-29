import { rfDevices, rfSchedule } from "./rf.ts";
import { withOldTags } from "./old-tags.ts";
import { BASE_BID_WORDS, withAlternates } from "./alternate-column.ts";
import { withBuildings } from "./building-column.ts";
import type { Device } from "../device.ts";
import { accessDoors, accessSchedule } from "./access.ts";
import { avRowDevices, avSchedule } from "./av.ts";
import { bomDevices, bomSchedule } from "./bom.ts";
import { cableRunsOf, cableSchedule } from "./cable.ts";
import { cameraDevices, cameraSchedule } from "./camera.ts";
import { storageDevices, storageSchedule } from "./storage.ts";
import { clockSchedule, clockScheduleDevices } from "./clock.ts";
import { wifiDevices, wifiSchedule } from "./wifi.ts";
import { zoneSchedule, zoneScheduleDevices, ampSchedule, ampScheduleDevices, stationSchedule, stationScheduleDevices } from "./paging.ts";
import { lensSchedule, lensScheduleDevices } from "./lens.ts";
import { intrusionSchedule, intrusionScheduleDevices } from "./intrusion.ts";
import type { SetScheduleHost, SetTable } from "./table.ts";
import { demoDevices, demoSchedule, withStatusRows } from "./demo.ts";
import { isRemoved } from "../device-status.ts";
import { deviceHome, type HomeHost } from "../closet-homes.ts";
import { countedShapes, jobKey, sameJob } from "../job-key.ts";
import { movedTagNumbers } from "../links/tag-number.ts";
import { askReadsLater, noteReads, sameReads, watchDeviceReads, type DeviceReads } from "./device-reads.ts";

export * from "./table.ts";
export { accessSchedule, accessDoors } from "./access.ts";
export { avSchedule, avDevices } from "./av.ts";
export { bomSchedule } from "./bom.ts";
export { cableSchedule, cableRunsOf, bubbleCodes, compositeParts, type CableRun } from "./cable.ts";
export { cameraSchedule, cameraDevices, cameraView, cameraMounting } from "./camera.ts";

/**
 * The schedules the set prints beside the Patching Schedule. Each one has
 * its Schneider letter: I point schedules (doors and access), N cameras,
 * K intercom and paging, plus the cable schedule and the bill of materials
 * in G with Schneider's other tables.
 */
export const SET_SCHEDULE_KINDS = ["access", "camera", "storage", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "demo", "wifi", "rf"] as const;
export type SetScheduleKind = (typeof SET_SCHEDULE_KINDS)[number];

export type SetScheduleInfo = {
  readonly title: string;
  /** The Section its printed Sheets live in. */
  readonly section: string;
  /** What one row is, for the card's count. */
  readonly unit: string;
};

export const SET_SCHEDULE_INFO: { readonly [Kind in SetScheduleKind]: SetScheduleInfo } = {
  access: { title: "Access Control Point Schedule", section: "I", unit: "door" },
  camera: { title: "Camera Schedule", section: "N", unit: "camera" },
  // Beside the Camera Schedule, for a recorder job (Nov 9 audit D2).
  storage: { title: "Storage and Bandwidth", section: "N", unit: "camera group" },
  cable: { title: "Cable Schedule", section: "G", unit: "cable" },
  av: { title: "AV and Paging Schedule", section: "K", unit: "Block" },
  bom: { title: "Block Count and Bill of Materials", section: "G", unit: "line" },
  clocks: { title: "Clock Schedule", section: "K", unit: "clock" },
  stations: { title: "Station Schedule", section: "K", unit: "station" },
  amps: { title: "Amplifier Schedule", section: "K", unit: "channel" },
  zones: { title: "Paging Zone Schedule", section: "K", unit: "zone" },
  lens: { title: "LENS Block Schedule", section: "K", unit: "Block" },
  // In S, before the Intrusion Alarm Details its rows point to (Davion, 2026-11-02).
  intrusion: { title: "Intrusion Zone Schedule", section: "S", unit: "point" },
  demo: { title: "Demolition List", section: "G", unit: "Block to remove" },
  // A predictive survey's radio plan per access point (Escher SRO, hub job 154 gap 3), with the network schedules in G.
  rf: { title: "RF / Cellular / DAS Schedule", section: "G", unit: "RF device" },
  wifi: { title: "Wi-Fi Schedule", section: "G", unit: "access point" },
};

export function isSetScheduleKind(value: unknown): value is SetScheduleKind {
  return typeof value === "string" && (SET_SCHEDULE_KINDS as readonly string[]).includes(value);
}

/**
 * The set schedules worked out for the job as it stands. A paint reads the
 * open Schedule's table more than once (its grid, its Print menu, the pages
 * that print it), and each worked it out again: 5 to 40 ms apiece on the
 * Sample School (2026-10-21). Nothing in the job is changed in place, so the
 * same parts give the same tables (job-key.ts).
 */
let tables: { key: readonly unknown[]; byKind: Map<SetScheduleKind, Kept> } | null = null;

type Kept = { rest: readonly unknown[]; reads: DeviceReads; table: SetTable };

/**
 * And per schedule, across edits: the job but its Devices and Typicals, and
 * what the schedule read of each Device and Typical (device-reads.ts). A
 * camera's Description typed in its grid, or a door detail's picture changed,
 * then works out only the schedules that read it (control check, 2026-10-22).
 */
const byReads = new Map<SetScheduleKind, Kept>();

/**
 * The hand values a schedule could read: all but where he put a riser's labels and closets and what he typed
 * over a label, which only the riser page draws from. Two lists that differ in those alone are one list here,
 * so an arrow nudge of a riser label works no schedule out again (Watchung: 400 ms of every 500 ms nudge).
 */
let lastPlain: Record<string, unknown> | null = null;
function offRiser(overrides: unknown): unknown {
  if (!overrides || typeof overrides !== "object") return overrides;
  const plain = Object.fromEntries(Object.entries(overrides).filter(([name]) => !name.startsWith("riser/")));
  const was = lastPlain;
  const names = Object.keys(plain);
  if (was && Object.keys(was).length === names.length && names.every((name) => was[name] === plain[name])) return was;
  lastPlain = plain;
  return plain;
}

/**
 * A Sheet as the schedules read it: all but where its notes list sits. Plot finds the list a clear corner on the
 * first look at a Sheet (sheet/notes-settle.ts), a moment after the Sheet shows, and no schedule reads that
 * place. It made every schedule of the job work itself out again after the first edit or pick that opened a
 * Sheet: 100 ms and more on a job of 537 Devices, in the Schedules list's counts and the open grid (2026-11-10).
 * Each Sheet stands as the first one seen with its parts; a Sheet that differs only in its notes' place, or in
 * marks that are ink only (countedShapes), is that one.
 */
const sheetStands = new Map<string, { sheet: object; stand: object }>();
const NOTES_PLACE = new Set(["xIn", "yIn", "placed"]);

function sameButNotesPlace(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const names = Object.keys(a);
  if (names.length !== Object.keys(b).length) return false;
  for (const name of names) {
    if (a[name] === b[name]) continue;
    if (name === "shapes" && Array.isArray(a[name]) && Array.isArray(b[name])) {
      // A line or a pen stroke is no part of any schedule.
      if (sameJob(countedShapes(a[name]), countedShapes(b[name]))) continue;
      return false;
    }
    if (name !== "notes") return false;
    const was = a[name] as Record<string, unknown> | null;
    const now = b[name] as Record<string, unknown> | null;
    if (!was || !now || typeof was !== "object" || typeof now !== "object") return false;
    const parts = Object.keys(was);
    if (parts.length !== Object.keys(now).length || !parts.every((part) => NOTES_PLACE.has(part) || was[part] === now[part])) return false;
  }
  return true;
}

const sectionStands = new WeakMap<object, readonly unknown[]>();

/** The Sections as [letter, title, Sheets...] runs, each Sheet by its stand-in. */
function sectionsLessNotesPlace(sections: readonly unknown[]): readonly unknown[] {
  let out = sectionStands.get(sections);
  if (out) return out;
  const flat: unknown[] = [];
  for (const section of sections as readonly Record<string, unknown>[]) {
    if (!section || typeof section !== "object" || !Array.isArray(section.sheets)) {
      flat.push(section);
      continue;
    }
    for (const [name, value] of Object.entries(section)) if (name !== "sheets") flat.push(name, value);
    flat.push(section.sheets.length);
    for (const sheet of section.sheets as readonly Record<string, unknown>[]) {
      const id = sheet && typeof sheet === "object" && typeof sheet.id === "string" ? sheet.id : null;
      if (id === null) {
        flat.push(sheet);
        continue;
      }
      const known = sheetStands.get(id);
      if (known && (known.sheet === sheet || sameButNotesPlace(known.sheet as Record<string, unknown>, sheet))) {
        flat.push(known.stand);
        if (known.sheet !== sheet) sheetStands.set(id, { sheet, stand: known.stand });
      } else {
        sheetStands.set(id, { sheet, stand: sheet });
        flat.push(sheet);
      }
    }
  }
  sectionStands.set(sections, (out = flat));
  return out;
}

/** The job key with its Devices and Typicals left out. */
function restKey(host: SetScheduleHost): unknown[] {
  const key = jobKey(host);
  const pages = key.indexOf("sections");
  if (pages >= 0 && pages % 2 === 0 && Array.isArray(key[pages + 1])) key[pages + 1] = sectionsLessNotesPlace(key[pages + 1] as readonly unknown[]);
  const hand = key.indexOf("overrides");
  if (hand >= 0 && hand % 2 === 0) {
    const plain = offRiser(key[hand + 1]);
    // None left is the job before he moved anything: the first nudge keeps the schedules too.
    if (!plain || (typeof plain === "object" && Object.keys(plain).length === 0)) key.splice(hand, 2);
    else key[hand + 1] = plain;
  }
  for (const [name, list] of [["devices", host.devices], ["typicals", host.typicals]] as const) {
    const at = key.indexOf(name);
    if (at >= 0 && key[at + 1] === list) key.splice(at, 2);
  }
  // By name: the first hand value moves the job's `overrides` to its end, which is the same job in another order.
  const parts: [string, unknown][] = [];
  for (let at = 0; at < key.length; at += 2) if (key[at + 1] !== undefined) parts.push([String(key[at]), key[at + 1]]);
  return parts.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).flat();
}

/**
 * Two job keys whose parts are the same, or are lists of the same things: an
 * edit hands back new Sections and Groups lists holding the very same
 * Sections and Groups (model.ts pruneDocument), which changes nothing printed.
 */
function sameRest(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((part, index) => {
    const other = b[index];
    if (part === other) return true;
    return Array.isArray(part) && Array.isArray(other) && part.length === other.length && part.every((item, at) => item === other[at]);
  });
}

/**
 * Off in a process that lays the schedules out once and exits (the `plot`
 * command): noting every read through Proxies only pays when a later edit asks
 * again, and it was a third of a write's schedule time on Watchung.
 */
let readsWatched = true;
export function watchScheduleReads(on: boolean): void {
  readsWatched = on;
  askReadsLater(on);
}
const unwatched = new Map<SetScheduleKind, SetTable>();

/**
 * What several schedules read, each worked out in a turn of its own before the first of them: the Devices' closets,
 * the cable tags' numbers and the cable runs. In one turn with a schedule they held a key pressed meanwhile for 400 ms
 * on a job of 1,825 Devices.
 */
const WARM_FIRST: readonly ((host: SetScheduleHost) => unknown)[] = [
  (host) => host.devices[0] && deviceHome(host as unknown as HomeHost, host.devices[0]),
  (host) => movedTagNumbers(host as unknown as Parameters<typeof movedTagNumbers>[0]),
  cableRunsOf,
];
let warmed: { key: readonly unknown[]; step: number } | null = null;

/**
 * Work out one schedule nothing has asked for yet, for idle time (main.ts warmSoon): the first pick after a job
 * opens asks where its Devices show, which reads every schedule on a Sheet, and on Watchung that first click
 * waited 300 ms for them. False when all are worked out for the job as it stands.
 */
export function warmNextSetSchedule(host: SetScheduleHost): boolean {
  if (!readsWatched) return false;
  const key = jobKey(host);
  if (!warmed || !sameJob(warmed.key, key)) warmed = { key, step: 0 };
  const step = WARM_FIRST[warmed.step];
  if (step) {
    warmed.step += 1;
    step(host);
    return true;
  }
  const known = tables && sameJob(tables.key, key) ? tables.byKind : null;
  const next = SET_SCHEDULE_KINDS.find((kind) => !known?.has(kind));
  if (!next) return false;
  setScheduleOf(host, next);
  return true;
}

export function setScheduleOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  const key = jobKey(host);
  if (!tables || !sameJob(tables.key, key)) {
    tables = { key, byKind: new Map() };
    unwatched.clear();
  }
  if (!readsWatched) {
    const known = unwatched.get(kind);
    if (known) return known;
    const table = workOut(host, kind);
    unwatched.set(kind, table);
    return table;
  }
  let kept = tables.byKind.get(kind);
  if (!kept) {
    const rest = restKey(host);
    const was = byReads.get(kind);
    if (was && sameRest(was.rest, rest) && sameReads(was.reads, host)) {
      kept = was;
    } else {
      const made = watchDeviceReads(host, (watched) => workOut(watched, kind));
      kept = { rest, reads: made.reads, table: made.value };
      byReads.set(kind, kept);
    }
    tables.byKind.set(kind, kept);
  }
  noteReads(kept.reads);
  return kept.table;
}

function workOut(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  // The cable schedule, the BOM and the Demolition List read status themselves; the Device schedules mark it (demo.ts).
  if (kind === "bom" || kind === "storage") return tableOf(host, kind);
  // Each Building's rows together, under a Building column, on a job of more than one (KAL-672).
  // Its rows say which bid each run is priced in too, as the Device schedules do (blind test set 9 job 04 round 3).
  if (kind === "cable") return withBuildings(host, withAlternates(host, tableOf(host, kind), BASE_BID_WORDS));
  if (kind === "demo") return withBuildings(host, withOldTags(host, tableOf(host, kind)));
  // A Device schedule with an add alternate says which bid each row is priced in (alternate-column.ts).
  return withBuildings(host, withAlternates(host, withOldTags(host, withStatusRows(host, tableOf(host, kind)))));
}

function tableOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  switch (kind) {
    case "access":
      return accessSchedule(host);
    case "camera":
      return cameraSchedule(host);
    case "storage":
      return storageSchedule(host);
    case "cable":
      return cableSchedule(host);
    case "av":
      return avSchedule(host);
    case "bom":
      return bomSchedule(host);
    case "clocks":
      return clockSchedule(host);
    case "stations":
      return stationSchedule(host);
    case "amps":
      return ampSchedule(host);
    case "zones":
      return zoneSchedule(host);
    case "lens":
      return lensSchedule(host);
    case "intrusion":
      return intrusionSchedule(host);
    case "demo":
      return demoSchedule(host);
    case "wifi":
      return wifiSchedule(host);
    case "rf":
      return rfSchedule(host);
  }
}

/** The Devices a schedule has a row for: what the sync check reads. */
export function devicesOnSetSchedule(host: SetScheduleHost, kind: SetScheduleKind): Device[] {
  const listed = devicesOf(host, kind);
  return kind === "demo" ? listed : listed.filter((device) => !isRemoved(device));
}

function devicesOf(host: SetScheduleHost, kind: SetScheduleKind): Device[] {
  switch (kind) {
    case "access":
      return accessDoors(host).flatMap((door) => door.members);
    case "camera":
      return cameraDevices(host);
    case "storage":
      return storageDevices(host);
    case "cable": {
      const ids = new Set(cableRunsOf(host).map((run) => run.deviceId));
      return host.devices.filter((device) => ids.has(device.id));
    }
    case "av":
      return avRowDevices(host);
    case "bom":
      return bomDevices(host);
    case "clocks":
      return clockScheduleDevices(host);
    case "stations":
      return stationScheduleDevices(host);
    case "amps":
      return ampScheduleDevices(host);
    case "zones":
      return zoneScheduleDevices(host);
    case "lens":
      return lensScheduleDevices(host);
    case "intrusion":
      return intrusionScheduleDevices(host);
    case "demo":
      return demoDevices(host);
    case "wifi":
      return wifiDevices(host);
    case "rf":
      return rfDevices(host);
  }
}
