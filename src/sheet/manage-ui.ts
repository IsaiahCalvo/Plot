import type { PlotAction } from "../document/model.ts";
import { isReadOnlyTab, readOnlyWhy } from "../shell/read-only.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { nudgeDelta } from "../document/drawing-geometry.ts";
import { burstAction, panelAction } from "../shell/selection-panel.ts";
import { editDesk } from "./edit-command.ts";
import { isPhone } from "./device-card.ts";
import { bindManageDrags } from "./manage-drag.ts";
import { floatBeside } from "../shell/float.ts";
import { keyText } from "../shell/keymap.ts";
import { openRailWindow } from "../shell/rail-more.ts";
import { deleteView, viewMenuRows } from "./enlarged-plan-menu.ts";
import { pickedEnlargedPlan } from "./enlarged-plan-ui.ts";

/**
 * The right-click menus and Delete keys for the things on a Sheet that are not
 * Shapes or Devices: a View, a placed schedule, the Notes frame, a revision
 * row, a Marker, an Unplaced Device. Rayon and Visio: right-click names what
 * you can do to the thing under the pointer, and Delete removes what you last
 * picked. Every row sends one action, so every row is one undo step.
 */

type MenuRow = { label: string; key?: string; run: () => void; off?: boolean; why?: string } | "rule";

let menu: HTMLElement | null = null;
let rows: MenuRow[] = [];

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

function sheetId(): string | null {
  return editDesk()?.sheet.id ?? (document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId || null);
}

export function closeManageMenu(): void {
  menu?.remove();
  menu = null;
}

/** Same look as the canvas menu: `.canvas-menu` rows, opened at the pointer and kept on screen. */
export function openManageMenu(x: number, y: number, next: MenuRow[]): void {
  closeManageMenu();
  document.querySelectorAll(".canvas-menu").forEach((node) => node.remove());
  rows = next;
  // A finger has no Ctrl D: the phone's menu names the verbs only, as the canvas menu does.
  const keys = !isPhone();
  const node = document.createElement("div");
  node.className = "canvas-menu by-pointer";
  node.setAttribute("role", "menu");
  node.dataset.manageMenu = "";
  node.innerHTML = next
    .map((row, index) =>
      row === "rule"
        ? `<div class="menu-rule" role="separator"></div>`
        : `<button type="button" class="menu-item" role="menuitem" data-manage-item="${index}" ${row.off ? "disabled" : ""} ${row.why ? `title="${esc(row.why)}"` : ""}><span>${esc(row.label)}</span>${row.key && keys ? `<kbd>${esc(row.key)}</kbd>` : ""}</button>`,
    )
    .join("");
  document.body.append(node);
  floatBeside(node, { x: x + 2, y }, { placement: "bottom-start", margin: 4, fitHeight: true });
  node.addEventListener("keydown", () => node.classList.remove("by-pointer"), { once: true });
  node.querySelector<HTMLElement>(".menu-item:not(:disabled)")?.focus({ preventScroll: true });
  menu = node;
}

/** The paper things a click picks for the Delete key: one at a time, shown with `is-picked`. */
type Picked = { kind: "view"; id: string } | { kind: "table" } | { kind: "notes" };
let picked: Picked | null = null;

function pickedNode(): HTMLElement | null {
  if (!picked) return null;
  const selector = picked.kind === "view" ? `[data-sheet-view="${CSS.escape(picked.id)}"]` : picked.kind === "table" ? "[data-sheet-table]" : "[data-notes-frame]";
  return document.querySelector<HTMLElement>(`${selector}.is-picked`);
}

function pick(next: Picked | null): void {
  document.querySelectorAll(".sheet-view.is-picked, .sheet-table.is-picked, .notes-frame.is-picked").forEach((node) => node.classList.remove("is-picked"));
  picked = next;
  if (!next) return;
  const selector = next.kind === "view" ? `[data-sheet-view="${CSS.escape(next.id)}"]` : next.kind === "table" ? "[data-sheet-table]" : "[data-notes-frame]";
  document.querySelector(selector)?.classList.add("is-picked");
}

