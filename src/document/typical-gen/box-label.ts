import type { PartSpec } from "./types.ts";

/**
 * A box's name as the drawing prints it. A box whose row has By others unticked drops "(by others)" from its
 * name, so the tick in the Typicals panel changes the name on the drawing as well as the key (N12's pole box,
 * Isaiah, 2026-11-17). With no row (`byOthers` unset) the name prints as the preset wrote it.
 */
export function boxLabel(part: Pick<PartSpec, "label" | "byOthers">): string {
  return part.byOthers === false ? part.label.replace(/\s*\(by others\)\s*$/i, "") : part.label;
}
