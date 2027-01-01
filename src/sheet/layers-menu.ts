import { focusDeskForKeys } from "../shell/tab-start.ts";
import { isBuiltinLayer, layerColor, layerIdForCategory, layerOpacity, LAYER_SHAPES, LAYER_SWATCHES } from "../document/layers.ts";
import { burstAction } from "../shell/selection-panel.ts";
import { fadesLayer } from "../document/layer-fade.ts";
import { bindLayerLine, layerLineHtml } from "./layer-line-menu.ts";
import type { PlotDocument } from "../document/model.ts";
import { layerContentCount, type LayerAction } from "../document/layer-actions.ts";
import { icon } from "../shell/icons.ts";
import { floatBeside } from "../shell/float.ts";
import { openColorPopover } from "../shell/color-popover.ts";
import { installSwatchKeys, isLightColor, swatchGroupHtml } from "../shell/swatch-picker.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import { openMergeLayer } from "./layer-merge.ts";
import { isolateLayers, layerViewName, layerViewOf, setViewLayers, unisolateLayers } from "./layer-view.ts";

/**
 * The Layers panel's row menu and its delete question. Rayon's layer row menu
 * holds Rename, the color, the order and Delete; Plot asks, as AutoCAD's
 * LAYDEL and Visio's Delete Layer do, what happens to the things on it.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Where the things on a Layer would live if it went: each Device's own
 * Category Layer, each Shape's Shapes Layer. The most common one is offered.
 */
function homeLayer(document: PlotDocument, layerId: string, choices: readonly string[]): string {
  const votes = new Map<string, number>();
  const vote = (id: string): void => void votes.set(id, (votes.get(id) ?? 0) + 1);
  for (const device of document.devices) {
    if (device.layerId !== layerId) continue;
    const block = document.stencil.blocks.find((item) => item.id === device.blockId);
    vote(layerIdForCategory(block?.categoryId));
  }
  for (const section of document.sections) {
    for (const sheet of section.sheets) sheet.shapes.forEach((shape) => shape.layerId === layerId && vote(LAYER_SHAPES));
  }
  const best = [...votes.entries()].filter(([id]) => choices.includes(id)).sort((a, b) => b[1] - a[1])[0]?.[0];
  return best ?? (choices.includes(LAYER_SHAPES) ? LAYER_SHAPES : choices[0] ?? "");
}

/** One Layer edit through the edit host: one undo step, saved, repainted. */
export function runLayer(action: LayerAction, word: string): boolean {
  const host = editHost.peek();
  return host ? host.run(action, word) : false;
}

function closeMenus(): void {
  document.querySelectorAll("[data-layer-menu]").forEach((node) => node.remove());
}

/** At the point, down and right; Floating UI flips, slides and caps it to the window. */
function place(menu: HTMLElement, x: number, y: number): void {
  floatBeside(menu, { x, y }, { placement: "bottom-start", fitHeight: true });
}

/** Where a Layer stands in the job's whole list, or -1. */
export function layerPlace(layerId: string | undefined): number {
  return editDesk()?.document.layers.findIndex((layer) => layer.id === layerId) ?? -1;
}

/** The place of the row above or below in the list he sees, or -1 at its end. Folded Layers stand between two rows in the whole list, so one step there could show nothing. */
function placeBeside(layerId: string, step: -1 | 1): number {
  const row = document.querySelector<HTMLElement>(`[data-layers] .layer-row[data-layer-id="${CSS.escape(layerId)}"]`);
  const rows = [...(row?.parentElement?.querySelectorAll<HTMLElement>(":scope > .layer-row[data-layer-id]") ?? [])];
  return row ? layerPlace(rows[rows.indexOf(row) + step]?.dataset.layerId) : -1;
}

/** Two violets in the list look the same: one gives its place to the button that opens every color. */
const MENU_SWATCHES = LAYER_SWATCHES.filter((color) => color !== "#7c3aed");

