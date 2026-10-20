import { panelAction, ppKit } from "./selection-panel.ts";

const canEdit = (): boolean => ppKit.canEdit();

/**
 * Drag a Legend row by its grip to its place, as Survey's lists move (its
 * reorder/SortableRearrangeList.jsx): the row lifts and follows the pointer up
 * and down only, the others slide out of its way, a row swaps only once the
 * pointer is a few px past the line between them, and the drop is one step
 * (Isaiah, 2026-10-20: drag and drop, not arrows). The Legend sheet slides its
 * rows to match after the paint (paint-slots.ts captureRowMoves).
 */

const SLIDE_MS = 150;
const HYSTERESIS_PX = 8;
const LIFTED_OPACITY = "0.62";

type Drag = {
  readonly row: HTMLElement;
  readonly rows: readonly HTMLElement[];
  readonly from: number;
  readonly startY: number;
  readonly pitch: number;
  readonly pointerId: number;
  to: number;
};

let drag: Drag | null = null;

function moveTo(blockId: string, to: number): void {
  panelAction.peek()?.({ type: "editFront", edit: { field: "legendOrder", blockId, to } }, "Row moved on the Legend");
}

function place(d: Drag): void {
  d.rows.forEach((row, index) => {
    if (row === d.row) return;
    let shift = 0;
    if (d.from < d.to && index > d.from && index <= d.to) shift = -d.pitch;
    if (d.from > d.to && index < d.from && index >= d.to) shift = d.pitch;
    row.style.transform = shift ? `translateY(${shift}px)` : "";
  });
}

function onMove(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointerId) return;
  const dy = event.clientY - d.startY;
  d.row.style.transform = `translateY(${dy}px)`;
  // The slot moves once the pointer is past the line by the hysteresis, both ways.
  const lean = dy - (d.to - d.from) * d.pitch;
  const eased = dy - Math.sign(lean) * Math.min(Math.abs(lean), HYSTERESIS_PX);
  const next = Math.max(0, Math.min(d.rows.length - 1, Math.round(d.from + eased / d.pitch)));
  if (next !== d.to) {
    d.to = next;
    place(d);
  }
}

function end(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointerId) return;
  drag = null;
  window.removeEventListener("pointermove", onMove, true);
  window.removeEventListener("pointerup", end, true);
  window.removeEventListener("pointercancel", end, true);
  const blockId = d.row.dataset.frontLegendRow ?? "";
  // The lifted row settles into its slot, then the step lands.
  d.row.style.transition = `transform ${SLIDE_MS}ms ease-out, opacity ${SLIDE_MS}ms`;
  d.row.style.transform = `translateY(${(d.to - d.from) * d.pitch}px)`;
  d.row.style.opacity = "";
  const done = (): void => {
    for (const row of d.rows) {
      row.style.transition = "";
      row.style.transform = "";
      row.classList.remove("is-lifted");
    }
    if (event.type === "pointerup" && d.to !== d.from && blockId) moveTo(blockId, d.to);
  };
  window.setTimeout(done, SLIDE_MS);
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0 || !canEdit()) return;
  const grip = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-legend-grip]") : null;
  const row = grip?.closest<HTMLElement>("[data-front-legend-row]");
  const list = row?.parentElement;
  if (!grip || !row || !list || grip.matches(":disabled")) return;
  event.preventDefault();
  const rows = [...list.querySelectorAll<HTMLElement>(":scope > [data-front-legend-row]")];
  const from = rows.indexOf(row);
  const second = rows[1];
  const pitch = second ? second.getBoundingClientRect().top - rows[0]!.getBoundingClientRect().top : row.getBoundingClientRect().height;
  if (from < 0 || pitch <= 0) return;
  for (const other of rows) other.style.transition = other === row ? "" : `transform ${SLIDE_MS}ms ease-out`;
  row.classList.add("is-lifted");
  row.style.opacity = LIFTED_OPACITY;
  drag = { row, rows, from, to: from, startY: event.clientY, pitch, pointerId: event.pointerId };
  window.addEventListener("pointermove", onMove, true);
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const grip = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-legend-grip]") : null;
  if (!grip || !canEdit()) return;
  event.preventDefault();
  const at = Number(grip.dataset.at);
  const to = at + (event.key === "ArrowUp" ? -1 : 1);
  const count = grip.closest("[data-front-legend-row]")?.parentElement?.querySelectorAll(":scope > [data-front-legend-row]").length ?? 0;
  if (to < 0 || to >= count) return;
  moveTo(grip.dataset.legendGrip ?? "", to);
}

let bound = false;

export function bindLegendRowDrag(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("keydown", onKey, true);
}
