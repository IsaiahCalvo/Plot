import { isReadOnlyTab } from "../shell/read-only.ts";
import type { EnlargedPlanOp } from "../document/enlarged-plan-actions.ts";
import { clampFrame, ENLARGED_MIN_IN, enlargedBounds } from "../document/enlarged-plans.ts";
import type { PlotDocument } from "../document/model.ts";
import { windowKey } from "../shell/keymap.ts";
import { previewViewDevices } from "./view-tags.ts";
import type { Sheet } from "../document/sheet.ts";
import { closetLabelIn, riserCloset } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import { findViewport, frameSnapAt, paperToPlan, sheetViewports, snapFrame, viewportCrop, type PaperRect } from "../document/viewports.ts";
import { repaintApp } from "../shell/contracts.ts";
import { createSlot, type Slot } from "../shell/store.ts";
import { PX_PER_IN } from "./camera.ts";
import { DOUBLE_TAP_MAX_DELAY_MS } from "./double-tap.ts";
import { paperInchesFromClient, paperPxPerIn } from "./notes.ts";
import { cornerOf } from "./handle-drag.ts";
import { pickEnlargedPlan, pickedEnlargedPlan } from "./enlarged-plan-ui.ts";
import { bindShapeHandles, bindShapePick } from "./view-shape-bind.ts";
import { fitViewCard, fitViewCardsOnZoom } from "./enlarged-plan-fit.ts";
import { layersFold } from "./viewport-card.ts";
import { resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import type { HandleId } from "./handles.ts";
import { holdFarSide } from "./hold-far-side.ts";
import { showKitSize } from "./kit-html.ts";

/** main.ts fills this: one undo step on the open Sheet, then save. */
export const enlargedPlanApply: Slot<(op: EnlargedPlanOp, done: string) => void> = createSlot("enlargedPlanApply");

function apply(op: EnlargedPlanOp, done: string): void {
  enlargedPlanApply.peek()?.(op, done);
}

function repaint(): void {
  repaintApp.peek()?.();
}

/** The view whose card said Pan: a drag inside it slides the plan, not the frame. */
let panningId: string | null = null;

/** Pan from the view's right-click menu: picks the view and makes a drag in it slide the plan. */
export function panEnlargedPlan(id: string | null, paint = true): void {
  panningId = id;
  if (id) pickEnlargedPlan(id);
  if (paint) repaint();
}

type Drag = { kind: "move" | "resize" | "pan"; downX: number; downY: number; grab: { xIn: number; yIn: number }; at: { xIn: number; yIn: number }; moved: boolean; handle?: HandleId };

/** Thin lines where a dragged frame met another view's edge or middle (viewports.ts snapFrame). */
export function showGuides(paper: HTMLElement, guides: readonly { axis: "x" | "y"; at: number }[]): void {
  for (const old of paper.querySelectorAll(".viewport-guide")) old.remove();
  for (const guide of guides) {
    const line = document.createElement("div");
    line.className = `viewport-guide is-${guide.axis}`;
    line.style[guide.axis === "x" ? "left" : "top"] = `${guide.at * PX_PER_IN}px`;
    paper.append(line);
  }
}

/** The shared kit's resize (handle-kit.ts, draw.io's rule): Shift keeps the shape, Ctrl or Cmd holds the middle. */
function resizeView(sheet: Sheet, box: PaperRect, handle: HandleId, at: { xIn: number; yIn: number }, event: PointerEvent): PaperRect {
  const centered = event.ctrlKey || event.metaKey || event.altKey;
  const anchor = resizeAnchorFor({ handle, box, centered });
  const next = resizeAbout({ handle, box, pointer: at, anchor, constrained: event.shiftKey });
  // The far side holds at the least size and at the edge of the area views may sit in. Flooring
  // the size alone let the frame slide once it was 1 in across (hold-far-side.ts).
  const b = enlargedBounds(sheet);
  const local = (r: PaperRect): PaperRect => ({ ...r, xIn: r.xIn - b.x, yIn: r.yIn - b.y });
  const held = holdFarSide(handle, local(box), local(next), { widthIn: b.w, heightIn: b.h }, centered, { widthIn: ENLARGED_MIN_IN, heightIn: ENLARGED_MIN_IN });
  return { ...held, xIn: held.xIn + b.x, yIn: held.yIn + b.y };
}

function placeFrame(frame: HTMLElement, box: PaperRect): void {
  frame.style.left = `${box.xIn * PX_PER_IN}px`;
  frame.style.top = `${box.yIn * PX_PER_IN}px`;
  frame.style.width = `${box.widthIn * PX_PER_IN}px`;
  frame.style.height = `${box.heightIn * PX_PER_IN}px`;
}

function bindFrame(input: { frame: HTMLElement; paper: HTMLElement; sheet: Sheet; document: () => PlotDocument | undefined; closets: readonly Closet[] }): void {
  const { frame, paper, sheet } = input;
  const id = frame.dataset.enlargedPlan ?? "";
  const vp = findViewport(sheet, id);
  if (!vp || vp.kind === "main") return;
  const others = sheetViewports(sheet).filter((item) => item.id !== id).map((item) => item.frame);
  let drag: Drag | null = null;
  let box: PaperRect = { ...vp.frame };
  if (panningId === id) frame.classList.add("is-panning");
  const tags = frame.querySelector<HTMLElement>(".enlarged-plan-devices");
  const originalCrop = viewportCrop(vp);
  let draftFrame = 0;
  let draft = vp;
  const paintDraft = (): void => {
    draftFrame = 0;
    if (!frame.isConnected) return;
    const crop = viewportCrop(draft);
    const width = crop.widthIn * draft.k * PX_PER_IN;
    const height = crop.heightIn * draft.k * PX_PER_IN;
    // Looked up each time: an edit swaps the picture's nodes under this bind.
    const picture = frame.querySelector<HTMLElement>(".enlarged-plan-view");
    const cropLayer = picture?.querySelector<HTMLElement>("[data-enlarged-crop]");
    if (picture) {
      picture.style.left = `${(draft.frame.widthIn * PX_PER_IN - width) / 2}px`;
      picture.style.top = `${(draft.frame.heightIn * PX_PER_IN - height) / 2}px`;
      picture.style.width = `${width}px`;
      picture.style.height = `${height}px`;
    }
    for (const world of picture?.querySelectorAll<HTMLElement>(".enlarged-plan-world") ?? []) world.style.transform = `scale(${vp.k}) translate(${-crop.xIn * PX_PER_IN}px, ${-crop.yIn * PX_PER_IN}px)`;
    if (cropLayer) {
      // Keep the cached plan image at its own resolution while the crop changes.
      cropLayer.style.inset = "0 auto auto 0";
      cropLayer.style.width = `${originalCrop.widthIn * vp.k * PX_PER_IN}px`;
      cropLayer.style.height = `${originalCrop.heightIn * vp.k * PX_PER_IN}px`;
      cropLayer.style.translate = `${(originalCrop.xIn - crop.xIn) * vp.k * PX_PER_IN}px ${(originalCrop.yIn - crop.yIn) * vp.k * PX_PER_IN}px`;
    }
    const job = input.document();
    if (tags && job) previewViewDevices(tags, job, sheet, draft, PX_PER_IN);
  };
  const showDraft = (next: typeof vp): void => {
    draft = next;
    if (!draftFrame) draftFrame = requestAnimationFrame(paintDraft);
  };
  frame.addEventListener("pointerdown", (event) => {
    const target = event.target as HTMLElement | null;
    if (event.button !== 0 || target?.closest("[data-enlarged-card]") || isReadOnlyTab()) return;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    const kind = target?.closest("[data-enlarged-resize]") ? "resize" : panningId === id ? "pan" : "move";
    const handle = (target?.closest<HTMLElement>("[data-enlarged-resize]")?.dataset.enlargedResize || "br") as HandleId;
    // A resize holds how far the press landed from the grabber's own point, so the corner does not jump onto the pointer.
    const from = kind === "resize" ? cornerOf(handle, box) : { xIn: box.xIn, yIn: box.yIn };
    drag = { kind, downX: event.clientX, downY: event.clientY, grab: { xIn: at.xIn - from.xIn, yIn: at.yIn - from.yIn }, at, moved: false, handle };
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });
  frame.addEventListener("pointermove", (event) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.downX, event.clientY - drag.downY) < 4) return;
    if (!drag.moved) window.addEventListener("keydown", onDragEsc, true);
    drag.moved = true;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    if (drag.kind === "pan") {
      const from = paperToPlan(vp, drag.at);
      const to = paperToPlan(vp, at);
      showDraft({ ...vp, center: { xIn: vp.center.xIn - (to.xIn - from.xIn), yIn: vp.center.yIn - (to.yIn - from.yIn) } });
      frame.dataset.live = JSON.stringify(at);
      return;
    }
    const raw =
      drag.kind === "move"
        ? { ...box, xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn }
        : resizeView(sheet, box, drag.handle ?? "br", { xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn }, event);
    // Alt drags free, the way Rayon and Figma drop snapping while Alt is down.
    // A resize off the bottom right corner, or with Shift or Ctrl, is not snapped: snapping one edge pulls it out of true.
    const free = event.altKey || (drag.kind === "resize" && (drag.handle !== "br" || event.shiftKey || event.ctrlKey || event.metaKey));
    const snapped = free ? { frame: raw, guides: [] } : snapFrame(clampFrame(sheet, raw), others, drag.kind === "resize" ? "resize" : "move", frameSnapAt(paperPxPerIn(paper, sheet)));
    const clamped = clampFrame(sheet, snapped.frame);
    showGuides(paper, snapped.guides);
    placeFrame(frame, clamped);
    showDraft({ ...vp, frame: clamped });
    if (drag.kind === "resize") showKitSize(frame, clamped);
    frame.dataset.live = JSON.stringify(clamped);
  });
  // Esc in a move, a resize or a pan puts the view back and writes nothing, as in every other drag.
  const onDragEsc = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !drag?.moved) return;
    event.preventDefault();
    event.stopPropagation();
    drag = null;
    window.removeEventListener("keydown", onDragEsc, true);
    showKitSize(frame, null);
    showGuides(paper, []);
    placeFrame(frame, box);
    showDraft(vp);
    delete frame.dataset.live;
  };
  const finish = (event: PointerEvent): void => {
    const was = drag;
    drag = null;
    window.removeEventListener("keydown", onDragEsc, true);
    if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    if (!was) return;
    showKitSize(frame, null);
    showGuides(paper, []);
    if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    if (!was.moved) {
      // Already picked: nothing to paint. A repaint here replaced the frame between the two
      // clicks of a double-click, and the browser sent no dblclick: the view never went live.
      if (pickedEnlargedPlan() === id && frame.classList.contains("is-picked")) return;
      pickEnlargedPlan(id);
      // A finger's first tap may be half a double-tap into the view: paint the pick after the pair's window.
      if (event.pointerType === "touch") window.setTimeout(repaint, DOUBLE_TAP_MAX_DELAY_MS + 20);
      else repaint();
      return;
    }
    if (draftFrame) cancelAnimationFrame(draftFrame);
    paintDraft();
    pickEnlargedPlan(id);
    if (was.kind === "pan") {
      // The plan point under the press is now under the release: slide the view's middle by that much.
      const end = JSON.parse(frame.dataset.live ?? JSON.stringify(was.at)) as { xIn: number; yIn: number };
      const from = paperToPlan(vp, was.at);
      const to = paperToPlan(vp, end);
      apply({ op: "center", id, centerXIn: vp.center.xIn - (to.xIn - from.xIn), centerYIn: vp.center.yIn - (to.yIn - from.yIn) }, "Panned the view");
      return;
    }
    box = JSON.parse(frame.dataset.live ?? JSON.stringify(box));
    apply({ op: "frame", id, ...box }, was.kind === "move" ? "Moved the view" : "Resized the view");
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", () => {
    if (!drag) return;
    drag = null;
    window.removeEventListener("keydown", onDragEsc, true);
    showKitSize(frame, null);
    showGuides(paper, []);
    placeFrame(frame, box);
    showDraft(vp);
    delete frame.dataset.live;
  });
  bindCard(frame, id, input.closets, sheet);
  bindShapeHandles(frame, paper, sheet, vp);
  const card = frame.querySelector<HTMLElement>("[data-enlarged-card]");
  if (card) {
    bindShapePick(card, sheet, id);
    // The camera places the paper after this bind: fit once it has.
    requestAnimationFrame(() => fitViewCard(card));
    fitViewCardsOnZoom();
  }
}

