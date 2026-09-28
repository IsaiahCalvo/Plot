import "../styles/workflow.css";
import { isBuiltinLayer, isLayerHidden, isLayerLocked, layerColor } from "../document/layers.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";
import { selectionItems } from "../document/select.ts";
import { icon } from "../shell/icons.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { layerFocus } from "./layer-move.ts";
import { openLayerMenu, openDeleteLayer, runLayer } from "./layers-menu.ts";

/**
 * §2.5's Layers tab, grown to Rayon's Layers panel (workflow audit 8): a "+"
 * in the head adds a Layer and opens its name, a row drags up or down the
 * list, the colour pill picks a colour, and right-click or "…" offers
 * Rename, Colour, Move up, Move down and Delete (with a choice of where its
 * things go).
 *
 * Rows are Rayon's 28 px tree rows: a colour pill, the name, then eye and lock
 * as 20 px icon buttons that show on hover and stay shown while they are on.
 * Visibility and lock each carry two signals: the icon swaps and the name
 * fades (hidden) or the lock stays visible (locked). Colour is never the only
 * carrier.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The head's "+": Rayon's add-layer button. */
export function layersAddButtonHtml(): string {
  return `<button type="button" class="icon-btn" data-layer-add aria-label="Add a Layer" ${tipAttrs("Add a Layer")}>${icon("plus")}</button>`;
}

export function renderLayersPanelHtml(input: { document: PlotDocument; sheet: Sheet }): string {
  // Rayon outlines the Layer of what is picked.
  const picked = new Set<string>();
  for (const item of selectionItems(input.document.selection)) {
    const id = item.kind === "device" ? input.document.devices.find((d) => d.id === item.id)?.layerId : item.kind === "shape" ? input.sheet.shapes.find((s) => s.id === item.id)?.layerId : undefined;
    if (id) picked.add(id);
  }
  const rows = input.document.layers.map((layer) => layerRowHtml(layer, input.sheet, input.document.layers, picked.has(layer.id))).join("");
  // The phone drawer hides the panel head, so the list carries its own add row there.
  const addRow = `<button type="button" class="layer-add-row" data-layer-add>${icon("plus", 14)}<span>New Layer</span></button>`;
  return `<div class="layer-list" data-layers role="list">${rows}</div>${addRow}`;
}

