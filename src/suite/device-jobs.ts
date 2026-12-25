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

let importer: ((file: File) => Promise<string>) | null = null;

/** The way back in for the jobs file: answers with what came in, in words. */
export function setDeviceJobsImporter(next: ((file: File) => Promise<string>) | null): void {
  importer = next;
}

export function deviceJobsImporter(): ((file: File) => Promise<string>) | null {
  return importer;
}

export function deviceJobsReader(): (() => Promise<DeviceJobsFile | null>) | null {
  return reader;
}
