import { existsSync } from "node:fs";
import { planRoomSpots } from "../document/auto-location.ts";
import type { PlotDocument } from "../document/model.ts";
import { patchingPlanRooms, patchingWrites, writePatchingSidecar } from "../document/plot-store.ts";
import { planRoomsFound } from "./plan-rooms-cli.ts";

/**
 * The job's Excel shows the room the printed Patching Schedule shows (hand-off walk, Nov 10). A save is
 * not allowed to wait on a PDF, so it writes the Excel with the rooms kept from the last reading
 * (plot-store.ts). This runs after the command or the save: for each job just written, when a Device
 * sits where no kept room covers it (a new Device, a moved one, a new plan), it reads those Devices'
 * plans and writes the Excel once more. With nothing new it reads no PDF and writes nothing.
 */

let running: Promise<void> = Promise.resolve();

async function settleOne(filePath: string, document: PlotDocument): Promise<void> {
  if (!existsSync(filePath)) return;
  const spots = planRoomSpots(document);
  if (spots.size === 0) return;
  const kept = patchingPlanRooms(filePath, document);
  const missing = new Set([...spots.keys()].filter((id) => !(id in kept)));
  if (missing.size === 0) return;
  const found = await planRoomsFound({ ...document, devices: document.devices.filter((device) => missing.has(device.id)) }).catch(() => null);
  if (!found) return;
  const rooms = new Map(found.map((item) => [item.deviceId, item.room]));
  const plan = { ...kept };
  for (const id of missing) plan[id] = { at: spots.get(id)!, room: rooms.get(id) ?? "" };
  // A later save of the same job waits its own turn with its own document.
  if (patchingWrites.has(filePath)) return;
  writePatchingSidecar(filePath, document, plan);
}

/** Bring every job's Excel written since the last call up to the rooms its plans show. Never throws. */
export function settlePatchingRooms(): Promise<void> {
  running = running.then(async () => {
    while (patchingWrites.size > 0) {
      const [filePath, document] = patchingWrites.entries().next().value!;
      patchingWrites.delete(filePath);
      await settleOne(filePath, document).catch(() => undefined);
    }
  });
  return running;
}
