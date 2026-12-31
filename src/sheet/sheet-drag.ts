import { isReadOnlyTab } from "../shell/read-only.ts";
import type { SectionLetter } from "../document/model.ts";
import { GLIDE, GLIDE_MS, clearGlide, landingStart, openGap, readyGlide, type Axis, type Slot } from "../shell/drag-glide.ts";
import { moveSheetTo, sheetHost } from "./sheet-manage.ts";

/**
 * Drag a Sheet to reorder the set, Survey's page-panel model: press a row (or
 * a tab) and move. The row lifts (states.css: one solid fill, a shadow, 6px
 * corners) and follows the pointer down the list, or along the tab row; the
 * rows and Section heads it passes slide apart to open the gap it will land
 * in, on the suite's one glide (drag-glide.ts, which the Legend and Layers
 * rows move on too). A row can land in any Section the panel shows. Letting
 * go glides it into its gap and moves it there as one undo step; Esc glides
 * it home. On touch only the grip starts a drag, so a finger can still scroll.
 */

type Kind = "row" | "tab";
type Drop = { letter: SectionLetter; index: number };
type Group = { letter: SectionLetter; start: number; end: number; head: number; candidates: number[] };

const THRESHOLD = 4;
const EDGE_PX = 24;
const EDGE_STEP = 8;

let pending: { id: string; kind: Kind; source: HTMLElement; x: number; y: number; pointerId: number } | null = null;
let live: {
  axis: Axis;
  ghost: HTMLElement;
  /** Every piece of the list in order (Section heads, rows, hints; or letters and tabs), and where each stood at the pickup. */
  items: HTMLElement[];
  slots: Slot[];
  groups: Group[];
  from: number;
  to: number;
  room: number;
  /** The pointer's offset into the item along the axis, and the ghost's fixed place across it. */
  grab: number;
  cross: number;
  min: number;
  max: number;
  scroller: HTMLElement | null;
  scroll0: number;
  along: number;
  /** The list's own band across the axis; a pointer let go well outside it calls the drag off. */
  band: { lo: number; hi: number };
  off: boolean;
  drop: Drop | null;
} | null = null;
/** How far past the list's edge (across the axis) a drop still counts. */
const OFF_PX = 40;
let settling = false;
let swallowClick = false;

const isItem = (el: Element, kind: Kind): boolean => el.matches(kind === "row" ? "[data-sheet-row]" : "[data-sheet-tab]");

function groupsOf(source: HTMLElement, kind: Kind): HTMLElement[] {
  const root = source.closest(kind === "row" ? "[data-sheets-list]" : "[data-sheet-tabs]") ?? document;
  return [...root.querySelectorAll<HTMLElement>(kind === "row" ? ".sl-group[data-section]" : ".tab-section[data-section]")];
}

function scrolled(): number {
  if (!live?.scroller) return 0;
  return (live.axis === "y" ? live.scroller.scrollTop : live.scroller.scrollLeft) - live.scroll0;
}

/** The Section and place the lifted item's middle is over, and where the gap stands in the list. */
function dropAt(): { drop: Drop; to: number } | null {
  if (!live) return null;
  const self = live.slots[live.from]!;
  const middle = live.along + scrolled() - live.grab + self.size / 2;
  let best: Group | null = null;
  let gap = Infinity;
  for (const group of live.groups) {
    const d = middle < group.start ? group.start - middle : middle > group.end ? middle - group.end : 0;
    if (d < gap) {
      gap = d;
      best = group;
    }
  }
  if (!best) return null;
  const mid = (at: number): number => live!.slots[at]!.start + live!.slots[at]!.size / 2;
  const index = best.candidates.filter((at) => mid(at) < middle).length;
  // The gap opens before the next Page, or just after the last one (or the Section's head).
  const next = best.candidates[index];
  const before = next ?? (index > 0 ? best.candidates[index - 1]! : best.head) + 1;
  return { drop: { letter: best.letter, index }, to: before > live.from ? before - 1 : before };
}

/** The list's extent across the drag axis: the tab strip's height, or the page list's width. */
function bandOf(source: HTMLElement, kind: Kind, axis: Axis): { lo: number; hi: number } {
  const host = source.closest<HTMLElement>(kind === "row" ? "[data-sheets-list]" : "[data-sheet-tabs]") ?? source;
  const box = host.getBoundingClientRect();
  return axis === "y" ? { lo: box.left, hi: box.right } : { lo: box.top, hi: box.bottom };
}

