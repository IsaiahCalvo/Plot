import type { Block } from "../document/device.ts";
import type { PickItem, PlotDocument } from "../document/model.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { searchHost } from "./block-search.ts";
import { currentItems, editDesk, say, send } from "./edit-command.ts";
import { armSymbol } from "./library-place.ts";
import { blockLabel } from "./stencil.ts";

/**
 * Two right-click verbs on a picked Block (KAL-749, from the Open CAD Studio study). Place another is
 * AutoCAD's ADDSELECTED: it arms the drop with the picked one's library Block, just as picking that Block in
 * the Template does. Change Block swaps the pick for another Block of its Category, the desk's copy of the
 * Properties panel's Block field: cameras and doors go through the Schedule's own swap (`setDevicesBlock`,
 * so a model's default Typical follows), the rest keep their tags and move to the new Block (`setDeviceBlock`).
 */

/** Cameras and doors swap by Schedule type, as the Properties panel does (selection-panel.ts TYPED_CATEGORIES). */
const TYPED_CATEGORIES = new Set(["cameras", "doors"]);

/** The one picked Device's Block id, or null when the pick is not one Device. */
export function pickedBlockId(document: PlotDocument, pick: readonly PickItem[], deviceId: string | null = null): string | null {
  const devices = pick.filter((p) => p.kind === "device");
  const id = deviceId ?? (devices.length === 1 && pick.length === 1 ? devices[0]!.id : null);
  return document.devices.find((device) => device.id === id)?.blockId ?? null;
}

export function placeAnother(blockId: string): void {
  if (!searchHost.pickBlock) {
    say("Open the Blocks panel to place a Block", "error");
    return;
  }
  armSymbol(null);
  searchHost.pickBlock(blockId);
}

/**
 * The Blocks a pick of Devices can change to: every Block of their one Category. None when the pick spans
 * Categories, or its Blocks have no Category (furniture), or it holds no Devices.
 */
export function blockChoices(document: PlotDocument, pick: readonly PickItem[]): { readonly blocks: readonly Block[]; readonly current: string | null; readonly deviceIds: readonly string[] } {
  const deviceIds = pick.filter((p) => p.kind === "device").map((p) => p.id);
  const picked = document.devices.filter((device) => deviceIds.includes(device.id));
  const blocks = new Set(picked.map((device) => device.blockId));
  const categories = new Set(picked.map((device) => document.stencil.blocks.find((block) => block.id === device.blockId)?.categoryId ?? ""));
  const category = categories.size === 1 ? [...categories][0]! : "";
  if (!category) return { blocks: [], current: null, deviceIds };
  return { blocks: document.stencil.blocks.filter((block) => block.categoryId === category), current: blocks.size === 1 ? [...blocks][0]! : null, deviceIds };
}

export function changeBlock(document: PlotDocument, deviceIds: readonly string[], block: Block): void {
  const count = deviceIds.length === 1 ? "1 Block" : `${deviceIds.length} Blocks`;
  const done = `Changed ${count} to ${blockLabel(document, block)}`;
  if (block.categoryId && TYPED_CATEGORIES.has(block.categoryId)) send({ type: "setDevicesBlock", deviceIds, value: block.name }, done, false);
  else send({ type: "setDeviceBlock", deviceIds, blockId: block.id }, done, false);
}

let open: HTMLElement | null = null;

function close(): void {
  open?.remove();
  open = null;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Change Block…: the Properties panel's Block list in a small dialog, for the picked Blocks of one Category. */
export function openChangeBlock(pick: readonly PickItem[] = currentItems()): void {
  const d = editDesk();
  if (!d) return;
  const choices = blockChoices(d.document, pick);
  if (choices.blocks.length < 2) {
    say("Pick Blocks of one Category to change them", "error");
    return;
  }
  close();
  const document_ = d.document;
  const keep = choices.deviceIds.length === 1 ? "The Block keeps its tag." : `The ${choices.deviceIds.length} Blocks keep their tags.`;
  const options = [
    ...(choices.current ? [] : [`<option value="" selected disabled>Mixed</option>`]),
    ...choices.blocks.map((block) => `<option value="${esc(block.id)}" ${block.id === choices.current ? "selected" : ""}>${esc(blockLabel(document_, block))}</option>`),
  ].join("");
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.dataset.changeBlock = "";
  dialog.innerHTML = `
    <div class="dialog qselect" role="dialog" aria-modal="true" aria-labelledby="change-block-title">
      <h2 id="change-block-title">Change Block</h2>
      <p>${keep}</p>
      <label>Change to<select data-cb-block aria-label="Change to">${options}</select></label>
      <div class="dialog-actions"><button type="button" class="secondary" data-cb-cancel>Cancel</button><button type="button" data-cb-ok>OK</button></div>
    </div>`;
  document.body.append(dialog);
  open = dialog;
  const select = dialog.querySelector<HTMLSelectElement>("[data-cb-block]")!;
  const apply = (): void => {
    const block = choices.blocks.find((item) => item.id === select.value);
    close();
    if (block && block.id !== choices.current) changeBlock(document_, choices.deviceIds, block);
  };
  dialog.querySelector("[data-cb-cancel]")?.addEventListener("click", close);
  dialog.querySelector("[data-cb-ok]")?.addEventListener("click", apply);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); event.stopPropagation(); apply(); }
  });
  select.focus();
}

function placeAnotherCommand(): void {
  const d = editDesk();
  const blockId = d ? pickedBlockId(d.document, currentItems()) : null;
  if (!blockId) {
    say("Pick one Block, then type ADDSELECTED to place another like it", "error");
    return;
  }
  placeAnother(blockId);
}

let installed = false;

export function installBlockSwap(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "place-another", label: "Place another like this", icon: "block", alias: "ADDSELECTED", words: "add selected place another same block again drop copy", run: placeAnotherCommand });
}
