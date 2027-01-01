import { isReadOnlyTab } from "../shell/read-only.ts";
import { windowKey } from "../shell/keymap.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";
import "../styles/workflow.css";
import { isBuiltinLayer, isLayerHidden, isLayerLocked, isLayerNoPrint, layerColor, layerHint, layerStateOf, LAYER_ACP, LAYER_BUTTONS, LAYER_CAMERAS, LAYER_CLOCKS, LAYER_DATA, LAYER_DOORS, LAYER_INTERCOMS, LAYER_INTRUSION, LAYER_LENS, LAYER_MOTIONS, LAYER_PAGING, LAYER_RADIOS, LAYER_SENSORS, LAYER_SOLAR, LAYER_SWITCHES, LAYER_WAPS } from "../document/layers.ts";
import type { PlotViewport } from "../document/viewports.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";
import { selectionItems } from "../document/select.ts";
import { icon } from "../shell/icons.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { addRowDragKind } from "../shell/legend-row-drag.ts";
import { layerFocus } from "./layer-move.ts";
import { editDesk } from "./edit-command.ts";
import { layerPlace, openLayerColor, openLayerMenu, openDeleteLayer, runLayer } from "./layers-menu.ts";
import { layerViewName, layerViewOf, setLayerPrint, setViewLayers, unisolateLayers } from "./layer-view.ts";
import { bindLayerWalkKeys, closeLayerWalk, keepLayerWalk, layerWalkOn, pickWalkLayer, walkOrder } from "./layer-walk-ui.ts";
import { closeLayerSetsMenu, openLayerSetsMenu } from "./layer-sets-menu.ts";

/**
 * §2.5's Layers tab, grown to Rayon's Layers panel (workflow audit 8): a "+"
 * in the head adds a Layer and opens its name, a row drags up or down the
 * list, the color pill picks a color, and right-click or "…" offers
 * Rename, Color, Move up, Move down and Delete (with a choice of where its
 * things go).
 *
 * Rows are Rayon's 28 px tree rows: a color pill, the name, then eye and lock
 * as 20 px icon buttons that show on hover and stay shown while they are on.
 * Visibility and lock each carry two signals: the icon swaps and the name
 * fades (hidden) or the lock stays visible (locked). Color is never the only
 * carrier.
 *
 * Layers 2 (cadcraft's layer model, AutoCAD's): a printer toggle for Don't
 * print, a framed eye that hides a Layer in the picked or live view only
 * (VP Freeze), and a one-line bar while Layers are isolated, with Unisolate.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The head's "+": Rayon's add-layer button, and More: saved Layer sets and Layer Walk (layer-sets-menu.ts). */
export function layersAddButtonHtml(): string {
  return `<button type="button" class="icon-btn" data-layer-add aria-label="Add a Layer" ${tipAttrs("Add a Layer")}>${icon("plus")}</button>`;
}

/** Layer sets and Layer Walk, at the right of the head. */
export function layerSetsButtonHtml(): string {
  return `<button type="button" class="icon-btn" data-layer-sets aria-haspopup="menu" aria-expanded="false" aria-label="Layer sets and Layer Walk" ${tipAttrs("Layer sets and Layer Walk")}>${icon("more")}</button>`;
}

