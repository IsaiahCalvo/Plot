import type { DrawTool } from "./draw-ui.ts";

/**
 * Survey keeps a drawing tool on after each mark. A new Rectangle, Line or Callout is left picked
 * with its handles live, so it can be resized at once and a press beside a handle draws the next
 * one, and a Text box is picked once its words are in. Ink is not picked: the next stroke follows it.
 */
const NOT_PICKED: ReadonlySet<string> = new Set<DrawTool>(["pen", "highlighter", "freehand"]);

export function leavesPicked(tool: string): boolean {
  return !NOT_PICKED.has(tool);
}

/** While a mark is being drawn, the last one's handles and bar step out of the way (handles.css). */
export function draftLook(on: boolean): void {
  if (typeof document === "undefined" || !document.body?.hasAttribute) return;
  if (document.body.hasAttribute("data-drafting") !== on) document.body.toggleAttribute("data-drafting", on);
}
