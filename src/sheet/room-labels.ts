import type { PlotDocument } from "../document/model.ts";
import type { Underlay } from "../document/underlay.ts";
import { deviceField } from "../document/device.ts";
import { isLoadFailure } from "../shell/load-failure.ts";
import { inkMaskOf, type InkMask } from "./room-sight.ts";
import { looksLikeRoom, roomsFromPlans, type PlanRead, type SeenLabel } from "./room-match.ts";

/**
 * Room names off the architect's plan, read in the browser: pdf.js for the
 * labels and a canvas for the walls between a Device and a label. The
 * matching itself is room-match.ts, shared with the command line.
 */

export { looksLikeRoom, nearestRoom, roomWords, type PlanRead, type RoomLabel, type SeenLabel } from "./room-match.ts";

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
    found = readLabels(underlay).catch((error: unknown) => {
      // A plan with nothing to read is remembered as one. The reader itself not loading is not: the next step asks again.
      if (isLoadFailure(error instanceof Error ? error.message : String(error))) {
        cache.delete(key);
        throw error;
      }
      return { labels: [], mask: null, pxPerIn: 1, x0: 0, y0: 0 };
    });
    cache.set(key, found);
  }
  return found;
}


/** Rooms for the placed Devices with a blank Location, on Sheets whose Underlay is a PDF. */
export function roomsForBlankLocations(document: PlotDocument): Promise<{ deviceId: string; room: string }[]> {
  return roomsFromPlans(document, labelsOf);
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
