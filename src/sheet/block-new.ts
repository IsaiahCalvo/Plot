import { FIGURE_IDS, type FigureId } from "../document/device.ts";
import { blockWord } from "../document/block-words.ts";
import type { Block, PlotDocument } from "../document/model.ts";
import { compareTypicals, typicalCode, TYPICAL_KIND_INFO } from "../document/typicals.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { saveState } from "../shell/contracts.ts";
import { icon } from "../shell/icons.ts";
import { blockArtSvg } from "./block-art.ts";

/**
 * New Block: a device kind the Stencil has no Block for (a vape sensor, a
 * maker EDC never sold). Visio makes a new master from the stencil's own
 * window (My Shapes, New Master: a name and a picture); Revit's New Family
 * asks the same before the type gets its data. Here it is one small window
 * from the foot of the Blocks list: a name, a plan symbol Plot already draws,
 * the tag prefix that numbers its Devices (PA gives PA-1-01), a group, and
 * the Typical its Devices take. One addBlock action, so one undo step.
 */

/** Plain names for the plan symbols, as the picker lists them. */
const SYMBOL_NAMES: Readonly<Record<FigureId, string>> = {
  camera: "Camera",
  cardReader: "Card reader",
  door: "Door",
  contact: "Door contact",
  motion: "Motion sensor",
  button: "Push button",
  acp: "Access control panel",
  intercom: "Intercom",
  switch: "Network switch",
  wap: "Wireless access point",
  chair: "Chair",
  table: "Table",
  sofa: "Sofa",
  speaker: "Speaker",
  equipment: "Equipment box",
  lockdown: "Lockdown button",
  strobe: "Strobe",
  buttonBox: "Button box",
  lensPanel: "Head-end cabinet",
  sign: "Sign",
  clock: "Clock",
  clockIp: "IP clock",
  clockWired: "Wired clock",
  clockTwo: "Two-sided clock",
  clockGuard: "Clock with guard",
  clockDigital: "Digital clock",
  clockMaster: "Master clock",
  repeater: "Repeater",
  keypad: "Keypad",
  rex: "Request to exit",
  hub: "Hub",
  gateway: "Gateway",
  airSensor: "Air sensor",
  dataOutlet: "Data outlet",
  alarmPanel: "Alarm panel or expander",
  siren: "Siren strobe",
  alarmContact: "Alarm door contact",
  alarmMotion: "Alarm motion sensor",
  alarmGlass: "Glass break detector",
  deskStation: "Intercom desk station (iPad)",
  viewingStation: "Video viewing station and monitor",
  handhole: "Ground hand-hole",
  cameraPole: "Camera pole",
  illuminator: "IR illuminator",
  lock: "Electronic lock (strike, maglock, mortise)",
};

const FURNITURE = new Set<FigureId>(["chair", "table", "sofa"]);

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The picture beside the symbol list: what a drop puts on the plan, in the job's own symbol set. */
function previewSvg(document: PlotDocument, figure: FigureId, editing?: Block): string {
  return blockArtSvg(document, { id: "", name: "", seriesId: "", ...editing, figure } as Block);
}

/** The button at the foot of the Blocks list. */
export function newBlockButtonHtml(edit: boolean): string {
  return `<div class="stencil-new"><button type="button" class="p-btn is-ghost" data-block-new ${edit ? "" : "disabled"} title="Add a Block for a device the Template does not have">${icon("plus", 14)}New Block</button></div>`;
}

