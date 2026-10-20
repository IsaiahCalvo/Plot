/**
 * Where Tab starts (critique 6 and 7: the rail came at stop 53).
 *
 * The frame's DOM is already in visual order: the rail, the left panel, the
 * Sheet tabs, the desk (its Devices one roving stop, round 6), the dock, the
 * right panel and the status strip at its foot. But every paint gives the desk
 * the focus, so its keys (Esc, arrows, Ctrl 0) work without a click, and the
 * browser then starts Tab from the desk: dock, panel, and only then the rail.
 *
 * A desk that took the focus by itself is not a place he chose. The first Tab
 * from there starts at the top of the chrome, the rail, as a fresh page does,
 * and Shift Tab starts at the bottom, the status strip. Once he clicks into the
 * desk or reaches it with Tab, Tab moves on from it as usual.
 */

const AUTO = "autoFocus";

const TABBABLE =
  "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

/** True once he clicked into the desk or reached it with Tab, until focus leaves it. */
let chosen = false;
let quiet = false;

/** Focus the desk for its keys, without making it where Tab starts. */
export function focusDeskForKeys(desk: HTMLElement | null): void {
  if (!desk) return;
  quiet = true;
  desk.focus({ preventScroll: true });
  quiet = false;
  if (document.activeElement === desk && !chosen) desk.dataset[AUTO] = "";
}

function shown(node: HTMLElement): boolean {
  if (node.tabIndex < 0 || node.closest("[inert], [hidden], [aria-hidden='true']")) return false;
  const box = node.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return false;
  return getComputedStyle(node).visibility !== "hidden";
}

/** The frame's Tab stops in order; the Tab order the browser would walk. */
export function chromeStops(root: ParentNode = document): HTMLElement[] {
  const frame = root.querySelector<HTMLElement>("[data-app-frame]") ?? document.body;
  return [...frame.querySelectorAll<HTMLElement>(TABBABLE)].filter(shown);
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) return;
  // A drawing tool with several snaps in reach: Tab steps through them (tracking-ui.ts), as in AutoCAD.
  const tool = document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool ?? "select";
  if (!event.shiftKey && tool !== "select" && tool !== "hand" && (window as unknown as Record<string, boolean>).__plotSnapTab) return;
  const desk = event.target instanceof HTMLElement ? event.target : null;
  if (!desk || desk.dataset[AUTO] === undefined || !desk.matches("[data-desk]")) return;
  const stops = chromeStops();
  const next = event.shiftKey ? stops[stops.length - 1] : stops[0];
  if (!next || next === desk) return;
  event.preventDefault();
  delete desk.dataset[AUTO];
  next.focus();
}

function clear(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  const desk = target?.closest<HTMLElement>("[data-desk]") ?? null;
  if (event.type === "pointerdown") {
    chosen = desk !== null;
    if (desk) delete desk.dataset[AUTO];
  } else if (event.type === "focusin" && !quiet) {
    // Focus a paint put back on a fresh desk is not a choice; anything else is.
    chosen = desk !== null;
  } else if (event.type === "focusout" && target instanceof HTMLElement && target.matches("[data-desk]")) {
    delete target.dataset[AUTO];
  }
}

/** Once per page. */
export function installTabStart(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotTabStart) return;
  marks.__plotTabStart = true;
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", clear, true);
  document.addEventListener("focusout", clear, true);
  document.addEventListener("focusin", clear, true);
}
