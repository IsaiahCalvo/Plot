import { deviceField, type Device } from "../device.ts";
import { isFuture, isRemoved } from "../device-status.ts";
import { cameraOptics } from "../view-cone-resolve.ts";
import type { CameraLens } from "../typical-gen/camera-lens.ts";
import { CAMERAS } from "../typical-gen/camera-catalog.ts";
import { cameraDevices } from "./camera.ts";
import type { SetColumn, SetRow, SetScheduleHost, SetTable } from "./table.ts";

/**
 * The Storage and Bandwidth table EDC's Visio sets print beside the plan for a
 * recorder job (Calvary Old Bridge: 23 cameras, 140.6 Mbps, 41.38 TB; Nov 9
 * audit D2). One row per camera kind and recording setting, as that
 * calculator's rows are: Qty, Resolution, Compression, Data Rate, FPS, Motion,
 * Days, then Bandwidth and Storage worked out.
 *
 * The calculator's own sums, checked against every row of the Calvary table:
 * Bandwidth (Mbps) = Qty x Data Rate (Kbps) / 1000, and Storage (GB) =
 * Bandwidth x Motion x Days x 86,400 s / 8 (16 x 7068 Kbps = 113.09 Mbps, at
 * 100 % for 30 days 36,640.51 GB; 4 x 3010 at 40 % = 1,560.38 GB).
 *
 * Verkada cameras keep their video on the camera (and its cloud), so they need
 * no recorder storage: their rows carry Verkada's published stream rate, for
 * the network, and "On camera" for storage, and stay out of the storage total.
 */

/** Seconds in a day: the calculator records around the clock. */
const SECONDS_A_DAY = 86_400;

/** What a camera records at when he types nothing: the Calvary calculator's own setting on most rows. */
export const DEFAULT_FPS = 10;
export const DEFAULT_MOTION = 100;
export const DEFAULT_DAYS = 30;

/**
 * Average H.265 data rates by resolution and frame rate, only the ones EDC's
 * storage calculator printed on the Calvary Old Bridge design (Apr 2026). Any
 * other camera or frame rate needs its data rate typed (Data Rate on the
 * Camera Schedule, or plot device set --recordKbps).
 */
const RATES: Readonly<Record<string, number>> = { "4K@10": 7068, "4K@15": 9486, "5M@10": 3010 };

/**
 * Verkada's published video rates, Kbps, read 2026-11-09 from help.verkada.com:
 * "Modify High Quality Video Bitrates" (the HQ presets; Enhanced is the default,
 * variable, and its figure is the ceiling), "Camera Video Resolution" (HQ "up
 * to" and SQ by model) and "Bandwidth Consumption & Uplink Requirements for
 * Video" (HQ per camera). The table holds the default HQ rate: what a camera
 * sends while someone watches it or plays back motion. Left alone it sends 20
 * to 50 Kbps (80 to 200 for a four-head CH), and SQ is 300 or 600.
 *
 * Verkada prints one figure for a whole multi-sensor camera, so it is not
 * multiplied by heads. Where its pages differ (CH53-E: 3,000 on the bitrate
 * page, 4.5 Mbps on the uplink page; CY63-E: 4,500 and 3 Mbps) the table takes
 * the higher. The CP63-E is its HQ rate while it moves (3 Mbps held still).
 * Verkada publishes no frame rate or codec per rate, so those cells stay blank.
 */
const VERKADA_HQ: readonly (readonly [RegExp, number])[] = [
  [/^CP63/, 5000],
  // The 5MP CP52-E: the 5MP line's rate (Verkada's bitrate page lists no CP52).
  [/^CP52/, 3000],
  [/^CH53-E$/, 4500],
  // The 4K line (CD6x, CB6x, CY63-E, CH63-E, CR63) and both fisheyes.
  [/^(C[DBYHR]6\d|CF8\d)/, 4500],
  // The 5MP, 3MP and 2MP line: CD5x to CD2x, CB5x, CY53-E, CH52-E, the CM4x mini domes.
  [/^(C[DBYH][2-5]\d|CM4\d)/, 3000],
  [/^CM22/, 1500],
];

/** Verkada's default HQ rate for a product ("Verkada CD43-E"), or null when it is not a Verkada camera Verkada lists. */
export function verkadaKbps(product: string): number | null {
  const model = /verkada\s+([A-Z]{2}\d{2}\S*)/i.exec(product)?.[1]?.toUpperCase();
  if (!model) return null;
  return VERKADA_HQ.find(([pattern]) => pattern.test(model))?.[1] ?? null;
}

