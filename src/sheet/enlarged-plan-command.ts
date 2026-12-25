import { closetLabelIn, riserCloset, sameBuilding } from "../document/closets.ts";
import type { Closet } from "../document/links/types.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentDocument } from "../shell/contracts.ts";
import { enlargedPlanApply } from "./enlarged-plan-bind.ts";
import { pickEnlargedPlan } from "./enlarged-plan-ui.ts";
import { paperInchesFromClient } from "./notes.ts";
import { viewportCamFor } from "./desk.ts";
import { viewportLocalToWorld } from "./viewport-camera.ts";
import { findClearViewSpot, findViewSpot } from "./notes-spot.ts";
import { newViewSize, viewScalesToTry } from "../document/enlarged-plan-actions.ts";

/**
 * The way in: "Add an enlarged plan" on the command line. He drags a box
 * around the closet on the floor plan; the enlarged plan lands in clear paper
 * inside the Viewport (view-spot.ts) at 1/2" = 1'-0", named for the closet on this floor,
 * and picked, so its card shows to change the closet, name or scale.
 */

function openSheet(): { sheet: Sheet; paper: HTMLElement; viewport: HTMLElement } | null {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  const viewport = desk?.querySelector<HTMLElement>("[data-viewport]");
  const doc = currentDocument.peek()?.();
  const sheetId = desk?.dataset.sheetId;
  const sheet = doc?.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  if (!paper || !viewport || !sheet || sheet.kind !== "plan") return null;
  return { sheet, paper, viewport };
}

/** The closet a new enlarged plan is named for: the first one on this Sheet's floor and building. */
export function closetForSheet(closets: readonly Closet[], sheet: Sheet): Closet | undefined {
  return closets.find((closet) => closet.buildingFloor === sheet.buildingFloor && sameBuilding(closet.building ?? "", sheet.building ?? ""));
}

/** A paper point to the floor plan's own inches, through the desk's Viewport camera. */
function planPoint(sheet: Sheet, paperPoint: { xIn: number; yIn: number }): { xIn: number; yIn: number } {
  const box = viewportBoxInches(sheet);
  const cam = viewportCamFor(sheet.id);
  return viewportLocalToWorld(cam, { xIn: paperPoint.xIn - box.x, yIn: paperPoint.yIn - box.y });
}

let active: HTMLElement | null = null;

function stop(): void {
  active?.remove();
  active = null;
}

export function startEnlargedPlanBox(): void {
  stop();
  const open = openSheet();
  if (!open) return;
  const { sheet, paper, viewport } = open;
  const layer = document.createElement("div");
  layer.className = "enlarged-plan-picker";
  layer.innerHTML = `<p class="enlarged-plan-hint">Drag a box around the part of the plan to show. Esc cancels.</p><div class="enlarged-plan-band" hidden></div>`;
  // On the page, not in the desk: a desk repaint (a save, the command line
  // closing) must not drop the box he is dragging. It covers the Viewport.
  const rect = viewport.getBoundingClientRect();
  layer.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  document.body.append(layer);
  active = layer;
  const band = layer.querySelector<HTMLElement>(".enlarged-plan-band")!;
  let start: { x: number; y: number } | null = null;
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    window.removeEventListener("keydown", onKey, true);
    stop();
  };
  window.addEventListener("keydown", onKey, true);
  const local = (event: PointerEvent) => {
    const rect = layer.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  layer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    layer.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY };
    const at = local(event);
    band.hidden = false;
    band.style.cssText = `left:${at.x}px;top:${at.y}px;width:0;height:0`;
  });
  layer.addEventListener("pointermove", (event) => {
    if (!start) return;
    const rect = layer.getBoundingClientRect();
    const a = { x: start.x - rect.left, y: start.y - rect.top };
    const b = local(event);
    band.style.cssText = `left:${Math.min(a.x, b.x)}px;top:${Math.min(a.y, b.y)}px;width:${Math.abs(b.x - a.x)}px;height:${Math.abs(b.y - a.y)}px`;
  });
  layer.addEventListener("pointerup", (event) => {
    if (!start) return;
    event.stopPropagation();
    const a = planPoint(sheet, paperInchesFromClient(paper, sheet, start.x, start.y));
    const b = planPoint(sheet, paperInchesFromClient(paper, sheet, event.clientX, event.clientY));
    start = null;
    window.removeEventListener("keydown", onKey, true);
    stop();
    addPlanView(sheet, a, b);
  });
}

/**
 * A view of the part of the plan between two plan points (the floor plan's own
 * inches): a framed viewport with its title and scale, in clear paper, picked.
 * The dock's View tool lands here too, as AutoCAD's MVIEW makes a bordered
 * viewport with its own scale; it used to add a bare window at the plan's own
 * scale, with no edge, over the main plan (full job walk, 2026-10-21).
 */
export function addPlanView(sheet: Sheet, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): void {
  const crop = { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn), widthIn: Math.abs(b.xIn - a.xIn), heightIn: Math.abs(b.yIn - a.yIn) };
  const closets = currentDocument.peek()?.()?.closets ?? [];
  const closet = closetForSheet(closets, sheet);
  const id = crypto.randomUUID();
  pickEnlargedPlan(id);
  // Clear paper for the new view, read off the plan as it shows (2026-10-04); it used to land over the plan notes.
  // When its scale finds none, the next smaller standard scale tries, so the view
  // lands beside the plan, not over its Devices (full job walk, 2026-10-21).
  const doc = currentDocument.peek()?.();
  const usable = doc && crop.widthIn > 0.05 && crop.heightIn > 0.05;
  const sizes = usable ? viewScalesToTry(sheet, crop).map((scale) => newViewSize(sheet, crop, scale)) : [];
  const clear = usable ? findClearViewSpot(sheet, doc.devices, doc, sizes) : undefined;
  const at = clear ? clear.at : usable ? findViewSpot(sheet, doc.devices, doc, sizes[0]!) : undefined;
  const scale = clear ? { paperInPerWorldIn: clear.size.paperInPerWorldIn } : {};
  enlargedPlanApply.peek()?.({ op: "add", id, title: closet ? closetLabelIn(riserCloset(closet), closets) : "Closet", ...(closet ? { closetId: closet.id } : {}), crop, ...(at ? { at } : {}), ...scale }, "Added a view");
}

export function installEnlargedPlanCommand(): void {
  registerCommand({
    id: "enlarged-plan",
    label: "Add an enlarged plan",
    icon: "view",
    words: "enlarged closet plan idf mdf zoom blow up detail 1/2 half inch second viewport",
    // After the command line has closed and the desk has painted.
    run: () => window.setTimeout(() => startEnlargedPlanBox(), 60),
    enabled: () => openSheet() !== null,
  });
  // The general name for the same thing: a second window on the plan (docs/ui/viewports/DESIGN.md).
  registerCommand({
    id: "add-view",
    label: "Add a view",
    icon: "view",
    words: "viewport view mview window second plan scale key plan enlarged layout paper space",
    run: () => window.setTimeout(() => startEnlargedPlanBox(), 60),
    enabled: () => openSheet() !== null,
  });
}
