import { selectItems } from "../shell/contracts.ts";
import { focusFirstPanelField } from "../shell/selection-panel.ts";
import { isTextEntryTarget } from "../document/history.ts";

/**
 * Devices from the keyboard (critique 5, finding 6).
 *
 * The plan is one Tab stop, not 500: one Device mark takes Tab (the picked
 * one, else the first by tag), the rest are -1, so Tab goes on to the dock
 * and the panels. On a Device that is not picked, the arrow keys walk the
 * Devices in tag order (C-1-01, C-1-02, CR-1-01...), as a list box does;
 * on a picked one they nudge it, as before. Space picks the Device; Enter
 * picks it, and on a picked Device opens it for editing in the right panel.
 * Each mark carries its tag, Block and room as its name (device-layer.ts).
 */

const byTag = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function marks(layer: ParentNode): HTMLElement[] {
  return [...layer.querySelectorAll<HTMLElement>(".device-mark[data-device-id]")];
}

function tagOf(mark: HTMLElement): string {
  return mark.querySelector(".device-label")?.textContent ?? "";
}

/** Marks in tag order, cached per layer until its children change. */
let ordered: { layer: Element; count: number; list: HTMLElement[] } | null = null;

function inTagOrder(layer: Element): HTMLElement[] {
  const list = marks(layer);
  if (ordered && ordered.layer === layer && ordered.count === list.length && list.every((mark) => ordered!.list.includes(mark))) {
    return ordered.list;
  }
  const sorted = list.sort((a, b) => byTag.compare(tagOf(a), tagOf(b)));
  ordered = { layer, count: sorted.length, list: sorted };
  return sorted;
}

/** Whether a mark shows in the plan's frame: zoomed in, most Devices are past its edge. */
export function inFrame(mark: Pick<Element, "getBoundingClientRect">, frame: Pick<DOMRect, "left" | "right" | "top" | "bottom"> | undefined): boolean {
  if (!frame) return true;
  const box = mark.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  return x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom;
}

function frameOf(layer: Element): DOMRect | undefined {
  return layer.closest(".viewport-hit")?.getBoundingClientRect();
}

/**
 * Just before Tab moves: the plan's one stop is a Device he can see, or none when none shows. The first by tag was
 * often past the frame's edge on a zoomed plan, so Tab went to a Device out of sight (KAL-1016).
 */
function tabStopInSight(): void {
  for (const layer of document.querySelectorAll("[data-device-layer]")) {
    const list = inTagOrder(layer);
    if (list.includes(document.activeElement as HTMLElement)) continue;
    const frame = frameOf(layer);
    const seen = list.filter((mark) => inFrame(mark, frame));
    const stop = seen.find((mark) => mark.classList.contains("is-selected")) ?? seen[0];
    for (const mark of list) {
      const want = mark === stop ? "0" : "-1";
      if (mark.getAttribute("tabindex") !== want) mark.setAttribute("tabindex", want);
    }
  }
}

/** After a paint: exactly one mark takes Tab. */
export function syncDeviceTabStop(root: ParentNode = document): void {
  const layer = root.querySelector<HTMLElement>("[data-device-layer]");
  if (!layer) return;
  const list = marks(layer);
  const focused = document.activeElement instanceof HTMLElement && list.includes(document.activeElement) ? document.activeElement : null;
  const stop = focused ?? list.find((mark) => mark.classList.contains("is-selected")) ?? (list.length ? inTagOrder(layer)[0] : undefined);
  for (const mark of list) {
    const want = mark === stop ? "0" : "-1";
    if (mark.getAttribute("tabindex") !== want) mark.setAttribute("tabindex", want);
  }
}

/**
 * A paint that rebuilds the Device layer takes the focused mark with it, and
 * the desk would take the keys: Enter on a Device he just picked then did
 * nothing. Call before the paint; the returned function puts the focus back on
 * the same Device's new mark, as `keepPanelFocus` does for the panel's fields.
 */
export function keepDeviceFocus(): () => void {
  const active = typeof document === "undefined" ? null : document.activeElement;
  const id = active instanceof HTMLElement && active.matches(".device-mark[data-device-id]") ? active.dataset.deviceId : undefined;
  if (!id) return () => {};
  return () => {
    const mark = document.querySelector<HTMLElement>(`[data-device-layer] .device-mark[data-device-id="${CSS.escape(id)}"]`);
    if (!mark || mark === document.activeElement) return;
    mark.setAttribute("tabindex", "0");
    mark.focus({ preventScroll: true });
  };
}

function moveTo(from: HTMLElement, to: HTMLElement): void {
  from.setAttribute("tabindex", "-1");
  to.setAttribute("tabindex", "0");
  to.focus();
}

/** The Device whose fields Enter opened, so Esc in the panel goes back to it. */
let editing: string | null = null;

function backFromPanel(event: KeyboardEvent): boolean {
  if (event.key !== "Escape" || !editing || !(event.target instanceof Element) || !event.target.closest("[data-selection-section]")) return false;
  const mark = document.querySelector<HTMLElement>(`[data-device-layer] .device-mark[data-device-id="${CSS.escape(editing)}"]`);
  editing = null;
  if (!mark) return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  mark.setAttribute("tabindex", "0");
  mark.focus({ preventScroll: true });
  return true;
}

function onKey(event: KeyboardEvent): void {
  if (backFromPanel(event)) return;
  if (event.key === "Tab") {
    tabStopInSight();
    return;
  }
  const mark = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>(".device-mark[data-device-id]") : null;
  const layer = mark?.closest("[data-device-layer]");
  if (!mark || !layer || isTextEntryTarget(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
  const id = mark.dataset.deviceId!;
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (step && !mark.classList.contains("is-selected") && !event.shiftKey) {
    const frame = frameOf(layer);
    const list = inTagOrder(layer).filter((one) => one === mark || inFrame(one, frame));
    const next = list[list.indexOf(mark) + step];
    event.preventDefault();
    event.stopImmediatePropagation();
    if (next) moveTo(mark, next);
    return;
  }
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === "Enter" && mark.classList.contains("is-selected") && focusFirstPanelField()) {
      editing = id;
      return;
    }
    selectItems.peek()?.([{ kind: "device", id }]);
  }
}

let installed = false;

export function installDeviceKeys(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("keydown", onKey, true);
}