export function renderLayersPanelHtml(input: { document: PlotDocument; sheet: Sheet }): string {
  // Rayon outlines the Layer of what is picked.
  const picked = new Set<string>();
  for (const item of selectionItems(input.document.selection)) {
    const id = item.kind === "device" ? input.document.devices.find((d) => d.id === item.id)?.layerId : item.kind === "shape" ? input.sheet.shapes.find((s) => s.id === item.id)?.layerId : undefined;
    if (id) picked.add(id);
  }
  const vp = layerViewOf(input.sheet);
  // A system's Layer with no Block on this Page folds away under the list (Sample School's B01 listed 46 Layers,
  // Paging, LENS, Clocks and Solar among them, on a cameras and doors job). It stays one click off, and opens again
  // the moment a Block lands on it.
  const onPage = new Set(input.document.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === input.sheet.id).map((d) => d.layerId));
  const folds = (layer: Layer): boolean => SYSTEM_LAYERS.has(layer.id) && !onPage.has(layer.id) && !picked.has(layer.id) && layerFocus.id !== layer.id
    && !layerStateOf(input.sheet.layerStates, layer.id).hidden && !isLayerLocked(input.sheet.layerStates, layer.id);
  const walk = layerWalkOn(input.sheet);
  const walked = new Set(walk?.picked ?? []);
  const row = (layer: Layer): string => layerRowHtml(layer, input.sheet, input.document.layers, picked.has(layer.id), vp, walk ? walked.has(layer.id) : null);
  const shown = input.document.layers.filter((layer) => !folds(layer));
  const folded = input.document.layers.filter(folds);
  const fold = folded.length === 0 ? "" : `<button type="button" class="layer-fold" data-layer-fold aria-expanded="${foldOpen}">${icon("chev", 14)}<span>Not on this Page (${folded.length})</span></button><div class="layer-fold-rows" data-layer-fold-rows${foldOpen ? "" : " hidden"}>${folded.map(row).join("")}</div>`;
  // The fold sits where the systems' Layers end, so the drawing Layers below keep their place.
  const lastSystem = shown.reduce((at, layer, i) => (SYSTEM_LAYERS.has(layer.id) ? i : at), -1);
  const rows = `${shown.slice(0, lastSystem + 1).map(row).join("")}${fold}${shown.slice(lastSystem + 1).map(row).join("")}`;
  const head = `${walk ? walkBarHtml(input.document, walk.picked) : isolationBarHtml(input.document, input.sheet)}${vp ? `<p class="layer-view-note" data-layer-view-note>${icon("viewEye", 14)}<span>Framed eye: hide in ${escapeAttr(layerViewName(input.sheet, vp))} only</span></p>` : ""}`;
  // The phone drawer hides the panel head, so the list carries its own add row there.
  const addRow = `<button type="button" class="layer-add-row" data-layer-add>${icon("plus", 14)}<span>New Layer</span></button>`;
  return `${head}<div class="layer-list${walk ? " is-walking" : ""}" data-layers role="list">${rows}</div>${addRow}`;
}

/** While he walks the Layers: what shows, and Keep or Close. Nothing in the job changes until Keep. */
function walkBarHtml(document: PlotDocument, picked: readonly string[]): string {
  const names = picked.map((id) => document.layers.find((layer) => layer.id === id)?.name ?? id);
  const what = names.length === 0 ? "Walk: pick a Layer" : names.length === 1 ? `Walking: ${names[0]}` : `Walking: ${names.length} Layers`;
  const tip = "Click a Layer to see it alone. Ctrl or Shift adds more. Up and Down step. Esc puts every Layer back.";
  return `<div class="layer-iso-bar layer-walk-bar" data-layer-walk role="status" tabindex="-1" ${tipAttrs(tip)}><span>${escapeAttr(what)}</span><button type="button" class="p-btn is-ghost" data-layer-walk-keep ${picked.length === 0 ? "disabled" : ""}>Keep</button><button type="button" class="p-btn is-ghost" data-layer-walk-close>Close</button></div>`;
}

/** Each system's own Layer of Blocks: the ones that fold away on a Page with none of its Blocks. */
const SYSTEM_LAYERS = new Set([LAYER_CAMERAS, LAYER_DOORS, LAYER_MOTIONS, LAYER_BUTTONS, LAYER_ACP, LAYER_INTERCOMS, LAYER_SWITCHES, LAYER_WAPS, LAYER_PAGING, LAYER_LENS, LAYER_CLOCKS, LAYER_INTRUSION, LAYER_DATA, LAYER_SOLAR, LAYER_RADIOS, LAYER_SENSORS]);
/** The fold stays as he left it while he works, across the panel's redraws. */
let foldOpen = false;

/** While Layers are isolated: what is kept, and the way back. */
function isolationBarHtml(document: PlotDocument, sheet: Sheet): string {
  const kept = sheet.layerIsolation?.layerIds ?? [];
  if (kept.length === 0) return "";
  const names = kept.map((id) => document.layers.find((layer) => layer.id === id)?.name ?? id);
  const what = names.length <= 2 ? names.join(" and ") : `${names.length} Layers`;
  return `<div class="layer-iso-bar" data-layer-iso role="status"><span>Isolated: ${escapeAttr(what)}</span><button type="button" class="p-btn is-ghost" data-layer-uniso>Unisolate</button></div>`;
}

