import { categoryOfBlock, isIpBlock, unplacedDevices } from "../document/device.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Block, Category, Device, DeviceDeleteMode, PlotDocument } from "../document/model.ts";
import { allSheets, viewportBoxInches } from "../document/sheet.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { clientRectOf, placeInchesFromClient, stencilDropTarget } from "./drop-hit.ts";
import { figureSvg } from "./figures.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderStencilHtml(input: {
  document: PlotDocument;
  pendingBlockId: string | null;
  selectedDeviceId: string | null;
}): string {
  const cats = input.document.stencil.categories
    .map((category) => categoryHtml(input.document, category, input.pendingBlockId))
    .join("");
  const solo = input.document.stencil.blocks.filter((block) => !block.categoryId);
  const soloHtml =
    solo.length === 0
      ? ""
      : `<section class="stencil-cat">
          <h3>Solo Blocks</h3>
          <div class="stencil-blocks">${solo.map((block) => blockHtml(input.document, block, input.pendingBlockId)).join("")}</div>
        </section>`;
  const unplaced = unplacedDevices(input.document.devices);
  const unplacedItems =
    unplaced.length === 0
      ? `<li class="empty-note">None yet</li>`
      : unplaced
          .map((device) => {
            const current = device.id === input.selectedDeviceId ? "true" : "false";
            return `<li>
              <button type="button" class="unplaced-link" data-select-device="${escapeAttr(device.id)}" aria-current="${current}">${escapeAttr(device.name)}</button>
              <button type="button" class="secondary" data-delete-device="${escapeAttr(device.id)}">Delete</button>
            </li>`;
          })
          .join("");
  return `
    <aside class="stencil stencil-rail" data-stencil>
      <div class="stencil-head">
        <h2>Stencil</h2>
        <button type="button" class="secondary stencil-close" data-toggle-chrome="stencil">Close</button>
      </div>
      <p class="stencil-note">Drag a Block onto the Viewport. Plan label is only the Device name.</p>
      <div class="stencil-cats">${cats}${soloHtml}</div>
      <section class="unplaced" data-unplaced-well>
        <h3>Unplaced</h3>
        <p class="stencil-note">A switch or WAP can live here with no Viewport location.</p>
        <ul class="unplaced-list">${unplacedItems}</ul>
      </section>
    </aside>`;
}

function categoryHtml(document: PlotDocument, category: Category, pendingBlockId: string | null): string {
  const blocks = document.stencil.blocks.filter((block) => block.categoryId === category.id);
  const ip = category.ip ? `<span class="ip-chip">IP</span>` : `<span class="ip-chip is-off">Not IP</span>`;
  return `
    <section class="stencil-cat" data-category="${escapeAttr(category.id)}">
      <h3><span>${escapeAttr(category.name)}</span>${ip}</h3>
      <div class="stencil-blocks">${blocks.map((block) => blockHtml(document, block, pendingBlockId)).join("")}</div>
    </section>`;
}

function blockHtml(document: PlotDocument, block: Block, pendingBlockId: string | null): string {
  const pending = block.id === pendingBlockId ? "true" : "false";
  const ip = isIpBlock(document.stencil, block);
  const category = categoryOfBlock(document.stencil, block);
  const series = document.stencil.series.find((item) => item.id === block.seriesId);
  return `
    <div class="stencil-item">
      <button type="button" class="stencil-block" data-block-id="${escapeAttr(block.id)}" aria-pressed="${pending}" title="${escapeAttr(block.name)}${ip ? " · IP" : ""}">
        ${figureSvg(block.figure)}
        <span class="stencil-name">${escapeAttr(block.name)}</span>
        <span class="stencil-series">${escapeAttr(series?.name ?? "")}${category && series && category.seriesIds.length > 1 ? ` · ${escapeAttr(category.name)}` : ""}</span>
      </button>
      <button type="button" class="secondary stencil-unplaced" data-unplaced-block="${escapeAttr(block.id)}">Unplaced</button>
    </div>`;
}

