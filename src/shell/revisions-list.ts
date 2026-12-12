import { addRevision, moveRevision, revisionsByHand, sheetRevisions, usedRevisions } from "../document/revisions.ts";
import type { PlotAction } from "../document/model.ts";
import { panelAction } from "./selection-panel.ts";
import { matchesShortcut } from "./keymap.ts";
import { GLIDE, GLIDE_MS, clearGlide, landingStart, openGap, readyGlide, translate, type Slot } from "./drag-glide.ts";
import { openRevision, openRevisionIndex, revisionsIssues, revisionsSectionHtml, revisionsSheet } from "./revisions-panel.ts";

/**
 * What the revision list does (`revisions-panel.ts` draws it): open a row's
 * fields, add, take off, and (on a Sheet set by hand) move by drag or
 * Alt ↑ / Alt ↓. Every change is one step, so Ctrl Z takes back exactly one.
 * Rows are read from the set's issues (slice 14): Add revision adds one to
 * every Sheet, and the X takes this Sheet out of that revision.
 */

function sheetRows() {
  const sheet = revisionsSheet();
  if (!sheet) return null;
  const issues = revisionsIssues();
  return { sheet, sheetId: sheet.id, byHand: revisionsByHand(sheet), items: sheetRevisions(sheet, issues), all: sheet.titleBlock.revisions, used: usedRevisions(sheet.titleBlock.revisions) };
}

/** Paint the list alone, for a row opened or closed without an edit. */
function repaintList(): void {
  const sheet = revisionsSheet();
  const host = document.querySelector("[data-rev-section]");
  if (sheet && host) host.outerHTML = revisionsSectionHtml(sheet, revisionsIssues());
}

function afterPaint(run: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(run));
}

function focusRow(index: number): void {
  afterPaint(() => {
    const rows = document.querySelectorAll<HTMLElement>("[data-rev-open]");
    const target = rows[Math.min(index, rows.length - 1)] ?? document.querySelector<HTMLElement>("[data-rev-add]");
    target?.focus({ preventScroll: true });
  });
}

function send(action: PlotAction, done: string): boolean {
  const run = panelAction.peek();
  if (!run) return false;
  run(action, done);
  return true;
}

/** A Sheet set by hand writes its own copy, as before slice 14. */
function writeCopy(sheetId: string, next: ReturnType<typeof addRevision>, done: string): boolean {
  return send({ type: "editTitleBlockField", sheetId, edit: { field: "revisions", value: next } }, done);
}

export function addRevisionRow(): void {
  const at = sheetRows();
  if (!at) return;
  if (at.byHand) {
    let next;
    try {
      next = addRevision(at.all, new Date());
    } catch {
      return;
    }
    openRevision(at.sheetId, at.used.length);
    if (!writeCopy(at.sheetId, next, "Revision added")) return;
  } else {
    // The new revision is the newest: the last row of the strip.
    openRevision(at.sheetId, Math.min(at.items.length, 4));
    if (!send({ type: "addSheetRevision", sheetId: at.sheetId }, "Revision added to every Page")) return;
  }
  afterPaint(() => {
    const field = document.querySelector<HTMLInputElement>('[data-rev-fields] input[data-rev-col="description"]');
    field?.focus({ preventScroll: true });
    field?.select();
  });
}

export function deleteRevisionRow(index: number): void {
  const at = sheetRows();
  const item = at?.items[index];
  if (!at || !item) return;
  openRevision(at.sheetId, null);
  const fromSet = !at.byHand && item.source !== "hand";
  const done = fromSet ? `Took this Page out of revision ${item.row.number}` : "Revision deleted";
  if (send({ type: "deleteSheetRevision", sheetId: at.sheetId, slot: index }, done)) focusRow(index);
}

export function moveRevisionRow(from: number, to: number): void {
  const at = sheetRows();
  // Rows read from the set keep the set's order; only a hand copy reorders.
  if (!at || !at.byHand || !at.used[from] || to < 0 || to >= at.used.length || to === from) return;
  const wasOpen = openRevisionIndex(at.sheetId) === from;
  openRevision(at.sheetId, wasOpen ? to : null);
  if (writeCopy(at.sheetId, moveRevision(at.all, from, to), "Revision moved")) focusRow(to);
}

/** "Change on this Sheet only" and "Use the set's row" (or revisions). */
function ownOrSet(from: Element): boolean {
  const at = sheetRows();
  if (!at) return false;
  const own = from.closest<HTMLButtonElement>("[data-rev-own]");
  if (own && !own.disabled) {
    const index = openRevisionIndex(at.sheetId);
    const item = index === null ? undefined : at.items[index];
    if (index === null || !item) return true;
    send({ type: "editSheetRevision", sheetId: at.sheetId, slot: index, column: "description", value: item.row.description, thisSheetOnly: true }, `Revision ${item.row.number} is set by hand on this Page`);
    return true;
  }
  const putIn = from.closest<HTMLButtonElement>("[data-rev-put-in]");
  if (putIn && !putIn.disabled) {
    const number = putIn.dataset.revPutIn ?? "";
    send({ type: "setIssueSheet", number, sheetId: at.sheetId, on: true }, `Put this Page in revision ${number}`);
    return true;
  }
  const useSet = from.closest<HTMLButtonElement>("[data-rev-use-set]");
  if (useSet && !useSet.disabled) {
    const number = useSet.dataset.revUseSet ?? "";
    openRevision(at.sheetId, null);
    send({ type: "useSetRevisions", sheetId: at.sheetId, ...(number ? { number } : {}) }, number ? `Revision ${number} reads the set's row again` : "This Page reads the set's revisions");
    return true;
  }
  return false;
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from || dragJustEnded) return;
  if (ownOrSet(from)) return;
  const add = from.closest<HTMLButtonElement>("[data-rev-add]");
  if (add && !add.disabled && add.getAttribute("aria-disabled") !== "true") return addRevisionRow();
  const del = from.closest<HTMLButtonElement>("[data-rev-delete]");
  if (del && !del.disabled) return deleteRevisionRow(Number(del.dataset.revDelete));
  const row = from.closest<HTMLButtonElement>("[data-rev-open]");
  const at = sheetRows();
  if (!row || row.disabled || !at) return;
  const index = Number(row.dataset.revOpen);
  openRevision(at.sheetId, openRevisionIndex(at.sheetId) === index ? null : index);
  repaintList();
  const opened = openRevisionIndex(at.sheetId) === index;
  const focus = document.querySelector<HTMLElement>(opened ? '[data-rev-fields] input[data-rev-col="description"]' : `[data-rev-open="${index}"]`);
  focus?.focus({ preventScroll: true });
}

