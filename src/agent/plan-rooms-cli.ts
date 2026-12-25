import type { PlotDocument } from "../document/model.ts";
import { withLockedCopies } from "../document/recipes/page-state.ts";
import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { withRoomsFilled } from "../sheet/derived-rooms.ts";
import { looksLikeRoom, roomsFromPlans, type PlanRead, type SeenLabel } from "../sheet/room-match.ts";
import type { InkMask } from "../sheet/room-sight.ts";
import { readPdfDrawing, readPdfText } from "./plan-text.ts";

/**
 * The rooms a blank Location prints, read off the plan from the command line,
 * so `page render` and `job issue` print "Lobby 112" as the desk's Issue does,
 * not a blank cell. The desk reads labels with pdf.js and walls off a canvas
 * (room-labels.ts); here Node's pdf.js gives the words and the plan's dark
 * strokes stand in for the canvas's ink.
 */

const MASK_PX = 2000;

/** "0.2,0.2,0.2" or "333333": dark enough to be a wall line, as the canvas's luminance under half. */
function isDark(color: string): boolean {
  const hex = color.replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return true;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r! + 0.587 * g! + 0.114 * b! < 128;
}

/** The plan's dark strokes drawn into a mask about 2000 px across, a pixel or more thick. */
function strokeMask(strokes: readonly { color: string; width: number; points: [number, number][] }[], scale: number, width: number, height: number): InkMask {
  const dark = new Uint8Array(width * height);
  const dot = (x: number, y: number, r: number): void => {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const px = Math.round(x) + dx;
        const py = Math.round(y) + dy;
        if (px >= 0 && py >= 0 && px < width && py < height) dark[py * width + px] = 1;
      }
    }
  };
  for (const stroke of strokes) {
    if (!isDark(stroke.color)) continue;
    const r = Math.max(0, Math.round((stroke.width * scale) / 2) - 1);
    for (let i = 1; i < stroke.points.length; i += 1) {
      const [x0, y0] = stroke.points[i - 1]!;
      const [x1, y1] = stroke.points[i]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * scale));
      for (let s = 0; s <= steps; s += 1) dot((x0 + ((x1 - x0) * s) / steps) * scale, (y0 + ((y1 - y0) * s) / steps) * scale, r);
    }
  }
  return { width, height, dark };
}

export async function readLabelsNode(underlay: Underlay, options: { readonly turned?: boolean } = {}): Promise<PlanRead> {
  const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  const [page] = await readPdfText(bytes, [Math.max(1, underlay.source.page)]);
  if (!page) return { labels: [], mask: null, pxPerIn: 1, x0: 0, y0: 0 };
  const p = underlay.placement;
  const scale = MASK_PX / Math.max(page.widthPt, page.heightPt, 1);
  const pad = 3;
  const labels: SeenLabel[] = page.lines
    // A label set on its side ("MDF RM" up a narrow closet, OWNCS B01) is read only when asked (`turned`): its box
    // stands on end round its middle.
    .filter((line) => (!line.angle || (options.turned && Math.abs(Math.abs(line.angle) - 90) < 1)) && looksLikeRoom(line.text))
    .map((line) => ({
      text: line.text,
      xIn: p.xIn + (line.cx / page.widthPt) * p.widthIn,
      yIn: p.yIn + (line.cy / page.heightPt) * p.heightIn,
      px: line.cx * scale,
      py: line.cy * scale,
      box: line.angle
        ? ([(line.cx - line.size / 2) * scale - pad, (line.cy - line.w / 2) * scale - pad, (line.cx + line.size / 2) * scale + pad, (line.cy + line.w / 2) * scale + pad] as const)
        : ([line.x * scale - pad, (line.y - line.size) * scale - pad, (line.x + line.w) * scale + pad, line.y * scale + pad] as const),
    }));
  const drawing = await readPdfDrawing(bytes, Math.max(1, underlay.source.page)).catch(() => null);
  const mask = drawing ? strokeMask(drawing.strokes, scale, Math.ceil(page.widthPt * scale), Math.ceil(page.heightPt * scale)) : null;
  return { labels, mask, pxPerIn: (page.widthPt * scale) / p.widthIn, x0: p.xIn, y0: p.yIn };
}

/** The document as it prints: each blank Location filled with the room the plan shows. A copy; never saved. */
export async function withPlanRoomsCli(document: PlotDocument): Promise<PlotDocument> {
  const found = await roomsFromPlans(document, readLabelsNode).catch(() => []);
  // A locked page's copy of the job fills its blank Locations the same way, as the desk's Issue does.
  return withLockedCopies(withRoomsFilled(document, found), (copy) => withRoomsFilled(copy, found));
}

/** Rooms for the Devices given, read off their PDF plans with Node's pdf.js. */
export async function planRoomsFound(document: PlotDocument): Promise<{ deviceId: string; room: string }[]> {
  // A plan Node can't read names no room; it is not read again on every save.
  return roomsFromPlans(document, (underlay) => readLabelsNode(underlay).catch(() => ({ labels: [], mask: null, pxPerIn: 1, x0: 0, y0: 0 })));
}

/**
 * Every placed Device's room off its PDF plan, typed Location or not: what an Excel export writes for a
 * blank Location and what an import reads a Location against, as the desk's planRoomsOf.
 */
export async function planRoomsCli(document: PlotDocument): Promise<Record<string, string>> {
  const devices = document.devices.map((device) => (device.fields?.location ? { ...device, fields: { ...device.fields, location: "" } } : device));
  const found = await roomsFromPlans({ ...document, devices }, readLabelsNode).catch(() => []);
  return Object.fromEntries(found.map((item) => [item.deviceId, item.room]));
}
