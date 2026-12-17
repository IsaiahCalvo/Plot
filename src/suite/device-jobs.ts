/**
 * The jobs saved in this browser (the hosted Plot keeps them in IndexedDB),
 * for "Download my data" to add under "Plot jobs on this device/". The hosted
 * Plot's entry (demo/site-entry.ts) hands in the reader; a Plot that keeps its
 * jobs on the computer's disk has none, and its ZIP has no such folder.
 */
import type { DeviceJobsFile } from "./account-export.ts";

let reader: (() => Promise<DeviceJobsFile | null>) | null = null;

export function setDeviceJobsReader(next: (() => Promise<DeviceJobsFile | null>) | null): void {
  reader = next;
}

export function deviceJobsReader(): (() => Promise<DeviceJobsFile | null>) | null {
  return reader;
}