function onKey(event: KeyboardEvent): void {
  const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-rev-open]") : null;
  if (!row) return;
  const index = Number(row.dataset.revOpen);
  const act = (run: () => void): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    run();
  };
  if (matchesShortcut(event, "delete")) act(() => deleteRevisionRow(index));
  else if (matchesShortcut(event, "sheet-earlier")) act(() => moveRevisionRow(index, index - 1));
  else if (matchesShortcut(event, "sheet-later")) act(() => moveRevisionRow(index, index + 1));
}

let dragJustEnded = false;

/**
 * Drag to reorder, as the Sheets list does: the whole row on a mouse, the grip
 * on a finger. The row lifts and follows the pointer, the rows it passes slide
 * apart to open its gap (drag-glide.ts), and it glides in on a drop, or home
 * on Esc.
 */
type Drag = {
  from: number;
  pointerId: number;
  startY: number;
  source: HTMLElement;
  live: boolean;
  to: number;
  items: HTMLElement[];
  slots: Slot[];
  room: number;
};
let drag: Drag | null = null;

function onDown(event: PointerEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const item = from?.closest<HTMLElement>("[data-rev-item]");
  if (!item || event.button !== 0 || from?.closest("[data-rev-delete]")) return;
  if (event.pointerType === "touch" && !from?.closest(".sl-grip")) return;
  if (item.querySelector<HTMLButtonElement>("[data-rev-open]")?.disabled) return;
  // Rows read from the set keep the set's order: nothing to drag.
  if (item.querySelector(".rev-no-grip")) return;
  const index = Number(item.dataset.revItem);
  drag = { from: index, pointerId: event.pointerId, startY: event.clientY, source: item, live: false, to: index, items: [], slots: [], room: 0 };
}

/** The slot the lifted row's middle is over, from where the rows stood at the pickup. */
function slotAt(d: Drag, dy: number): number {
  const self = d.slots[d.from]!;
  const middle = self.start + dy + self.size / 2;
  return d.slots.filter((slot, i) => i !== d.from && slot.start + slot.size / 2 < middle).length;
}

function onMove(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointerId) return;
  if (!d.live) {
    if (Math.abs(event.clientY - d.startY) < 4) return;
    d.live = true;
    d.items = [...document.querySelectorAll<HTMLElement>("[data-rev-item]")];
    d.slots = d.items.map((item) => {
      const box = item.getBoundingClientRect();
      return { start: box.top, size: box.height };
    });
    const self = d.slots[d.from]!;
    const next = d.slots[d.from + 1] ?? d.slots[d.from - 1];
    d.room = self.size + (next ? Math.max(0, next.start > self.start ? next.start - self.start - self.size : self.start - next.start - next.size) : 0);
    readyGlide(d.items, d.source);
    d.source.classList.add("is-lifted");
  }
  event.preventDefault();
  const first = d.slots[0]!;
  const last = d.slots[d.slots.length - 1]!;
  const self = d.slots[d.from]!;
  const dy = Math.min(Math.max(event.clientY - d.startY, first.start - self.start), last.start + last.size - self.size - self.start);
  d.source.style.transform = translate("y", dy);
  const to = slotAt(d, dy);
  if (to !== d.to) {
    d.to = to;
    openGap(d.items, d.from, to, d.room, "y");
  }
}

function end(commit: boolean): void {
  const was = drag;
  drag = null;
  if (!was?.live) return;
  dragJustEnded = true;
  window.setTimeout(() => (dragJustEnded = false), 0);
  const keep = commit && was.to !== was.from;
  if (!keep) openGap(was.items, was.from, was.from, was.room, "y");
  was.source.style.transition = GLIDE;
  was.source.style.transform = translate("y", landingStart(was.slots, was.from, keep ? was.to : was.from) - was.slots[was.from]!.start);
  window.setTimeout(() => {
    if (keep) moveRevisionRow(was.from, was.to);
    requestAnimationFrame(() => {
      clearGlide(was.items);
      was.source.classList.remove("is-lifted");
    });
  }, GLIDE_MS);
}

function onEscape(event: KeyboardEvent): void {
  if (drag?.live && event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    end(false);
  }
}

/** Once per page. */
export function installRevisionList(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotRevisionList) return;
  marks.__plotRevisionList = true;
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", (event) => drag && event.pointerId === drag.pointerId && end(true), true);
  document.addEventListener("pointercancel", () => end(false), true);
  window.addEventListener("keydown", onEscape, true);
}
