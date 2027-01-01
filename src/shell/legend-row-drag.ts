import { panelAction, ppKit } from "./selection-panel.ts";
import { GLIDE, GLIDE_MS as SLIDE_MS, clearGlide, landingStart, openGap, readyGlide, translate, type Slot } from "./drag-glide.ts";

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
 * captureRowMoves). The Abbreviations card's rows move the same way
 * (Isaiah, 2026-10-21); their drop saves his own order of the codes. A long
 * list scrolls under the lifted row when it nears the window's top or foot.
 */

const HYSTERESIS_PX = 8;
const ACTIVATE_PX = 6;
/** How near the scroll box's edge the pointer starts it scrolling, and its top speed a frame. */
const EDGE_PX = 32;
const SCROLL_MAX = 14;

/** A list that drags: its grip, its row, the row's key, and the step a drop makes. */
type Kind = {
  readonly grip: string;
  readonly row: string;
  readonly key: (row: HTMLElement) => string;
  readonly move: (rows: readonly HTMLElement[], from: number, to: number) => void;
  /** A press on one of these, inside the grip, is its own button and starts no drag. */
  readonly skip?: string;
  /** Whether the list may change now; the panel's own edit check when left out. */
  readonly canEdit?: () => boolean;
  /** Something that stands among the rows and is not one (the Layers pane's fold), and how many rows come before it in a given order. */
  readonly bar?: { readonly pick: string; readonly after: (rows: readonly HTMLElement[]) => number };
};

const KINDS: Kind[] = [
  {
    grip: "[data-legend-grip]",
    row: "[data-front-legend-row]",
    key: (row) => row.dataset.frontLegendRow ?? "",
    move: (rows, from, to) => moveTo(rows[from]?.dataset.frontLegendRow ?? "", to),
  },
  {
    grip: "[data-abbr-grip]",
    row: "[data-abbr-code]",
    key: (row) => row.dataset.abbrCode ?? "",
    move: (rows, from, to) => {
      const codes = rows.map((row) => row.dataset.abbrCode ?? "");
      const [code] = codes.splice(from, 1);
      codes.splice(to, 0, code!);
      panelAction.peek()?.({ type: "editFront", edit: { field: "abbreviationOrder", order: codes } }, `${code} moved in Abbreviations`);
    },
  },
];

/** Another list that moves the same way (the Layers pane's rows): one call per list, at its bind. */
export function addRowDragKind(kind: Kind): void {
  if (!KINDS.some((have) => have.grip === kind.grip)) KINDS.push(kind);
  bindLegendRowDrag();
}

function kindOf(target: EventTarget | null): { kind: Kind; grip: HTMLElement } | null {
  if (!(target instanceof Element)) return null;
  for (const kind of KINDS) {
    const grip = target.closest<HTMLElement>(kind.grip);
    if (grip && kind.skip && target.closest(kind.skip)) return null;
    if (grip) return { kind, grip };
  }
  return null;
}

type Drag = {
  readonly kind: Kind;
  readonly row: HTMLElement;
  readonly rows: readonly HTMLElement[];
  readonly slots: readonly Slot[];
  readonly from: number;
  readonly startY: number;
  /** How far the lifted row may go, as Survey's getDragClampBounds: its top on the first slot's, its foot on the last's. */
  readonly minY: number;
  readonly maxY: number;
  /** The room between two rows. */
  readonly gap: number;
  /** The kind's bar: its parts, how many rows stand before it, and the room it takes. */
  readonly bar: { readonly parts: readonly HTMLElement[]; readonly after: number; readonly room: number } | null;
  readonly pointerId: number;
  /** The box that scrolls the list, and where it stood at the press: a scroll moves the row with the pointer. */
  readonly scroller: HTMLElement | null;
  readonly scrollTop0: number;
  lastY: number;
  frame: number;
  lifted: boolean;
  to: number;
};

let drag: Drag | null = null;

function moveTo(blockId: string, to: number): void {
  panelAction.peek()?.({ type: "editFront", edit: { field: "legendOrder", blockId, to } }, "Row moved on the Legend");
}

/** With a bar among the rows: how far each row, and the bar, goes once the lifted row is in slot `to`. */
function shifts(d: Drag, bars: NonNullable<Drag["bar"]>, to: number): { rows: number[]; bar: number } {
  const order = d.rows.map((_, index) => index);
  order.splice(to, 0, ...order.splice(d.from, 1));
  const after = d.kind.bar!.after(order.map((index) => d.rows[index]!));
  const rows: number[] = [];
  let at = d.slots[0]!.start - (bars.after === 0 ? bars.room : 0);
  const from = at + d.slots.slice(0, bars.after).reduce((sum, slot) => sum + slot.size + d.gap, 0);
  let bar = 0;
  order.forEach((index, place) => {
    if (place === after) {
      bar = at - from;
      at += bars.room;
    }
    rows[index] = at - d.slots[index]!.start;
    at += d.slots[index]!.size + d.gap;
  });
  if (after === order.length) bar = at - from;
  return { rows, bar };
}