/**
 * The pick outlives a repaint. The class is only on the node, so the paint
 * that follows a move or a resize drew the box bare: its grabbers went away
 * after every drag and he had to click it again to drag a second corner (drag
 * audit, 2026-11-09). In Visio and Figma a shape stays picked after a drag.
 */
function keepPick(): void {
  if (!picked) return;
  const selector = picked.kind === "view" ? `[data-sheet-view="${CSS.escape(picked.id)}"]` : picked.kind === "table" ? "[data-sheet-table]" : "[data-notes-frame]";
  const node = document.querySelector(selector);
  if (node && !node.classList.contains("is-picked")) node.classList.add("is-picked");
}

function removeRows(target: Element, sheet: string): MenuRow[] | null {
  const view = target.closest<HTMLElement>("[data-sheet-view]");
  if (view?.dataset.sheetView) {
    const viewId = view.dataset.sheetView;
    pick({ kind: "view", id: viewId });
    return [{ label: "Delete View", key: keyText("delete"), run: () => send({ type: "deleteView", sheetId: sheet, viewId }, "Deleted the View") }];
  }
  if (target.closest("[data-sheet-table]")) {
    pick({ kind: "table" });
    return [{ label: "Remove from the Page", key: keyText("delete"), run: () => send({ type: "removeSheetTable", sheetId: sheet }, "Took the schedule off the Page") }];
  }
  if (target.closest("[data-notes-frame]") && !isTextEntryTarget(target)) {
    pick({ kind: "notes" });
    return [
      { label: "Add a keynote", run: () => send({ type: "addNoteItem", sheetId: sheet }, "Added a keynote") },
      "rule",
      { label: "Delete Keynotes frame", key: keyText("delete"), run: () => deleteNotes(sheet) },
    ];
  }
  const cell = target.closest<HTMLElement>("[data-field^='revision-'], [data-tb-rev-row]");
  const row = cell ? Number(cell.dataset.tbRevRow ?? /^revision-(\d+)-/.exec(cell.dataset.field ?? "")?.[1]) : NaN;
  if (cell && Number.isInteger(row)) {
    // The rows are read from the set's issues (slice 14): a row from the set takes this Sheet out of that revision.
    return [{ label: `Take revision row ${row + 1} off this Page`, run: () => send({ type: "deleteSheetRevision", sheetId: sheet, slot: row }, "Took the revision off this Page; the rows below moved up") }];
  }
  // The title block had no menu at all. AutoCAD's menu on a title block offers its attribute
  // editor and Visio's offers Edit Text: here that is Title block mode, the double-click's own act.
  const block = target.closest<HTMLElement>("[data-title-block]");
  if (block && !isTextEntryTarget(target)) {
    const editing = editDesk()?.desk.dataset.focus === "titleBlock";
    const edit: MenuRow[] = editing ? [] : [{ label: "Edit the title block", key: "Double-click", run: () => target.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true })) }, "rule"];
    return [...edit, { label: "Project settings…", run: () => openRailWindow("project") }];
  }
  return null;
}

function deleteNotes(sheet: string): void {
  const notes = editDesk()?.sheet.notes?.notes.length ?? 0;
  const markers = editDesk()?.sheet.markers.length ?? 0;
  send({ type: "removeNotes", sheetId: sheet }, `Deleted the Keynotes frame, ${notes} keynote${notes === 1 ? "" : "s"}${markers ? ` and ${markers} placed Keynote${markers === 1 ? "" : "s"}` : ""}`);
  pick(null);
}

/** A row as a read-only tab may use it: only the ones that look stay on. */
const LOOK_ROWS = /^(Work in this view|Project settings)/;
const lookRow = (row: MenuRow): MenuRow => (row === "rule" || LOOK_ROWS.test(row.label) ? row : { ...row, off: true, why: readOnlyWhy() });