/** Every color for a Layer, in the picker the annotations use, beside the Layer's own pill. */
export function openLayerColor(layerId: string): void {
  closeMenus();
  const layer = editDesk()?.document.layers.find((one) => one.id === layerId);
  const pill = (): HTMLElement | null => document.querySelector<HTMLElement>(`[data-layers] [data-layer-color="${CSS.escape(layerId)}"]`);
  const anchor = pill();
  if (!layer || !anchor) return;
  openColorPopover({
    anchor,
    label: `Color of ${layer.name}`,
    value: layerColor(layerId, editDesk()?.document.layers),
    findAnchor: pill,
    paintAnchor: (at, hex) => {
      const dot = at.querySelector<HTMLElement>(".pp-pill");
      if (dot) dot.style.background = hex;
    },
    onPick: (hex) => void runLayer({ type: "setLayerColor", layerId, color: hex }, `${layer.name} recolored`),
  });
}

export function openLayerMenu(input: { layerId: string; x: number; y: number; rename: () => void }): void {
  closeMenus();
  const desk = editDesk();
  const layers = desk?.document.layers ?? [];
  const layer = layers.find((one) => one.id === input.layerId);
  if (!desk || !layer) return;
  const above = placeBeside(layer.id, -1);
  const below = placeBeside(layer.id, 1);
  const current = layerColor(layer.id, layers);
  installSwatchKeys();
  // Round swatches in one radio group (swatch-picker.ts, UI audit 20).
  const listed = MENU_SWATCHES.includes(current.toLowerCase());
  const every = `<button type="button" class="layer-custom${listed ? "" : ` is-on${isLightColor(current) ? " is-light" : ""}`}" data-layer-item="color" aria-haspopup="dialog" aria-label="Custom color" title="Custom color" style="--swatch:${current}">${icon("plus", 10)}</button>`;
  const swatches = swatchGroupHtml({ label: "Color", swatches: MENU_SWATCHES.map((value) => ({ value, label: `Color ${value}` })), current, attrsOf: (s) => `data-swatch="${s.value}"`, cls: "layer-swatch", groupCls: "layer-swatches", extra: every });
  const item = (id: string, label: string, glyph: string, off = false): string =>
    `<button type="button" class="menu-item" role="menuitem" data-layer-item="${id}" ${off ? "disabled" : ""}>${glyph}<span>${esc(label)}</span></button>`;
  // AutoCAD's LAYISO pick, Visio's Select Layer: everything on it on this Sheet, ready for Delete or Move.
  const onIt = [
    ...desk.sheet.shapes.filter((shape) => shape.layerId === layer.id).map((shape) => ({ kind: "shape" as const, id: shape.id })),
    ...desk.document.devices
      .filter((device) => device.layerId === layer.id && device.placement.kind === "placed" && device.placement.sheetId === desk.sheet.id)
      .map((device) => ({ kind: "device" as const, id: device.id })),
    ...(desk.sheet.pathways ?? []).filter((route) => route.layerId === layer.id).map((route) => ({ kind: "pathway" as const, id: route.id })),
  ];
  // LAYISO from the row: this Layer alone (the floor plan stays). While isolated, the way back.
  const isolated = (desk.sheet.layerIsolation?.layerIds.length ?? 0) > 0;
  const vp = layerViewOf(desk.sheet);
  const viewHidden = vp?.hiddenLayerIds.includes(layer.id) ?? false;
  const rows = `${item("rename", "Rename", icon("text", 14))}
      ${item("select", onIt.length > 0 ? `Select everything on it (${onIt.length})` : "Nothing on it on this Page", icon("select", 14), onIt.length === 0)}
      ${item("isolate", "Isolate", icon("layerOne", 14))}
      ${isolated ? item("unisolate", "Unisolate", icon("eye", 14)) : ""}
      ${vp ? item("view-hide", viewHidden ? `Show in ${layerViewName(desk.sheet, vp)}` : `Hide in ${layerViewName(desk.sheet, vp)} only`, icon(viewHidden ? "viewEye" : "viewEyeOff", 14)) : ""}
      ${item("up", "Move up", icon("arrowUp", 14), above < 0)}
      ${item("down", "Move down", icon("arrowDown", 14), below < 0)}
      <div class="menu-rule" role="separator"></div>
      ${item("merge", isBuiltinLayer(layer.id) ? "Merge into… (Plot's own Layer)" : "Merge into…", icon("layersPair", 14), isBuiltinLayer(layer.id) || layers.length < 2)}
      ${item("delete", isBuiltinLayer(layer.id) ? "Delete (Plot's own Layer)" : "Delete…", icon("trash", 14), isBuiltinLayer(layer.id))}`;
  const menu = document.createElement("div");
  menu.className = "popover layer-menu";
  menu.dataset.layerMenu = "";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", `${layer.name} Layer`);
  menu.innerHTML = `<p class="popover-head">${esc(layer.name)}</p>${swatches}${opacityHtml(layer.id, layers)}${layerLineHtml(desk.document, layer)}${rows}`;
  document.body.append(menu);
  place(menu, input.x, input.y);
  menu.querySelector<HTMLElement>(".layer-swatch[aria-checked='true'], .layer-swatch")?.focus();
  const away = (event: Event): void => {
    if (event.target instanceof Node && menu.contains(event.target)) return;
    done();
  };
  // The button that opened it by key takes the keys back on Esc; they fell to nothing (fault 52).
  const opener = document.activeElement instanceof HTMLElement && document.activeElement.closest("[data-left-panel-host]") ? document.activeElement : null;
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      const had = menu.contains(document.activeElement);
      done();
      if (!had) return;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
    }
  };
  const done = (): void => {
    menu.remove();
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", onKey, true);
  };
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", onKey, true);
  bindOpacity(menu, layer.id, layer.name);
  bindLayerLine(menu, layer);
  menu.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-swatch], [data-layer-item]") : null;
    if (!target) return;
    done();
    const swatch = target.dataset.swatch;
    if (swatch) {
      runLayer({ type: "setLayerColor", layerId: layer.id, color: swatch }, `${layer.name} recolored`);
      return;
    }
    const what = target.dataset.layerItem;
    if (what === "color") openLayerColor(layer.id);
    if (what === "rename") input.rename();
    if (what === "isolate") isolateLayers([layer.id], [layer.name]);
    if (what === "unisolate") unisolateLayers();
    if (what === "view-hide" && vp) setViewLayers(vp, [layer.id], !viewHidden, viewHidden ? `${layer.name} will show in ${layerViewName(desk.sheet, vp)} again` : `${layer.name} hidden in ${layerViewName(desk.sheet, vp)} only`);
    if (what === "select") editHost.peek()?.run({ type: "selectItems", sheetId: desk.sheet.id, items: onIt }, `Picked ${onIt.length} on ${layer.name}. Delete removes them.`);
    if (what === "up") runLayer({ type: "moveLayer", layerId: layer.id, toIndex: above }, "Layer moved up");
    if (what === "down") runLayer({ type: "moveLayer", layerId: layer.id, toIndex: below }, "Layer moved down");
    if (what === "merge") openMergeLayer(layer.id);
    if (what === "delete") openDeleteLayer(layer.id);
  });
}