export function renderDeleteDialogHtml(input: {
  name: string;
  mode: DeviceDeleteMode;
}): string {
  return `
    <div class="dialog-backdrop" data-delete-dialog>
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-device-title">
        <h2 id="delete-device-title">Delete ${escapeAttr(input.name)}?</h2>
        <p>Resequence the remaining tags, or leave a gap? Plot remembers this choice.</p>
        <div class="dialog-actions">
          <button type="button" data-delete-mode="resequence" aria-pressed="${input.mode === "resequence" ? "true" : "false"}">Resequence</button>
          <button type="button" class="${input.mode === "gap" ? "" : "secondary"}" data-delete-mode="gap" aria-pressed="${input.mode === "gap" ? "true" : "false"}">Leave a gap</button>
          <button type="button" class="secondary" data-delete-cancel>Cancel</button>
        </div>
      </div>
    </div>`;
}

export function renderDeviceLayerHtml(input: {
  document: PlotDocument;
  sheetId: string;
  selectedDeviceId: string | null;
  pxPerIn: number;
}): string {
  const sheet = allSheets(input.document).find((item) => item.id === input.sheetId);
  const selected = new Set([
    ...selectedDeviceIds(input.document.selection),
    ...(input.selectedDeviceId ? [input.selectedDeviceId] : []),
  ]);
  const marks = input.document.devices
    .filter((device): device is Device & { placement: Extract<Device["placement"], { kind: "placed" }> } => {
      return device.placement.kind === "placed" && device.placement.sheetId === input.sheetId;
    })
    .filter((device) => !sheet || !isLayerHidden(sheet.layerStates, device.layerId))
    .map((device) => {
      const block = input.document.stencil.blocks.find((item) => item.id === device.blockId);
      const width = Math.max(device.placement.widthIn * input.pxPerIn, 28);
      const height = Math.max(device.placement.heightIn * input.pxPerIn, 28);
      const left = device.placement.xIn * input.pxPerIn - width / 2;
      const top = device.placement.yIn * input.pxPerIn - height / 2;
      const chosen = selected.has(device.id);
      return `
        <button type="button" class="device-mark ${chosen ? "is-selected" : ""}" data-device-id="${escapeAttr(device.id)}" data-block-id="${escapeAttr(device.blockId)}" data-width-in="${device.placement.widthIn}" data-height-in="${device.placement.heightIn}" style="left:${left}px;top:${top}px;width:${width}px;height:${height}px">

          ${block ? figureSvg(block.figure) : ""}
          <span class="device-label">${escapeAttr(device.name)}</span>
        </button>`;
    })
    .join("");
  return `<div class="device-layer" data-device-layer>${marks}</div>`;
}

export function renderDeviceGhostHtml(block: Block, name = block.name): string {
  return `
    <div class="device-ghost" data-device-ghost>
      ${figureSvg(block.figure)}
      <span class="device-label">${escapeAttr(name)}</span>
    </div>`;
}

export function bindStencil(input: {
  root: HTMLElement;
  document: PlotDocument;
  pendingBlockId: string | null;
  getZoom: () => number;
  onPickBlock: (blockId: string | null) => void;
  onDropDevice: (blockId: string, xIn: number, yIn: number) => void;
  onDropRejected: (message: string) => void;
  onCreateUnplaced: (blockId: string) => void;
  onSelectDevice: (deviceId: string) => void;
  onDeleteDevice: (deviceId: string) => void;
}): void {
  const stencil = input.root.querySelector("[data-stencil]");
  if (!stencil) {
    return;
  }

  input.root.querySelectorAll<HTMLButtonElement>("[data-unplaced-block]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const blockId = button.dataset.unplacedBlock;
      if (blockId) {
        input.onCreateUnplaced(blockId);
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-select-device]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.selectDevice;
      if (id) {
        input.onSelectDevice(id);
      }
    });
  });
  input.root.querySelectorAll<HTMLButtonElement>("[data-delete-device]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.deleteDevice;
      if (id) {
        input.onDeleteDevice(id);
      }
    });
  });

  input.root.querySelectorAll<HTMLButtonElement>("[data-block-id]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      const blockId = button.dataset.blockId;
      if (!blockId || event.button !== 0) {
        return;
      }
      startBlockDrag({
        blockId,
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        pendingBlockId: input.pendingBlockId,
        document: input.document,
        getZoom: input.getZoom,
        onPickBlock: input.onPickBlock,
        onDropDevice: input.onDropDevice,
        onDropRejected: input.onDropRejected,
        onCreateUnplaced: input.onCreateUnplaced,
      });
      event.preventDefault();
    });
  });
}

