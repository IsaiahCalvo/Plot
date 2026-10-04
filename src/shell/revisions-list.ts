import { addRevision, deleteRevision, moveRevision, usedRevisions } from "../document/revisions.ts";
import { panelAction } from "./selection-panel.ts";
import { matchesShortcut } from "./keymap.ts";
import { openRevision, openRevisionIndex, revisionsSectionHtml, revisionsSheet } from "./revisions-panel.ts";

/**
 * What the revision list does (`revisions-panel.ts` draws it): open a row's
 * fields, add, delete, and move by drag or Alt ↑ / Alt ↓. Every change is one
 * `editTitleBlockField` step, so Ctrl Z takes back exactly one.
 */

function sheetRows(): { sheetId: string; rows: ReturnType<typeof usedRevisions>; all: NonNullable<ReturnType<typeof revisionsSheet>>["titleBlock"]["revisions"] } | null {
  const sheet = revisionsSheet();
  return sheet ? { sheetId: sheet.id, rows: usedRevisions(sheet.titleBlock.revisions), all: sheet.titleBlock.revisions } : null;
}

/** Paint the list alone, for a row opened or closed without an edit. */
function repaintList(): void {
  const sheet = revisionsSheet();
  const host = document.querySelector("[data-rev-section]");
  if (sheet && host) host.outerHTML = revisionsSectionHtml(sheet);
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

function write(next: ReturnType<typeof addRevision>, done: string): boolean {
  const at = sheetRows();
  const send = panelAction.peek();
  if (!at || !send) return false;
  send({ type: "editTitleBlockField", sheetId: at.sheetId, edit: { field: "revisions", value: next } }, done);
  return true;
}

export function addRevisionRow(): void {
  const at = sheetRows();
  if (!at) return;
  let next;
  try {
    next = addRevision(at.all, new Date());
  } catch {
    return;
  }
  openRevision(at.sheetId, at.rows.length);
  if (!write(next, "Revision added")) return;
  afterPaint(() => {
    const field = document.querySelector<HTMLInputElement>('[data-rev-fields] input[data-rev-col="description"]');
    field?.focus({ preventScroll: true });
    field?.select();
  });
}

export function deleteRevisionRow(index: number): void {
  const at = sheetRows();
  if (!at || !at.rows[index]) return;
  openRevision(at.sheetId, null);
  if (write(deleteRevision(at.all, index), "Revision deleted")) focusRow(index);
}

export function moveRevisionRow(from: number, to: number): void {
  const at = sheetRows();
  if (!at || !at.rows[from] || to < 0 || to >= at.rows.length || to === from) return;
  const wasOpen = openRevisionIndex(at.sheetId) === from;
  openRevision(at.sheetId, wasOpen ? to : null);
  if (write(moveRevision(at.all, from, to), "Revision moved")) focusRow(to);
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from || dragJustEnded) return;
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
 * on a finger; a blue line shows where it lands; Esc puts it back.
 */
type Drag = { from: number; pointerId: number; startY: number; source: HTMLElement; live: boolean; to: number; line: HTMLElement | null };
let drag: Drag | null = null;

function onDown(event: PointerEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const item = from?.closest<HTMLElement>("[data-rev-item]");
  if (!item || event.button !== 0 || from?.closest("[data-rev-delete]")) return;
  if (event.pointerType === "touch" && !from?.closest(".sl-grip")) return;
  if (item.querySelector<HTMLButtonElement>("[data-rev-open]")?.disabled) return;
  const index = Number(item.dataset.revItem);
  drag = { from: index, pointerId: event.pointerId, startY: event.clientY, source: item, live: false, to: index, line: null };
}

function dropIndex(y: number): { to: number; lineY: number; box: DOMRect } | null {
  const items = [...document.querySelectorAll<HTMLElement>("[data-rev-item]")];
  if (items.length === 0) return null;
  let to = items.length - 1;
  for (let i = 0; i < items.length; i += 1) {
    const box = items[i]!.getBoundingClientRect();
    if (y < box.top + box.height / 2) {
      to = i;
      break;
    }
  }
  const box = items[to]!.getBoundingClientRect();
  const below = y >= box.top + box.height / 2;
  return { to, lineY: below ? box.bottom : box.top, box };
}

function onMove(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.live) {
    if (Math.abs(event.clientY - drag.startY) < 4) return;
    drag.live = true;
    drag.source.classList.add("is-drag-source");
    document.body.classList.add("is-sheet-dragging");
    drag.line = document.createElement("div");
    drag.line.className = "sheet-drop-line is-row";
    document.body.append(drag.line);
  }
  event.preventDefault();
  const found = dropIndex(event.clientY);
  if (!found || !drag.line) return;
  drag.to = found.to;
  Object.assign(drag.line.style, { left: `${found.box.left}px`, top: `${found.lineY - 1}px`, width: `${found.box.width}px`, height: "2px" });
}

function end(commit: boolean): void {
  const was = drag;
  drag = null;
  if (!was?.live) return;
  was.source.classList.remove("is-drag-source");
  document.body.classList.remove("is-sheet-dragging");
  was.line?.remove();
  dragJustEnded = true;
  window.setTimeout(() => (dragJustEnded = false), 0);
  if (commit) moveRevisionRow(was.from, was.to);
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
