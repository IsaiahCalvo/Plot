import type { PlotDocument } from "../document/model.ts";
import type { Underlay } from "../document/underlay.ts";
import { spotPlacement, deviceField } from "../document/device.ts";
import { zoneNameAt } from "../document/zones.ts";
import { shownPlacement } from "../document/underlay-clip.ts";
import { inkCrossings, roomInSight, type InkMask } from "./room-sight.ts";

/**
 * Room names off the architect's plan (workflow audit 13). The Underlay PDF
 * already carries its room labels as text ("OFFICE 104", "LOBBY"); the room a
 * Device sits in is, near enough, the closest label to it. What Plot reads is
 * a first fill, never a lock: the Location cell stays his to type over.
 */

export type RoomLabel = { readonly text: string; readonly xIn: number; readonly yIn: number };

/** A label with its box in the plan's mask pixels, so its own letters are not read as a wall. */
export type SeenLabel = RoomLabel & { readonly px: number; readonly py: number; readonly box: readonly [number, number, number, number] };

export type PlanRead = { readonly labels: readonly SeenLabel[]; readonly mask: InkMask | null; readonly pxPerIn: number; readonly x0: number; readonly y0: number };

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

/** A cropped plan's labels outside the crop are hidden, so they name no room. */
function insideCrop(underlay: Underlay, label: RoomLabel): boolean {
  if (!underlay.clip) return true;
  const shown = shownPlacement(underlay);
  return label.xIn >= shown.xIn && label.xIn <= shown.xIn + shown.widthIn && label.yIn >= shown.yIn && label.yIn <= shown.yIn + shown.heightIn;
}

/**
 * Rooms for the placed Devices with a blank Location, on Sheets whose Underlay is a PDF.
 * `read` reads a plan's labels: the browser's pdf.js and canvas (room-labels.ts), or Node's for the command line (agent/plan-rooms-cli.ts).
 */
export async function roomsFromPlans(document: PlotDocument, read: (underlay: Underlay) => Promise<PlanRead>): Promise<{ deviceId: string; room: string }[]> {
  const out: { deviceId: string; room: string }[] = [];
  for (const sheet of document.sections.flatMap((section) => section.sheets)) {
    // A Zone he drew and named is the room, ahead of any label on the PDF.
    const blank = document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && !deviceField(device, "location"));
    const zoned = new Set<string>();
    for (const device of blank) {
      if (device.placement.kind !== "placed") continue;
      // The room is the one its real spot is in, not the one its symbol was moved to (`Device.spotAt`).
      const spot = spotPlacement(device);
      if (spot.kind !== "placed") continue;
      const room = zoneNameAt(sheet.shapes, { xIn: spot.xIn, yIn: spot.yIn });
      if (room) {
        out.push({ deviceId: device.id, room });
        zoned.add(device.id);
      }
    }
    const underlay = sheet.viewport.underlay;
    if (!underlay || underlay.source.kind !== "pdf") continue;
    const devices = blank.filter((device) => !zoned.has(device.id));
    if (devices.length === 0) continue;
    const read0 = await read(underlay);
    const plan = { ...read0, labels: read0.labels.filter((label) => insideCrop(underlay, label)) };
    // Wide enough to find the name in the middle of an open office; the lines
    // in the way, not the distance, keep it from reaching into the next room.
    const reach = Math.max(underlay.placement.widthIn, underlay.placement.heightIn) * 0.2;
    for (const device of devices) {
      if (device.placement.kind !== "placed") continue;
      const spot = spotPlacement(device);
      if (spot.kind !== "placed") continue;
      const dx = (spot.xIn - plan.x0) * plan.pxPerIn;
      const dy = (spot.yIn - plan.y0) * plan.pxPerIn;
      const lines = (label: SeenLabel): number => {
        const [x0, y0, x1, y1] = label.box;
        return plan.mask ? inkCrossings(plan.mask, dx, dy, label.px, label.py, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1) : 0;
      };
      const seen = roomInSight(plan.labels, spot.xIn, spot.yIn, reach, lines);
      if (seen) out.push({ deviceId: device.id, room: roomWords(seen.text) });
    }
  }
  return out;
}