function startBlockDrag(input: {
  blockId: string;
  pointerId: number;
  clientX: number;
  clientY: number;
  pendingBlockId: string | null;
  document: PlotDocument;
  getZoom: () => number;
  onPickBlock: (blockId: string | null) => void;
  onDropDevice: (blockId: string, xIn: number, yIn: number) => void;
  onDropRejected: (message: string) => void;
  onCreateUnplaced: (blockId: string) => void;
}): void {
  const block = input.document.stencil.blocks.find((item) => item.id === input.blockId);
  if (!block) {
    return;
  }
  const ghost = document.createElement("div");
  ghost.innerHTML = renderDeviceGhostHtml(block);
  const node = ghost.firstElementChild;
  if (!(node instanceof HTMLElement)) {
    return;
  }
  node.style.left = `${input.clientX}px`;
  node.style.top = `${input.clientY}px`;
  document.body.append(node);

  const move = (event: PointerEvent): void => {
    node.style.left = `${event.clientX}px`;
    node.style.top = `${event.clientY}px`;
    const target = dropTargetAt(event.clientX, event.clientY, input.clientX, input.clientY);
    document.querySelector("[data-viewport]")?.classList.toggle("is-drop", target === "viewport");
    document.querySelector("[data-unplaced-well]")?.classList.toggle("is-drop", target === "unplaced");
  };

  const finish = (event: PointerEvent): void => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    node.remove();
    document.querySelector("[data-viewport]")?.classList.remove("is-drop");
    document.querySelector("[data-unplaced-well]")?.classList.remove("is-drop");
    const viewport = document.querySelector<HTMLElement>("[data-viewport]");
    const target = dropTargetAt(event.clientX, event.clientY, input.clientX, input.clientY);
    if (target === "unplaced") {
      input.onCreateUnplaced(input.blockId);
      return;
    }
    if (target === "title-block") {
      input.onDropRejected("Drop the Device in the Viewport, not on the title block");
      return;
    }
    if (target === "notes") {
      input.onDropRejected("Drop the Device in the Viewport, not on Notes");
      return;
    }
    if (target !== "viewport" || !viewport) {
      if (target === "pick") {
        input.onPickBlock(input.pendingBlockId === input.blockId ? null : input.blockId);
        return;
      }
      input.onDropRejected("Drop the Device in the Viewport");
      return;
    }
    const sheet = sheetOnDesk(input.document);
    if (!sheet) {
      input.onDropRejected("Drop the Device in the Viewport");
      return;
    }
    const point = placeInchesFromClient({
      viewport: clientRectOf(viewport) ?? viewport.getBoundingClientRect(),
      zoom: input.getZoom(),
      clientX: event.clientX,
      clientY: event.clientY,
      box: viewportBoxInches(sheet),
    });
    input.onDropDevice(input.blockId, point.xIn, point.yIn);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
}

function dropTargetAt(clientX: number, clientY: number, startX: number, startY: number) {
  return stencilDropTarget({
    clientX,
    clientY,
    startX,
    startY,
    viewport: clientRectOf(document.querySelector("[data-viewport]")),
    titleBlock: clientRectOf(document.querySelector("[data-title-block]")),
    unplaced: clientRectOf(document.querySelector("[data-unplaced-well]")),
    notes: clientRectOf(document.querySelector("[data-notes-frame]")),
  });
}

function sheetOnDesk(document: PlotDocument) {
  const desk = globalThis.document.querySelector("[data-desk]");
  const id = desk instanceof HTMLElement ? desk.dataset.sheetId : undefined;
  return id ? allSheets(document).find((item) => item.id === id) : undefined;
}
