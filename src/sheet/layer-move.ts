import { isDisplayOnlyLayer, isLayerHidden, isLayerLocked, layerColor } from "../document/layers.ts";
import type { PickItem, PlotDocument } from "../document/model.ts";
import { openLeftPanel } from "../shell/chrome-state.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { icon } from "../shell/icons.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";

/**
 * Rayon's Layer select on a pick, with the `>` that jumps to the Layers panel,
 * and Visio's Assign to Layer. The select and the right-click submenu both end
 * here: one action, one undo step, the pick stays picked.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function itemsAttr(items: readonly PickItem[]): string {
  return esc(items.map((item) => `${item.kind}:${item.id}`).join(" "));
}

function readItems(value: string | undefined): PickItem[] {
  return (value ?? "")
    .split(" ")
    .map((part) => part.split(":"))
    .filter((pair): pair is [PickItem["kind"], string] => pair.length === 2 && ["device", "shape", "marker", "note"].includes(pair[0]!))
    .map(([kind, id]) => ({ kind, id }));
}

/** The Layer row's value: a select of every Layer (or "Mixed") and the `>` jump. */
export function layerSelectHtml(document: PlotDocument, layerId: string | null, items: readonly PickItem[], editable: boolean): string {
  const mixed = layerId === null ? `<option value="" selected disabled>Mixed</option>` : "";
  const options = document.layers
    .filter((layer) => !isDisplayOnlyLayer(layer.id))
    .map((layer) => `<option value="${esc(layer.id)}" ${layer.id === layerId ? "selected" : ""}>${esc(layer.name)}</option>`)
    .join("");
  const pill = layerId ? `<i class="pp-pill" style="background:${layerColor(layerId, document.layers)}" aria-hidden="true"></i>` : "";
  const jump = `<button type="button" class="p-btn is-icon pp-jump" data-layer-jump="${esc(layerId ?? "")}" aria-label="Show in Layers" data-tip="Show in Layers">${icon("chev", 12)}</button>`;
  // The pill sits beside the select, as the symbol panel's Layer row has it.
  return `<div class="pp-layer-pick">${pill}
      <span class="pp-select"><select data-pp-layer data-layer-items="${itemsAttr(items)}" aria-label="Layer" ${editable ? "" : "disabled"}>${mixed}${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
      ${jump}
    </div>`;
}

/** Move things to a Layer, and say where they went when that Layer hides or locks them. */
export function moveToLayer(items: readonly PickItem[], layerId: string): boolean {
  const desk = editDesk();
  const host = editHost.peek();
  if (!desk || !host || items.length === 0) return false;
  const layer = desk.document.layers.find((item) => item.id === layerId);
  if (!layer) return false;
  const states = desk.sheet.layerStates;
  // A move is routine and shows on the canvas; a move out of sight is news.
  const word = isLayerHidden(states, layerId)
    ? `Moved to ${layer.name}. That Layer is hidden on this Sheet.`
    : isLayerLocked(states, layerId)
      ? `Moved to ${layer.name}. That Layer is locked on this Sheet.`
      : items.length === 1 ? `Moved to ${layer.name}` : `Moved ${items.length} to ${layer.name}`;
  return host.run({ type: "moveItemsToLayer", sheetId: desk.sheet.id, items, layerId }, word);
}

/** The Layer a jump asked the Layers panel to point at; the panel outlines it once. */
export const layerFocus = { id: null as string | null };

function install(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotLayerMove) return;
  marks.__plotLayerMove = true;
  document.addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLSelectElement) || field.dataset.ppLayer === undefined || !field.value) return;
    moveToLayer(readItems(field.dataset.layerItems), field.value);
  });
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-layer-jump]") : null;
    if (!button) return;
    layerFocus.id = button.dataset.layerJump || null;
    const name = editDesk()?.document.layers.find((layer) => layer.id === layerFocus.id)?.name;
    openLeftPanel("layers");
    // Open it in place, as the rail does: the paint that says so then only patches (it rebuilt the app).
    applyChromeState();
    editHost.peek()?.say(name ? `${name} in Layers` : "Layers");
  });
}

install();
