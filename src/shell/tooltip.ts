/**
 * Rayon's tooltip, measured: white, 1px `#ececec` border, radius 8, padding
 * 5 x 9, no shadow, no fade. Label 12/500, shortcut in Geist Mono. It waits
 * about 700 ms on the first hover, then swaps instantly between neighbors.
 *
 * Any element with `data-tip` gets one. `data-tip-key` adds the shortcut and
 * `data-tip-side` picks the side. Without one it is the side Survey uses:
 * under the control on Home and in a dialog, over it on the drawing page,
 * whose tool bar sits at the foot (KAL-988).
 * One node, one listener set, bound once on the document.
 */

import { placeFloating } from "./float.ts";

/** Survey's first tooltip waits 400ms (src/components/Tooltip.jsx). */
const OPEN_DELAY_MS = 400;
/** Moving to a neighbor inside this window shows its tip at once. */
const SKIP_WINDOW_MS = 600;
/** Survey's room between a control and its tip: 10px over or under it, 8px beside it (tooltipAnchorFor). */
const GAP_PX = { top: 10, bottom: 10, left: 8, right: 8 } as const;
/** Where a control on Home or in a dialog says nothing, its tip hangs under it, as Survey's. */
const TIP_BELOW = ".home-shell, .home-dialog-scrim, .home-pop-layer, .settings-dialog, dialog, [role=dialog][aria-modal=true]";

let node: HTMLElement | null = null;
let timer: number | undefined;
let target: HTMLElement | null = null;
let lastHiddenAt = 0;
let showing = false;
/** Where the last press landed. A control drawn again under a still pointer raises `pointerover` there. */
let pressAt: { x: number; y: number } | null = null;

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

const SIDES = new Set(["top", "right", "bottom", "left"]);

/** Centered on the chosen side; Floating UI flips it when that side has no room and keeps it in the window. */
function place(tip: HTMLElement, anchor: HTMLElement): void {
  const asked = anchor.dataset.tipSide ?? (anchor.closest(TIP_BELOW) ? "bottom" : "top");
  const side = (SIDES.has(asked) ? asked : "top") as "top" | "right" | "bottom" | "left";
  void placeFloating(tip, anchor, { placement: side, gap: GAP_PX[side], margin: 4 }).then(() => {
    // The bar over a picked mark sits where the mark's own tip would: the tip goes under the mark, never over the bar.
    const bar = side === "top" ? document.querySelector<HTMLElement>("[data-selection-bar]") : null;
    if (!bar || bar.contains(anchor) || !overlaps(tip.getBoundingClientRect(), bar.getBoundingClientRect())) return;
    void placeFloating(tip, anchor, { placement: "bottom", gap: GAP_PX.bottom, margin: 4 });
  });
}

