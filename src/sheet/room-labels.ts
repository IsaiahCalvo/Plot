import type { PlotDocument } from "../document/model.ts";
import type { Underlay } from "../document/underlay.ts";
import { deviceField } from "../document/device.ts";
import { zoneNameAt } from "../document/zones.ts";
import { inkCrossings, inkMaskOf, roomInSight, type InkMask } from "./room-sight.ts";

/**
 * Room names off the architect's plan (workflow audit 13). The Underlay PDF
 * already carries its room labels as text ("OFFICE 104", "LOBBY"); the room a
 * Device sits in is, near enough, the closest label to it. What Plot reads is
 * a first fill, never a lock: the Location cell stays his to type over.
 */

export type RoomLabel = { readonly text: string; readonly xIn: number; readonly yIn: number };

/** A label with its box in the plan's mask pixels, so its own letters are not read as a wall. */
type SeenLabel = RoomLabel & { readonly px: number; readonly py: number; readonly box: readonly [number, number, number, number] };

type PlanRead = { readonly labels: readonly SeenLabel[]; readonly mask: InkMask | null; readonly pxPerIn: number; readonly x0: number; readonly y0: number };

/** A label that names a room: letters, not a dimension, a scale or a note number. */
export function looksLikeRoom(raw: string): boolean {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length < 3 || text.length > 32) return false;
  if (!/[A-Za-z]{3,}/.test(text)) return false;
  if (/['"″′]|\d\s*\/\s*\d|=|:|scale|north|sheet|drawing|plan\b|floor plan|demo|note/i.test(text)) return false;
  // Room labels are set in capitals on architectural plans.
  const letters = text.replace(/[^A-Za-z]/g, "");
  return letters === letters.toUpperCase();
}

/** Title Case for a label printed in capitals: "OPEN OFFICE" reads "Open Office". */
export function roomWords(text: string): string {
  const small = new Set(["of", "and", "the", "to"]);
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && small.has(lower)) return lower;
      // IDF, MDF, IT, AV: short all-letter words on a plan are initials.
      if (/^[A-Za-z]{2,3}$/.test(word) && !/^(rm|hall|kit)$/i.test(word)) return word.toUpperCase();
      return lower.replace(/^([a-z])/, (letter) => letter.toUpperCase());
    })
    .join(" ");
}

/**
 * The closest room label to a point, within `reach` inches. Nothing close
 * enough is an empty answer, not a guess from across the building.
 */
export function nearestRoom(labels: readonly RoomLabel[], xIn: number, yIn: number, reach: number): string {
  let best: RoomLabel | null = null;
  let bestD = reach;
  for (const label of labels) {
    const d = Math.hypot(label.xIn - xIn, label.yIn - yIn);
    if (d < bestD) {
      best = label;
      bestD = d;
    }
  }
  return best ? roomWords(best.text) : "";
}

const cache = new Map<string, Promise<PlanRead>>();

/** The page drawn about 2000 px across, as ink or no ink. No canvas (a test, a worker) is no mask. */
async function renderMask(page: { getViewport(o: { scale: number }): { width: number; height: number }; render(o: unknown): { promise: Promise<void> } }, scale: number): Promise<InkMask | null> {
  if (typeof document === "undefined") return null;
  const view = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(view.width);
  canvas.height = Math.ceil(view.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, canvas, viewport: view }).promise;
  return inkMaskOf(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

async function readLabels(underlay: Underlay): Promise<PlanRead> {
  const { pdfjs } = await import("./pdfjs.ts");
  const { decodeUnderlayBytes } = await import("../document/underlay.ts");
  const pdf = await pdfjs.getDocument({ data: decodeUnderlayBytes(underlay.source.bytesBase64), disableAutoFetch: true, disableStream: true }).promise;
  try {
    const page = await pdf.getPage(Math.min(underlay.source.page, pdf.numPages));
    const view = page.getViewport({ scale: 1 });
    const scale = 2000 / Math.max(view.width, view.height, 1);
    const content = await page.getTextContent();
    const pxPerIn = (view.width * scale) / underlay.placement.widthIn;
    const out: SeenLabel[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !looksLikeRoom(item.str)) continue;
      const [x, y] = view.convertToViewportPoint(item.transform[4] + item.width / 2, item.transform[5] + (item.height || 0) / 2);
      const [ax, ay] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
      const [bx, by] = view.convertToViewportPoint(item.transform[4] + item.width, item.transform[5] + (item.height || 0));
      const pad = 3;
      out.push({
        text: item.str,
        xIn: underlay.placement.xIn + (x / view.width) * underlay.placement.widthIn,
        yIn: underlay.placement.yIn + (y / view.height) * underlay.placement.heightIn,
        px: x * scale,
        py: y * scale,
        box: [Math.min(ax, bx) * scale - pad, Math.min(ay, by) * scale - pad, Math.max(ax, bx) * scale + pad, Math.max(ay, by) * scale + pad],
      });
    }
    const mask = await renderMask(page as never, scale).catch(() => null);
    return { labels: out, mask, pxPerIn, x0: underlay.placement.xIn, y0: underlay.placement.yIn };
  } finally {
    await pdf.destroy();
  }
}

