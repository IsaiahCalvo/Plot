import type { SectionLetter } from "../document/model.ts";
import { moveSheetTo, sheetHost } from "./sheet-manage.ts";

/**
 * Drag a Sheet to reorder the set, Survey's page-panel model: press a row (or
 * a tab) and move; the row lifts to 0.82, a blue line shows where it will
 * land, and letting go moves it there as one undo step. A row can land in any
 * Section the panel shows. On touch only the grip starts a drag, so a finger
 * can still scroll the list. Esc while dragging puts it back.
 */

type Kind = "row" | "tab";
type Drop = { letter: SectionLetter; index: number };

const THRESHOLD = 4;

let pending: { id: string; kind: Kind; source: HTMLElement; x: number; y: number; pointerId: number } | null = null;
let live: { ghost: HTMLElement; line: HTMLElement; drop: Drop | null; dx: number; dy: number } | null = null;
let swallowClick = false;

function itemsOf(group: HTMLElement, kind: Kind, id: string): HTMLElement[] {
  const selector = kind === "row" ? "[data-sheet-row]" : "[data-sheet-tab]";
  return [...group.querySelectorAll<HTMLElement>(selector)].filter((item) => {
    const own = kind === "row" ? item.dataset.sheetRow : item.dataset.sheetTab;
    return own !== id && item.dataset.patching !== "true";
  });
}

function groupsOf(source: HTMLElement, kind: Kind): HTMLElement[] {
  const root = source.closest(kind === "row" ? "[data-sheets-list]" : "[data-sheet-tabs]") ?? document;
  return [...root.querySelectorAll<HTMLElement>(kind === "row" ? ".sl-group[data-section]" : ".tab-section[data-section]")];
}

/** The Section and place under the pointer, and where to draw the line. */
function dropAt(x: number, y: number): { drop: Drop; line: DOMRect } | null {
  if (!pending) return null;
  const { kind, id, source } = pending;
  const along = kind === "row" ? y : x;
  const span = (rect: DOMRect): [number, number] => (kind === "row" ? [rect.top, rect.bottom] : [rect.left, rect.right]);
  const groups = groupsOf(source, kind);
  let best: HTMLElement | null = null;
  let gap = Infinity;
  for (const group of groups) {
    const [a, b] = span(group.getBoundingClientRect());
    const d = along < a ? a - along : along > b ? along - b : 0;
    if (d < gap) {
      gap = d;
      best = group;
    }
  }
  if (!best) return null;
  const items = itemsOf(best, kind, id);
  const mid = (item: HTMLElement): number => {
    const [a, b] = span(item.getBoundingClientRect());
    return (a + b) / 2;
  };
  const index = items.filter((item) => mid(item) < along).length;
  const box = best.getBoundingClientRect();
  let line: DOMRect;
  if (kind === "row") {
    const ref = items[index]?.getBoundingClientRect();
    const prev = items[index - 1]?.getBoundingClientRect() ?? best.querySelector(".sl-head")?.getBoundingClientRect();
    const top = ref ? ref.top - 1 : (prev ? prev.bottom + 1 : box.top);
    line = new DOMRect(box.left + 6, top - 1, box.width - 12, 2);
  } else {
    const ref = items[index]?.getBoundingClientRect();
    const prev = items[index - 1]?.getBoundingClientRect() ?? best.querySelector(".tab-section-letter")?.getBoundingClientRect();
    const left = ref ? ref.left - 2 : (prev ? prev.right + 1 : box.left);
    line = new DOMRect(left - 1, box.top + 2, 2, box.height - 4);
  }
  return { drop: { letter: best.dataset.section as SectionLetter, index }, line };
}

function start(x: number, y: number): void {
  if (!pending) return;
  const rect = pending.source.getBoundingClientRect();
  const ghost = pending.source.cloneNode(true) as HTMLElement;
  ghost.classList.add("sheet-drag-ghost");
  ghost.removeAttribute("data-sheet-row");
  ghost.removeAttribute("data-sheet-tab");
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  const line = document.createElement("div");
  line.className = `sheet-drop-line is-${pending.kind}`;
  document.body.append(ghost, line);
  live = { ghost, line, drop: null, dx: x - rect.left, dy: y - rect.top };
  pending.source.classList.add("is-drag-source");
  document.body.classList.add("is-sheet-dragging", `is-${pending.kind}-drag`);
  move(x, y);
}

function move(x: number, y: number): void {
  if (!live) return;
  live.ghost.style.transform = `translate(${Math.round(x - live.dx)}px, ${Math.round(y - live.dy)}px)`;
  const found = dropAt(x, y);
  live.drop = found?.drop ?? null;
  live.line.hidden = !found;
  if (found) {
    Object.assign(live.line.style, { left: `${found.line.left}px`, top: `${found.line.top}px`, width: `${found.line.width}px`, height: `${found.line.height}px` });
  }
  // Near the edge of a scrolling list, scroll it, as a page panel does.
  const scroller = pending?.source.closest<HTMLElement>(".pane-body, .left-panel");
  if (scroller && pending?.kind === "row") {
    const box = scroller.getBoundingClientRect();
    if (y < box.top + 24) scroller.scrollTop -= 8;
    else if (y > box.bottom - 24) scroller.scrollTop += 8;
  }
}

function finish(commit: boolean): void {
  const was = pending;
  const drop = live?.drop ?? null;
  if (live) {
    live.ghost.remove();
    live.line.remove();
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 0);
  }
  was?.source.classList.remove("is-drag-source");
  document.body.classList.remove("is-sheet-dragging", "is-row-drag", "is-tab-drag");
  const dragged = live !== null;
  live = null;
  pending = null;
  if (commit && dragged && was && drop) moveSheetTo(was.id, drop.letter, drop.index);
}

export function bindSheetDrag(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotSheetDrag) return;
  marks.__plotSheetDrag = true;
  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !(event.target instanceof Element) || !sheetHost.peek()) return;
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
