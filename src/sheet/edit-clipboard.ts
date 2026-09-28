import { clipOf, type Clip } from "../document/edit-arrange.ts";
import { picksOn } from "../document/edit-shared.ts";
import { middleOf } from "./edit-commit.ts";
import type { Point } from "../document/geom.ts";
import { camera, cameraApi } from "../shell/contracts.ts";
import { currentItems, editDesk, say, sendVerb } from "./edit-command.ts";

/**
 * Copy, Cut and Paste of Shapes and Devices, Rayon's way: Paste lands the
 * copy under the pointer, Paste in place lands it where it was. A pasted
 * Device is a new Device with the next tag, never a second copy of the same
 * one. Also Zoom to selection, which the menu and the scale-bar menu share.
 */

let clip: Clip | null = null;
let pointer: Point | null = null;

export function hasClip(): boolean {
  return Boolean(clip && (clip.shapes.length > 0 || clip.devices.length > 0));
}

/** The last place the pointer was over the Viewport, for Paste. */
export function notePointer(event: PointerEvent): void {
  const d = editDesk();
  if (!d || !(event.target instanceof Node) || !d.viewport.contains(event.target)) return;
  pointer = d.pointFromEvent(event);
}

export function pointerAt(): Point | null {
  return pointer;
}

export function copySelection(): boolean {
  const d = editDesk();
  const items = currentItems();
  if (!d || items.length === 0) {
    say("Pick something to copy");
    return false;
  }
  clip = clipOf(picksOn(d.sheet, d.document.devices, items));
  const count = clip.shapes.length + clip.devices.length;
  say(count === 1 ? "Copied 1" : `Copied ${count}`);
  return true;
}

export function cutSelection(): void {
  if (copySelection()) {
    document.querySelector<HTMLButtonElement>("[data-delete-selected]")?.click();
  }
}

export function pasteClip(inPlace: boolean, at: Point | null = pointer): void {
  const d = editDesk();
  if (!d || !clip || !hasClip()) {
    say("Nothing to paste. Copy something first.");
    return;
  }
  let dxIn = 0;
  let dyIn = 0;
  if (!inPlace) {
    const middle = middleOf({ shapes: [...clip.shapes], devices: [...clip.devices] });
    if (at) {
      dxIn = at.xIn - middle.xIn;
      dyIn = at.yIn - middle.yIn;
    } else {
      dxIn = 0.25;
      dyIn = 0.25;
    }
  }
  sendVerb({ verb: "paste", clip, dxIn, dyIn }, "Pasted", false);
}

/** Zoom so the pick fills most of the desk, centred. Uses the drawn marks on screen. */
export function zoomToSelection(): void {
  const d = editDesk();
  const api = cameraApi.peek();
  const items = currentItems();
  if (!d || !api || items.length === 0) {
    say("Pick something to zoom to");
    return;
  }
  const rects = items
    .map((item) => d.desk.querySelector(item.kind === "device" ? `.device-mark[data-device-id="${CSS.escape(item.id)}"]` : `[data-shape-id="${CSS.escape(item.id)}"]`))
    .filter((node): node is Element => node !== null)
    .map((node) => node.getBoundingClientRect())
    .filter((rect) => rect.width > 0 || rect.height > 0);
  const host = d.desk.querySelector<HTMLElement>("[data-desk]") ?? d.desk;
  if (rects.length === 0) return;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const view = host.getBoundingClientRect();
  const fit = Math.min((view.width * 0.6) / Math.max(right - left, 8), (view.height * 0.6) / Math.max(bottom - top, 8));
  const zoom = camera.get().zoom || 1;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  api.setZoom(zoom * fit, { clientX: cx, clientY: cy });
  host.scrollBy({ left: cx - (view.left + view.width / 2), top: cy - (view.top + view.height / 2) });
  say("Zoomed to the selection");
}
