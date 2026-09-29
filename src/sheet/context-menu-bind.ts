import { holdCardForMenu } from "./device-card.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { selectItems } from "../shell/contracts.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { setChromeState } from "../shell/chrome-state.ts";
import { currentItems, editDesk } from "./edit-command.ts";
import { copySelection, cutSelection, duplicateSelection, notePointer, pasteClip, pointerAt, zoomToSelection } from "./edit-clipboard.ts";
import { itemAt } from "./edit-pick.ts";
import { rowsFor, rowsHtml, type Row } from "./context-menu.ts";
import { toggleMinimap } from "./minimap.ts";

/**
 * Opens the canvas menu on a right-click over the Sheet, and owns the
 * clipboard and navigation keys: Ctrl C, X, V, Ctrl Shift V, Shift Z (zoom to
 * selection) and Shift M (minimap). A right-click on something that is not
 * picked picks it first, as Rayon does.
 */

let open: HTMLElement | null = null;
let rows: Row[] = [];

function close(): void {
  open?.remove();
  open = null;
  document.querySelectorAll(".canvas-menu").forEach((node) => node.remove());
}

/** The lowest a menu may reach: above the phone's bottom bar when it shows. */
function floorY(): number {
  const bar = document.querySelector<HTMLElement>(".region-phone");
  const top = bar && bar.getClientRects().length > 0 ? bar.getBoundingClientRect().top : window.innerHeight;
  return Math.min(top, window.innerHeight) - 8;
}

function place(menu: HTMLElement, x: number, y: number): void {
  const floor = floorY();
  // Taller than the room between the top and the bar: it scrolls inside.
  menu.style.maxHeight = `${Math.max(120, floor - 8)}px`;
  const box = menu.getBoundingClientRect();
  const left = x + box.width > window.innerWidth - 4 ? Math.max(4, x - box.width) : x;
  const top = y + box.height > floor ? Math.max(8, floor - box.height) : y;
  menu.style.left = `${Math.min(left, Math.max(4, window.innerWidth - box.width - 4))}px`;
  menu.style.top = `${top}px`;
}

function find(list: readonly Row[], id: string): Row | undefined {
  for (const row of list) {
    if (row.kind !== "rule" && row.id === id) return row;
    if (row.kind === "sub") {
      const inner = find(row.rows, id);
      if (inner) return inner;
    }
  }
  return undefined;
}

function openSub(button: HTMLElement): void {
  document.querySelectorAll(".canvas-menu.is-sub").forEach((node) => node.remove());
  open?.querySelectorAll("[data-canvas-sub]").forEach((node) => node.setAttribute("aria-expanded", "false"));
  const row = find(rows, button.dataset.canvasSub ?? "");
  if (!row || row.kind !== "sub") return;
  button.setAttribute("aria-expanded", "true");
  const sub = document.createElement("div");
  sub.className = "canvas-menu is-sub";
  sub.setAttribute("role", "menu");
  sub.innerHTML = rowsHtml(row.rows);
  document.body.append(sub);
  const at = button.getBoundingClientRect();
  const width = sub.getBoundingClientRect().width;
  const right = at.right + 6 + width > window.innerWidth ? at.left - width - 6 : at.right + 6;
  place(sub, right, at.top - 4);
}

function show(event: MouseEvent): void {
  close();
  const d = editDesk();
  if (!d) return;
  const at = d.pointFromEvent(event as PointerEvent);
  const hit = itemAt(d.document, d.sheet, at, d.zoom());
  const picked = currentItems();
  const fresh = hit && !picked.some((p) => p.kind === hit.kind && p.id === hit.id);
  if (fresh) {
    selectItems.peek()?.([hit]);
  }
  const pick = fresh ? [hit] : picked;
  const device = hit?.kind === "device" ? hit.id : null;
  // A pick changes the rows, so build them once the pick above has landed.
  queueMicrotask(() => openMenuAt(event.clientX + 2, event.clientY, rowsFor(at, device, pick), event.button === 2));
}

/**
 * The canvas menu with these rows at a client point. A Schedule row's
 * right-click opens this one too, so the card shows one menu in Plot's dress,
 * never the grid's own under it (critique 5, finding 7).
 */
export function openMenuAt(x: number, y: number, list: Row[], byPointer: boolean): void {
  close();
  rows = list;
  const menu = document.createElement("div");
  menu.className = "canvas-menu";
  menu.setAttribute("role", "menu");
  menu.dataset.canvasMenu = "";
  menu.innerHTML = rowsHtml(rows);
  document.body.append(menu);
  open = menu;
  place(menu, x, y);
  menu.querySelector<HTMLElement>(".menu-item:not(:disabled)")?.focus({ preventScroll: true });
  // Opened by the mouse: no highlight on the first row until a key is used.
  if (byPointer) {
    menu.classList.add("by-pointer");
    menu.addEventListener("keydown", () => menu.classList.remove("by-pointer"), { once: true });
  }
}