/** Rayon's layer opacity: a slider with its percent, under the colors. Empty for a Layer that holds no marks of its own. */
function opacityHtml(layerId: string, layers: Parameters<typeof layerOpacity>[0]): string {
  if (!fadesLayer(layerId)) return "";
  const value = Math.round(layerOpacity(layers, layerId) * 100);
  return `<div class="layer-opacity" data-layer-opacity-row>
      <span class="layer-opacity-label" id="layer-opacity-label">Opacity</span>
      <div class="pp-slider">
        <input type="range" min="0" max="100" step="5" value="${value}" data-layer-opacity aria-labelledby="layer-opacity-label" aria-valuetext="${value}%" style="--fill-pct:${value}%" />
        <output class="pp-slider-value num" data-layer-opacity-value>${value}%</output>
      </div>
    </div>`;
}

/**
 * Each move of the slider writes the Layer's opacity and repaints the desk; a burst is one undo step (main.ts
 * dragWrite), as an arrow-key nudge is.
 */
function bindOpacity(menu: HTMLElement, layerId: string, name: string): void {
  const field = menu.querySelector<HTMLInputElement>("[data-layer-opacity]");
  if (!field) return;
  field.addEventListener("input", () => {
    const value = Math.max(0, Math.min(100, Math.round(Number(field.value))));
    field.style.setProperty("--fill-pct", `${value}%`);
    field.setAttribute("aria-valuetext", `${value}%`);
    const out = menu.querySelector("[data-layer-opacity-value]");
    if (out) out.textContent = `${value}%`;
    burstAction.peek()?.(`layer-opacity:${layerId}`, { type: "setLayerOpacity", layerId, opacity: value / 100 }, "Change a Layer's opacity", `${name} at ${value}% opacity`);
  });
}

