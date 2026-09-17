import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";
import { icon } from "../shell/icons.ts";

/**
 * §2.5's Layers tab, and nothing else. Version 1 put this behind a dark `Layers`
 * popover over the plan (CH-3); it is now a permanent address in the right rail.
 *
 * Each row is 40px so a 24px toggle keeps 8px of clear space above the row's
 * hairline. Visibility and lock each carry two signals: the icon swaps, a
 * hidden Layer's name also goes italic, and a locked Layer's name also gains a
 * leading lock glyph. Colour is never the only carrier. Item 42.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderLayersPanelHtml(input: { document: PlotDocument; sheet: Sheet }): string {
  const rows = input.document.layers.map((layer) => layerRowHtml(layer, input.sheet)).join("");
  return `<div class="layer-list" data-layers>${rows}</div>`;
}

function layerRowHtml(layer: Layer, sheet: Sheet): string {
  const hidden = isLayerHidden(sheet.layerStates, layer.id);
  const locked = isLayerLocked(sheet.layerStates, layer.id);
  const hideLabel = hidden ? `Show ${layer.name}` : `Hide ${layer.name}`;
  const lockLabel = locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`;
  return `
        <div class="rail-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""}" data-layer-id="${escapeAttr(layer.id)}">
      <span class="layer-name">${locked ? icon("lock", 12) : ""}${escapeAttr(layer.name)}</span>
      <button type="button" class="row-toggle" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}" aria-label="${escapeAttr(hideLabel)}" title="${escapeAttr(`${layer.name} is ${hidden ? "hidden" : "visible"}`)}">${icon(hidden ? "eyeoff" : "eye", 14)}</button>
      <button type="button" class="row-toggle" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}" aria-label="${escapeAttr(lockLabel)}" title="${escapeAttr(`${layer.name} is ${locked ? "locked" : "unlocked"}`)}">${icon(locked ? "lock" : "unlock", 14)}</button>
    </div>`;
}

export function bindLayersPanel(input: {
  root: HTMLElement;
  onHide: (layerId: string, hidden: boolean) => void;
  onLock: (layerId: string, locked: boolean) => void;
}): void {
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-hide]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerHide;
      if (layerId) {
        // `aria-pressed` reads the state the row is in, like the lock beside it,
        // so the press asks for the opposite of it.
        input.onHide(layerId, button.getAttribute("aria-pressed") !== "true");
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-layer-lock]").forEach((button) => {
    button.addEventListener("click", () => {
      const layerId = button.dataset.layerLock;
      if (layerId) {
        input.onLock(layerId, button.getAttribute("aria-pressed") !== "true");
      }
    });
  });
}
