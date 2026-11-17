import type { PlotAction } from "../document/model.ts";
import { findSheet, type Sheet } from "../document/sheet.ts";
import { filterPlanLayers, nextLayersOff, planLayersOff, type PlanLayer } from "../document/plan-layers.ts";
import { planLayersOf } from "../sheet/plan-layers-pdfjs.ts";
import { currentDocument, repaintApp, showStatus } from "./contracts.ts";
import { floatBeside } from "./float.ts";
import { icon } from "./icons.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * Plan layers on the Page panel (plan-layers.ts): one row under the floor
 * plan's look, shown only when the plan has layers. It opens a list like the
 * Layers panel's: an eye per layer, the name fading when it is off, a search
 * box once the list is long, and All on and All off. Each change is one undo
 * step. The list floats beside the panel and stays open while he works it.
 */

/** More layers than this and the list gets a search box. */
const SEARCH_FROM = 8;

function esc(value: string): string {
  return ppKit.esc(value);
}

function sheetNow(): Sheet | null {
  const id = (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
  const open = currentDocument.peek()?.();
  return open ? (findSheet(open, id) ?? null) : null;
}

/** The plan's layers on this Page: null while they are read, an empty list for a plan with none. */
function layersOfSheet(sheet: Sheet | null): PlanLayer[] | null {
  const underlay = sheet?.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf") return [];
  return planLayersOf(underlay, () => repaintApp.peek()?.());
}

/** "All on", "2 off": what the row's button says. */
export function planLayersSummary(layers: readonly PlanLayer[], off: readonly string[]): string {
  const offNow = layers.filter((layer) => !layer.on || off.includes(layer.name)).length;
  return offNow === 0 ? "All on" : offNow === layers.length ? "All off" : `${offNow} off`;
}

/** The Plan layers row, or "" when the plan has no layers (or they are still being read). */
export function planLayersRowHtml(sheet: Sheet): string {
  const layers = layersOfSheet(sheet);
  if (openMenu) queueMicrotask(() => openMenu?.repaint());
  if (!layers || layers.length === 0) return "";
  const words = planLayersSummary(layers, planLayersOff(sheet.viewport.underlay));
  const button = `<button type="button" class="pp-btn pp-btn-inline plan-layers-btn" data-plan-layers-open aria-haspopup="dialog" aria-expanded="${openMenu ? "true" : "false"}" title="Switch the plan's own CAD layers on and off, like furniture or dimensions">${icon("layers", 14)}<span>${esc(words)}</span></button>`;
  installPlanLayersListeners();
  return ppKit.row("Plan layers", button);
}

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

/** One layer's row: its eye and its name. A layer the file itself starts off can't be switched on here. */
function rowHtml(layer: PlanLayer, off: ReadonlySet<string>, canEdit: boolean): string {
  const shown = layer.on && !off.has(layer.name);
  const fixed = !layer.on;
  const label = fixed ? `${layer.name} is off in the plan's own file` : shown ? `Hide ${layer.name}` : `Show ${layer.name}`;
  const lock = fixed || !canEdit ? "disabled" : "";
  return `<button type="button" class="menu-item plan-layer-row${shown ? "" : " is-off"}" role="menuitemcheckbox" aria-checked="${shown}" data-plan-layer="${esc(layer.name)}" title="${esc(label)}" ${lock}>${icon(shown ? "eye" : "eyeoff", 14)}<span>${esc(layer.name)}</span></button>`;
}

function listHtml(layers: readonly PlanLayer[], off: readonly string[], query: string, canEdit: boolean): string {
  const shown = filterPlanLayers(layers, query);
  const offSet = new Set(off);
  if (shown.length === 0) return `<p class="menu-group">No layer matches "${esc(query.trim())}"</p>`;
  return shown.map((layer) => rowHtml(layer, offSet, canEdit)).join("");
}

function menuHtml(layers: readonly PlanLayer[], off: readonly string[], query: string, canEdit: boolean): string {
  const search = layers.length > SEARCH_FROM
    ? `<div class="plan-layers-find"><input class="p-input" type="search" data-kind="name" data-plan-layers-find autocomplete="off" spellcheck="false" placeholder="Find a layer" aria-label="Find a layer" value="${esc(query)}" /></div>`
    : "";
  const lock = canEdit ? "" : "disabled";
  const scope = query.trim() ? "every layer in the list" : "every layer";
  return `<p class="popover-head">Plan layers</p>${search}
    <div class="plan-layers-list" role="group" aria-label="Plan layers" data-plan-layers-list>${listHtml(layers, off, query, canEdit)}</div>
    <div class="menu-rule" role="separator"></div>
    <div class="plan-layers-all">
      <button type="button" class="p-btn is-ghost" data-plan-layers-all="on" title="Show ${scope}" ${lock}>All on</button>
      <button type="button" class="p-btn is-ghost" data-plan-layers-all="off" title="Hide ${scope}" ${lock}>All off</button>
    </div>`;
}

type OpenMenu = { readonly el: HTMLElement; repaint(): void; close(): void };
let openMenu: OpenMenu | null = null;

export function closePlanLayers(): void {
  openMenu?.close();
}

/** Where the list floats: left of the row's button, beside the panel, or near the top right with no row to hang on. */
function anchorPoint(): { x: number; y: number } {
  const button = document.querySelector<HTMLElement>("[data-plan-layers-open]");
  const box = button?.closest(".pp-row")?.getBoundingClientRect() ?? button?.getBoundingClientRect();
  if (box && box.width > 0) return { x: box.left - 8, y: box.top };
  const rail = document.querySelector<HTMLElement>(".region-right, [data-context-rail]")?.getBoundingClientRect();
  return { x: (rail && rail.width > 0 ? rail.left : window.innerWidth - 300) - 8, y: 96 };
}

/** Opens the Plan layers list for the Page on the desk, or says why it can't. */
export function openPlanLayers(): void {
  const sheet = sheetNow();
  const underlay = sheet?.viewport.underlay;
  const say = (words: string): void => showStatus.peek()?.(words, "error");
  if (!sheet || !underlay || underlay.source.kind !== "pdf") return say("Place a PDF, DXF or DWG floor plan first. A picture plan has no layers.");
  const layers = layersOfSheet(sheet);
  if (layers === null) return say("Plot is still reading the plan's layers. Try again in a moment.");
  if (layers.length === 0) return say("This floor plan has no layers to switch off.");
  if (openMenu) {
    openMenu.el.querySelector<HTMLElement>("[data-plan-layers-find], .plan-layer-row:not(:disabled)")?.focus();
    return;
  }
  const menu = document.createElement("div");
  menu.className = "popover plan-layers-menu";
  menu.dataset.planLayersMenu = "";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-label", "Plan layers");
  document.body.append(menu);
  let query = "";
  const state = (): { sheet: Sheet; layers: PlanLayer[]; off: readonly string[] } | null => {
    const now = sheetNow();
    const list = layersOfSheet(now);
    return now && list && list.length > 0 ? { sheet: now, layers: list, off: planLayersOff(now.viewport.underlay) } : null;
  };
  const paintList = (): void => {
    const s = state();
    if (!s) return done();
    const list = menu.querySelector<HTMLElement>("[data-plan-layers-list]");
    if (list) list.innerHTML = listHtml(s.layers, s.off, query, ppKit.canEdit());
    menu.querySelectorAll<HTMLButtonElement>("[data-plan-layers-all]").forEach((b) => {
      b.title = `${b.dataset.planLayersAll === "on" ? "Show" : "Hide"} ${query.trim() ? "every layer in the list" : "every layer"}`;
    });
  };
  const s0 = state()!;
  menu.innerHTML = menuHtml(s0.layers, s0.off, query, ppKit.canEdit());
  const unfloat = floatBeside(menu, anchorPoint(), { placement: "left-start", fitHeight: true });
  const setExpanded = (on: boolean): void => document.querySelector("[data-plan-layers-open]")?.setAttribute("aria-expanded", String(on));
  setExpanded(true);
  const away = (event: Event): void => {
    if (event.target instanceof Node && (menu.contains(event.target) || (event.target as Element).closest?.("[data-plan-layers-open]"))) return;
    done();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    done();
    document.querySelector<HTMLElement>("[data-plan-layers-open]")?.focus({ preventScroll: true });
  };
  const done = (): void => {
    unfloat();
    menu.remove();
    window.removeEventListener("pointerdown", away, true);
    window.removeEventListener("keydown", onKey, true);
    openMenu = null;
    setExpanded(false);
  };
  openMenu = { el: menu, repaint: paintList, close: done };
  window.addEventListener("pointerdown", away, true);
  window.addEventListener("keydown", onKey, true);
  menu.addEventListener("input", (event) => {
    if (!(event.target instanceof HTMLInputElement) || event.target.dataset.planLayersFind === undefined) return;
    query = event.target.value;
    paintList();
  });
  menu.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    const s = state();
    if (!target || target.disabled || !s) return;
    const name = target.dataset.planLayer;
    const all = target.dataset.planLayersAll;
    if (name !== undefined) {
      const on = s.off.includes(name);
      send({ type: "setPlanLayers", sheetId: s.sheet.id, off: nextLayersOff(s.off, [name], on) }, `${name} ${on ? "on" : "off"}`);
    } else if (all === "on" || all === "off") {
      const names = filterPlanLayers(s.layers, query).filter((layer) => layer.on).map((layer) => layer.name);
      const next = nextLayersOff(s.off, names, all === "on");
      if (next.join("\u0001") === s.off.join("\u0001")) return;
      const scope = query.trim() ? `${names.length} plan ${names.length === 1 ? "layer" : "layers"}` : "All plan layers";
      send({ type: "setPlanLayers", sheetId: s.sheet.id, off: next }, `${scope} ${all}`);
    } else return;
    paintList();
    // The row he pressed is drawn again: keep the keys on it.
    const again = name !== undefined ? menu.querySelector<HTMLElement>(`[data-plan-layer="${CSS.escape(name)}"]`) : menu.querySelector<HTMLElement>(`[data-plan-layers-all="${all}"]`);
    again?.focus({ preventScroll: true });
  });
  menu.querySelector<HTMLElement>("[data-plan-layers-find], .plan-layer-row:not(:disabled)")?.focus({ preventScroll: true });
}

function installPlanLayersListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotPlanLayersPanel) return;
  marks.__plotPlanLayersPanel = true;
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-plan-layers-open]") : null;
    if (!button || button.disabled) return;
    if (openMenu) closePlanLayers();
    else openPlanLayers();
  });
}
