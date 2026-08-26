import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function eyeIcon(hidden: boolean): string {
  if (hidden) {
    return `<svg class="layer-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8s2.4-4 6-4 6 4 6 4-2.4 4-6 4-6-4-6-4z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/><path d="M3 13 L13 3" stroke="currentColor" stroke-width="1.5"/></svg>`;
  }
  return `<svg class="layer-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8s2.4-4 6-4 6 4 6 4-2.4 4-6 4-6-4-6-4z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/></svg>`;
}

function lockIcon(locked: boolean): string {
  if (locked) {
    return `<svg class="layer-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="7" width="8" height="6.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7 V5.4 a2.5 2.5 0 0 1 5 0 V7" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>`;
  }
  return `<svg class="layer-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="7" width="8" height="6.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7 V5.2 a2.5 2.5 0 0 1 5 0" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>`;
}

export function renderLayersPanelHtml(input: { document: PlotDocument; sheet: Sheet; open?: boolean }): string {
  const rows = input.document.layers.map((layer) => layerRowHtml(layer, input.sheet)).join("");
  return `
    <div class="tool-menu layers-menu" data-layers>
      <button type="button" class="secondary" data-toggle-chrome="layers" aria-expanded="${input.open ? "true" : "false"}">Layers</button>
      <section class="popover layers-palette" data-layers-palette ${input.open ? "" : "hidden"}>
        <header class="layers-palette-head">Layers</header>
        <ul class="layers-list">${rows}</ul>
      </section>
    </div>`;
}

function layerRowHtml(layer: Layer, sheet: Sheet): string {
  const hidden = isLayerHidden(sheet.layerStates, layer.id);
  const locked = isLayerLocked(sheet.layerStates, layer.id);
  const hideLabel = hidden ? `Show ${layer.name}` : `Hide ${layer.name}`;
  const lockLabel = locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`;
  return `
    <li class="layer-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""}" data-layer-id="${escapeAttr(layer.id)}">
      <span class="layer-name">${escapeAttr(layer.name)}</span>
      <button type="button" class="layer-eye" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}" aria-label="${escapeAttr(hideLabel)}" title="${escapeAttr(hideLabel)}">${eyeIcon(hidden)}</button>
      <button type="button" class="layer-lock" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}" aria-label="${escapeAttr(lockLabel)}" title="${escapeAttr(lockLabel)}">${lockIcon(locked)}</button>
    </li>`;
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
