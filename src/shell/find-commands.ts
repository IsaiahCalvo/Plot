import type { PlotDocument } from "../document/model.ts";
import { closetsOf } from "../document/links/types.ts";
import { isLayerHidden, isDeviceHidden } from "../document/layers.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { tagRank } from "../sheet/find-search.ts";
import type { Command } from "./command-registry.ts";

/**
 * Search (Ctrl K) finds the job's own things too (bughunt 21 follow-up,
 * 2026-10-07): a Device by its tag ("C-1-09", "c109") and a closet by its
 * name ("IDF 1"). Picking one opens its Sheet, picks it and zooms to it.
 * Pure, so the ranking is testable in node; `main.ts` supplies the moves.
 */

export type FoundCommand = { readonly command: Command; readonly score: number };

export type FindMoves = {
  readonly showDevice: (deviceId: string) => void;
  readonly showCloset: (closetId: string) => void;
};

/** Same scale as the command ranking: an exact tag beats a name that starts with it. */
const TAG_SCORE = [95, 75, 45] as const;

function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function closetScore(words: string, query: string): number {
  if (!words) return 0;
  return words === query ? 95 : words.startsWith(query) ? 75 : words.includes(query) ? 45 : 0;
}

export function findItemCommands(document: PlotDocument, raw: string, moves: FindMoves): FoundCommand[] {
  const query = norm(raw);
  if (query.length < 2) return [];
  const found: FoundCommand[] = [];
  for (const device of document.devices) {
    const rank = tagRank(device.name, query);
    if (rank === null) continue;
    const where = device.placement.kind === "placed" ? "" : ", Unplaced";
    found.push({
      score: TAG_SCORE[rank] ?? 45,
      command: { id: `find:device:${device.id}`, label: `${device.name}${where}`, icon: "block", key: "Block", run: () => moves.showDevice(device.id) },
    });
  }
  for (const closet of closetsOf(document)) {
    const room = closet.room ? ` (${closet.room})` : "";
    // The row reads "IDF 1 (110)", so typing it whole, or the room, finds it too (control sweep 6).
    const score = Math.max(...[closet.name, `${closet.name}${room}`, closet.room ?? ""].map((words) => closetScore(norm(words), query)));
    if (score === 0) continue;
    found.push({
      score,
      command: { id: `find:closet:${closet.id}`, label: `${closet.name}${room}`, icon: "network", key: "Closet", run: () => moves.showCloset(closet.id) },
    });
  }
  return found;
}

/**
 * What a found Device's Sheet hides it under, said in the status line: its
 * Layer is hidden or isolated away on that Sheet, so the pick shows nothing
 * on the plan (bughunt 24). Null when it shows.
 */
export function hiddenDeviceWords(document: PlotDocument, deviceId: string): string | null {
  const device = document.devices.find((item) => item.id === deviceId);
  if (!device || device.placement.kind !== "placed") return null;
  const sheetId = device.placement.sheetId;
  const sheet = allSheets(document).find((item) => item.id === sheetId);
  if (!sheet || !isDeviceHidden(sheet.layerStates, device)) return null;
  const layer = document.layers.find((item) => item.id === device.layerId)?.name ?? device.layerId;
  return `${device.name} is on the ${layer} Layer, hidden on ${drawingNumber(sheet.id)}. Show ${layer} in the Layers panel to see it.`;
}
