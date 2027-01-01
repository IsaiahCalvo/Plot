/**
 * A read-only tab (the job is open for editing in another tab, `save-guard.ts`)
 * used to show every field as if it could be typed in: the edit was dropped
 * with a pulse of the banner (critique 6). Now each field that edits the job
 * says so before he tries. Text fields become read-only (no fill, no border,
 * Rayon's static value; see `panels.css`) and leave the Tab order; switches,
 * menus and verb buttons are disabled (the design system's 40%). Showing and
 * folding stay live: fold a section, jump to a layer, pick a Sheet, zoom.
 *
 * Paints replace these nodes all the time, so while the tab is read-only a
 * watcher marks each new one as it lands. When editing comes back each mark is
 * taken off by hand: a repaint replaces only what draws differently
 * (`paint-slots.ts`), so the dock's tools stayed gray until a reload (KAL-1005).
 */
import { repaintApp, saveState } from "./contracts.ts";
import { bannerWhy } from "./save-banner.ts";

/** The places that change the job. The desk's own gestures are refused by `blocksEdits`. */
const SURFACES = ["[data-selection-section]", "[data-left-pane='notes']", ".device-card", "[data-notes-frame]", "[data-title-block]",
  // Menus and cards over the desk: what would change the job is off in them too.
  "[data-rail-window-pop]:not([data-rail-window-pop='settings'])", "[data-rail-more-pop]", ".sheet-menu", ".tab-menu", ".tile-menu", ".layer-menu", ".plan-layers-menu", ".hand-card", ".closet-card",
  // An open schedule's own buttons: Import, Paste and the print settings write to the job.
  ".sc-head"];
const TEXT = "input:not([type]), input[type='text'], input[type='number'], input[type='search']:not([data-find]), textarea";
const SWITCHES = "input[type='checkbox'], input[type='radio'], input[type='range'], select, button";
/** Buttons that only show or move the view, never the job. */
const LOOK_ONLY = [
  "[data-left-close], [data-pane-tab], [data-stencil-tab]",
  "[data-pp-fold], [data-rail-more], [data-rail-window], [data-rail-close], [data-layer-jump], [data-page-go], [data-pc-open-layers]",
  ...["open", "copy", "export-dxf", "print-draft"].map((id) => `[data-sheet-item='${id}']`),
  "[data-walk-start], [data-layer-walk-close]",
  ...["open-find", "schedule-wide", "schedule-area", "export-schedule-xlsx", "export-all-xlsx", "copy-schedule", "schedule-to-pane", "close-schedule", "put-schedule-sheets"].map((id) => `[data-${id}]`),
  "[data-forward$='[data-open-find]'], [data-forward$='[data-schedule-wide]']",
  "[data-layer-item='select'], [data-hand-close], [data-closet-done]",
].join(", ");
/** Why nothing in this tab may change the job. */
export const readOnlyWhy = () => bannerWhy() ?? "Read-only in this tab. Take over editing to change it.";
/**
 * Tools that only draw or place: armed in a read-only tab they said "Set the
 * first point" and then dropped the work (round 7 review). Select, Pan, Measure
 * and View only look, so they stay.
 */
const DRAW_TOOLS = [
  ".dock [data-desk-tool]:not([data-desk-tool='select']):not([data-desk-tool='measure']):not([data-desk-tool='view']):not([data-desk-tool='pan'])",
  ".dock button[data-forward]",
  ".dock [data-place-picture]",
  ".dock label.dock-btn input[type='file']",
  ".tile[data-block-id], .lib-card",
  // Lock view keeps what prints: on the blue strip and by the zoom.
  "[data-view-lock]",
  // The left panel's own buttons that change the job. Folds, tabs, search and the lists stay.
  "[data-add-sheet], [data-add-sheet-menu]",
  ...["layer-add", "layer-color", "layer-print", "layer-hide", "layer-lock", "layer-walk-keep", "block-new", "custom-block-file", "find-with", "replace-one", "replace-all"].map((id) => `[data-left-panel-host] [data-${id}]`),
].join(", ");

