import { watchLightMenu } from "./menu-away.ts";
import { floatBeside } from "./float.ts";

/**
 * The one list every drop-down opens: a card in the app's own look, as Survey's
 * ValueSelect.jsx has it, in place of the browser's list (KAL-1001).
 *
 * The field stays a plain <select>: it holds the value, and a pick here sets it
 * and sends the same `input` and `change` events, so no panel has to know. A
 * finger keeps the browser's own list (its wheel), as in Survey.
 *
 * Focus stays on the field while the card is open, so a card or a cell that
 * closes when it loses the keys stays put. This file takes the card's presses
 * and keys first, on the window, so a menu under it doesn't read them as its own.
 */
type Open = { readonly select: HTMLSelectElement; readonly card: HTMLElement; readonly stop: () => void; at: number };

let open: Open | null = null;
/** Where the mouse went down: the field itself (hold, slide, let go picks too) or a row. */
let pressedOn: "field" | HTMLElement | null = null;
let lastPointer = "mouse";
let typed = "";
let typedAt = 0;

function rows(card: HTMLElement): HTMLElement[] {
  return [...card.querySelectorAll<HTMLElement>(".lc-row")];
}

function usable(row: HTMLElement | undefined): boolean {
  return Boolean(row) && row!.getAttribute("aria-disabled") !== "true";
}

function shows(option: HTMLOptionElement): boolean {
  return !option.hidden;
}

function rowFor(option: HTMLOptionElement, picked: boolean, id: string): HTMLElement {
  const row = document.createElement("div");
  row.className = "lc-row";
  row.id = `${id}-${option.index}`;
  row.dataset.index = String(option.index);
  row.setAttribute("role", "option");
  row.setAttribute("aria-selected", String(picked));
  const group = option.parentElement;
  if (option.disabled || (group instanceof HTMLOptGroupElement && group.disabled)) row.setAttribute("aria-disabled", "true");
  const words = document.createElement("span");
  words.className = "lc-words";
  words.textContent = option.label || "\u00a0";
  // A font name drawn in its own font keeps it.
  if (option.style.fontFamily) words.style.fontFamily = option.style.fontFamily;
  row.append(words);
  return row;
}

function fill(card: HTMLElement, select: HTMLSelectElement, id: string): void {
  const add = (parent: HTMLElement, option: HTMLOptionElement): void => {
    if (shows(option)) parent.append(rowFor(option, option.index === select.selectedIndex, id));
  };
  for (const child of select.children) {
    if (child instanceof HTMLOptionElement) add(card, child);
    if (child instanceof HTMLOptGroupElement) {
      const group = document.createElement("div");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", child.label);
      const head = document.createElement("p");
      head.className = "lc-group";
      head.textContent = child.label;
      group.append(head);
      for (const option of child.children) if (option instanceof HTMLOptionElement) add(group, option);
      card.append(group);
    }
  }
}

function setAt(next: number, scroll = true): void {
  if (!open) return;
  const all = rows(open.card);
  open.at = next;
  all.forEach((row, index) => row.classList.toggle("is-at", index === next));
  const row = all[next];
  if (row) open.select.setAttribute("aria-activedescendant", row.id);
  if (scroll) row?.scrollIntoView({ block: "nearest" });
}

export function closeListCard(): void {
  if (!open) return;
  const { select, card, stop } = open;
  open = null;
  pressedOn = null;
  stop();
  card.remove();
  for (const name of ["aria-expanded", "aria-controls", "aria-activedescendant"]) select.removeAttribute(name);
}

function openListCard(select: HTMLSelectElement): void {
  closeListCard();
  const card = document.createElement("div");
  card.className = "list-card";
  card.id = "plot-list-card";
  card.setAttribute("role", "listbox");
  const label = select.getAttribute("aria-label") ?? select.labels?.[0]?.textContent?.trim();
  if (label) card.setAttribute("aria-label", label);
  const list = document.createElement("div");
  list.className = "lc-list";
  fill(list, select, card.id);
  card.append(list);
  if (rows(card).length === 0) return;
  card.style.minWidth = `${Math.round(select.getBoundingClientRect().width)}px`;
  // The top layer, so no panel clips it and it stands over the dialog the field is in.
  (select.closest("dialog") ?? document.body).append(card);
  if (typeof card.showPopover === "function") {
    card.popover = "manual";
    card.showPopover();
  }
  const stop = floatBeside(card, select, { placement: "bottom-start", gap: 4, fitHeight: true, minHeight: 96 });
  open = { select, card, stop, at: -1 };
  select.setAttribute("aria-expanded", "true");
  select.setAttribute("aria-controls", card.id);
  setAt(rows(card).findIndex((row) => row.getAttribute("aria-selected") === "true"));
}

