import { layerSetName, layerSetNamed, type LayerSet } from "../document/layer-sets.ts";
import { drawingNumber } from "../document/sheet.ts";
import { floatBeside } from "../shell/float.ts";
import { icon } from "../shell/icons.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { editDesk } from "./edit-command.ts";
import { runLayer } from "./layers-menu.ts";
import { startLayerWalk } from "./layer-walk-ui.ts";

/**
 * The Layers panel head's More menu: saved Layer sets (layer-sets.ts) and
 * Layer Walk. A set's name applies it to this Page; its More offers every
 * plan Page, update, rename and delete. One small menu, no new panel.
 */

type View = { readonly kind: "list" } | { readonly kind: "set"; readonly id: string } | { readonly kind: "name"; readonly id: string | null };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const item = (attrs: string, label: string, glyph: string): string =>
  `<button type="button" class="menu-item" role="menuitem" ${attrs}>${icon(glyph as Parameters<typeof icon>[0], 14)}<span>${esc(label)}</span></button>`;

function listHtml(sets: readonly LayerSet[]): string {
  const rows = sets.length === 0
    ? `<p class="menu-group">No saved Layer sets yet</p>`
    : sets.map((set) => `<div class="layer-set-row">${item(`data-set-apply="${esc(set.id)}" ${tipAttrs("Apply to this Page")}`, set.name, "layers")}<button type="button" class="p-btn is-icon is-small" data-set-more="${esc(set.id)}" aria-label="More for ${esc(set.name)}" ${tipAttrs("More")}>${icon("more", 14)}</button></div>`).join("");
  return `<p class="popover-head">Layer sets</p>${rows}<div class="menu-rule" role="separator"></div>
    ${item("data-set-new", "Save these as a set…", "bookmarkPlus")}
    ${item("data-walk-start", "Layer Walk", "eye")}`;
}

function setHtml(set: LayerSet): string {
  return `<p class="popover-head">${esc(set.name)}</p>
    ${item(`data-set-apply="${esc(set.id)}"`, "Apply to this Page", "layers")}
    ${item(`data-set-apply-all="${esc(set.id)}"`, "Apply to every plan Page", "sheet")}
    ${item(`data-set-update="${esc(set.id)}"`, "Update from this Page", "save")}
    ${item(`data-set-rename="${esc(set.id)}"`, "Rename", "text")}
    ${item(`data-set-delete="${esc(set.id)}"`, "Delete", "trash")}
    <div class="menu-rule" role="separator"></div>
    ${item("data-set-back", "Back", "chevLeft")}`;
}

function nameHtml(set: LayerSet | undefined): string {
  const head = set ? `Rename ${set.name}` : "Save these as a set";
  return `<p class="popover-head">${esc(head)}</p>
    <form class="layer-set-form" data-set-form>
      <input class="p-input" data-kind="name" data-set-name maxlength="60" autocomplete="off" spellcheck="false" aria-label="Layer set name" placeholder="Cameras only" value="${esc(set?.name ?? "")}" />
      <button type="submit" class="p-btn is-primary">${set ? "Rename" : "Save"}</button>
    </form>
    <p class="field-error layer-set-why" id="layer-set-why" role="alert" hidden></p>`;
}

let close: (() => void) | null = null;

export function closeLayerSetsMenu(): void {
  close?.();
}