function layerRowHtml(layer: Layer, sheet: Sheet, layers: readonly Layer[], picked: boolean, vp: PlotViewport | null, walkPicked: boolean | null): string {
  const hidden = isLayerHidden(sheet.layerStates, layer.id);
  const locked = isLayerLocked(sheet.layerStates, layer.id);
  const noPrint = isLayerNoPrint(layers, layer.id);
  const viewHidden = vp ? vp.hiddenLayerIds.includes(layer.id) : false;
  const hideLabel = hidden ? `Show ${layer.name}` : `Hide ${layer.name}`;
  const lockLabel = locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`;
  const printLabel = noPrint ? `Print ${layer.name}` : `Don't print ${layer.name}`;
  const viewLabel = viewHidden ? `Show ${layer.name} in this view` : `Hide ${layer.name} in this view only`;
  const focus = picked || layerFocus.id === layer.id ? "is-focus" : "";
  const hint = isBuiltinLayer(layer.id) ? layerHint(layer.id) : null;
  const viewToggle = vp
    ? `<button type="button" class="row-toggle layer-toggle" data-layer-view-hide="${escapeAttr(layer.id)}" aria-pressed="${viewHidden}" aria-label="${escapeAttr(viewLabel)}" title="${escapeAttr(viewLabel)}">${icon(viewHidden ? "viewEyeOff" : "viewEye", 14)}</button>`
    : "";
  return `
    <div class="rail-row layer-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""} ${noPrint ? "is-noprint" : ""} ${viewHidden ? "is-view-hidden" : ""} ${walkPicked ? "is-walk-pick" : ""} ${focus}" role="listitem" data-layer-id="${escapeAttr(layer.id)}" data-builtin="${isBuiltinLayer(layer.id)}"${walkPicked ? ` aria-current="true"` : ""}>
      <button type="button" class="layer-pill" data-layer-color="${escapeAttr(layer.id)}" aria-label="Color of ${escapeAttr(layer.name)}" title="Color"><i class="pp-pill" style="background:${layerColor(layer.id, layers)}" aria-hidden="true"></i></button>
      <span class="layer-name" translate="no"${hint ? ` data-layer-hint="${escapeAttr(hint)}"` : ""}>${escapeAttr(layer.name)}</span>
      ${viewToggle}
      <button type="button" class="row-toggle layer-toggle" data-layer-print="${escapeAttr(layer.id)}" aria-pressed="${noPrint}" aria-label="${escapeAttr(printLabel)}" title="${escapeAttr(printLabel)}">${icon(noPrint ? "printOff" : "print", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}" aria-label="${escapeAttr(hideLabel)}" title="${escapeAttr(hideLabel)}">${icon(hidden ? "eyeoff" : "eye", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}" aria-label="${escapeAttr(lockLabel)}" title="${escapeAttr(lockLabel)}">${icon(locked ? "lock" : "unlock", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-more="${escapeAttr(layer.id)}" aria-haspopup="menu" aria-label="More for ${escapeAttr(layer.name)}" title="More">${icon("more", 14)}</button>
    </div>`;
}

/** A new Layer opens its name for typing on the next paint, as Rayon's does. */
export const renameNext = { id: null as string | null };

/** Another row already holds this name (the model's check: any case, spaces squeezed). */
export function layerNameTaken(row: HTMLElement, name: string): boolean {
  const want = name.trim().replace(/\s+/g, " ").toLowerCase();
  const list = row.closest("[data-layers]");
  if (!list || !want) return false;
  return [...list.querySelectorAll<HTMLElement>(".layer-row[data-layer-id]")].some(
    (other) => other !== row && (other.querySelector(".layer-name")?.textContent ?? "").toLowerCase() === want,
  );
}

/**
 * Rayon renames a layer in place: the name becomes a field. Enter or a click away keeps it, Esc puts it back.
 * Enter on a name another Layer has keeps the field open with the name typed and says why under it, as
 * Rayon does (UI audit 36). A click away then puts the old name back, and the toast says why.
 */