function place(d: Drag): void {
  if (!d.bar) return openGap(d.rows, d.from, d.to, d.slots[d.from]!.size + d.gap, "y");
  const to = shifts(d, d.bar, d.to);
  d.rows.forEach((row, index) => {
    if (index !== d.from) row.style.transform = translate("y", to.rows[index]!);
  });
  for (const part of d.bar.parts) part.style.transform = translate("y", to.bar);
}

/** Where the lifted row's top lands in slot `to`, from its own top. */
function landing(d: Drag, to: number): number {
  return d.bar ? shifts(d, d.bar, to).rows[d.from]! : landingStart(d.slots, d.from, to) - d.slots[d.from]!.start;
}

/** The slot the lifted row's middle is over, held at a line until the pointer is a few px past it. */
function slotAt(d: Drag, dy: number): number {
  const self = d.slots[d.from]!;
  const middle = self.start + dy + self.size / 2;
  let to = d.to;
  // Walk one line at a time, so a fast drag still passes each line.
  for (;;) {
    const below = d.slots[to + (to >= d.from ? 1 : 0)];
    const above = d.slots[to - (to <= d.from ? 1 : 0)];
    if (to < d.slots.length - 1 && below && middle > below.start + below.size / 2 + HYSTERESIS_PX) to += 1;
    else if (to > 0 && above && middle < above.start + above.size / 2 - HYSTERESIS_PX) to -= 1;
    else return to;
  }
}

function lift(d: Drag): void {
  d.lifted = true;
  readyGlide([...d.rows, ...(d.bar?.parts ?? [])], d.row);
  // The lifted row is solid: one fill, a shadow, 6px corners (states.css). No see-through copy.
  d.row.classList.add("is-lifted");
}

function scrolled(d: Drag): number {
  return d.scroller ? d.scroller.scrollTop - d.scrollTop0 : 0;
}

/** Near the scroll box's top or foot, scroll it a little each frame, faster the nearer the edge. */
function edgeScroll(d: Drag): void {
  d.frame = 0;
  const box = d.scroller;
  if (drag !== d || !d.lifted || !box) return;
  const rect = box.getBoundingClientRect();
  const above = rect.top + EDGE_PX - d.lastY;
  const below = d.lastY - (rect.bottom - EDGE_PX);
  const step = above > 0 ? -Math.ceil((Math.min(above, EDGE_PX) / EDGE_PX) * SCROLL_MAX) : below > 0 ? Math.ceil((Math.min(below, EDGE_PX) / EDGE_PX) * SCROLL_MAX) : 0;
  if (step === 0) return;
  const was = box.scrollTop;
  box.scrollTop = was + step;
  if (box.scrollTop === was) return;
  follow(d);
  d.frame = requestAnimationFrame(() => edgeScroll(d));
}

function onMove(event: PointerEvent): void {
  const d = drag;
  if (!d || event.pointerId !== d.pointerId) return;
  d.lastY = event.clientY;
  if (!d.lifted) {
    if (Math.abs(event.clientY - d.startY) < ACTIVATE_PX) return;
    lift(d);
  }
  follow(d);
  if (!d.frame) d.frame = requestAnimationFrame(() => edgeScroll(d));
}

function follow(d: Drag): void {
  const raw = d.lastY - d.startY + scrolled(d);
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
  settle(d, event.type === "pointerup");
}

/**
 * Esc while a row is lifted puts it back home and ends the drag, as the Sheets
 * pane's drag does (sheet-drag.ts); the window or pane around it stays open.
 * rail-more.ts and this file's own key listener call it before anything closes.
 */
export function cancelRowDrag(): boolean {
  const d = drag;
  if (!d?.lifted) return false;
  settle(d, false);
  return true;
}

/** Whether the list still stands as it did at the pickup. */
function inOrder(d: Drag, list: Element | null): boolean {
  const now = [...(list?.querySelectorAll(`:scope > ${d.kind.row}`) ?? [])];
  return now[d.from] === d.row;
}

/** A step that is refused, or whose paint never comes: the rows go home after this. */
const LATEST_MS = 600;

/**
 * Run `then` as soon as the list is drawn in its new order, before the browser shows it. A Layer's step
 * draws the plan first and the panel up to a tenth of a second later: the rows, let go at once, stood in
 * their old places until then, a flash back (KAL-1016).
 */
function whenMoved(moved: () => boolean, then: () => void): void {
  if (moved()) return queueMicrotask(then);
  const end = (): void => {
    watch.disconnect();
    window.clearTimeout(latest);
    then();
  };
  const watch = new MutationObserver(() => {
    if (moved()) end();
  });
  watch.observe(document.body, { childList: true, subtree: true, attributes: true });
  const latest = window.setTimeout(end, LATEST_MS);
}

