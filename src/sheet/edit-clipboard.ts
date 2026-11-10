import { clipOf, type Clip } from "../document/edit-arrange.ts";
import { picksOn } from "../document/edit-shared.ts";
import { middleOf } from "./edit-commit.ts";
import type { Point } from "../document/geom.ts";
import type { Device, PickItem, Sheet } from "../document/model.ts";
import { cameraApi } from "../shell/contracts.ts";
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
  return Boolean(clip && (clip.shapes.length > 0 || clip.devices.length > 0 || (clip.pathways?.length ?? 0) > 0));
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
  const count = clip.shapes.length + clip.devices.length + (clip.pathways?.length ?? 0);
  say(count === 1 ? "Copied 1" : `Copied ${count}`);
  return true;
}

/**
 * Copy a pick that lives on another Sheet than the open one: a row picked on a
 * schedule page picks its Device on the plan. Its own Sheet is the source, so
 * a paste on a plan gives a copy (broken-feel audit, 2026-11-10: the key did nothing).
 */
export function copyPickOn(sheet: Sheet, devices: readonly Device[], items: readonly PickItem[]): number {
  const next = clipOf(picksOn(sheet, devices, items));
  const count = next.shapes.length + next.devices.length + (next.pathways?.length ?? 0);
  if (count > 0) clip = next;
  return count;
}

export function cutSelection(): void {
  if (copySelection()) {
    document.querySelector<HTMLButtonElement>("[data-delete-selected]")?.click();
  }
}

/** draw.io's step for a repeated paste or a duplicate: 10 screen px. */
const REPEAT_PX = 10;
/** The last paste: where it went, so a second one on the same spot steps off it. */
let lastPaste: { clip: Clip; at: Point | null; inPlace: boolean; count: number } | null = null;

function stepIn(d: NonNullable<ReturnType<typeof editDesk>>): number {
  return REPEAT_PX / (96 * Math.max(d.zoom(), 0.01));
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
    const middle = middleOf({ shapes: [...clip.shapes], devices: [...clip.devices], pathways: [...(clip.pathways ?? [])] });
    if (at) {
      dxIn = at.xIn - middle.xIn;
      dyIn = at.yIn - middle.yIn;
    } else {
      dxIn = 0.25;
      dyIn = 0.25;
    }
  }
  // A second paste without moving the pointer used to land exactly on the
  // first. draw.io steps each repeat 10 px down and right (feel audit 19).
  const same = lastPaste && lastPaste.clip === clip && lastPaste.inPlace === inPlace && samePoint(lastPaste.at, at);
  const count = same ? lastPaste!.count + 1 : 0;
  lastPaste = { clip, at, inPlace, count };
  dxIn += count * stepIn(d);
  dyIn += count * stepIn(d);
  sendVerb({ verb: "paste", clip, dxIn, dyIn }, "Pasted", false);
}

function samePoint(a: Point | null, b: Point | null): boolean {
  return a === b || (a !== null && b !== null && Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9);
}

/**
 * Ctrl+D, as in draw.io and Visio: a copy of the pick 10 px down and right,
 * picked, without touching the clipboard. Again copies the copy.
 */
export function duplicateSelection(): void {
  const d = editDesk();
  const items = currentItems();
  if (!d || items.length === 0) {
    say("Pick something to duplicate");
    return;
  }
  const copy = clipOf(picksOn(d.sheet, d.document.devices, items));
  sendVerb({ verb: "paste", clip: copy, dxIn: stepIn(d), dyIn: stepIn(d), duplicate: true }, "Duplicated", false);
}

/**
 * The drop of a Ctrl+drag (Cmd on a Mac): copies of what was dragged, (dx, dy)
 * from the originals, which stay put (copy-drag.ts: Visio and draw.io). One
 * undo step; the copies are left picked. Routes picked with them come along,
 * as they ride a move. A copied Device is a new Device with the next tag, as
 * Paste makes one.
 */
export function dragCopy(items: readonly PickItem[], dxIn: number, dyIn: number): boolean {
  const routes = currentItems().filter((item) => item.kind === "pathway" && !items.some((one) => one.kind === item.kind && one.id === item.id));
  const all = [...items, ...routes];
  if (all.length === 0 || (dxIn === 0 && dyIn === 0)) return false;
  return sendVerb({ verb: "copy", items: all, dxIn, dyIn }, all.length === 1 ? "Copied it. Ctrl+Z takes it off." : `Copied ${all.length}. Ctrl+Z takes them off.`, false);
}

/** Zoom so the pick fills most of the desk, centered. Uses the drawn marks on screen. */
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
  if (rects.length === 0) return;
  api.zoomToClientBox({
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  });
  say("Zoomed to the selection");
}

/** AutoCAD's ZOOM Previous: the view before the last one (desk.ts keeps ten per Sheet and per Viewport). */
export function zoomExtents(): void {
  const api = cameraApi.peek();
  if (api?.extents?.() === false) say("Nothing drawn to zoom to");
}

export function zoomPrevious(): void {
  const api = cameraApi.peek();
  if (!api?.previous) return;
  if (!api.previous()) say("No previous view");
}