function layerRowHtml(layer: Layer, sheet: Sheet, layers: readonly Layer[], picked: boolean): string {
  const hidden = isLayerHidden(sheet.layerStates, layer.id);
  const locked = isLayerLocked(sheet.layerStates, layer.id);
  const hideLabel = hidden ? `Show ${layer.name}` : `Hide ${layer.name}`;
  const lockLabel = locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`;
  const focus = picked || layerFocus.id === layer.id ? "is-focus" : "";
  return `
    <div class="rail-row layer-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""} ${focus}" role="listitem" draggable="true" data-layer-id="${escapeAttr(layer.id)}" data-builtin="${isBuiltinLayer(layer.id)}">
      <button type="button" class="layer-pill" data-layer-color="${escapeAttr(layer.id)}" aria-label="Colour of ${escapeAttr(layer.name)}" title="Colour"><i class="pp-pill" style="background:${layerColor(layer.id, layers)}" aria-hidden="true"></i></button>
      <span class="layer-name">${escapeAttr(layer.name)}</span>
      <button type="button" class="row-toggle layer-toggle" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}" aria-label="${escapeAttr(hideLabel)}" title="${escapeAttr(hideLabel)}">${icon(hidden ? "eyeoff" : "eye", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}" aria-label="${escapeAttr(lockLabel)}" title="${escapeAttr(lockLabel)}">${icon(locked ? "lock" : "unlock", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-more="${escapeAttr(layer.id)}" aria-haspopup="menu" aria-label="More for ${escapeAttr(layer.name)}" title="More">${icon("more", 14)}</button>
    </div>`;
}

/** A new Layer opens its name for typing on the next paint, as Rayon's does. */
export const renameNext = { id: null as string | null };

/** Rayon renames a layer in place: the name becomes a field. Enter or a click away keeps it, Esc puts it back. */
export function startRename(row: HTMLElement, onRename: (layerId: string, name: string) => void): void {
  const name = row.querySelector<HTMLElement>(".layer-name");
  const layerId = row.dataset.layerId;
  if (!name || !layerId) return;
  const field = document.createElement("input");
  field.className = "layer-name-edit";
  field.value = name.textContent ?? "";
  field.setAttribute("aria-label", "Layer name");
  field.dataset.layerRename = layerId;
  row.draggable = false;
  name.replaceWith(field);
  field.focus();
  field.select();
  let done = false;
  const finish = (keep: boolean): void => {
    if (done) return;
    done = true;
    const next = field.value.trim();
    field.replaceWith(name);
    row.draggable = true;
    if (keep && next && next !== name.textContent) onRename(layerId, next);
  };
  field.addEventListener("keydown", (key) => {
    if (key.key === "Enter") {
      key.preventDefault();
      finish(true);
    } else if (key.key === "Escape") {
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    }
    key.stopPropagation();
  });
  field.addEventListener("blur", () => finish(true));
}

let dragged: string | null = null;

function clearDrop(list: Element): void {
  list.querySelectorAll(".drop-before, .drop-after, .is-dragging").forEach((node) => node.classList.remove("drop-before", "drop-after", "is-dragging"));
}

/** Rayon's tree rows drag up and down the list; the line shows where it lands. */
function bindReorder(list: HTMLElement): void {
  list.addEventListener("dragstart", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>(".layer-row") : null;
    if (!row?.dataset.layerId) return;
    dragged = row.dataset.layerId;
    row.classList.add("is-dragging");
    event.dataTransfer?.setData("text/plain", dragged);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  });
  list.addEventListener("dragover", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>(".layer-row") : null;
    if (!dragged || !row) return;
    event.preventDefault();
    const box = row.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    list.querySelectorAll(".drop-before, .drop-after").forEach((node) => node.classList.remove("drop-before", "drop-after"));
    if (row.dataset.layerId !== dragged) row.classList.add(after ? "drop-after" : "drop-before");
  });
  list.addEventListener("drop", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>(".layer-row") : null;
    const moving = dragged;
    dragged = null;
    clearDrop(list);
    if (!moving || !row?.dataset.layerId || row.dataset.layerId === moving) return;
    event.preventDefault();
    const box = row.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    const order = [...list.querySelectorAll<HTMLElement>(".layer-row")].map((node) => node.dataset.layerId).filter((id) => id !== moving);
    const at = order.indexOf(row.dataset.layerId) + (after ? 1 : 0);
    runLayer({ type: "moveLayer", layerId: moving, toIndex: at }, "Layer moved");
  });
  list.addEventListener("dragend", () => {
    dragged = null;
    clearDrop(list);
  });
}

export function bindLayersPanel(input: {
  root: HTMLElement;
  onHide: (layerId: string, hidden: boolean) => void;
  onLock: (layerId: string, locked: boolean) => void;
  onRename?: (layerId: string, name: string) => void;
}): void {
  const rename = (layerId: string, name: string): void => input.onRename?.(layerId, name);
  input.root.querySelectorAll<HTMLElement>(".layer-row[data-layer-id]").forEach((row) => {
    row.addEventListener("dblclick", (event) => {
      if (!input.onRename || (event.target instanceof Element && event.target.closest("button, input"))) return;
      startRename(row, rename);
    });
    row.addEventListener("contextmenu", (event) => {
      const layerId = row.dataset.layerId;
      if (!layerId) return;
      event.preventDefault();
      openLayerMenu({ layerId, x: event.clientX, y: event.clientY, rename: () => startRename(row, rename) });
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-more], [data-layer-color]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerMore ?? button.dataset.layerColor;
      const row = button.closest<HTMLElement>(".layer-row");
      if (!layerId || !row) return;
      const box = button.getBoundingClientRect();
      openLayerMenu({ layerId, x: box.left, y: box.bottom + 4, rename: () => startRename(row, rename), coloursOnly: button.dataset.layerColor !== undefined });
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-hide]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerHide;
      // `aria-pressed` reads the state the row is in, so the press asks for the opposite.
      if (layerId) input.onHide(layerId, button.getAttribute("aria-pressed") !== "true");
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-lock]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerLock;
      if (layerId) input.onLock(layerId, button.getAttribute("aria-pressed") !== "true");
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-add]").forEach((button) => button.addEventListener("click", () => {
    const id = `layer-${crypto.randomUUID()}`;
    renameNext.id = id;
    if (!runLayer({ type: "addLayer", id }, "Added a Layer")) renameNext.id = null;
  }));
  const list = input.root.querySelector<HTMLElement>("[data-layers]");
  if (list) bindReorder(list);
  const fresh = renameNext.id ? input.root.querySelector<HTMLElement>(`.layer-row[data-layer-id="${renameNext.id}"]`) : null;
  if (fresh) {
    renameNext.id = null;
    // After the desk takes focus at the end of its bind.
    setTimeout(() => {
      if (fresh.isConnected) startRename(fresh, rename);
    }, 0);
  }
  if (layerFocus.id) {
    input.root.querySelector<HTMLElement>(`.layer-row[data-layer-id="${layerFocus.id}"]`)?.scrollIntoView({ block: "nearest" });
    layerFocus.id = null;
  }
}

export { openDeleteLayer };