export function openLayerSetsMenu(anchor: HTMLElement): void {
  closeLayerSetsMenu();
  document.querySelector("[data-layer-menu]")?.remove();
  const menu = document.createElement("div");
  menu.className = "popover layer-menu layer-sets-menu";
  menu.dataset.layerSetsMenu = "";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Layer sets");
  document.body.append(menu);
  anchor.setAttribute("aria-expanded", "true");
  const sets = (): readonly LayerSet[] => editDesk()?.document.layerSets ?? [];
  let unfloat: (() => void) | null = null;
  const paint = (view: View): void => {
    const set = view.kind === "list" ? undefined : sets().find((item) => item.id === view.id);
    menu.innerHTML = view.kind === "set" && set ? setHtml(set) : view.kind === "name" ? nameHtml(set) : listHtml(sets());
    unfloat?.();
    unfloat = floatBeside(menu, anchor, { placement: "bottom-end", fitHeight: true });
    menu.querySelector<HTMLElement>("[data-set-name], .menu-item")?.focus();
    if (view.kind === "name") menu.querySelector<HTMLInputElement>("[data-set-name]")?.select();
    menu.dataset.view = view.kind === "list" ? "list" : `${view.kind}:${view.id ?? ""}`;
  };
  const viewNow = (): View => {
    const [kind, id] = (menu.dataset.view ?? "list").split(/:(.*)/s);
    return kind === "set" ? { kind: "set", id: id ?? "" } : kind === "name" ? { kind: "name", id: id || null } : { kind: "list" };
  };
  const away = (event: Event): void => {
    if (event.target instanceof Node && (menu.contains(event.target) || anchor.contains(event.target))) return;
    done();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    const view = viewNow();
    if (view.kind !== "list") {
      paint({ kind: "list" });
      return;
    }
    done();
    anchor.focus({ preventScroll: true });
  };
  const done = (): void => {
    unfloat?.();
    menu.remove();
    anchor.setAttribute("aria-expanded", "false");
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", onKey, true);
    close = null;
  };
  close = done;
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", onKey, true);
  menu.addEventListener("click", (event) => onPick(event, menu, paint, done, sets));
  menu.addEventListener("submit", (event) => onSubmit(event, menu, viewNow, done, sets));
  menu.addEventListener("input", () => {
    const why = menu.querySelector<HTMLElement>(".layer-set-why");
    if (why) why.hidden = true;
    menu.querySelector("[data-set-name]")?.removeAttribute("aria-invalid");
  });
  paint({ kind: "list" });
}

function onPick(event: Event, menu: HTMLElement, paint: (view: View) => void, done: () => void, sets: () => readonly LayerSet[]): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
  const desk = editDesk();
  if (!target || !desk || target.type === "submit") return;
  const d = target.dataset;
  const nameOf = (id: string | undefined): string => sets().find((set) => set.id === id)?.name ?? "The Layer set";
  if (d.setMore) return paint({ kind: "set", id: d.setMore });
  if (d.setBack !== undefined) return paint({ kind: "list" });
  if (d.setNew !== undefined) return paint({ kind: "name", id: null });
  if (d.setRename) return paint({ kind: "name", id: d.setRename });
  done();
  if (d.walkStart !== undefined) return startLayerWalk();
  if (d.setApply) runLayer({ type: "applyLayerSet", setId: d.setApply, sheetId: desk.sheet.id }, `${nameOf(d.setApply)} applied to ${drawingNumber(desk.sheet.id)}`);
  else if (d.setApplyAll) runLayer({ type: "applyLayerSet", setId: d.setApplyAll, sheetId: null }, `${nameOf(d.setApplyAll)} applied to every plan Page`);
  else if (d.setUpdate) runLayer({ type: "saveLayerSet", sheetId: desk.sheet.id, name: nameOf(d.setUpdate) }, `${nameOf(d.setUpdate)} now matches ${drawingNumber(desk.sheet.id)}`);
  else if (d.setDelete) runLayer({ type: "deleteLayerSet", setId: d.setDelete }, `Deleted the Layer set ${nameOf(d.setDelete)}. Undo brings it back.`);
  focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
}

function onSubmit(event: Event, menu: HTMLElement, viewNow: () => View, done: () => void, sets: () => readonly LayerSet[]): void {
  event.preventDefault();
  const desk = editDesk();
  const field = menu.querySelector<HTMLInputElement>("[data-set-name]");
  const view = viewNow();
  if (!desk || !field || view.kind !== "name") return;
  const all = sets();
  const same = view.id === null ? layerSetNamed(all, field.value) : undefined;
  let name: string;
  try {
    name = layerSetName(field.value, all, view.id ?? same?.id ?? null);
  } catch (error) {
    const why = menu.querySelector<HTMLElement>(".layer-set-why");
    if (why) {
      why.textContent = error instanceof Error ? error.message : "Pick another name";
      why.hidden = false;
    }
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", "layer-set-why");
    field.focus();
    return;
  }
  done();
  if (view.id !== null) runLayer({ type: "renameLayerSet", setId: view.id, name }, `Renamed the Layer set to ${name}`);
  else runLayer({ type: "saveLayerSet", sheetId: desk.sheet.id, name }, same ? `${same.name} now matches ${drawingNumber(desk.sheet.id)}` : `Saved the Layer set ${name}`);
}