export function newBlockDialogHtml(document: PlotDocument, editing?: Block): string {
  const figure = editing?.figure ?? "equipment";
  const symbols = FIGURE_IDS.filter((id) => !FURNITURE.has(id) || id === editing?.figure)
    .map((id) => `<option value="${id}" ${id === figure ? "selected" : ""}>${esc(SYMBOL_NAMES[id])}</option>`)
    .join("");
  if (editing) {
    const group = document.stencil.categories.find((category) => category.id === editing.categoryId)?.name ?? "";
    const groupsList = document.stencil.categories.filter((category) => category.id !== "furniture").map((category) => `<option value="${esc(category.name)}"></option>`).join("");
    // Edit Block (real-user audit, Nov 17: a Block made with a typo could not be renamed or deleted).
    // Its Devices keep their tags and spots; the tag prefix and Typical stay as they are.
    return `
    <div class="dialog-backdrop" data-block-new-dialog data-block-edit="${esc(editing.id)}">
      <form class="dialog block-new-dialog" role="dialog" aria-modal="true" aria-labelledby="block-new-title" novalidate>
        <div class="dialog-head">
          <h2 id="block-new-title">Edit Block</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-block-new-cancel aria-label="Close">${icon("x", 16)}</button>
        </div>
        <p class="dialog-sub">Its Blocks on the plan keep their tags and spots.</p>
        <label>Name<input type="text" data-kind="name" name="name" maxlength="40" value="${esc(editing.name)}" autocomplete="off" spellcheck="false" /></label>
        <div class="block-new-symbol">
          ${editing.customArt ? "<span>Its own picture</span>" : `<label>Plan symbol<select name="figure">${symbols}</select></label>`}
          <span class="block-new-figure" data-block-new-figure aria-hidden="true">${previewSvg(document, figure, editing)}</span>
        </div>
        <label>Category<input type="text" data-kind="name" name="category" list="block-new-groups" value="${esc(group)}" data-was="${esc(group)}" placeholder="None" autocomplete="off" spellcheck="false" /></label>
        <datalist id="block-new-groups">${groupsList}</datalist>
        <p class="pp-error" data-block-new-error role="alert" hidden></p>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-block-new-cancel>Cancel</button>
          <button type="submit" data-block-new-add>Save</button>
        </div>
      </form>
    </div>`;
  }
  const groups = document.stencil.categories.filter((category) => category.id !== "furniture").map((category) => `<option value="${esc(category.name)}"></option>`).join("");
  const typicals = [...document.typicals]
    .sort(compareTypicals)
    .map((typical) => `<option value="${esc(typical.id)}">${esc(`${typicalCode(typical)} ${typical.subtitle || TYPICAL_KIND_INFO[typical.kind].label}`)}</option>`)
    .join("");
  return `
    <div class="dialog-backdrop" data-block-new-dialog>
      <form class="dialog block-new-dialog" role="dialog" aria-modal="true" aria-labelledby="block-new-title" novalidate>
        <div class="dialog-head">
          <h2 id="block-new-title">New Block</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-block-new-cancel aria-label="Close">${icon("x", 16)}</button>
        </div>
        <p class="dialog-sub">For a device the Template has no Block for. Its Blocks number from the tag prefix, like PA-1-01.</p>
        <label>Name<input type="text" data-kind="name" name="name" maxlength="40" placeholder="Pool alarm" autocomplete="off" spellcheck="false" /></label>
        <div class="block-new-symbol">
          <label>Plan symbol<select name="figure">${symbols}</select></label>
          <span class="block-new-figure" data-block-new-figure aria-hidden="true">${previewSvg(document, "equipment")}</span>
        </div>
        <label>Tag prefix<input type="text" data-kind="prefix" name="prefix" maxlength="6" placeholder="PA" autocomplete="off" spellcheck="false" /></label>
        <label>Category<input type="text" data-kind="name" name="category" list="block-new-groups" placeholder="None" autocomplete="off" spellcheck="false" /></label>
        <datalist id="block-new-groups">${groups}</datalist>
        <label>Typical<select name="typical"><option value="">None yet</option>${typicals}</select></label>
        <p class="pp-error" data-block-new-error role="alert" hidden></p>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-block-new-cancel>Cancel</button>
          <button type="submit" data-block-new-add>Add Block</button>
        </div>
      </form>
    </div>`;
}

/** A prefix from the name when he leaves it blank: its initials ("Vape sensor" gives VS), else its first letters. */
export function prefixFromName(name: string): string {
  const words = name.trim().toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  if (words.length === 0) return "";
  const initials = words.map((word) => word[0]).join("");
  const prefix = words.length > 1 ? initials : words[0]!;
  return /^[A-Z]/.test(prefix) ? prefix.slice(0, 6) : "";
}

let current: PlotDocument | null = null;

/** The Stencil renders with the document it shows; the window reads it from here. */
export function rememberNewBlockDocument(document: PlotDocument): void {
  current = document;
}

function close(): void {
  document.querySelector("[data-block-new-dialog]")?.remove();
  document.querySelector<HTMLElement>("[data-block-new]")?.focus({ preventScroll: true });
}

function open(): void {
  if (!current || document.querySelector("[data-block-new-dialog]")) return;
  document.body.insertAdjacentHTML("beforeend", newBlockDialogHtml(current));
  document.querySelector<HTMLInputElement>('[data-block-new-dialog] input[name="name"]')?.focus();
}

/** Open Edit Block for this Block (the tile's right-click menu). */
export function openEditBlock(blockId: string): void {
  const block = current?.stencil.blocks.find((item) => item.id === blockId);
  if (!current || !block || document.querySelector("[data-block-new-dialog]")) return;
  document.body.insertAdjacentHTML("beforeend", newBlockDialogHtml(current, block));
  const field = document.querySelector<HTMLInputElement>('[data-block-new-dialog] input[name="name"]');
  field?.focus();
  field?.select();
}

/** Delete Block (the tile's right-click menu): only a Block no Device uses goes; the refusal says which do. */
export function deleteBlockNow(blockId: string): void {
  const block = current?.stencil.blocks.find((item) => item.id === blockId);
  const sender = panelAction.peek();
  if (!block || !sender || saveState.get() === "readonly") return;
  const series = current?.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "";
  sender({ type: "deleteBlock", blockId }, `Block ${blockWord(block, series)} deleted`);
}