const COLUMNS: readonly SetColumn[] = [
  { key: "qty", header: "Qty", weight: 0.4, align: "center" },
  { key: "model", header: "Camera", weight: 1.2, align: "center" },
  { key: "resolution", header: "Resolution", weight: 0.7, align: "center" },
  { key: "compression", header: "Compression", weight: 0.7, align: "center" },
  { key: "rate", header: "Data Rate (Kbps)", weight: 0.8, align: "center" },
  { key: "fps", header: "FPS", weight: 0.4, align: "center" },
  { key: "motion", header: "Motion %", weight: 0.5, align: "center" },
  { key: "days", header: "Days", weight: 0.4, align: "center" },
  { key: "bandwidth", header: "Bandwidth (Mbps)", weight: 0.8, align: "center" },
  { key: "storage", header: "Storage (GB)", weight: 0.8, align: "center" },
];

/**
 * The megapixels a head of the camera has, as its catalog words name them ("4MP Indoor Dome Camera", "2 x 4MP
 * Multi-Directional Camera"); null when they name none.
 */
export function catalogMegapixels(product: string): number | null {
  const words = product.trim().toUpperCase();
  const hit = Object.values(CAMERAS).find((one) => words === one.model.toUpperCase() || words.endsWith(` ${one.model.toUpperCase()}`));
  const mp = hit ? /(\d+(?:\.\d+)?)\s*MP\b/i.exec(hit.what)?.[1] : undefined;
  return mp ? Number(mp) : null;
}

/**
 * The calculator's resolution word for one head of the camera: 4K, 5M or 4M, or "" when it is none of them.
 * Width alone can't tell a 4MP from a 5MP camera: the 4MP WV-U2140LA is 2688 x 1520 and the 5MP WV-U25501-F3L
 * 2560 x 1440 in 16:9 (i-PRO data sheets, November 2022 and October 2025). So a head its catalog words call 4MP
 * reads 4M (blind test 2, job 04 bug 2: the U2140LA read 5M).
 */
export function resolutionOf(lens: CameraLens, megapixels: number | null = null): "4K" | "5M" | "4M" | "" {
  if (megapixels === 4 && lens.layout !== "fisheye" && lens.hPixels < 3500) return "4M";
  // A fisheye's figure is its image circle; the Calvary calculator counted the 12MP fisheye as 4K.
  // A 2192 px circle (i-PRO WV-S4556L, a 5MP fisheye) is about 4.8 MP.
  if (lens.layout === "fisheye") return lens.hPixels >= 2800 ? "4K" : lens.hPixels >= 2000 ? "5M" : "";
  if (lens.hPixels >= 3500) return "4K";
  if (lens.hPixels >= 2400) return "5M";
  return "";
}

function positive(text: string): number | null {
  const value = Number.parseFloat(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

type Setting = { model: string; resolution: string; compression: string; kbps: number | null; fps: number; motion: number; days: number; /** A Verkada camera: it records on itself, so no recorder storage. */ onCamera?: true };

/** What one camera sends: what he typed, else Verkada's published rate, else the calculator's figure for its resolution. Null for a Device that is no camera. */
export function recordingOf(host: SetScheduleHost, device: Device): Setting | null {
  const optics = cameraOptics(host, device);
  const typed = positive(deviceField(device, "recordKbps"));
  // A camera with no Typical (an existing one kept on the recorder) counts once he types its data rate.
  if (optics.kind === "none" && typed === null) return null;
  const product = optics.kind === "none" ? "" : optics.product;
  const model = deviceField(device, "model").trim() || product || device.description.trim() || device.name;
  const verkada = /verkada/i.test(`${product} ${model}`);
  const fps = positive(deviceField(device, "fps")) ?? DEFAULT_FPS;
  const motion = Math.min(100, positive(deviceField(device, "motion")) ?? DEFAULT_MOTION);
  const days = positive(deviceField(device, "recordDays")) ?? DEFAULT_DAYS;
  const lens = optics.kind === "lens" ? optics.lens : null;
  const resolution = lens ? resolutionOf(lens, catalogMegapixels(product)) : "";
  // Each head of a multi-sensor camera sends its own stream.
  const heads = lens?.layout === "heads" ? (lens.sensors ?? 1) : 1;
  // EDC's calculator prints no 4MP rate, so a 4M head takes the 5M figure, the nearest row above it: the recorder
  // is never sized short.
  const table = resolution ? RATES[`${resolution === "4M" ? "5M" : resolution}@${fps}`] : undefined;
  const shown = resolution && heads > 1 ? `${resolution} x ${heads}` : resolution;
  if (verkada) {
    const published = verkadaKbps(/verkada/i.test(product) ? product : `Verkada ${model}`);
    return { model, resolution: shown, compression: "", kbps: typed ?? published, fps: DEFAULT_FPS, motion: DEFAULT_MOTION, days: DEFAULT_DAYS, onCamera: true };
  }
  const kbps = typed ?? (table !== undefined ? table * heads : null);
  return { model, resolution: shown, compression: typed === null && table !== undefined ? "H.265" : "", kbps, fps, motion, days };
}

const fixed = (value: number, places: number): string => value.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places });

