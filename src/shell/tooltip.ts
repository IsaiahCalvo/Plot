/**
 * Rayon's tooltip, measured: white, 1px `#ececec` border, radius 8, padding
 * 5 x 9, no shadow, no fade. Label 12/500, shortcut in Geist Mono. It waits
 * about 700 ms on the first hover, then swaps instantly between neighbours.
 *
 * Any element with `data-tip` gets one. `data-tip-key` adds the shortcut and
 * `data-tip-side` picks the side (top by default, right for the icon rail).
 * One node, one listener set, bound once on the document.
 */

const OPEN_DELAY_MS = 700;
/** Moving to a neighbour inside this window shows its tip at once. */
const SKIP_WINDOW_MS = 400;
const GAP_PX = 6;

let node: HTMLElement | null = null;
let timer: number | undefined;
let target: HTMLElement | null = null;
let lastHiddenAt = 0;
let showing = false;

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function tipNode(): HTMLElement {
  if (node && node.isConnected) {
    return node;
  }
  node = document.createElement("div");
  node.className = "tooltip";
  node.setAttribute("role", "tooltip");
  node.hidden = true;
  document.body.append(node);
  return node;
}

function place(tip: HTMLElement, anchor: HTMLElement): void {
  const side = anchor.dataset.tipSide ?? "top";
  const box = anchor.getBoundingClientRect();
  const own = tip.getBoundingClientRect();
  let left = box.left + box.width / 2 - own.width / 2;
  let top = box.top - own.height - GAP_PX;
  if (side === "right") {
    left = box.right + GAP_PX;
    top = box.top + box.height / 2 - own.height / 2;
  } else if (side === "bottom") {
    top = box.bottom + GAP_PX;
  } else if (side === "left") {
    left = box.left - own.width - GAP_PX;
    top = box.top + box.height / 2 - own.height / 2;
  }
  const margin = 4;
  left = Math.min(Math.max(margin, left), window.innerWidth - own.width - margin);
  top = Math.min(Math.max(margin, top), window.innerHeight - own.height - margin);
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

function show(anchor: HTMLElement): void {
  const label = anchor.dataset.tip ?? "";
  if (!label || !anchor.isConnected) {
    return;
  }
  const key = anchor.dataset.tipKey;
  const tip = tipNode();
  tip.innerHTML = `<span class="tooltip-label">${escapeHtml(label)}</span>${key ? `<kbd class="tooltip-key">${escapeHtml(key)}</kbd>` : ""}`;
  tip.hidden = false;
  place(tip, anchor);
  showing = true;
}

export function hideTooltip(): void {
  window.clearTimeout(timer);
  timer = undefined;
  target = null;
  if (showing) {
    lastHiddenAt = performance.now();
  }
  showing = false;
  if (node) {
    node.hidden = true;
  }
}

/**
 * Critique 6, finding 8: some controls still carry a plain `title`, which
 * shows the browser's own grey box after a second. The first time the pointer
 * reaches one, its title becomes Plot's tip, so the whole window has one
 * tooltip. "Find (Ctrl+F)" splits into the label and the key, as `data-tip-key`.
 */
export function promoteTitle(target: EventTarget | null): void {
  const titled = target instanceof Element ? target.closest("[title]") : null;
  if (!(titled instanceof HTMLElement)) {
    return;
  }
  const text = titled.getAttribute("title")?.trim() ?? "";
  titled.removeAttribute("title");
  if (!text || titled.dataset.tip) {
    return;
  }
  const keyed = /^(.+?) \(((?:Ctrl|Shift|Alt|Esc|Del|Enter|F\d)[^)]*)\)$/.exec(text);
  titled.dataset.tip = keyed ? keyed[1]! : text;
  if (keyed) {
    titled.dataset.tipKey = keyed[2]!.replaceAll("+", " ");
  }
  if (!titled.getAttribute("aria-label") && !titled.textContent?.trim()) {
    titled.setAttribute("aria-label", text);
  }
}

function onOver(event: PointerEvent): void {
  if (event.pointerType === "touch") {
    return;
  }
  promoteTitle(event.target);
  const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null;
  if (from === target) {
    return;
  }
  const warm = showing || performance.now() - lastHiddenAt < SKIP_WINDOW_MS;
  hideTooltip();
  if (!from) {
    return;
  }
  // A menu that is open says the same thing the tip would, and sits in its way.
  if (from.getAttribute("aria-expanded") === "true") {
    return;
  }
  target = from;
  if (warm) {
    show(from);
    return;
  }
  timer = window.setTimeout(() => {
    if (target === from) {
      show(from);
    }
  }, OPEN_DELAY_MS);
}

export function bindTooltips(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotTooltips) {
    return;
  }
  marks.__plotTooltips = true;
  document.addEventListener("pointerover", onOver);
  document.addEventListener("pointerdown", () => {
    hideTooltip();
    lastHiddenAt = 0;
  }, true);
  document.addEventListener("keydown", () => hideTooltip(), true);
  window.addEventListener("blur", () => hideTooltip());
  document.addEventListener("scroll", () => hideTooltip(), true);
}

/** The attributes a control needs for a tip. Also its accessible name. */
export function tipAttrs(label: string, key?: string | null, side?: "top" | "right" | "bottom" | "left"): string {
  const safe = (value: string): string =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  return `aria-label="${safe(label)}" data-tip="${safe(label)}"${key ? ` data-tip-key="${safe(key)}"` : ""}${side && side !== "top" ? ` data-tip-side="${side}"` : ""}`;
}