function bindCard(frame: HTMLElement, id: string, closets: readonly Closet[], sheet: Sheet): void {
  const card = frame.querySelector<HTMLElement>("[data-enlarged-card]");
  if (!card) return;
  card.addEventListener("pointerdown", (event) => event.stopPropagation());
  card.addEventListener("keydown", (event) => windowKey(event) || event.stopPropagation());
  card.addEventListener("dblclick", (event) => event.stopPropagation(), true);
  const name = card.querySelector<HTMLInputElement>("[data-enlarged-name]");
  name?.addEventListener("change", () => apply({ op: "rename", id, title: name.value }, "Renamed the view"));
  name?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") name.blur();
  });
  const closet = card.querySelector<HTMLSelectElement>("[data-enlarged-closet]");
  const before = closets.find((item) => item.id === closet?.value);
  closet?.addEventListener("change", () => {
    const picked = closets.find((item) => item.id === closet.value);
    // Back to None: the closet's own name goes with it, a name he typed stays.
    const kept = before && name?.value.trim() === closetLabelIn(riserCloset(before), closets) ? "" : name?.value ?? "";
    apply({ op: "rename", id, title: picked ? closetLabelIn(riserCloset(picked), closets) : kept, closetId: picked?.id ?? null }, "Set the closet");
  });
  const scale = card.querySelector<HTMLSelectElement>("[data-enlarged-scale]");
  scale?.addEventListener("change", () => apply({ op: "scale", id, paperInPerWorldIn: Number(scale.value) }, "Changed the scale"));
  const callout = card.querySelector<HTMLSelectElement>("[data-view-callout]");
  callout?.addEventListener("change", () => {
    const style = callout.value === "box" || callout.value === "cloud" ? callout.value : null;
    apply({ op: "callout", id, callout: style }, style ? "Added a callout on the plan" : "Took the callout off the plan");
  });
  const turn = card.querySelector<HTMLSelectElement>("[data-viewport-turn]");
  turn?.addEventListener("change", () => apply({ op: "rotate", id, rotationDeg: Number(turn.value) }, "Turned the view"));
  const lock = card.querySelector<HTMLButtonElement>("[data-viewport-lock]");
  lock?.addEventListener("click", () => {
    const locked = lock.getAttribute("aria-pressed") !== "true";
    if (locked && panningId === id) panningId = null;
    apply({ op: "lock", id, locked }, locked ? "Locked the view" : "Unlocked the view");
  });
  card.querySelector("[data-viewport-pan]")?.addEventListener("click", () => {
    panningId = panningId === id ? null : id;
    repaint();
  });
  card.querySelector<HTMLDetailsElement>("[data-viewport-layers]")?.addEventListener("toggle", (event) => {
    const open = (event.currentTarget as HTMLDetailsElement).open;
    if (open) layersFold.openFor = id;
    else if (layersFold.openFor === id) layersFold.openFor = null;
  });
  for (const box of card.querySelectorAll<HTMLInputElement>("[data-viewport-layer]")) {
    box.addEventListener("change", () => {
      const hidden = [...card.querySelectorAll<HTMLInputElement>("[data-viewport-layer]")].filter((item) => !item.checked).map((item) => item.dataset.viewportLayer ?? "");
      apply({ op: "layers", id, hiddenLayerIds: hidden }, box.checked ? "Showed a layer in the view" : "Hid a layer in the view");
    });
  }
  // Rayon's view overrides: a Layer's opacity in this view only. "Own" takes the override off.
  for (const pick of card.querySelectorAll<HTMLSelectElement>("[data-viewport-fade]")) {
    pick.addEventListener("change", () => {
      const layerId = pick.dataset.viewportFade ?? "";
      const vp = findViewport(sheet, id);
      if (!layerId || !vp) return;
      const next: Record<string, number> = { ...vp.layerOpacity };
      if (pick.value === "") delete next[layerId];
      else next[layerId] = Number(pick.value) / 100;
      const name = pick.getAttribute("aria-label")?.replace(/ opacity in this view$/, "") ?? "A Layer";
      apply({ op: "opacity", id, layerOpacity: next }, pick.value === "" ? `${name} back to its own opacity in the view` : `${name} at ${pick.value}% in the view`);
    });
  }
  card.querySelector("[data-viewport-layers-reset]")?.addEventListener("click", () => {
    apply({ op: "clearOverrides", id }, "Every Layer shows at its own opacity in the view");
  });
  card.querySelector("[data-enlarged-delete]")?.addEventListener("click", () => {
    pickEnlargedPlan(null);
    if (panningId === id) panningId = null;
    apply({ op: "delete", id }, "Deleted the view");
  });
}

