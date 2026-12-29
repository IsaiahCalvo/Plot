import { clipOf, devicesPutBack, pasteShift, type Clip } from "../document/edit-arrange.ts";
import { picksOn } from "../document/edit-shared.ts";
import { middleOf } from "./edit-commit.ts";
import type { Point } from "../document/geom.ts";
import { heldLinks } from "../document/cut-links.ts";
import type { Device, PickItem, Sheet } from "../document/model.ts";
import { cameraApi } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { currentItems, editDesk, say, send, sendVerb } from "./edit-command.ts";
import { movedToSheetToast } from "./move-to-sheet-ui.ts";

/**
 * Copy, Cut and Paste of Shapes and Devices, Rayon's way: Paste lands the
 * copy under the pointer, Paste in place lands it where it was. A pasted
 * Device is a new Device with the next tag, never a second copy of the same
 * one. After Cut it is the same Device again, on its new spot. Also Zoom to selection, which the menu and the scale-bar menu share.
 */

let clip: Clip | null = null;
let pointer: Point | null = null;
/** The job a cut was made in: pasted in another job, its Devices are new ones there. */
let cutFrom: string | null = null;

/** A copied Marker: the note it points at and where it stood. It is not a Shape, so it rides beside the Clip. */
let markerClip: { noteId: string; puff: boolean; xIn: number; yIn: number; pastes: number; spot: string } | null = null;

/** Ctrl+C on a picked Marker (manage-drag.ts). Paste then drops a Marker for the same note under the pointer. */
export function copyMarker(marker: { noteId: string; puff: boolean; xIn: number; yIn: number }): void {
  markerClip = { noteId: marker.noteId, puff: marker.puff, xIn: marker.xIn, yIn: marker.yIn, pastes: 0, spot: "" };
  clip = null;
  say("Copied 1");
}

function pasteMarker(inPlace: boolean, at: Point | null): void {
  const d = editDesk();
  const from = markerClip;
  if (!d || !from) return;
  if (!d.sheet.notes?.notes.some((note) => note.id === from.noteId)) {
    say("The Keynote that mark pointed at is gone");
    return;
  }
  // A paste at a new spot starts the repeat count again.
  const spot = inPlace || !at ? "same" : `${at.xIn.toFixed(4)},${at.yIn.toFixed(4)}`;
  if (spot !== from.spot) from.pastes = 0;
  from.spot = spot;
  from.pastes += 1;
  const off = from.pastes * stepIn(d);
  // In place lands on the spot it was copied from; a repeat steps off, as a Shape's does.
  const to = inPlace || !at ? { xIn: from.xIn + (inPlace ? off - stepIn(d) : 0.25 * from.pastes), yIn: from.yIn + (inPlace ? off - stepIn(d) : 0.25 * from.pastes) } : { xIn: at.xIn + off - stepIn(d), yIn: at.yIn + off - stepIn(d) };
  const had = new Set(d.sheet.markers.map((marker) => marker.id));
  panelAction.peek()?.({ type: "addMarker", sheetId: d.sheet.id, noteId: from.noteId, xIn: to.xIn, yIn: to.yIn, puff: from.puff }, "Pasted");
  const made = editDesk()?.sheet.markers.find((marker) => !had.has(marker.id));
  if (made) panelAction.peek()?.({ type: "selectMarker", sheetId: d.sheet.id, markerId: made.id }, "Pasted");
}