export function startRename(row: HTMLElement, onRename: (layerId: string, name: string) => void, back?: string): void {
  const name = row.querySelector<HTMLElement>(".layer-name");
  const layerId = row.dataset.layerId;
  if (!name || !layerId) return;
  const field = document.createElement("input");
  field.className = "layer-name-edit";
  field.dataset.kind = "name";
  field.value = name.textContent ?? "";
  field.setAttribute("aria-label", "Layer name");
  field.dataset.layerRename = layerId;
  const why = document.createElement("p");
  why.className = "layer-name-why";
  why.id = `layer-why-${layerId}`;
  why.setAttribute("role", "alert");
  name.replaceWith(field);
  field.focus();
  field.select();
  let done = false;
  const quiet = (): void => {
    why.remove();
    row.classList.remove("is-taken");
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  };
  const finish = (keep: boolean): void => {
    if (done) return;
    done = true;
    quiet();
    const next = field.value.trim();
    const hadFocus = document.activeElement === field;
    field.replaceWith(name);
    // Esc, or Enter on the same name, left the keyboard on the page body: the desk keys stopped.
    // A rename reached by keys (Enter on More, then Rename) gives them back to that More button, as a Sheet
    // tab's rename does: they went to the plan, and the next arrow nudged the pick (round four, fault 85).
    const backTo = back ? document.querySelector<HTMLElement>(back) : null;
    if (hadFocus && backTo) {
      backTo.focus({ preventScroll: true });
      keepKeysOn(back!);
    } else if (hadFocus) document.querySelector<HTMLElement>(".desk[data-desk]")?.focus({ preventScroll: true });
    if (keep && next && next !== name.textContent) onRename(layerId, next);
  };
  field.addEventListener("input", () => {
    if (why.isConnected && !layerNameTaken(row, field.value)) quiet();
  });
  field.addEventListener("keydown", (key) => {
    if (key.key === "Enter") {
      key.preventDefault();
      const next = field.value.trim();
      if (next !== name.textContent && layerNameTaken(row, next)) {
        why.textContent = `A Layer named ${next.replace(/\s+/g, " ")} already exists. Pick another name.`;
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", why.id);
        row.classList.add("is-taken");
        row.after(why);
      } else {
        finish(true);
      }
    } else if (key.key === "Escape") {
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    }
    if (!windowKey(key)) key.stopPropagation();
  });
  field.addEventListener("blur", () => finish(true));
}

/**
 * Layer rows drag up and down the list the way Survey's lists move (its
 * reorder/SortableRearrangeList.jsx), the same as the Legend rows: the row
 * lifts once the pointer has gone 6 px and the others slide out of its way
 * (legend-row-drag.ts). It used to be the browser's own drag and drop, a
 * see-through copy of the row and a line. A press on the row's buttons, or in
 * its rename field, starts no drag.
 */
function bindReorder(): void {
  addRowDragKind({
    grip: "[data-layers] > .layer-row[data-layer-id]",
    row: ".layer-row[data-layer-id]",
    skip: "button, input",
    key: (row) => row.dataset.layerId ?? "",
    move: (rows, from, to) => {
      const layerId = rows[from]?.dataset.layerId;
      // The rows are not the whole list: Layers with nothing on this Page fold away. It takes the place of the row it lands on.
      const toIndex = layerPlace(rows[to]?.dataset.layerId);
      if (layerId && toIndex >= 0) runLayer({ type: "moveLayer", layerId, toIndex }, "Layer moved");
    },
    // The fold stands where the systems' Layers end, so it moves with the last of them.
    bar: { pick: ".layer-fold, .layer-fold-rows", after: (rows) => rows.findLastIndex((row) => SYSTEM_LAYERS.has(row.dataset.layerId ?? "")) + 1 },
  });
}

/** The head sits outside the list's slot and outlives its repaints, so its More button is bound once, on the page. */
function bindLayerSetsButton(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotLayerSets) return;
  marks.__plotLayerSets = true;
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-layer-sets]") : null;
    if (!button) return;
    if (button.getAttribute("aria-expanded") === "true") closeLayerSetsMenu();
    else openLayerSetsMenu(button);
  });
}