function settle(d: Drag, drop: boolean): void {
  drag = null;
  if (d.frame) cancelAnimationFrame(d.frame);
  window.removeEventListener("pointermove", onMove, true);
  window.removeEventListener("pointerup", end, true);
  window.removeEventListener("pointercancel", end, true);
  if (!d.lifted) return;
  const keep = drop && d.to !== d.from && d.kind.key(d.row) !== "";
  // The lifted row settles into its slot (or back home on a cancel), then the step lands.
  const to = keep ? d.to : d.from;
  if (!keep) {
    d.to = d.from;
    place(d);
    // Esc would make Chrome count the grip's focus as from the keys and ring it.
    if (!drop && d.row.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }
  d.row.style.transition = GLIDE;
  d.row.style.transform = `translateY(${landing(d, to)}px)`;
  const done = (): void => {
    const clear = (): void => {
      clearGlide([...d.rows, ...(d.bar?.parts ?? [])]);
      for (const row of d.rows) row.classList.remove("is-lifted");
    };
    if (!keep) return clear();
    // The step lands while every row still shows where it settled, so the
    // paint reads those places and nothing jumps home and slides back.
    const key = d.kind.key(d.row);
    const list = d.row.parentElement;
    d.kind.move(d.rows, d.from, d.to);
    whenMoved(() => !d.row.isConnected || d.kind.key(d.row) !== key || !inOrder(d, list), clear);
  };
  window.setTimeout(done, SLIDE_MS);
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0) return;
  const hit = kindOf(event.target);
  if (!hit || !(hit.kind.canEdit ?? canEdit)()) return;
  const grip = hit?.grip;
  const row = grip?.closest<HTMLElement>(hit!.kind.row);
  const list = row?.parentElement;
  if (!hit || !grip || !row || !list || grip.matches(":disabled")) return;
  event.preventDefault();
  const rows = [...list.querySelectorAll<HTMLElement>(`:scope > ${hit.kind.row}`)];
  const from = rows.indexOf(row);
  if (from < 0 || rows.length < 2) return;
  const origin = list.getBoundingClientRect().top;
  const slots = rows.map((item) => {
    const box = item.getBoundingClientRect();
    return { start: box.top - origin, size: box.height };
  });
  const self = slots[from]!;
  const first = slots[0]!;
  const last = slots[slots.length - 1]!;
  const parts = hit.kind.bar ? [...list.querySelectorAll<HTMLElement>(`:scope > :is(${hit.kind.bar.pick})`)] : [];
  const after = parts[0] ? rows.filter((item) => item.compareDocumentPosition(parts[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).length : 0;
  // Two rows with no bar between them say the room between rows.
  const pair = parts[0] && after === 1 && slots.length > 2 ? 1 : 0;
  const gap = Math.max(0, slots[pair + 1]!.start - (slots[pair]!.start + slots[pair]!.size));
  const stands = parts.map((part) => part.getBoundingClientRect()).filter((box) => box.height > 0);
  const bar = stands[0] ? { parts, after, room: stands.at(-1)!.bottom - stands[0].top + gap } : null;
  const scroller = scrollBox(list);
  drag = {
    kind: hit.kind,
    row,
    rows,
    slots,
    from,
    to: from,
    startY: event.clientY,
    minY: first.start - self.start,
    maxY: last.start + last.size - self.size - self.start,
    gap,
    bar,
    pointerId: event.pointerId,
    scroller,
    scrollTop0: scroller?.scrollTop ?? 0,
    lastY: event.clientY,
    frame: 0,
    lifted: false,
  };
  window.addEventListener("pointermove", onMove, true);
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
}

/** The nearest box that scrolls the list, or null when none does. */
function scrollBox(from: HTMLElement): HTMLElement | null {
  for (let el = from.parentElement; el; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) return el;
  }
  return null;
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  const hit = kindOf(event.target);
  if (!hit || hit.kind.skip || !(hit.kind.canEdit ?? canEdit)()) return;
  event.preventDefault();
  const rows = [...(hit.grip.closest(hit.kind.row)?.parentElement?.querySelectorAll<HTMLElement>(`:scope > ${hit.kind.row}`) ?? [])];
  const at = Number(hit.grip.dataset.at);
  // A grip with no place of its own (the Typical editor's) moves by its own keys.
  if (!Number.isInteger(at)) return;
  const to = at + (event.key === "ArrowUp" ? -1 : 1);
  if (to < 0 || to >= rows.length) return;
  hit.kind.move(rows, at, to);
}

let bound = false;

export function bindLegendRowDrag(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !cancelRowDrag()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
