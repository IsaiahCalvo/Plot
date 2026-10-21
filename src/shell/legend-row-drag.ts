import { panelAction, ppKit } from "./selection-panel.ts";

const canEdit = (): boolean => ppKit.canEdit();

/**
 * Drag a Legend row by its grip to its place, as Survey's lists move (its
 * reorder/SortableRearrangeList.jsx): the row lifts once the pointer has gone
 * 6 px, follows it up and down only, and is held between the first slot and
 * the last (Isaiah, 2026-10-20: it could be dragged far past the list). The
 * others slide out of its way, a row swaps only once the pointer is a few px
 * past the line between them, and the drop is one step. Rows may differ in
 * height (a Block that prints two symbols), so each slot is measured. The
 * Legend sheet slides its rows to match after the paint (paint-slots.ts
 * captureRowMoves).
 */

const SLIDE_MS = 150;
const HYSTERESIS_PX = 8;
const ACTIVATE_PX = 6;
const LIFTED_OPACITY = "0.62";

type Slot = { readonly top: number; readonly height: number };

type Drag = {
  readonly row: HTMLElement;
  readonly rows: readonly HTMLElement[];
  readonly slots: readonly Slot[];
  readonly from: number;
  readonly startY: number;
  /** How far the lifted row may go, as Survey's getDragClampBounds: its top on the first slot's, its foot on the last's. */
  readonly minY: number;
  readonly maxY: number;
  /** What the others shift by to make room: the lifted row and one gap. */
  readonly room: number;
  readonly pointerId: number;
  lifted: boolean;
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
    if (d.from < d.to && index > d.from && index <= d.to) shift = -d.room;
    if (d.from > d.to && index < d.from && index >= d.to) shift = d.room;
    row.style.transform = shift ? `translateY(${shift}px)` : "";
  });
}

/** Where the lifted row's top lands in slot `to`, from its own top: the slot's top going up, its foot going down. */
function landing(d: Drag, to: number): number {
  const self = d.slots[d.from]!;
  const slot = d.slots[to]!;
  return to > d.from ? slot.top + slot.height - self.height - self.top : slot.top - self.top;
}

/** The slot the lifted row's middle is over, held at a line until the pointer is a few px past it. */
function slotAt(d: Drag, dy: number): number {
  const self = d.slots[d.from]!;
  const middle = self.top + dy + self.height / 2;
  let to = d.to;
  // Walk one line at a time, so a fast drag still passes each line.
  for (;;) {
    const below = d.slots[to + (to >= d.from ? 1 : 0)];
    const above = d.slots[to - (to <= d.from ? 1 : 0)];
    if (to < d.slots.length - 1 && below && middle > below.top + below.height / 2 + HYSTERESIS_PX) to += 1;
    else if (to > 0 && above && middle < above.top + above.height / 2 - HYSTERESIS_PX) to -= 1;
    else return to;
  }
}

function lift(d: Drag): void {
  d.lifted = true;
  for (const other of d.rows) other.style.transition = other === d.row ? "" : `transform ${SLIDE_MS}ms ease-out`;
  d.row.classList.add("is-lifted");
  d.row.style.opacity = LIFTED_OPACITY;
}

function onMove(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointerId) return;
  const raw = event.clientY - d.startY;
  if (!d.lifted) {
    if (Math.abs(raw) < ACTIVATE_PX) return;
    lift(d);
  }
  const dy = Math.min(Math.max(raw, d.minY), d.maxY);
  d.row.style.transform = `translateY(${dy}px)`;
  // The pointer picks the slot, so the first and last slots stay in reach while the row is held at the ends.
  const next = slotAt(d, raw);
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
  if (!d.lifted) return;
  const blockId = d.row.dataset.frontLegendRow ?? "";
  const keep = event.type === "pointerup" && d.to !== d.from && blockId;
  // The lifted row settles into its slot (or back home on a cancel), then the step lands.
  const to = keep ? d.to : d.from;
  if (!keep) {
    d.to = d.from;
    place(d);
  }
  d.row.style.transition = `transform ${SLIDE_MS}ms ease-out, opacity ${SLIDE_MS}ms`;
  d.row.style.transform = `translateY(${landing(d, to)}px)`;
  d.row.style.opacity = "";
  const done = (): void => {
    const clear = (): void => {
      for (const row of d.rows) {
        row.style.transition = "";
        row.style.transform = "";
        row.classList.remove("is-lifted");
      }
    };
    if (!keep) return clear();
    // The step lands while every row still shows where it settled, so the
    // paint reads those places and nothing jumps home and slides back.
    moveTo(blockId, d.to);
    queueMicrotask(clear);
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
  if (from < 0 || rows.length < 2) return;
  const origin = list.getBoundingClientRect().top;
  const slots = rows.map((item) => {
    const box = item.getBoundingClientRect();
    return { top: box.top - origin, height: box.height };
  });
  const self = slots[from]!;
  const first = slots[0]!;
  const last = slots[slots.length - 1]!;
  const gap = Math.max(0, slots[1]!.top - (first.top + first.height));
  drag = {
    row,
    rows,
    slots,
    from,
    to: from,
    startY: event.clientY,
    minY: first.top - self.top,
    maxY: last.top + last.height - self.height - self.top,
    room: self.height + gap,
    pointerId: event.pointerId,
    lifted: false,
  };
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
