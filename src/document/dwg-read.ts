/**
 * DWG floor plans. acadrust (MPL-2.0, used unmodified), built to WebAssembly in vendor/dwg/,
 * turns the DWG into a DXF, and the DXF reader takes it from there (units, PDF, scale, snaps).
 * The 3 MB reader loads only when someone opens a DWG. In the browser it runs in a worker
 * made for that one file, so a file that crashes the reader can't break the next one.
 */

import { isLoadFailure } from "../shell/load-failure.ts";
import { READER_NOT_LOADED } from "./dwg-words.ts";
import { looksLikeDwg } from "./dxf-tags.ts";

/** The DWG versions the reader reads, with the AutoCAD release that saves each one. */
export const DWG_READS: Readonly<Record<string, string>> = {
  AC1009: "R12", AC1012: "R13", AC1014: "R14", AC1015: "2000", AC1018: "2004",
  AC1021: "2007", AC1024: "2010", AC1027: "2013", AC1032: "2018",
};
/** Older DWG versions, by the AutoCAD release that saved them. */
const OLDER: Readonly<Record<string, string>> = {
  "MC0.0": "1.1", "AC1.2": "1.2", "AC1.40": "1.40", "AC1.50": "2.0", "AC2.10": "2.10",
  AC1001: "2.2", AC1002: "2.5", AC1003: "2.6", AC1004: "R9", AC1006: "R10",
};

export const DWG_DAMAGED = "Plot can't read that DWG. It may be damaged. Open it in CAD, run Recover, save it, and try again.";
export const DWG_TOO_NEW = "That DWG is newer than Plot can read. Save it from CAD as DWG 2018 or older, or as DXF, and try again.";
export const dwgTooOld = (release: string): string =>
  `Plot can't open DWG files from AutoCAD ${release}. Save it from CAD as DWG 2000 or later, or as DXF, and try again.`;

/** The version a DWG starts with, such as "AC1032", or null. */
export function dwgVersion(bytes: Uint8Array): string | null {
  if (!looksLikeDwg(bytes)) return null;
  return String.fromCharCode(...bytes.subarray(0, 6)).replace(/[^\x21-\x7e].*$/, "");
}

/** The words for a DWG the reader turned down, by its version. */
function refusal(version: string | null): string {
  if (version && OLDER[version]) return dwgTooOld(OLDER[version]!);
  const number = version?.match(/^AC(\d{4})$/)?.[1];
  if (number && Number(number) > 1032) return DWG_TOO_NEW;
  return DWG_DAMAGED;
}

/** What the reader gives back: the drawing as DXF bytes, and how many records it left out. */
export type DwgDxf = { readonly dxf: Uint8Array; readonly skipped: number; readonly version: string };
type Converted = { readonly dxf: Uint8Array; readonly skipped: number };

/** Turn a DWG into DXF bytes. Throws plain words when the version is one the reader can't take, or the file is damaged. */
export async function dwgToDxf(bytes: Uint8Array): Promise<DwgDxf> {
  const version = dwgVersion(bytes);
  if (!version) throw new Error(DWG_DAMAGED);
  if (!/^AC1\d{3}$/.test(version)) throw new Error(refusal(version));
  let made: Converted;
  try {
    made = typeof window !== "undefined" && typeof Worker !== "undefined" ? await inWorker(bytes) : await inNode(bytes);
  } catch (error) {
    // Plot's own reader did not load. His DWG may be fine.
    if (error instanceof Error && isLoadFailure(error.message)) throw error;
    throw new Error(refusal(version));
  }
  return { ...made, version };
}

/** A DXF error about a converted DWG, worded for the DWG the person picked. `skipped`: the parts the reader left out. */
export function dwgWords(error: unknown, skipped = 0): Error {
  const words = error instanceof Error ? error.message : String(error);
  // Its parts are there but can't be read: the layers are not to blame.
  if (skipped > 0 && /nothing Plot can draw/.test(words)) return new Error(DWG_DAMAGED);
  return new Error(words.replace(/\b([Tt])hat DXF\b/g, "$1hat DWG"));
}

function inWorker(bytes: Uint8Array): Promise<Converted> {
  const worker = new Worker(new URL("./dwg-worker.ts", import.meta.url), { type: "module" });
  return new Promise<Converted>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<Converted | { error: string }>) => {
      worker.terminate();
      if ("error" in event.data) reject(new Error(event.data.error));
      else resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      // An event with no message: the worker's own script did not load.
      reject(new Error(event.message || READER_NOT_LOADED));
    };
    worker.postMessage(bytes.slice());
  });
}

// Node (the plot command, tests): a fresh copy of the glue for each file, since a crash
// inside the reader can leave its memory half-written.
const VENDOR = "../../vendor/dwg/";
const NODE_FS = "node:fs/promises";
let compiled: Promise<WebAssembly.Module> | null = null;
let loads = 0;

async function inNode(bytes: Uint8Array): Promise<Converted> {
  const base = new URL(VENDOR, import.meta.url);
  compiled ??= import(/* @vite-ignore */ NODE_FS).then(async (fs: typeof import("node:fs/promises")) => WebAssembly.compile(await fs.readFile(new URL("plot_dwg_bg.wasm", base))));
  const module = await compiled;
  loads += 1;
  const glue = (await import(/* @vite-ignore */ new URL(`plot_dwg.js?copy=${loads}`, base).href)) as typeof import("../../vendor/dwg/plot_dwg.js");
  glue.initSync({ module });
  const dxf = glue.dwg_to_dxf(bytes);
  return { dxf, skipped: glue.last_skipped() };
}