function labelsOf(underlay: Underlay): Promise<PlanRead> {
  const p = underlay.placement;
  const key = `${underlay.source.fileName}:${underlay.source.page}:${underlay.source.bytesBase64.length}:${p.xIn},${p.yIn},${p.widthIn},${p.heightIn}`;
  let found = cache.get(key);
  if (!found) {
    found = readLabels(underlay).catch(() => ({ labels: [], mask: null, pxPerIn: 1, x0: 0, y0: 0 }));
    cache.set(key, found);
  }
  return found;
}

/** Rooms for the placed Devices with a blank Location, on Sheets whose Underlay is a PDF. */
export async function roomsForBlankLocations(document: PlotDocument): Promise<{ deviceId: string; room: string }[]> {
  const out: { deviceId: string; room: string }[] = [];
  for (const sheet of document.sections.flatMap((section) => section.sheets)) {
    // A Zone he drew and named is the room, ahead of any label on the PDF.
    const blank = document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && !deviceField(device, "location"));
    const zoned = new Set<string>();
    for (const device of blank) {
      if (device.placement.kind !== "placed") continue;
      const room = zoneNameAt(sheet.shapes, { xIn: device.placement.xIn, yIn: device.placement.yIn });
      if (room) {
        out.push({ deviceId: device.id, room });
        zoned.add(device.id);
      }
    }
    const underlay = sheet.viewport.underlay;
    if (!underlay || underlay.source.kind !== "pdf") continue;
    const devices = blank.filter((device) => !zoned.has(device.id));
    if (devices.length === 0) continue;
    const plan = await labelsOf(underlay);
    // Wide enough to find the name in the middle of an open office; the lines
    // in the way, not the distance, keep it from reaching into the next room.
    const reach = Math.max(underlay.placement.widthIn, underlay.placement.heightIn) * 0.2;
    for (const device of devices) {
      if (device.placement.kind !== "placed") continue;
      const dx = (device.placement.xIn - plan.x0) * plan.pxPerIn;
      const dy = (device.placement.yIn - plan.y0) * plan.pxPerIn;
      const lines = (label: SeenLabel): number => {
        const [x0, y0, x1, y1] = label.box;
        return plan.mask ? inkCrossings(plan.mask, dx, dy, label.px, label.py, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1) : 0;
      };
      const seen = roomInSight(plan.labels, device.placement.xIn, device.placement.yIn, reach, lines);
      if (seen) out.push({ deviceId: device.id, room: roomWords(seen.text) });
    }
  }
  return out;
}

/**
 * The room the plan gives every placed Device, typed Location or not: what an
 * Excel export writes for a blank Location and what an import reads a Location
 * against (auto-location.ts). Zones are read by the document itself too.
 */
export async function planRoomsOf(document: PlotDocument): Promise<Record<string, string>> {
  const devices = document.devices.map((device) => (deviceField(device, "location") ? { ...device, fields: { ...device.fields, location: "" } } : device));
  const found = await roomsForBlankLocations({ ...document, devices }).catch(() => []);
  return Object.fromEntries(found.map((item) => [item.deviceId, item.room]));
}
