import type { EnlargedPlanOp } from "../document/enlarged-plan-actions.ts";
import { clampFrame, ENLARGED_MIN_IN } from "../document/enlarged-plans.ts";
import type { Sheet } from "../document/sheet.ts";
import { closetLabel, riserCloset } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import { repaintApp } from "../shell/contracts.ts";
import { createSlot, type Slot } from "../shell/store.ts";
import { PX_PER_IN } from "./camera.ts";
import { paperInchesFromClient } from "./notes.ts";
import { pickEnlargedPlan, pickedEnlargedPlan } from "./enlarged-plan-ui.ts";

/** main.ts fills this: one undo step on the open Sheet, then save. */
export const enlargedPlanApply: Slot<(op: EnlargedPlanOp, done: string) => void> = createSlot("enlargedPlanApply");

function apply(op: EnlargedPlanOp, done: string): void {
  enlargedPlanApply.peek()?.(op, done);
}

function repaint(): void {
  repaintApp.peek()?.();
}

type Drag = { kind: "move" | "resize"; downX: number; downY: number; grab: { xIn: number; yIn: number }; moved: boolean };

function bindFrame(input: { frame: HTMLElement; paper: HTMLElement; sheet: Sheet; closets: readonly Closet[] }): void {
  const { frame, paper, sheet } = input;
  const id = frame.dataset.enlargedPlan ?? "";
  const plan = sheet.enlargedPlans?.find((item) => item.id === id);
  if (!plan) return;
  let drag: Drag | null = null;
  let box = { xIn: plan.xIn, yIn: plan.yIn, widthIn: plan.widthIn, heightIn: plan.heightIn };
  frame.addEventListener("pointerdown", (event) => {
    const target = event.target as HTMLElement | null;
    if (event.button !== 0 || target?.closest("[data-enlarged-card]")) return;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    const kind = target?.closest("[data-enlarged-resize]") ? "resize" : "move";
    drag = { kind, downX: event.clientX, downY: event.clientY, grab: { xIn: at.xIn - box.xIn, yIn: at.yIn - box.yIn }, moved: false };
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  frame.addEventListener("pointermove", (event) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.downX, event.clientY - drag.downY) < 4) return;
    drag.moved = true;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    const next =
      drag.kind === "move"
        ? { ...box, xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn }
        : { ...box, widthIn: Math.max(ENLARGED_MIN_IN, at.xIn - box.xIn), heightIn: Math.max(ENLARGED_MIN_IN, at.yIn - box.yIn) };
    const clamped = clampFrame(sheet, next);
    frame.style.left = `${clamped.xIn * PX_PER_IN}px`;
    frame.style.top = `${clamped.yIn * PX_PER_IN}px`;
    frame.style.width = `${clamped.widthIn * PX_PER_IN}px`;
    frame.style.height = `${clamped.heightIn * PX_PER_IN}px`;
    frame.dataset.live = JSON.stringify(clamped);
  });
  const finish = (event: PointerEvent): void => {
    const was = drag;
    drag = null;
    if (!was) return;
    if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    if (!was.moved) {
      pickEnlargedPlan(id);
      repaint();
      return;
    }
    box = JSON.parse(frame.dataset.live ?? JSON.stringify(box));
    pickEnlargedPlan(id);
    apply({ op: "frame", id, ...box }, was.kind === "move" ? "Moved the enlarged plan" : "Resized the enlarged plan");
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", finish);
  bindCard(frame, id, input.closets);
}

function bindCard(frame: HTMLElement, id: string, closets: readonly Closet[]): void {
  const card = frame.querySelector<HTMLElement>("[data-enlarged-card]");
  if (!card) return;
  card.addEventListener("pointerdown", (event) => event.stopPropagation());
  card.addEventListener("keydown", (event) => event.stopPropagation());
  const name = card.querySelector<HTMLInputElement>("[data-enlarged-name]");
  name?.addEventListener("change", () => apply({ op: "rename", id, title: name.value }, "Renamed the enlarged plan"));
  name?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") name.blur();
  });
  const closet = card.querySelector<HTMLSelectElement>("[data-enlarged-closet]");
  closet?.addEventListener("change", () => {
    const picked = closets.find((item) => item.id === closet.value);
    apply({ op: "rename", id, title: picked ? closetLabel(riserCloset(picked)) : name?.value ?? "", closetId: picked?.id ?? null }, "Set the closet");
  });
  const scale = card.querySelector<HTMLSelectElement>("[data-enlarged-scale]");
  scale?.addEventListener("change", () => apply({ op: "scale", id, paperInPerWorldIn: Number(scale.value) }, "Changed the scale"));
  card.querySelector("[data-enlarged-delete]")?.addEventListener("click", () => {
    pickEnlargedPlan(null);
    apply({ op: "delete", id }, "Deleted the enlarged plan");
  });
}

/** Wires every enlarged plan on the desk; a press anywhere else on the paper lets go of the picked one. */
export function bindEnlargedPlans(input: { root: ParentNode; paper: HTMLElement; sheet: Sheet; closets: readonly Closet[] }): void {
  for (const frame of input.root.querySelectorAll<HTMLElement>("[data-enlarged-plan]")) {
    bindFrame({ frame, paper: input.paper, sheet: input.sheet, closets: input.closets });
  }
  if (!pickedEnlargedPlan()) return;
  const letGo = (event: PointerEvent): void => {
    if ((event.target as HTMLElement | null)?.closest?.("[data-enlarged-plan]")) return;
    input.paper.removeEventListener("pointerdown", letGo, true);
    pickEnlargedPlan(null);
    // No repaint mid-press: that would drop whatever the press starts. Close the card in place.
    for (const frame of input.root.querySelectorAll<HTMLElement>("[data-enlarged-plan].is-picked")) {
      frame.classList.remove("is-picked");
      frame.querySelector("[data-enlarged-card]")?.remove();
    }
  };
  input.paper.addEventListener("pointerdown", letGo, true);
}
