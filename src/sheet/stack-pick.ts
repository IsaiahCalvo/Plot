import { statusFacts } from "../shell/contracts.ts";

/**
 * Stacked Devices (feel audit 10). Nine Cameras on one point used to leave
 * eight of them out of reach. draw.io's Alt+click picks the item behind the
 * picked one; Visio and AutoCAD cycle through what is under the pointer. Here
 * both work: Alt+click, or a second click on the same spot, picks the next
 * Device down, and the status strip says "2 of 9 here".
 */

/** The Devices under a screen point, top first. */
export function devicesAt(clientX: number, clientY: number): string[] {
  if (typeof document === "undefined" || typeof document.elementsFromPoint !== "function") {
    return [];
  }
  const ids: string[] = [];
  for (const node of document.elementsFromPoint(clientX, clientY)) {
    const id = node.closest<HTMLElement>(".device-mark[data-device-id]")?.dataset.deviceId;
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids;
}

/** The Device after `current` in the stack, wrapping round; null when there is nothing to cycle. */
export function nextInStack(stack: readonly string[], current: string | null): string | null {
  if (stack.length < 2 || !current) {
    return null;
  }
  const at = stack.indexOf(current);
  return at < 0 ? null : stack[(at + 1) % stack.length]!;
}

const SAME_SPOT_PX = 3;
let lastClick: { x: number; y: number; key: string } | null = null;

/**
 * A click (no travel) landed on a stack. Returns the Device to pick instead of
 * `current`, or null to keep it. Every click on a stack updates the note.
 */
export function cycleStackPick(input: { x: number; y: number; altKey: boolean; current: string; stack: readonly string[] }): string | null {
  const key = input.stack.join(",");
  const again = lastClick !== null && lastClick.key === key && Math.hypot(input.x - lastClick.x, input.y - lastClick.y) <= SAME_SPOT_PX;
  lastClick = { x: input.x, y: input.y, key };
  if (input.stack.length < 2) {
    noteStack(null);
    return null;
  }
  const next = input.altKey || again ? nextInStack(input.stack, input.current) : null;
  const shown = next ?? input.current;
  noteStack(`${input.stack.indexOf(shown) + 1} of ${input.stack.length} here · click again for the next`);
  return next;
}

export function noteStack(text: string | null): void {
  if ((statusFacts.get().pickNote ?? null) !== text) {
    statusFacts.set({ ...statusFacts.get(), pickNote: text });
  }
}