let watcher: MutationObserver | null = null;
/** How to put each marked control back as the app drew it. */
const undo = new WeakMap<Element, () => void>();

/** Remember these attributes, so the mark can be taken off. */
function remember(control: HTMLElement, names: readonly string[]): void {
  const was = names.map((name) => [name, control.getAttribute(name)] as const);
  undo.set(control, () => was.forEach(([name, value]) => (value === null ? control.removeAttribute(name) : control.setAttribute(name, value))));
}

function markText(field: HTMLInputElement | HTMLTextAreaElement): void {
  if (field.dataset.ro !== undefined) return;
  remember(field, ["readonly", "tabindex", "aria-readonly", "title"]);
  field.dataset.ro = "";
  field.readOnly = true;
  field.tabIndex = -1;
  field.setAttribute("aria-readonly", "true");
  if (!field.title) field.title = readOnlyWhy();
}

function markSwitch(control: HTMLElement): void {
  if (control.dataset.ro !== undefined || control.matches(LOOK_ONLY)) return;
  remember(control, ["disabled", "title", "data-tip", "data-tip-key"]);
  control.dataset.ro = "";
  (control as HTMLButtonElement).disabled = true;
  const { tip } = control.dataset;
  // A tool has its own tip ("Pen", P), and a title beside a tip never shows. So the tip says why.
  if (tip) {
    control.dataset.tip = `${tip}. ${readOnlyWhy()}`;
    delete control.dataset.tipKey;
    // Its old words told how to use it ("Drag onto the Viewport"), which this tab can't do.
  } else control.title = readOnlyWhy();
}

/** Mark every job-editing field under `root` (or the page) read-only. */
export function markReadOnly(root: ParentNode = document): void {
  for (const surface of SURFACES) {
    const scopes = root instanceof Element && root.matches(surface) ? [root] : [...root.querySelectorAll(surface)];
    for (const scope of scopes) {
      scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(TEXT).forEach(markText);
      scope.querySelectorAll<HTMLElement>(SWITCHES).forEach((node) => {
        if (node instanceof HTMLInputElement && !["checkbox", "radio", "range"].includes(node.type)) return;
        markSwitch(node);
      });
    }
  }
  const tools = [...(root instanceof HTMLElement && root.matches(DRAW_TOOLS) ? [root] : []), ...root.querySelectorAll<HTMLElement>(DRAW_TOOLS)];
  tools.forEach((node) => markSwitch(node));
}

/** Put every marked control under `root` back as the app drew it. */
export function unmarkReadOnly(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-ro]").forEach((control) => {
    undo.get(control)?.();
    delete control.dataset.ro;
  });
}

/** True while this tab only reads the job. */
export function isReadOnlyTab(): boolean {
  return saveState.get() === "readonly";
}

function start(): void {
  document.documentElement.dataset.readonly = "";
  markReadOnly();
  if (watcher || typeof MutationObserver !== "function") return;
  watcher = new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          markReadOnly(node);
          // A node added inside a surface (a patched row) is found from its surface.
          const surface = node.parentElement?.closest(SURFACES.join(", "));
          if (surface) markReadOnly(surface);
        }
      });
    }
  });
  watcher.observe(document.body, { childList: true, subtree: true });
}

function stop(): void {
  delete document.documentElement.dataset.readonly;
  watcher?.disconnect();
  watcher = null;
  unmarkReadOnly();
}

/** Follow the tab's mode: mark on the way in; repaint clean on the way out. */
export function installReadOnlyFields(): void {
  if (typeof document === "undefined") return;
  let was = isReadOnlyTab();
  if (was) start();
  saveState.onChange(() => {
    const now = isReadOnlyTab();
    if (now === was) return;
    was = now;
    if (now) {
      // The panel's own fields render read-only too (`canEdit`), so repaint first.
      repaintApp.peek()?.();
      start();
    } else {
      stop();
      repaintApp.peek()?.();
    }
  });
}
