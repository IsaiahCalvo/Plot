import type { Box } from "../document/shapes.ts";

/**
 * Survey's tilted group frame (useSVGInteraction `group-rotate`, "PowerPoint
 * approach", v11): while a pick of several things turns, the box round them
 * keeps its size and turns with them about the pin. On release it squares up
 * again round the turned things, each of which keeps its own turn.
 *
 * The box is taken at the press, so every frame of the drag draws the same
 * box turned a little further, never a box that grows and shrinks.
 */
export type GroupTurn = { readonly key: string; readonly box: Box; readonly center: { xIn: number; yIn: number }; deg: number };

let live: GroupTurn | null = null;

export function beginGroupTurn(key: string, box: Box, center: { xIn: number; yIn: number }): void {
  live = { key, box, center, deg: 0 };
}

export function setGroupTurn(deg: number): void {
  if (live) live.deg = deg;
}

export function endGroupTurn(): void {
  live = null;
}

/** The live turn of this pick, or null when it is not turning. */
export function groupTurnFor(key: string): GroupTurn | null {
  return live && live.key === key ? live : null;
}