/** The cameras the table counts: not removed, not a later phase. */
export function storageDevices(host: SetScheduleHost): Device[] {
  return cameraDevices(host).filter((device) => !isRemoved(device) && !isFuture(device) && recordingOf(host, device) !== null);
}

export function storageSchedule(host: SetScheduleHost): SetTable {
  const groups = new Map<string, { setting: Setting; ids: string[] }>();
  for (const device of storageDevices(host)) {
    const setting = recordingOf(host, device)!;
    const key = JSON.stringify(setting);
    const group = groups.get(key) ?? { setting, ids: [] };
    group.ids.push(device.id);
    groups.set(key, group);
  }
  let count = 0;
  let mbpsTotal = 0;
  let gbTotal = 0;
  let unknown = 0;
  let recorded = 0;
  const rows: SetRow[] = [...groups.values()].map(({ setting, ids }) => {
    count += ids.length;
    const mbps = setting.kbps === null ? null : (ids.length * setting.kbps) / 1000;
    // Megabits a second to megabytes over the days, then to the calculator's (decimal) gigabytes.
    const gb = mbps === null || setting.onCamera ? null : (mbps * (setting.motion / 100) * setting.days * SECONDS_A_DAY) / 8 / 1000;
    if (mbps === null) unknown += ids.length;
    else mbpsTotal += mbps;
    if (gb !== null) {
      gbTotal += gb;
      recorded += ids.length;
    }
    return {
      deviceIds: ids,
      cells: [
        String(ids.length),
        setting.model,
        setting.resolution,
        setting.compression,
        setting.kbps === null ? "Type it" : String(Math.round(setting.kbps)),
        setting.onCamera ? "" : String(setting.fps),
        setting.onCamera ? "" : String(setting.motion),
        setting.onCamera ? "" : String(setting.days),
        mbps === null ? "" : fixed(mbps, 2),
        setting.onCamera ? "On camera" : gb === null ? "" : fixed(gb, 2),
      ],
    };
  });
  const table: SetTable = { title: "Storage and Bandwidth", columns: COLUMNS, groups: [{ heading: "", rows }] };
  if (rows.length === 0) return table;
  const left = unknown > 0 ? `${count} (${unknown} with no data rate)` : String(count);
  return { ...table, total: [left, "", "", "", "", "", "", "", `${fixed(mbpsTotal, 1)} Mbps`, recorded > 0 ? `${fixed(gbTotal / 1000, 2)} TB` : "On camera"] };
}

/** The recorder storage the Storage and Bandwidth table totals, in decimal GB: the cameras that record on a recorder. */
export function recordedGb(host: SetScheduleHost): number {
  let gb = 0;
  for (const device of storageDevices(host)) {
    const setting = recordingOf(host, device)!;
    if (setting.kbps === null || setting.onCamera) continue;
    gb += ((setting.kbps / 1000) * (setting.motion / 100) * setting.days * SECONDS_A_DAY) / 8 / 1000;
  }
  return gb;
}

/**
 * What a recorder holds, in TB, read from its own words: the usable figure when it gives one ("48 TB raw (32 TB usable,
 * RAID 5)"), else its drive size ("NVR-SFL-1-20TB-V8", one 20 TB drive). Null when nothing says (a recorder with no model).
 */
export function recorderTb(text: string): number | null {
  const usable = /(\d+(?:\.\d+)?)\s*TB\s*usable/i.exec(text);
  if (usable) return Number(usable[1]);
  const size = /(\d+(?:\.\d+)?)\s*TB\b/i.exec(text);
  return size ? Number(size[1]) : null;
}
