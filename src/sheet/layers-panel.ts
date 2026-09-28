import { isLayerHidden, isLayerLocked, layerColor } from "../document/layers.ts";
import type { Layer, PlotDocument, Sheet } from "../document/model.ts";
import { icon } from "../shell/icons.ts";

/**
 * §2.5's Layers tab, and nothing else. Version 1 put this behind a dark `Layers`
 * popover over the plan (CH-3); it is now a permanent address in the right rail.
 *
 * Rows are Rayon's 28 px tree rows: a colour pill, the name, then eye and lock
 * as 20 px icon buttons that show on hover and stay shown while they are on.
 * Visibility and lock each carry two signals: the icon swaps and the name
 * fades (hidden) or the lock stays visible (locked). Colour is never the only
 * carrier. The pill's colour follows the Layer (`layerColor`).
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
    <div class="rail-row layer-row ${hidden ? "is-hidden" : ""} ${locked ? "is-locked" : ""}" data-layer-id="${escapeAttr(layer.id)}">
      <i class="pp-pill" style="background:${layerColor(layer.id)}" aria-hidden="true"></i>
      <span class="layer-name">${escapeAttr(layer.name)}</span>
      <button type="button" class="row-toggle layer-toggle" data-layer-hide="${escapeAttr(layer.id)}" aria-pressed="${hidden ? "true" : "false"}" aria-label="${escapeAttr(hideLabel)}" title="${escapeAttr(hideLabel)}">${icon(hidden ? "eyeoff" : "eye", 14)}</button>
      <button type="button" class="row-toggle layer-toggle" data-layer-lock="${escapeAttr(layer.id)}" aria-pressed="${locked ? "true" : "false"}" aria-label="${escapeAttr(lockLabel)}" title="${escapeAttr(lockLabel)}">${icon(locked ? "lock" : "unlock", 14)}</button>
    </div>`;
}

export function bindLayersPanel(input: {
  root: HTMLElement;
  onHide: (layerId: string, hidden: boolean) => void;
  onLock: (layerId: string, locked: boolean) => void;
  onRename?: (layerId: string, name: string) => void;
}): void {
  // Rayon renames a layer in place: a double-click on its row opens the name
  // for typing. Enter or a click away keeps it, Esc puts it back (audit 19).
  input.root.querySelectorAll<HTMLElement>(".layer-row[data-layer-id]").forEach((row) => {
    row.addEventListener("dblclick", (event) => {
      if (!input.onRename || (event.target instanceof Element && event.target.closest("button, input"))) return;
      const name = row.querySelector<HTMLElement>(".layer-name");
      const layerId = row.dataset.layerId;
      if (!name || !layerId) return;
      const field = document.createElement("input");
      field.className = "layer-name-edit";
      field.value = name.textContent ?? "";
      field.setAttribute("aria-label", "Layer name");
      field.dataset.layerRename = layerId;
      name.replaceWith(field);
      field.focus();
      field.select();
      let done = false;
      const finish = (keep: boolean): void => {
        if (done) return;
        done = true;
        const next = field.value.trim();
        field.replaceWith(name);
        if (keep && next && next !== name.textContent) input.onRename?.(layerId, next);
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
    });
  });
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
