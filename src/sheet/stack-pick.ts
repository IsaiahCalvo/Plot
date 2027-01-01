import type { PickItem } from "../document/select.ts";
import { hasSolidMiddle } from "../document/shape-outline.ts";
import { isClosedGeom, shapeContainsPoint, type Shape } from "../document/shapes.ts";
import { statusFacts } from "../shell/contracts.ts";
import { shapeUnderPointer } from "./hit.ts";

/**
 * Stacked Devices (feel audit 10). Nine Cameras on one point used to leave
 * eight of them out of reach. Visio and AutoCAD cycle through what is under
 * the pointer, and so does Plot: a second click on the same spot picks the next
 * Device down (Alt+click takes a thing out of the pick, as in Survey), and the status strip says "2 of 9 here". Overlapping Shapes
 * cycle the same way (AutoCAD's selection cycling): the stack is every Device
 * under the pointer, top first, then every Shape, as `pickStack` orders it.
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

/**
 * Every Shape under a point, top first, in hit.ts's order: the strokes within
 * reach, then the filled Shapes holding the point (a hollow one is picked by its line). Later Shapes paint on top.
 */
export function shapesUnder(shapes: readonly Shape[], point: { xIn: number; yIn: number }, zoom: number): string[] {
  const strokes: string[] = [];
  const insides: string[] = [];
  for (let index = shapes.length - 1; index >= 0; index -= 1) {
    const shape = shapes[index]!;
    if (shapeUnderPointer(shape, point, zoom)) strokes.push(shape.id);
    else if (isClosedGeom(shape.geom) && hasSolidMiddle(shape) && shapeContainsPoint(shape, point)) insides.push(shape.id);
  }
  return [...strokes, ...insides];
}

/** The pick stack under a point as `kind:id` keys: the Devices sit on top, so they come first. */
export function pickStack(deviceIds: readonly string[], shapeIds: readonly string[]): string[] {
  return [...new Set([...deviceIds.map((id) => `device:${id}`), ...shapeIds.map((id) => `shape:${id}`)])];
}

/** A stack key back to the pick it names. */
export function itemOfKey(key: string): PickItem {
  const at = key.indexOf(":");
  return { kind: key.slice(0, at) as PickItem["kind"], id: key.slice(at + 1) };
}

/** The item after `current` in the stack, wrapping round; null when there is nothing to cycle. */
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
export function cycleStackPick(input: { x: number; y: number; current: string; stack: readonly string[] }): string | null {
  const key = input.stack.join(",");
  const again = lastClick !== null && lastClick.key === key && Math.hypot(input.x - lastClick.x, input.y - lastClick.y) <= SAME_SPOT_PX;
  lastClick = { x: input.x, y: input.y, key };
  if (input.stack.length < 2 || !input.stack.includes(input.current)) {
    noteStack(null);
    return null;
  }
  const next = again ? nextInStack(input.stack, input.current) : null;
  const shown = next ?? input.current;
  noteStack(`${input.stack.indexOf(shown) + 1} of ${input.stack.length} here · click again for the next`);
  return next;
}

export function noteStack(text: string | null): void {
  if ((statusFacts.get().pickNote ?? null) !== text) {
    statusFacts.set({ ...statusFacts.get(), pickNote: text });
  }
}