function ghostAt(start: number): void {
  if (!live) return;
  const [x, y] = live.axis === "y" ? [live.cross, start] : [start, live.cross];
  live.ghost.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

function start(x: number, y: number): void {
  if (!pending) return;
  const { kind, source } = pending;
  const axis: Axis = kind === "row" ? "y" : "x";
  // The empty-Section hint shows from here on (sheets-history.css), so measure after it is in.
  document.body.classList.add("is-sheet-dragging", `is-${kind}-drag`);
  const items: HTMLElement[] = [];
  const groups: Group[] = [];
  const span = (el: Element): Slot => {
    const box = el.getBoundingClientRect();
    return axis === "y" ? { start: box.top, size: box.height } : { start: box.left, size: box.width };
  };
  for (const group of groupsOf(source, kind)) {
    const head = items.length;
    const candidates: number[] = [];
    for (const child of group.children) {
      const el = child as HTMLElement;
      if (isItem(el, kind) && el !== source && el.dataset.patching !== "true") candidates.push(items.length);
      items.push(el);
    }
    const box = span(group);
    groups.push({ letter: group.dataset.section as SectionLetter, start: box.start, end: box.start + box.size, head, candidates });
  }
  const from = items.indexOf(source);
  if (from < 0) {
    document.body.classList.remove("is-sheet-dragging", `is-${kind}-drag`);
    pending = null;
    return;
  }
  const slots = items.map(span);
  const self = slots[from]!;
  const beside = slots[from + 1] && isItem(items[from + 1]!, kind) ? slots[from + 1]! : slots[from - 1];
  const gap = beside ? Math.max(0, beside.start > self.start ? beside.start - (self.start + self.size) : self.start - (beside.start + beside.size)) : 0;
  const rect = source.getBoundingClientRect();
  const ghost = source.cloneNode(true) as HTMLElement;
  ghost.classList.add("sheet-drag-ghost");
  ghost.removeAttribute("data-sheet-row");
  ghost.removeAttribute("data-sheet-tab");
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  // On the body it is out of #app's reach, so it carries the tab's own type and spacing.
  const look = getComputedStyle(source);
  for (const prop of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "fontVariantNumeric", "padding", "display", "alignItems", "justifyContent"] as const) ghost.style[prop] = look[prop];
  document.body.append(ghost);
  const scroller = kind === "row" ? source.closest<HTMLElement>(".pane-body, .left-panel") : source.closest<HTMLElement>(".sheet-tab-strip");
  live = {
    axis,
    ghost,
    items,
    slots,
    groups,
    from,
    to: from,
    room: self.size + gap,
    // Held where it was pressed, not where the pointer had got to when the drag began.
    grab: (axis === "y" ? pending.y : pending.x) - self.start,
    cross: axis === "y" ? rect.left : rect.top,
    min: Math.min(...slots.map((slot) => slot.start)),
    max: Math.max(...slots.map((slot) => slot.start + slot.size)) - self.size,
    scroller,
    scroll0: scroller ? (axis === "y" ? scroller.scrollTop : scroller.scrollLeft) : 0,
    along: axis === "y" ? y : x,
    band: bandOf(source, kind, axis),
    off: false,
    drop: null,
  };
  readyGlide(items, source);
  source.classList.add("is-drag-source");
  move(x, y);
}

function move(x: number, y: number): void {
  if (!live) return;
  live.along = live.axis === "y" ? y : x;
  // Well off the list (onto the plan, the panel beside it): nothing takes it,
  // so the gap closes and letting go glides it home (suite drag rule 5 and 7).
  const across = live.axis === "y" ? x : y;
  live.off = across < live.band.lo - OFF_PX || across > live.band.hi + OFF_PX;
  document.body.classList.toggle("is-sheet-drag-off", live.off);
  // Near the edge of a list that scrolls, scroll it, as a page panel does.
  const box = live.scroller?.getBoundingClientRect();
  if (live.scroller && box) {
    const [lo, hi] = live.axis === "y" ? [box.top, box.bottom] : [box.left, box.right];
    const step = live.along < lo + EDGE_PX ? -EDGE_STEP : live.along > hi - EDGE_PX ? EDGE_STEP : 0;
    if (live.axis === "y") live.scroller.scrollTop += step;
    else live.scroller.scrollLeft += step;
  }
  const shift = scrolled();
  ghostAt(Math.min(Math.max(live.along - live.grab, live.min - shift), live.max - shift));
  const found = live.off ? null : dropAt();
  live.drop = found?.drop ?? null;
  const to = found?.to ?? live.from;
  if (to !== live.to) {
    live.to = to;
    openGap(live.items, live.from, to, live.room, live.axis);
  }
}

