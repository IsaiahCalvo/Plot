import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderLayersPanelHtml(input: { document: PlotDocument; sheet: Sheet; open?: boolean }): string {
  const rows = input.document.layers
    .map((layer) => layerRowHtml(layer, input.sheet))
    .join("");
  return `
    <div class="tool-menu layers-menu" data-layers>
      <button type="button" class="secondary" data-toggle-chrome="layers" aria-expanded="${input.open ? "true" : "false"}">Layers</button>
      <section class="popover layers-panel" ${input.open ? "" : "hidden"}>
        <h3>Layers</h3>
        <p class="stencil-note">Hide or lock on this Sheet. Names stay on the Project.</p>
        <ul class="layers-list">${rows}</ul>
      </section>
    </div>`;
}

function layerRowHtml(layer: Layer, sheet: Sheet): string {
  const hidden = isLayerHidden(sheet.layerStates, layer.id);
  const locked = isLayerLocked(sheet.layerStates, layer.id);
  return `
    <li class="layer-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""}" data-layer-id="${escapeAttr(layer.id)}">
      <span class="layer-name">${escapeAttr(layer.name)}</span>
      <button type="button" class="secondary layer-hide" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}">${hidden ? "Show" : "Hide"}</button>
      <button type="button" class="secondary layer-lock" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}">${locked ? "Unlock" : "Lock"}</button>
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