function submitEdit(form: HTMLFormElement, blockId: string): void {
  const value = (name: string): string => (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null)?.value.trim() ?? "";
  const block = current?.stencil.blocks.find((item) => item.id === blockId);
  const error = form.querySelector<HTMLElement>("[data-block-new-error]");
  const refuse = (why: string): void => {
    if (!error) return;
    error.textContent = why.endsWith(".") ? why : `${why}.`;
    error.hidden = false;
  };
  const sender = panelAction.peek();
  if (!block || !sender || saveState.get() === "readonly") return refuse("This job is open read-only");
  const name = value("name");
  const figure = value("figure");
  const category = value("category");
  const was = (form.elements.namedItem("category") as HTMLInputElement | null)?.dataset.was ?? "";
  const action = {
    type: "editBlock" as const,
    blockId,
    ...(name !== block.name ? { name } : {}),
    ...(figure && figure !== block.figure ? { figure } : {}),
    ...(category && category !== was ? { category } : {}),
  };
  if (Object.keys(action).length === 2) return close();
  const refused = sender(action, `Block ${name || block.name} saved`, true);
  if (typeof refused === "string") return refuse(refused);
  close();
}

function submit(form: HTMLFormElement): void {
  const editing = form.closest<HTMLElement>("[data-block-edit]")?.dataset.blockEdit;
  if (editing) return submitEdit(form, editing);
  const value = (name: string): string => (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null)?.value.trim() ?? "";
  const name = value("name");
  const prefix = value("prefix") || prefixFromName(name);
  const category = value("category");
  const typicalId = value("typical");
  const sender = panelAction.peek();
  const error = form.querySelector<HTMLElement>("[data-block-new-error]");
  const refuse = (why: string): void => {
    if (!error) return;
    error.textContent = why.endsWith(".") ? why : `${why}.`;
    error.hidden = false;
  };
  if (!sender || saveState.get() === "readonly") return refuse("This job is open read-only");
  const action = { type: "addBlock" as const, name, figure: value("figure"), ...(prefix ? { prefix } : {}), ...(category ? { category } : {}), ...(typicalId ? { typicalId } : {}) };
  const refused = sender(action, `Block ${name} added. Drag it onto the plan`, true);
  if (typeof refused === "string") return refuse(refused);
  close();
  // The new tile, in view and under the keyboard, so he can drag it or press Enter to place it.
  requestAnimationFrame(() => showTile(name));
}

/** The named tile in view and focused, out of whatever hid it: a search that misses it, a folded group, a group's More. */
export function showTile(name: string): void {
  const tile = document.querySelector<HTMLElement>(`[data-stencil] .tile[data-block-name="${CSS.escape(name)}"]`);
  if (!tile) return;
  const hidden = (): boolean => tile.getClientRects().length === 0 || tile.closest(".cat.is-folded") !== null;
  const search = document.querySelector<HTMLInputElement>("[data-stencil] [data-stencil-search]");
  if (hidden() && search?.value) {
    search.value = "";
    search.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (hidden()) tile.closest(".cat.is-folded")?.querySelector<HTMLElement>("[data-cat-fold]")?.click();
  if (hidden()) tile.closest(".cat")?.querySelector<HTMLElement>('[data-cat-more][aria-expanded="false"]')?.click();
  tile.scrollIntoView({ block: "nearest" });
  tile.focus({ preventScroll: true });
}

let bound = false;

/** Bound once on the document, so a repaint of the Stencil never loses it. */
export function bindNewBlock(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-block-new]:not([disabled])")) return open();
    if (target.closest("[data-block-new-cancel]") || target.matches("[data-block-new-dialog]")) close();
  });
  document.addEventListener("submit", (event) => {
    const form = event.target instanceof HTMLFormElement && event.target.closest("[data-block-new-dialog]") ? event.target : null;
    if (!form) return;
    event.preventDefault();
    submit(form);
  });
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLElement ? event.target : null;
    const dialog = field?.closest("[data-block-new-dialog]");
    if (!dialog || !field) return;
    dialog.querySelector<HTMLElement>("[data-block-new-error]")?.setAttribute("hidden", "");
    if (field instanceof HTMLSelectElement && field.name === "figure") {
      const shown = dialog.querySelector<HTMLElement>("[data-block-new-figure]");
      const editing = dialog instanceof HTMLElement ? current?.stencil.blocks.find((block) => block.id === dialog.dataset.blockEdit) : undefined;
      if (shown && current) shown.innerHTML = previewSvg(current, field.value as FigureId, editing);
    }
    if (field instanceof HTMLInputElement && field.name === "name") {
      const prefix = dialog.querySelector<HTMLInputElement>('input[name="prefix"]');
      if (prefix) prefix.placeholder = prefixFromName(field.value) || "PA";
    }
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !document.querySelector("[data-block-new-dialog]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    },
    true,
  );
}
