import { isTextEntryTarget } from "../document/history.ts";
import { selectItems } from "../shell/contracts.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { setChromeState } from "../shell/chrome-state.ts";
import { currentItems, editDesk } from "./edit-command.ts";
import { copySelection, cutSelection, notePointer, pasteClip, pointerAt, zoomToSelection } from "./edit-clipboard.ts";
import { itemAt } from "./edit-pick.ts";
import { isPassingThrough, rowsFor, rowsHtml, type Row } from "./context-menu.ts";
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

function place(menu: HTMLElement, x: number, y: number): void {
  const box = menu.getBoundingClientRect();
  const left = x + box.width > window.innerWidth - 4 ? Math.max(4, x - box.width) : x;
  const top = y + box.height > window.innerHeight - 4 ? Math.max(4, window.innerHeight - box.height - 4) : y;
  menu.style.left = `${left}px`;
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
  if (hit && !picked.some((p) => p.kind === hit.kind && p.id === hit.id)) {
    selectItems.peek()?.([hit]);
  }
  const device = hit?.kind === "device" ? hit.id : null;
  // A pick changes the rows, so build them once the pick above has landed.
  queueMicrotask(() => {
    rows = rowsFor(at, device);
    const menu = document.createElement("div");
    menu.className = "canvas-menu";
    menu.setAttribute("role", "menu");
    menu.dataset.canvasMenu = "";
    menu.innerHTML = rowsHtml(rows);
    document.body.append(menu);
    open = menu;
    place(menu, event.clientX + 2, event.clientY);
    menu.querySelector<HTMLElement>(".menu-item:not(:disabled)")?.focus({ preventScroll: true });
  });
}

function onContextMenu(event: MouseEvent): void {
  if (isPassingThrough()) return;
  const d = editDesk();
  const from = event.target instanceof Element ? event.target : null;
  if (!d || !from || !d.viewport.isConnected || !d.viewport.contains(from)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  show(event);
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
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
  else if (!mod && event.shiftKey && key === "z") act(zoomToSelection);
  else if (!mod && event.shiftKey && key === "m") act(toggleMinimap);
}

export function bindCanvasMenu(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotCanvasMenu) return;
  marks.__plotCanvasMenu = true;
  document.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("mouseover", onOver);
  document.addEventListener("pointermove", notePointer, { passive: true, capture: true });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", close);
  document.addEventListener("wheel", close, { passive: true, capture: true });
}