function pick(row: HTMLElement): void {
  if (!open || !usable(row)) return;
  const { select } = open;
  const index = Number(row.dataset.index);
  closeListCard();
  if (!select.isConnected || select.selectedIndex === index) return;
  select.selectedIndex = index;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

/** The next row he can pick, from `from`, going `step`. */
function next(from: number, step: 1 | -1): number {
  const all = open ? rows(open.card) : [];
  for (let at = from + step; at >= 0 && at < all.length; at += step) if (usable(all[at])) return at;
  return from;
}

function typeTo(letter: string): void {
  if (!open) return;
  const now = Date.now();
  typed = now - typedAt > 700 ? letter : typed + letter;
  typedAt = now;
  const all = rows(open.card);
  // The same letter again walks the rows that start with it, as the browser's list does.
  const same = [...typed].every((one) => one === typed[0]);
  const find = (same ? typed[0]! : typed).toLowerCase();
  const start = same ? open.at + 1 : Math.max(open.at, 0);
  for (let n = 0; n < all.length; n += 1) {
    const at = (start + n) % all.length;
    if (usable(all[at]) && all[at]!.textContent!.trim().toLowerCase().startsWith(find)) {
      setAt(at);
      return;
    }
  }
}

function fieldOf(target: EventTarget | null): HTMLSelectElement | null {
  const select = target instanceof Element ? target.closest("select") : null;
  return select && !select.multiple && select.size <= 1 && !select.matches(":disabled") ? select : null;
}

function rowOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(".lc-row") : null;
}

const inCard = (event: Event): boolean => Boolean(open && event.target instanceof Node && open.card.contains(event.target));

function take(event: Event): void {
  // Not on a pointerdown: preventing that one takes the mousedown and mouseup away with it.
  if (event.type !== "pointerdown") event.preventDefault();
  event.stopImmediatePropagation();
}

function onMouse(event: MouseEvent): void {
  if (event.type === "pointerdown") lastPointer = (event as PointerEvent).pointerType || "mouse";
  if (inCard(event)) {
    // The card's own scroll bar still needs its press; nothing under the card may see any of these.
    if (event.type === "mousedown" && event.button === 0) pressedOn = rowOf(event.target);
    if (event.type === "mouseup" && event.button === 0) {
      const row = rowOf(event.target);
      const from = pressedOn;
      pressedOn = null;
      if (row && (from === "field" || from === row)) {
        take(event);
        pick(row);
        return;
      }
    }
    take(event);
    return;
  }
  const select = fieldOf(event.target);
  if (event.type === "mousedown" && event.button === 0 && select && lastPointer === "mouse") {
    // Stops the browser's own list; the press itself goes on, so whatever reads it still does.
    event.preventDefault();
    const again = open?.select === select;
    closeListCard();
    select.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (!again) {
      openListCard(select);
      pressedOn = "field";
    }
    return;
  }
  if (event.type === "mouseup") pressedOn = null;
  if (event.type === "pointerdown" && open && select !== open.select) closeListCard();
}

let mouseAt = "";

function onMove(event: MouseEvent): void {
  // A card that opens under a still mouse gets a move too; only a real one takes the mark off the picked row.
  const spot = `${event.clientX},${event.clientY}`;
  if (spot === mouseAt) return;
  mouseAt = spot;
  if (!inCard(event) || !open) return;
  const at = rows(open.card).indexOf(rowOf(event.target) as HTMLElement);
  if (at >= 0 && at !== open.at) setAt(at, false);
}

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (!open) {
    const select = fieldOf(event.target);
    const plain = !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (!select || !plain || !(["ArrowDown", "ArrowUp", " "].includes(event.key) || (event.key === "F4" && !event.altKey))) return;
    take(event);
    openListCard(select);
    return;
  }
  if (!open.select.isConnected || !open.card.isConnected) {
    closeListCard();
    return;
  }
  const all = rows(open.card);
  const key = event.key;
  if (key === "Tab") {
    closeListCard();
    return;
  }
  if (event.ctrlKey || event.metaKey || ["Shift", "Alt", "Control", "Meta"].includes(key)) return;
  take(event);
  if (key === "Escape") closeListCard();
  else if (key === "Enter" || key === " ") {
    const row = all[open.at];
    if (row) pick(row);
    else closeListCard();
  } else if (key === "ArrowDown") setAt(next(open.at, 1));
  else if (key === "ArrowUp") setAt(open.at < 0 ? next(all.length, -1) : next(open.at, -1));
  else if (key === "Home" || key === "PageUp") setAt(next(-1, 1));
  else if (key === "End" || key === "PageDown") setAt(next(all.length, -1));
  else if (key.length === 1) typeTo(key);
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotListCard) {
    marks.__plotListCard = true;
    for (const kind of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick", "contextmenu"] as const) {
      window.addEventListener(kind, onMouse as EventListener, true);
    }
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", closeListCard);
    window.addEventListener("blur", closeListCard);
  }
}

watchLightMenu({
  isOpen: () => open !== null,
  holds: (target) => Boolean(open?.card.contains(target)),
  close: () => closeListCard(),
});