function onContextMenu(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  const sheet = sheetId();
  if (!target || !sheet || target.closest(".canvas-menu, [data-manage-menu]")) return;
  const found = removeRows(target, sheet) ?? viewMenuRows(target, editDesk()?.sheet) ?? markerRows(target, sheet) ?? unplacedRows(target, sheet);
  if (!found) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  openManageMenu(event.clientX, event.clientY, isReadOnlyTab() ? found.map(lookRow) : found);
}

function markerRows(target: Element, sheet: string): MenuRow[] | null {
  const node = target.closest<HTMLElement>("[data-marker-id]");
  const markerId = node?.dataset.markerId;
  const marker = markerId ? editDesk()?.sheet.markers.find((item) => item.id === markerId) : undefined;
  if (!markerId || !marker) return null;
  send({ type: "selectMarker", sheetId: sheet, markerId }, "");
  return [
    { label: "Duplicate", key: keyText("duplicate"), run: () => duplicateMarker(sheet, markerId) },
    { label: marker.puff ? "Remove the puff" : "Add a puff", run: () => send({ type: "setMarkerPuff", sheetId: sheet, markerId, puff: !marker.puff }, marker.puff ? "Puff off" : "Puff on") },
    "rule",
    { label: "Delete", key: keyText("delete"), run: () => send({ type: "deleteMarker", sheetId: sheet, markerId }, "Deleted Keynote") },
  ];
}

/** Ctrl+D on a Marker: a copy of it, pointing at the same note, a quarter inch off. */
export function duplicateMarker(sheet: string, markerId: string): void {
  const id = crypto.randomUUID();
  send({ type: "duplicateMarker", sheetId: sheet, markerId, dxIn: 0.25, dyIn: 0.25, id }, "Duplicated the Keynote");
  send({ type: "selectMarker", sheetId: sheet, markerId: id }, "Duplicated the Keynote");
}

function unplacedRows(target: Element, sheet: string): MenuRow[] | null {
  const row = target.closest<HTMLElement>("[data-unplaced-well] .unplaced-row");
  const deviceId = row?.querySelector<HTMLElement>("[data-select-device]")?.dataset.selectDevice;
  if (!row || !deviceId || !editDesk()) return null;
  return [
    { label: "Place in the middle of the plan", run: () => placeUnplacedAtMiddle(sheet, deviceId) },
    "rule",
    { label: "Delete…", run: () => row.querySelector<HTMLElement>("[data-delete-device]")?.click() },
  ];
}

/** The keyboard way to put an Unplaced Device down: the middle of what shows of the plan. */
export function placeUnplacedAtMiddle(sheet: string, deviceId: string): void {
  const desk = editDesk();
  if (!desk) return;
  const box = desk.viewport.getBoundingClientRect();
  const x = (Math.max(box.left, 0) + Math.min(box.right, window.innerWidth)) / 2;
  const y = (Math.max(box.top, 0) + Math.min(box.bottom, window.innerHeight)) / 2;
  const at = desk.pointFromEvent({ clientX: x, clientY: y } as PointerEvent);
  const name = desk.document.devices.find((device) => device.id === deviceId)?.name ?? "the Block";
  send({ type: "placeUnplacedDevice", sheetId: sheet, deviceId, xIn: at.xIn, yIn: at.yIn }, `Placed ${name}`);
}