/**
 * Delete a Layer he made. Empty, it goes at once. With things on it, he picks:
 * move them to another Layer (the default, nothing is lost), or delete them
 * too. Enter takes the choice, Esc keeps the Layer.
 */
export function openDeleteLayer(layerId: string): void {
  const desk = editDesk();
  const layers = desk?.document.layers ?? [];
  const layer = layers.find((item) => item.id === layerId);
  if (!desk || !layer || isBuiltinLayer(layerId)) return;
  const count = layerContentCount(desk.document, layerId);
  if (count === 0) {
    runLayer({ type: "deleteLayer", layerId, moveTo: null }, `Deleted ${layer.name}`);
    return;
  }
  document.querySelector("[data-layer-delete]")?.remove();
  const others = layers.filter((item) => item.id !== layerId);
  const fallback = homeLayer(desk.document, layerId, others.map((item) => item.id));
  const options = others.map((item) => `<option value="${esc(item.id)}" ${item.id === fallback ? "selected" : ""}>${esc(item.name)}</option>`).join("");
  const things = count === 1 ? "1 thing" : `${count} things`;
  const it = count === 1 ? "it" : "them";
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.layerDelete = "";
  host.innerHTML = `
    <form class="dialog layer-delete" role="dialog" aria-modal="true" aria-labelledby="layer-delete-title">
      <div class="dialog-head"><h2 id="layer-delete-title">Delete ${esc(layer.name)}?</h2></div>
      <p class="dialog-sub">It holds ${things}. Where should ${count === 1 ? "it" : "they"} go?</p>
      <div class="p-seg" role="radiogroup" aria-label="Its things">
        <label class="p-seg-item"><input type="radio" name="layer-fate" value="move" checked /><span>Move ${it}</span></label>
        <label class="p-seg-item"><input type="radio" name="layer-fate" value="delete" /><span>Delete ${it} too</span></label>
      </div>
      <label class="p-row" data-layer-delete-row><span class="p-label">To Layer</span><span class="pp-select"><select data-layer-delete-to aria-label="Move ${it} to">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-layer-delete-cancel>Cancel</button>
        <button type="submit" class="is-danger" data-layer-delete-go>Delete Layer</button>
      </div>
    </form>`;
  document.body.append(host);
  const form = host.querySelector<HTMLFormElement>("form")!;
  const to = host.querySelector<HTMLSelectElement>("[data-layer-delete-to]")!;
  const close = (): void => host.remove();
  host.querySelectorAll<HTMLInputElement>("input[name='layer-fate']").forEach((radio) => {
    radio.addEventListener("change", () => {
      const drop = form.querySelector<HTMLInputElement>("input[value='delete']")!.checked;
      to.disabled = drop;
      form.querySelector<HTMLElement>("[data-layer-delete-row]")!.hidden = drop;
      form.querySelector<HTMLElement>("[data-layer-delete-go]")!.textContent = drop ? `Delete Layer and ${things}` : "Delete Layer";
    });
  });
  to.addEventListener("change", () => {
    form.querySelector<HTMLInputElement>("input[value='move']")!.checked = true;
  });
  host.querySelector("[data-layer-delete-cancel]")?.addEventListener("click", close);
  host.addEventListener("click", (event) => {
    if (event.target === host) close();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const drop = form.querySelector<HTMLInputElement>("input[value='delete']")!.checked;
    const target = layers.find((item) => item.id === to.value);
    close();
    runLayer(
      { type: "deleteLayer", layerId, moveTo: drop ? null : to.value },
      drop ? `Deleted ${layer.name} and ${things}` : `Deleted ${layer.name} · ${things} moved to ${target?.name ?? "another Layer"}`,
    );
  });
  // The trap (modal-trap.ts) opens on the first field: the checked choice.
}