/**
 * Let go (or call it off): the lifted item glides into its gap, or home, then
 * the move lands as one step while every item still shows where it settled,
 * so the repaint reads those places and nothing jumps.
 */
function finish(commit: boolean): void {
  const was = pending;
  const drag = live;
  pending = null;
  live = null;
  if (!drag || !was) {
    was?.source.classList.remove("is-drag-source");
    return;
  }
  swallowClick = true;
  window.setTimeout(() => (swallowClick = false), 0);
  const keep = commit && drag.drop !== null && drag.to !== drag.from;
  // Esc would make Chrome count the press's focus as from the keys and ring the tab.
  if (!commit && was.source.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  if (!keep && drag.to !== drag.from) openGap(drag.items, drag.from, drag.from, drag.room, drag.axis);
  const shift = (drag.axis === "y" ? drag.scroller?.scrollTop ?? 0 : drag.scroller?.scrollLeft ?? 0) - drag.scroll0;
  drag.ghost.style.transition = GLIDE;
  const [x, y] = drag.axis === "y" ? [drag.cross, landingStart(drag.slots, drag.from, keep ? drag.to : drag.from) - shift] : [landingStart(drag.slots, drag.from, keep ? drag.to : drag.from) - shift, drag.cross];
  drag.ghost.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  settling = true;
  window.setTimeout(() => {
    if (keep && drag.drop) moveSheetTo(was.id, drag.drop.letter, drag.drop.index);
    requestAnimationFrame(() => {
      drag.ghost.remove();
      clearGlide(drag.items);
      was.source.classList.remove("is-drag-source");
      document.body.classList.remove("is-sheet-dragging", "is-row-drag", "is-tab-drag", "is-sheet-drag-off");
      settling = false;
    });
  }, GLIDE_MS);
}

export function bindSheetDrag(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotSheetDrag) return;
  marks.__plotSheetDrag = true;
  document.addEventListener("pointerdown", (event) => {
    if (settling || event.button !== 0 || isReadOnlyTab() || !(event.target instanceof Element) || !sheetHost.peek()) return;
    const row = event.target.closest<HTMLElement>("[data-sheet-row]");
    const tab = row ? null : event.target.closest<HTMLElement>("[data-sheet-tab]");
    const source = row ?? tab;
    if (!source || source.dataset.patching === "true" || event.target.closest("[data-sheet-more], input")) return;
    // A finger scrolls the list unless it holds the grip.
    if (event.pointerType === "touch" && !event.target.closest(".sl-grip")) return;
    const id = (row ? row.dataset.sheetRow : tab?.dataset.sheetTab) ?? "";
    pending = { id, kind: row ? "row" : "tab", source, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  });
  window.addEventListener("pointermove", (event) => {
    if (!pending || event.pointerId !== pending.pointerId) return;
    if (!live && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < THRESHOLD) return;
    event.preventDefault();
    if (!live) start(event.clientX, event.clientY);
    else move(event.clientX, event.clientY);
  }, { passive: false });
  window.addEventListener("pointerup", (event) => {
    if (pending && event.pointerId === pending.pointerId) finish(true);
  });
  window.addEventListener("pointercancel", () => finish(false));
  window.addEventListener("keydown", (event) => {
    if (live && event.key === "Escape") {
      event.preventDefault();
      // Immediate: the chrome's Esc on the same window would also shut the pane under the drag.
      event.stopImmediatePropagation();
      finish(false);
    }
  }, true);
  window.addEventListener("click", (event) => {
    if (swallowClick) {
      event.preventDefault();
      event.stopPropagation();
      swallowClick = false;
    }
  }, true);
}