export function hasClip(): boolean {
  if (markerClip) return true;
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
  markerClip = null;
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

/**
 * AutoCAD's COPYBASE: copy the pick with a base point he clicked. Paste then
 * puts that point under the pointer, and Paste at point puts it on a click.
 */
export function copyWithBase(base: Point): boolean {
  if (!copySelection() || !clip) return false;
  clip = { ...clip, base };
  const count = clip.shapes.length + clip.devices.length + (clip.pathways?.length ?? 0);
  say(`Copied ${count} with a base point. Paste puts that point under the pointer.`);
  return true;
}

/** What Paste would drop now, for a preview; a copied Keynote mark has none. */
export function clipNow(): Clip | null {
  return markerClip ? null : clip;
}

export function clipMiddle(from: Clip): Point {
  return middleOf({ shapes: [...from.shapes], devices: [...from.devices], pathways: [...(from.pathways ?? [])] });
}

export function cutSelection(): void {
  if (!copySelection() || !clip) return;
  const cut = clip;
  if (cut.devices.length === 0) {
    document.querySelector<HTMLButtonElement>("[data-delete-selected]")?.click();
    return;
  }
  // No Renumber question: the Devices are on their way to another spot, and keep their tags there.
  const job = editDesk()?.document;
  clip = { ...cut, cut: true, ...(job ? { held: heldLinks(job, cut.devices) } : {}) };
  cutFrom = job?.project.id ?? null;
  const [only] = cut.devices;
  const one = cut.devices.length === 1 && cut.shapes.length === 0;
  send({ type: "deleteSelection", cut: true }, `Cut ${one ? only!.name : "the pick"}. Paste it here or on another floor plan.`, false);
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
  if (markerClip) {
    pasteMarker(inPlace, at);
    return;
  }
  if (!d || !clip || !hasClip()) {
    say("Nothing to paste. Copy something first.");
    return;
  }
  if (clip.cut && cutFrom !== d.document.project.id) {
    const { cut: _cut, ...copied } = clip;
    clip = copied;
  }
  let dxIn = 0;
  let dyIn = 0;
  if (!inPlace) {
    if (at) {
      ({ dxIn, dyIn } = pasteShift(clip, clipMiddle(clip), at));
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
  // Cut from another Page: the same Devices, moved, so say so as Move to Page does, with its Renumber.
  const moved = devicesPutBack(clip, d.document.devices).filter((device) => device.placement.kind === "placed" && device.placement.sheetId !== d.sheet.id);
  const toast = moved.length > 0 && moved.length === clip.devices.length ? movedToSheetToast(d.document, moved, d.sheet.id) : { text: "Pasted" };
  send({ type: "editVerb", sheetId: d.sheet.id, edit: { verb: "paste", clip, dxIn, dyIn } }, toast.text, false, "step" in toast ? toast.step : undefined);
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
    // Not "Pick something...": a line that starts with Pick reads as a tool's prompt and shows no toast, so the
    // menu row did nothing that could be seen (round four, fault 82).
    say("Nothing is picked to zoom to");
    return;
  }
  const rects = items
    .map((item) => d.desk.querySelector(item.kind === "device" ? `.device-mark[data-device-id="${CSS.escape(item.id)}"]` : `[data-shape-id="${CSS.escape(item.id)}"]`))
    .filter((node): node is Element => node !== null)
    .map((node) => node.getBoundingClientRect())
    .filter((rect) => rect.width > 0 || rect.height > 0);
  if (rects.length === 0) return;
  const box = {
    left: Math.min(...rects.map((r) => r.left)),
    top: Math.min(...rects.map((r) => r.top)),
    right: Math.max(...rects.map((r) => r.right)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
  api.zoomToClientBox(roomAround(box, d.desk.getBoundingClientRect()));
  say("Zoomed to the selection");
}

/**
 * A box at least a quarter of the desk each way, round the same centre. One
 * Block used to fill the screen at 3665%, and in an unlocked Viewport that is
 * what prints (real-user audit, Nov 17); now it shows with its room around it.
 */
export function roomAround(
  box: { left: number; top: number; right: number; bottom: number },
  desk: { width: number; height: number },
): { left: number; top: number; right: number; bottom: number } {
  const width = Math.max(box.right - box.left, desk.width / 4, 1);
  const height = Math.max(box.bottom - box.top, desk.height / 4, 1);
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  return { left: cx - width / 2, top: cy - height / 2, right: cx + width / 2, bottom: cy + height / 2 };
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
