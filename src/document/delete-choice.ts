import type { Device } from "./device.ts";
import type { PickItem } from "./select.ts";

type WithDeleteMode<T> = T & { readonly deviceDeleteMode: "gap" | "resequence" };

/**
 * Critique 4, finding 5. "Leave a gap" is a choice Plot remembers, like a
 * preference in Word, Excel or Visio, not part of the drawing. Undo used to
 * rewind it with the file, so the next Delete renumbered tags on every Sheet
 * without asking. Undo and redo now keep the choice he made last.
 */
export function keepDeleteChoice<T extends { readonly deviceDeleteMode: "gap" | "resequence" }>(restored: T, current: WithDeleteMode<unknown>): T {
  return restored.deviceDeleteMode === current.deviceDeleteMode ? restored : { ...restored, deviceDeleteMode: current.deviceDeleteMode };
}

/** The toast after a remembered Delete names what was done: "Deleted C-1-02 · renumbered 2 tags". */
export function deleteToast(before: readonly Device[], after: readonly Device[], items: readonly PickItem[]): string {
  const gone = items.filter((item) => item.kind === "device").map((item) => before.find((device) => device.id === item.id)?.name).filter(Boolean);
  const allBlocks = gone.length === items.length;
  const head = items.length === 1 && gone.length === 1 ? `Deleted ${gone[0]}` : items.length === 1 ? "Deleted 1 item" : `Deleted ${items.length} ${allBlocks ? "Blocks" : "items"}`;
  const names = new Map(before.map((device) => [device.id, device.name]));
  const renamed = after.filter((device) => names.has(device.id) && names.get(device.id) !== device.name).length;
  return renamed > 0 ? `${head} · renumbered ${renamed} tag${renamed === 1 ? "" : "s"}` : head;
}