function onContextMenu(event: MouseEvent): void {
  const d = editDesk();
  const from = event.target instanceof Element ? event.target : null;
  if (!d || !from || !d.viewport.isConnected || !d.viewport.contains(from)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  show(event);
}

/**
 * A long press on a phone is the right-click. Android sends its own
 * contextmenu; iOS does not, so hold 500 ms still and the menu opens. The
 * click the finger's lift makes is swallowed, or it would close the menu.
 */
let hold: { timer: number; x: number; y: number; id: number } | null = null;
let swallowClick = false;

function cancelHold(): void {
  if (hold) window.clearTimeout(hold.timer);
  hold = null;
}

function onTouchDown(event: PointerEvent): void {
  cancelHold();
  swallowClick = false;
  const d = editDesk();
  const from = event.target instanceof Element ? event.target : null;
  if (event.pointerType !== "touch" || !d || !from || !d.viewport.contains(from)) return;
  const { clientX, clientY, pointerId } = event;
  hold = {
    x: clientX,
    y: clientY,
    id: pointerId,
    timer: window.setTimeout(() => {
      hold = null;
      swallowClick = true;
      holdCardForMenu();
      // The press may have repainted the desk; aim at what is there now.
      const target = document.elementFromPoint(clientX, clientY) ?? editDesk()?.viewport;
      target?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX, clientY }));
    }, 500),
  };
}

function onTouchMove(event: PointerEvent): void {
  if (hold && event.pointerId === hold.id && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 8) cancelHold();
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (swallowClick) {
    swallowClick = false;
    if (!from?.closest(".canvas-menu")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
  }
  const strip = from?.closest("[data-zoom-selection], [data-minimap-toggle]");
  if (strip) {
    event.preventDefault();
    event.stopImmediatePropagation();
    setChromeState({ flyout: null });
    applyChromeState();
    if (strip.matches("[data-zoom-selection]")) zoomToSelection();
    else toggleMinimap();
    return;
  }
  if (!open || !from) return;
  const sub = from.closest<HTMLElement>("[data-canvas-sub]");
  if (sub) {
    openSub(sub);
    return;
  }
  const button = from.closest<HTMLElement>("[data-canvas-item]");
  if (button && !(button as HTMLButtonElement).disabled) {
    const row = find(rows, button.dataset.canvasItem ?? "");
    close();
    if (row && row.kind === "item") row.run();
    return;
  }
  if (!from.closest(".canvas-menu")) close();
}

function onOver(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const sub = from?.closest<HTMLElement>(".canvas-menu:not(.is-sub) [data-canvas-sub]");
  if (sub && sub.getAttribute("aria-expanded") !== "true") openSub(sub);
  else if (from?.closest(".canvas-menu:not(.is-sub) [data-canvas-item]")) {
    document.querySelectorAll(".canvas-menu.is-sub").forEach((node) => node.remove());
    open?.querySelectorAll("[data-canvas-sub]").forEach((node) => node.setAttribute("aria-expanded", "false"));
  }
}

function onKey(event: KeyboardEvent): void {
  if (open && event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
    return;
  }
  if (isTextEntryTarget(event.target) || !editDesk() || event.altKey) return;
  const key = event.key.toLowerCase();
  const mod = event.ctrlKey || event.metaKey;
  const act = (run: () => void): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
    run();
  };
  if (mod && key === "c" && !event.shiftKey && currentItems().length > 0) act(copySelection);
  else if (mod && key === "x" && !event.shiftKey && currentItems().length > 0) act(cutSelection);
  else if (mod && key === "v") act(() => pasteClip(event.shiftKey, pointerAt()));
  else if (mod && key === "d" && !event.shiftKey && currentItems().length > 0) act(duplicateSelection);
  else if (!mod && event.shiftKey && key === "z") act(zoomToSelection);
  else if (!mod && event.shiftKey && key === "m") act(toggleMinimap);
}

export function bindCanvasMenu(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotCanvasMenu) return;
  marks.__plotCanvasMenu = true;
  document.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener("pointerdown", onTouchDown, { passive: true, capture: true });
  document.addEventListener("pointermove", onTouchMove, { passive: true, capture: true });
  document.addEventListener("pointerup", cancelHold, { passive: true, capture: true });
  document.addEventListener("pointercancel", cancelHold, { passive: true, capture: true });
  document.addEventListener("click", onClick, true);
  document.addEventListener("mouseover", onOver);
  document.addEventListener("pointermove", notePointer, { passive: true, capture: true });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", close);
  // Only when a menu is up: a wheel notch used to query the whole page for one.
  document.addEventListener("wheel", () => { if (open) close(); }, { passive: true, capture: true });
}
