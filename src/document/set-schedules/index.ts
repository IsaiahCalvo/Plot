import type { Device } from "../device.ts";
import { accessDoors, accessSchedule } from "./access.ts";
import { avDevices, avSchedule } from "./av.ts";
import { bomDevices, bomSchedule } from "./bom.ts";
import { cableRunsOf, cableSchedule } from "./cable.ts";
import { cameraDevices, cameraSchedule } from "./camera.ts";
import { clockSchedule, clockScheduleDevices } from "./clock.ts";
import { zoneSchedule, zoneScheduleDevices, ampSchedule, ampScheduleDevices, stationSchedule, stationScheduleDevices } from "./paging.ts";
import { lensSchedule, lensScheduleDevices } from "./lens.ts";
import type { SetScheduleHost, SetTable } from "./table.ts";
import { demoDevices, demoSchedule, withStatusRows } from "./demo.ts";
import { isRemoved } from "../device-status.ts";
import { jobKey, sameJob } from "../job-key.ts";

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
export const SET_SCHEDULE_KINDS = ["access", "camera", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "demo"] as const;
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
  cable: { title: "Cable Schedule", section: "G", unit: "cable" },
  av: { title: "AV and Paging Schedule", section: "K", unit: "Device" },
  bom: { title: "Device Count and Bill of Materials", section: "G", unit: "line" },
  clocks: { title: "Clock Schedule", section: "K", unit: "clock" },
  stations: { title: "Station Schedule", section: "K", unit: "station" },
  amps: { title: "Amplifier Schedule", section: "K", unit: "channel" },
  zones: { title: "Paging Zone Schedule", section: "K", unit: "zone" },
  lens: { title: "LENS Device Schedule", section: "K", unit: "Device" },
  demo: { title: "Demolition List", section: "G", unit: "Device to remove" },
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
let tables: { key: readonly unknown[]; byKind: Map<SetScheduleKind, SetTable> } | null = null;

export function setScheduleOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  const key = jobKey(host);
  if (!tables || !sameJob(tables.key, key)) tables = { key, byKind: new Map() };
  let table = tables.byKind.get(kind);
  if (!table) {
    // The cable schedule, the BOM and the Demolition List read status themselves; the Device schedules mark it (demo.ts).
    table = kind === "cable" || kind === "bom" || kind === "demo" ? tableOf(host, kind) : withStatusRows(host, tableOf(host, kind));
    tables.byKind.set(kind, table);
  }
  return table;
}

function tableOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  switch (kind) {
    case "access":
      return accessSchedule(host);
    case "camera":
      return cameraSchedule(host);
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
    case "demo":
      return demoSchedule(host);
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
    case "cable": {
      const ids = new Set(cableRunsOf(host).map((run) => run.deviceId));
      return host.devices.filter((device) => ids.has(device.id));
    }
    case "av":
      return avDevices(host);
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
    case "demo":
      return demoDevices(host);
  }
}
