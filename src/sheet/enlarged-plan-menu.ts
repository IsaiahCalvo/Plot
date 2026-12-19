import type { Sheet } from "../document/sheet.ts";
import { findViewport } from "../document/viewports.ts";
import { repaintApp } from "../shell/contracts.ts";
import { keyText } from "../shell/keymap.ts";
import { enlargedPlanApply, panEnlargedPlan } from "./enlarged-plan-bind.ts";
import { pickEnlargedPlan } from "./enlarged-plan-ui.ts";
import { layersFold } from "./viewport-card.ts";

/**
 * The right-click menu on an added view (control sweep 4 found it had none).
 * Every other picked thing on a Sheet names what you can do to it there, so a
 * view does too: the same verbs as its card, in the same words, each one undo
 * step. A right-click picks the view first, as it does a Shape.
 */

export type ViewMenuRow = { label: string; key?: string; run: () => void; off?: boolean } | "rule";

function apply(op: Parameters<NonNullable<ReturnType<typeof enlargedPlanApply.peek>>>[0], done: string): void {
  enlargedPlanApply.peek()?.(op, done);
}

/**
 * A double-click in the frame's middle: the desk's own way into Viewport mode in that view.
 * The frame is looked up when the row is pressed: the menu's own pick draws the Sheet again,
 * and the frame the right-click landed on is off the page by then (the row did nothing,
 * control sweep 8).
 */
function workIn(id: string): void {
  const frame = [...document.querySelectorAll<HTMLElement>("[data-enlarged-plan]")].find((node) => node.dataset.enlargedPlan === id);
  if (!frame) return;
  const box = frame.getBoundingClientRect();
  frame.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
}

export function viewMenuRows(target: Element, sheet: Sheet | undefined): ViewMenuRow[] | null {
  const frame = target.closest<HTMLElement>("[data-enlarged-plan]");
  const id = frame?.dataset.enlargedPlan;
  // The card's own fields keep the browser's menu (copy and paste in the name).
  if (!frame || !id || !sheet || target.closest("[data-enlarged-card]")) return null;
  const vp = findViewport(sheet, id);
  if (!vp || vp.kind === "main") return null;
  pickEnlargedPlan(id);
  repaintApp.peek()?.();
  const turn = (vp.rotationDeg + 90) % 360;
  return [
    { label: "Work in this view", run: () => workIn(id) },
    { label: "Pan the plan inside", off: vp.locked, run: () => panEnlargedPlan(id) },
    { label: `Turn to ${turn}°`, off: vp.locked, run: () => apply({ op: "rotate", id, rotationDeg: turn }, "Turned the view") },
    { label: vp.locked ? "Unlock the view" : "Lock the view", run: () => apply({ op: "lock", id, locked: !vp.locked }, vp.locked ? "Unlocked the view" : "Locked the view") },
    vp.callout
      ? { label: "Take the callout off the plan", run: () => apply({ op: "callout", id, callout: null }, "Took the callout off the plan") }
      : { label: "Add a callout on the plan", run: () => apply({ op: "callout", id, callout: "box" }, "Added a callout on the plan") },
    // VP Freeze: the card's Layers fold, open, with this view picked.
    { label: "Hide or fade Layers in this view…", run: () => openViewLayers(id) },
    ...(vp.hiddenLayerIds.length && Object.keys(vp.layerOpacity).length === 0
      ? [{ label: "Show hidden Layers", run: () => apply({ op: "layers", id, hiddenLayerIds: [] }, "Every Layer shows in the view") }]
      : []),
    ...(Object.keys(vp.layerOpacity).length
      ? [{ label: "Clear this view's Layer changes", run: () => apply({ op: "clearOverrides", id }, "Every Layer shows at its own opacity in the view") }]
      : []),
    "rule",
    { label: "Delete the view", key: keyText("delete"), run: () => deleteView(id) },
  ];
}

/** Picks the view and opens its card at the Layers fold. */
export function openViewLayers(id: string): void {
  layersFold.openFor = id;
  pickEnlargedPlan(id);
  repaintApp.peek()?.();
}

export function deleteView(id: string): void {
  pickEnlargedPlan(null);
  panEnlargedPlan(null, false);
  apply({ op: "delete", id }, "Deleted the view");
}