const overlaps = (a: DOMRect, b: DOMRect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * True when the file banner on screen already says the tip's words. A damaged
 * job's row says why in its tip; once pressing it put the same sentence in the
 * banner, the tip under the pointer said it twice (UI audit 35).
 */
export function saidAlready(label: string): boolean {
  const tip = label.trim();
  const said = document.querySelector<HTMLElement>(".save-banner:not([hidden]) .save-banner-text")?.textContent?.trim() ?? "";
  return tip !== "" && said.includes(tip);
}

function show(anchor: HTMLElement): void {
  const label = anchor.dataset.tip ?? "";
  if (!label || !anchor.isConnected || saidAlready(label)) {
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
  tipByFocus = null;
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
 * shows the browser's own gray box after a second. The first time the pointer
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

let measure: CanvasRenderingContext2D | null = null;

/** True when the words drawn in a field or select are wider than the room it gives them. */
function fieldClips(field: HTMLInputElement | HTMLSelectElement, text: string): boolean {
  measure ??= document.createElement("canvas").getContext("2d");
  if (!measure) return false;
  const style = getComputedStyle(field);
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  return measure.measureText(text).width > room + 0.5;
}

/**
 * Words cut off with "…" show whole in Plot's tip: the right panel's Typical read "Same as the
 * Block: …" and hid the one part that mattered (real-user audit, Nov 17). Only a cut-off value
 * gets a tip, and it goes again once the words fit.
 */
export function promoteClipped(target: EventTarget | null): void {
  if (!(target instanceof Element)) return;
  let el: HTMLElement | null = null;
  let text = "";
  let clipped = false;
  const field = target.closest("select, input");
  if ((field instanceof HTMLSelectElement || field instanceof HTMLInputElement) && !["checkbox", "radio", "range", "color", "file"].includes(field.type)) {
    el = field;
    text = field instanceof HTMLSelectElement ? (field.selectedOptions[0]?.text ?? "") : field.value || field.placeholder;
    clipped = text !== "" && fieldClips(field, text);
  } else {
    for (let node: Element | null = target, up = 0; node instanceof HTMLElement && up < 3; node = node.parentElement, up += 1) {
      if (getComputedStyle(node).textOverflow !== "ellipsis") continue;
      el = node;
      text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      clipped = node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1;
      break;
    }
  }
  if (!el) return;
  if (el.dataset.tip !== undefined && el.dataset.tipClipped === undefined) return;
  if (clipped && text) {
    el.dataset.tip = text;
    el.dataset.tipClipped = "";
  } else if (el.dataset.tipClipped !== undefined) {
    delete el.dataset.tip;
    delete el.dataset.tipClipped;
  }
}

function onOver(event: PointerEvent): void {
  if (event.pointerType === "touch") {
    return;
  }
  // The page drew a control under a pointer nobody has moved yet: "Home" stood over the tabs on every start.
  if (!pointerMoved) {
    return;
  }
  // No tip while a button is held: a Sheet row dragged up the list showed each row's name under it.
  if (event.buttons !== 0) {
    hideTooltip();
    return;
  }
  promoteTitle(event.target);
  promoteClipped(event.target);
  const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null;
  if (from === target) {
    return;
  }
  const warm = showing || performance.now() - lastHiddenAt < SKIP_WINDOW_MS;
  hideTooltip();
  if (!from) {
    return;
  }
  // A press hides the tip. When the press draws the control again (Undo, an armed tool), the new
  // node raises `pointerover` under a pointer that has not moved, and the tip came back 700 ms
  // later: a blink with no cause. It stays away until the pointer leaves and comes back.
  if (pressAt && Math.abs(event.clientX - pressAt.x) <= 1 && Math.abs(event.clientY - pressAt.y) <= 1) {
    target = from;
    return;
  }
  pressAt = null;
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

/** The person has moved the pointer since the page loaded. */
let pointerMoved = false;
/** When the last key that moves the focus went down, or 0 after a press. */
let focusKeyAt = 0;
/** The control whose tip the keyboard raised: it goes when the focus moves on. */
let tipByFocus: HTMLElement | null = null;
const FOCUS_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"]);

/**
 * Tab to a control and its tip shows at once, as Survey's: that is a
 * deliberate act, never a pass-through. Focus a dialog or a menu hands over
 * (on opening, or back on closing) is not the person moving it, so no tip.
 */
function onFocusIn(event: FocusEvent): void {
  if (!focusKeyAt || performance.now() - focusKeyAt > 60) return;
  if (event.target instanceof Element && event.target.hasAttribute("title")) promoteTitle(event.target);
  const from = event.target instanceof HTMLElement && event.target.matches("[data-tip]:focus-visible") ? event.target : null;
  if (!from || from.getAttribute("aria-expanded") === "true") return;
  hideTooltip();
  target = from;
  tipByFocus = from;
  show(from);
}

export function bindTooltips(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotTooltips) {
    return;
  }
  marks.__plotTooltips = true;
  document.addEventListener("pointerover", onOver);
  document.addEventListener("pointermove", (event) => { pointerMoved = true; onOver(event); }, { once: true });
  document.addEventListener("pointerdown", (event) => {
    hideTooltip();
    focusKeyAt = 0;
    pressAt = { x: event.clientX, y: event.clientY };
    // The pressed control keeps the pointer: a move inside it (icon to padding) does not arm its tip again.
    target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null;
  }, true);
  // A drag ends away from its press: what is drawn under the pointer there is no hover either.
  document.addEventListener("pointerup", (event) => {
    if (pressAt) pressAt = { x: event.clientX, y: event.clientY };
  }, true);
  document.addEventListener("keydown", (event) => {
    hideTooltip();
    focusKeyAt = FOCUS_KEYS.has(event.key) ? performance.now() : 0;
  }, true);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", (event) => { if (tipByFocus && event.target === tipByFocus) hideTooltip(); });
  window.addEventListener("blur", () => hideTooltip());
  document.addEventListener("scroll", () => hideTooltip(), true);
}

/** The attributes a control needs for a tip. Also its accessible name. */
export function tipAttrs(label: string, key?: string | null, side?: "top" | "right" | "bottom" | "left"): string {
  const safe = (value: string): string =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  return `aria-label="${safe(label)}" data-tip="${safe(label)}"${key ? ` data-tip-key="${safe(key)}"` : ""}${side && side !== "top" ? ` data-tip-side="${side}"` : ""}`;
}