export function bindLayersPanel(input: {
  root: HTMLElement;
  onHide: (layerId: string, hidden: boolean) => void;
  onLock: (layerId: string, locked: boolean) => void;
  onRename?: (layerId: string, name: string) => void;
}): void {
  const rename = (layerId: string, name: string): void => input.onRename?.(layerId, name);
  input.root.querySelector<HTMLElement>("[data-layer-fold]")?.addEventListener("click", (event) => {
    foldOpen = !foldOpen;
    const button = event.currentTarget as HTMLElement;
    button.setAttribute("aria-expanded", String(foldOpen));
    input.root.querySelector<HTMLElement>("[data-layer-fold-rows]")?.toggleAttribute("hidden", !foldOpen);
  });
  input.root.querySelectorAll<HTMLElement>(".layer-row[data-layer-id]").forEach((row) => {
    // A name cut short by the row's buttons shows whole on hover; one that fits
    // gets no tip (UI audit 35, as round 26 did for Typical names).
    row.querySelector<HTMLElement>(".layer-name")?.addEventListener("pointerover", (event) => {
      const name = event.currentTarget as HTMLElement;
      // A built-in Layer whose name does not say all it covers shows that instead.
      const hint = name.dataset.layerHint;
      if (hint) name.dataset.tip = hint;
      else if (name.scrollWidth > name.clientWidth + 1) name.dataset.tip = name.textContent ?? "";
      else delete name.dataset.tip;
    });
    // Layer Walk: a click picks this Layer alone, Ctrl or Cmd adds or takes it off, Shift takes the run.
    row.addEventListener("click", (event) => {
      const layerId = row.dataset.layerId;
      if (!layerId || !layerWalkOn(editDesk()?.sheet) || (event.target instanceof Element && event.target.closest("button, input"))) return;
      pickWalkLayer(layerId, event.shiftKey ? "range" : event.ctrlKey || event.metaKey ? "toggle" : "only", walkOrder());
      document.querySelector<HTMLElement>("[data-layer-walk]")?.focus({ preventScroll: true });
    });
    row.addEventListener("dblclick", (event) => {
      if (!input.onRename || isReadOnlyTab() || (event.target instanceof Element && event.target.closest("button, input"))) return;
      startRename(row, rename);
    });
    row.addEventListener("contextmenu", (event) => {
      const layerId = row.dataset.layerId;
      if (!layerId) return;
      event.preventDefault();
      openLayerMenu({ layerId, x: event.clientX, y: event.clientY, rename: () => startRename(row, rename) });
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-color]").forEach((button) => {
    button.addEventListener("click", () => openLayerColor(button.dataset.layerColor ?? ""));
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-more]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const layerId = button.dataset.layerMore;
      const row = button.closest<HTMLElement>(".layer-row");
      if (!layerId || !row) return;
      const box = button.getBoundingClientRect();
      const back = event.detail === 0 ? `[data-left-panel-host] [data-layer-more="${CSS.escape(layerId)}"]` : undefined;
      openLayerMenu({ layerId, x: box.left, y: box.bottom + 4, rename: () => startRename(row, rename, back) });
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-hide]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const layerId = button.dataset.layerHide;
      // `aria-pressed` reads the state the row is in, so the press asks for the opposite.
      if (layerId) input.onHide(layerId, button.getAttribute("aria-pressed") !== "true");
      if (layerId && event.detail === 0) keepKeysOn(`[data-left-panel-host] [data-layer-hide="${CSS.escape(layerId)}"]`);
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-lock]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const layerId = button.dataset.layerLock;
      if (layerId) input.onLock(layerId, button.getAttribute("aria-pressed") !== "true");
      if (layerId && event.detail === 0) keepKeysOn(`[data-left-panel-host] [data-layer-lock="${CSS.escape(layerId)}"]`);
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-print]").forEach((button) => {
    button.addEventListener("click", (event) => {
      const layerId = button.dataset.layerPrint;
      // Pressed means Don't print is on, so the press turns printing back on.
      if (layerId) setLayerPrint(layerId, button.getAttribute("aria-pressed") === "true");
      if (layerId && event.detail === 0) keepKeysOn(`[data-left-panel-host] [data-layer-print="${CSS.escape(layerId)}"]`);
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-view-hide]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerViewHide;
      const desk = editDesk();
      const vp = layerViewOf(desk?.sheet);
      const name = desk?.document.layers.find((layer) => layer.id === layerId)?.name ?? "Layer";
      if (!layerId || !vp || !desk) return;
      const hide = button.getAttribute("aria-pressed") !== "true";
      setViewLayers(vp, [layerId], hide, hide ? `${name} hidden in ${layerViewName(desk.sheet, vp)} only` : `${name} will show in ${layerViewName(desk.sheet, vp)} again`);
    });
  });
  input.root.querySelector<HTMLButtonElement>("[data-layer-uniso]")?.addEventListener("click", () => unisolateLayers());
  input.root.querySelector<HTMLButtonElement>("[data-layer-walk-keep]")?.addEventListener("click", () => keepLayerWalk());
  input.root.querySelector<HTMLButtonElement>("[data-layer-walk-close]")?.addEventListener("click", () => closeLayerWalk());
  bindLayerWalkKeys();
  bindLayerSetsButton();
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-add]").forEach((button) => button.addEventListener("click", () => {
    const id = `layer-${crypto.randomUUID()}`;
    renameNext.id = id;
    if (!runLayer({ type: "addLayer", id }, "Added a Layer")) renameNext.id = null;
  }));
  bindReorder();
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