/**
 * Esc lets go of a picked view, as it lets go of any pick (AutoCAD: Esc clears
 * the grips). The view stayed picked with its card up until a click elsewhere.
 */
function onEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented || !pickedEnlargedPlan()) return;
  const from = event.target instanceof Element ? event.target : null;
  if (from?.closest("input, textarea, select, [contenteditable='true'], [role='dialog'], .canvas-menu")) return;
  if (document.querySelector(".canvas-menu, .dialog[aria-modal='true']")) return;
  // In a view, Esc steps out of it first (main.ts); this is the Sheet's Esc.
  if (document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus !== "sheet") return;
  pickEnlargedPlan(null);
  panningId = null;
  repaint();
}
if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotViewEsc) {
    marks.__plotViewEsc = true;
    window.addEventListener("keydown", onEscape);
  }
}

/** Wires every added view on the desk; a press anywhere else on the paper lets go of the picked one. */
export function bindEnlargedPlans(input: { root: ParentNode; paper: HTMLElement; sheet: Sheet; document: () => PlotDocument | undefined; closets: readonly Closet[] }): void {
  if (panningId && !findViewport(input.sheet, panningId)) panningId = null;
  for (const frame of input.root.querySelectorAll<HTMLElement>("[data-enlarged-plan]")) {
    bindFrame({ frame, paper: input.paper, sheet: input.sheet, document: input.document, closets: input.closets });
  }
  if (!pickedEnlargedPlan()) return;
  const letGo = (event: PointerEvent): void => {
    if ((event.target as HTMLElement | null)?.closest?.("[data-enlarged-plan]")) return;
    input.paper.removeEventListener("pointerdown", letGo, true);
    pickEnlargedPlan(null);
    panningId = null;
    // No repaint mid-press: that would drop whatever the press starts. Close the card in place.
    for (const frame of input.root.querySelectorAll<HTMLElement>("[data-enlarged-plan].is-picked")) {
      frame.classList.remove("is-picked", "is-panning");
      frame.querySelector("[data-enlarged-card]")?.remove();
    }
  };
  input.paper.addEventListener("pointerdown", letGo, true);
}
