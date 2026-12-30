import { isBuiltinLayer } from "../document/layers.ts";
import { layerContentCount } from "../document/layer-actions.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { currentItems, editDesk, say } from "./edit-command.ts";
import { runLayer } from "./layers-menu.ts";

/**
 * AutoCAD's LAYMRG: pick one of your Layers and the Layer it goes into.
 * Everything on it, on every Page, moves over and the Layer is deleted, in
 * one undo step. Plot's own Layers can take things in but never go. Built
 * from the Delete Layer question (layers-menu.ts).
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function things(count: number): string {
  return count === 1 ? "1 thing" : `${count} things`;
}

/** The Layer of the first picked thing, if it is one of his. */
function pickedLayer(): string | null {
  const desk = editDesk();
  if (!desk) return null;
  for (const item of currentItems()) {
    const id = item.kind === "device"
      ? desk.document.devices.find((device) => device.id === item.id)?.layerId
      : item.kind === "shape" ? desk.sheet.shapes.find((shape) => shape.id === item.id)?.layerId : undefined;
    if (id && !isBuiltinLayer(id)) return id;
  }
  return null;
}

export function openMergeLayer(sourceId?: string): void {
  const desk = editDesk();
  if (!desk) return;
  const layers = desk.document.layers;
  const own = layers.filter((layer) => !isBuiltinLayer(layer.id));
  if (own.length === 0) {
    say("You have no Layers of your own to merge. Add one in the Layers panel first.", "error");
    return;
  }
  const first = own.find((layer) => layer.id === sourceId) ?? own.find((layer) => layer.id === pickedLayer()) ?? own[0]!;
  document.querySelector("[data-layer-merge]")?.remove();
  const host = document.createElement("div");
  host.className = "dialog-backdrop";
  host.dataset.layerMerge = "";
  const fromOptions = own.map((layer) => `<option value="${esc(layer.id)}" ${layer.id === first.id ? "selected" : ""}>${esc(layer.name)}</option>`).join("");
  const caret = `<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`;
  host.innerHTML = `
    <form class="dialog layer-merge" role="dialog" aria-modal="true" aria-labelledby="layer-merge-title">
      <div class="dialog-head"><h2 id="layer-merge-title">Merge Layers</h2></div>
      <p class="dialog-sub" data-layer-merge-sub></p>
      <label class="p-row"><span class="p-label">Merge</span><span class="pp-select"><select data-layer-merge-from aria-label="Layer to merge">${fromOptions}</select>${caret}</span></label>
      <label class="p-row"><span class="p-label">Into</span><span class="pp-select"><select data-layer-merge-into aria-label="Layer to merge into"></select>${caret}</span></label>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-layer-merge-cancel>Cancel</button>
        <button type="submit" data-layer-merge-go>Merge</button>
      </div>
    </form>`;
  document.body.append(host);
  const form = host.querySelector<HTMLFormElement>("form")!;
  const from = host.querySelector<HTMLSelectElement>("[data-layer-merge-from]")!;
  const into = host.querySelector<HTMLSelectElement>("[data-layer-merge-into]")!;
  const sub = host.querySelector<HTMLElement>("[data-layer-merge-sub]")!;
  const nameOf = (id: string): string => layers.find((layer) => layer.id === id)?.name ?? "";
  const fill = (): void => {
    const keep = into.value;
    const others = layers.filter((layer) => layer.id !== from.value);
    const pick = others.some((layer) => layer.id === keep) ? keep : others[0]?.id ?? "";
    into.innerHTML = others.map((layer) => `<option value="${esc(layer.id)}" ${layer.id === pick ? "selected" : ""}>${esc(layer.name)}</option>`).join("");
    const count = layerContentCount(desk.document, from.value);
    const holds = count === 0 ? "It is empty." : `Its ${things(count)} ${count === 1 ? "moves" : "move"}, on every Page.`;
    sub.textContent = `${nameOf(from.value)} goes into the Layer you pick. ${holds} Then ${nameOf(from.value)} is deleted.`;
  };
  fill();
  from.addEventListener("change", fill);
  const close = (): void => host.remove();
  host.querySelector("[data-layer-merge-cancel]")?.addEventListener("click", close);
  let downOnBackdrop = false;
  host.addEventListener("pointerdown", (event) => { downOnBackdrop = event.target === host; });
  host.addEventListener("click", (event) => { if (event.target === host && downOnBackdrop) close(); });
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const layerId = from.value;
    const target = into.value;
    if (!layerId || !target) return;
    const count = layerContentCount(desk.document, layerId);
    close();
    runLayer({ type: "mergeLayer", layerId, into: target }, `Merged ${nameOf(layerId)} into ${nameOf(target)}${count > 0 ? ` · ${things(count)} moved` : ""}`);
  });
  from.focus();
}

registerCommand({
  id: "layer-merge",
  label: "Merge Layers…",
  icon: "layersPair",
  alias: "LAYMRG",
  words: "merge layers combine join layer into laymrg",
  run: () => window.setTimeout(() => openMergeLayer(), 30),
  enabled: () => editDesk() !== null,
});