function onKeyDown(event: KeyboardEvent): void {
  if (menu && event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeManageMenu();
    return;
  }
  if (isTextEntryTarget(event.target) || event.altKey) return;
  const sheet = sheetId();
  // A picked added view: Delete takes it off, as its menu's Delete row says (control sweep 5).
  const view = pickedEnlargedPlan();
  if (sheet && view && (event.key === "Delete" || event.key === "Backspace") && document.querySelector(`[data-enlarged-plan="${CSS.escape(view)}"].is-picked`)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    deleteView(view);
    return;
  }
  // Arrows nudge a picked Notes frame, schedule or View, as they nudge a Shape.
  // They used to pan the paper under it, so the key looked as if it moved the
  // thing and nothing was written (annotation tools audit, 2026-11-10).
  const step = sheet && picked && pickedNode() && !event.ctrlKey && !event.metaKey ? nudgeDelta(event.key, event) : null;
  if (sheet && picked && step) {
    const on = editDesk()?.sheet;
    const box = picked.kind === "notes" ? on?.notes : picked.kind === "table" ? on?.sheetTable : on?.views.find((view) => picked?.kind === "view" && view.id === picked.id);
    if (!box) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const to = { sheetId: sheet, xIn: box.xIn + step.dxIn, yIn: box.yIn + step.dyIn };
    // One Undo step for a burst of presses, as a Device nudge is.
    const burst = burstAction.peek();
    if (picked.kind === "notes") burst?.("nudge:notes", { type: "moveNotes", ...to }, "Nudge", "Moved the Keynotes frame");
    else if (picked.kind === "table") burst?.("nudge:table", { type: "moveSheetTable", ...to }, "Nudge", "Moved the schedule");
    else burst?.(`nudge:view:${picked.id}`, { type: "moveSheetView", ...to, viewId: picked.id }, "Nudge", "Moved the View");
    return;
  }
  if (!sheet || (event.key !== "Delete" && event.key !== "Backspace") || !pickedNode() || !picked) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (picked.kind === "view") send({ type: "deleteView", sheetId: sheet, viewId: picked.id }, "Deleted the View");
  else if (picked.kind === "table") send({ type: "removeSheetTable", sheetId: sheet }, "Took the schedule off the Page");
  else deleteNotes(sheet);
  pick(null);
}

function onPointerDown(event: PointerEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("[data-manage-menu]")) return;
  closeManageMenu();
  if (event.button !== 0 || !target) return;
  // The whole View takes the press in Sheet mode (sheet-view-ui.ts), so the whole View picks it;
  // inside a live View only its label does.
  const frame = target.closest<HTMLElement>("[data-sheet-view]");
  const whole = frame !== null && !frame.classList.contains("is-live") && frame.closest("[data-focus]")?.getAttribute("data-focus") === "sheet";
  const view = whole ? frame : target.closest<HTMLElement>("[data-sheet-view-move]")?.closest<HTMLElement>("[data-sheet-view]");
  if (view?.dataset.sheetView) pick({ kind: "view", id: view.dataset.sheetView });
  else if (target.closest("[data-sheet-table-move]")) pick({ kind: "table" });
  else if (target.closest("[data-notes-move]")) pick({ kind: "notes" });
  else pick(null);
}

function onClick(event: MouseEvent): void {
  const stamp = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-for-record-set]") : null;
  const sheet = sheetId();
  if (stamp && sheet && !stamp.disabled && stamp.getAttribute("aria-pressed") !== "true") {
    const value = stamp.dataset.forRecordSet === "on";
    send({ type: "editTitleBlockField", sheetId: sheet, edit: { field: "forRecord", value } }, value ? "For Record stamped" : "For Record taken off");
    return;
  }
  if (sheet && event.target instanceof Element && event.target.closest("[data-nl-delete]")) {
    deleteNotes(sheet);
    return;
  }
  const place = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-place-unplaced]") : null;
  if (place?.dataset.placeUnplaced && sheet) {
    placeUnplacedAtMiddle(sheet, place.dataset.placeUnplaced);
    return;
  }
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-manage-item]") : null;
  if (!button) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const row = rows[Number(button.dataset.manageItem)];
  closeManageMenu();
  if (row && row !== "rule" && !button.disabled) row.run();
}

export function installManage(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotManage) return;
  marks.__plotManage = true;
  window.addEventListener("contextmenu", onContextMenu, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("wheel", closeManageMenu, { passive: true, capture: true });
  bindManageDrags();
  if (typeof MutationObserver === "function") {
    new MutationObserver(keepPick).observe(document.body, { childList: true, subtree: true });
  }
}
