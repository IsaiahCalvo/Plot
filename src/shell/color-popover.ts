import { watchLightMenu } from "./menu-away.ts";
import "../styles/fill-style.css";
import "../styles/color-picker.css";
import { normalizeHex, parseHexAlpha } from "../document/fill-style.ts";
import { alphaBarHtml, bindAlphaDrag, bottomRowHtml, gridColors, paintAlphaBar, parsePercent, pickFromScreen, type ColorView } from "./color-popover-parts.ts";
import { floatBeside } from "./float.ts";
import { icon } from "./icons.ts";
import { leaveField } from "./leave-field.ts";
import { letIntoModal } from "./modal-trap.ts";
import { installSwatchKeys, isLightColor, markSwatch, swatchGroupHtml, type Swatch } from "./swatch-picker.ts";

/**
 * The color popover behind every color in Plot, Survey's picker
 * (CompactColorPicker.jsx) size for size: a sample of the annotation in a card
 * of its own; Fill and Border tabs when it has both; eight round colors; the
 * last colors you used; then either the 8 by 6 color grid or the saturation
 * square and hue bar of vanilla-colorful (MIT, vendor/vanilla-colorful); an
 * opacity bar; and one row with the switch between the two, the eyedropper,
 * the hex field and the opacity field. Every control shows the others' changes. A
 * swatch, a typed hex or opacity, an eyedropper pick or one arrow key commits
 * at once; a drag in the square or on a bar commits when you let go, so each
 * change is one undo step. Esc or a click outside closes.
 */

export type ColorPick = {
  readonly anchor: HTMLElement;
  readonly label: string;
  readonly value: string | null;
  /** 0 to 1 shows the opacity bar and field (null: the picks differ, start at 100). Absent: color only. */
  readonly opacity?: number | null;
  /** Commit: a string back means Plot refused it, and says why. */
  readonly onPick: (hex: string, opacity?: number) => string | void;
  /** The anchor again after the panel draws itself anew, so the popover stays beside it. */
  readonly onPreviewOpacity?: (opacity: number | null) => void;
  readonly onPickOpacity?: (opacity: number) => string | void;
  readonly findAnchor?: () => HTMLElement | null;
  /** AutoCAD's ByLayer as the first choice: the outline takes its Layer's color (layer-style.ts). */
  readonly byLayer?: { readonly on: boolean; readonly color: string; readonly pick: () => string | void };
  /** The Fill side keeps the By layer row, dimmed, so the card holds its height from tab to tab (KAL-1076). */
  readonly byLayerOff?: boolean;
  /** Both sides of the annotation: `pick` opens the other one in this one's place. */
  readonly tabs?: { readonly on: "fill" | "border"; readonly pick: (side: "fill" | "border") => void };
  /** The grid's first square on the Fill side: no fill at all. */
  readonly none?: { readonly on: boolean; readonly pick: () => string | void };
  /** The grid's first square on the Border side: the fill's own color. */
  readonly match?: string;
  /** The sample's drawing (style-swatch.ts), and the `--cp-*` colors it starts with. */
  readonly sample?: { readonly svg: string; readonly style: string };
  /** Shows a color on the button before it is picked; the button's own `--swatch` when absent. */
  readonly paintAnchor?: (anchor: HTMLElement, hex: string) => void;
};

/** Survey's preset row (CompactColorPicker.jsx PRESET_COLORS). */
export const PRESET_COLORS: readonly Swatch[] = [
  { value: "#ff0000", label: "Red" },
  { value: "#0000ff", label: "Blue" },
  { value: "#000000", label: "Black" },
  { value: "#ffffff", label: "White" },
  { value: "#f97316", label: "Orange" },
  { value: "#22c55e", label: "Green" },
  { value: "#0ea5e9", label: "Sky blue" },
  { value: "#a855f7", label: "Purple" },
];

const RECENT_KEY = "plot.recentColors";
const RECENT_MAX = 8;

function recentColors(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.map(normalizeHex).filter((c): c is string => c !== null).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function remember(hex: string): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([hex, ...recentColors().filter((c) => c !== hex)].slice(0, RECENT_MAX)));
  } catch {
    // Private windows refuse storage; the recent row just stays short.
  }
}

let open: { root: HTMLElement; button: () => HTMLElement; close: (keep?: boolean) => void } | null = null;

export function closeColorPopover(): void {
  open?.close();
}

export function isColorPopoverOpen(): boolean {
  return open !== null;
}

function groupHtml(label: string, swatches: readonly Swatch[], current: string | null): string {
  return swatchGroupHtml({ label, swatches, current, attrsOf: (s) => `data-pick="${s.value}"`, cls: "fs-chip", groupCls: "cp-dots" });
}

/** The picker element defines itself on import; loaded on the first open, so Node tests never touch HTMLElement. */
let pickerLoaded: Promise<unknown> | null = null;

function byLayerHtml(by: ColorPick["byLayer"], off = false): string {
  if (!by && !off) return "";
  const attrs = by ? `data-cp-bylayer aria-pressed="${by.on}"` : "disabled";
  return `<button type="button" class="cp-bylayer" ${attrs}><i class="cp-bylayer-chip" style="--swatch:${by?.color ?? "currentcolor"}" aria-hidden="true"></i><span>By layer</span></button>`;
}

function tabsHtml(on: "fill" | "border"): string {
  const tab = (side: "fill" | "border", label: string): string => `<button type="button" role="tab" class="cp-tab" data-cp-side="${side}" aria-selected="${side === on}">${label}</button>`;
  return `<div class="cp-tabs" role="tablist" aria-label="Color of">${tab("fill", "Fill")}${tab("border", "Border")}</div>`;
}

/** The grid. Its first square is No fill on the Fill side and Match fill on the Border side. */
function gridHtml(pick: Pick<ColorPick, "none" | "match">, current: string | null): string {
  const colors = gridColors().map((value) => ({ value, label: value }));
  const first = pick.none
    ? `<button type="button" class="sw fs-chip cp-none" data-cp-none aria-pressed="${pick.none.on}" aria-label="No fill" title="No fill"></button>`
    : pick.match
      ? `<button type="button" class="sw fs-chip cp-match${isLightColor(pick.match) ? " is-light" : ""}" data-pick="${pick.match}" aria-label="Match fill" title="Match fill" style="--swatch:${pick.match}">${icon("link", 12)}</button>`
      : "";
  return swatchGroupHtml({ label: "Preset colors", swatches: first ? colors.slice(1) : colors, current, attrsOf: (s) => `data-pick="${s.value}"`, cls: "fs-chip", groupCls: "cp-grid", lead: first });
}

/**
 * No paper behind the sample (KAL-1064): an ink the card would hide gets a thin line round it instead.
 * The dark card is near black and the light one white: which of the two the ink would vanish on.
 */
export function sampleRim(hex: string): "dark" | "light" | null {
  const ink = normalizeHex(hex);
  if (!ink) return null;
  const rgb = [1, 3, 5].map((at) => Number.parseInt(ink.slice(at, at + 2), 16));
  const near = (card: readonly number[]): boolean => Math.hypot(...rgb.map((value, i) => value - card[i]!)) < 70;
  return near([28, 28, 30]) ? "dark" : near([255, 255, 255]) ? "light" : null;
}

function paintRim(root: HTMLElement): void {
  const sample = root.querySelector<HTMLElement>(".cp-sample");
  if (sample) sample.dataset.rim = sampleRim(root.style.getPropertyValue("--cp-line").trim()) ?? "";
}

export function popoverHtml(pick: Pick<ColorPick, "label" | "value" | "opacity" | "byLayer" | "byLayerOff" | "tabs" | "none" | "match" | "sample">, recent: readonly string[]): string {
  const current = normalizeHex(pick.value);
  const color = current ?? "#000000";
  const alpha = pick.opacity === undefined ? null : (pick.opacity ?? 1);
  const view: ColorView = "grid";
  return `
    ${pick.sample ? `<div class="cp-sample">${pick.sample.svg}</div>` : ""}
    <div class="cp-card">
    ${pick.tabs ? tabsHtml(pick.tabs.on) : ""}
    ${byLayerHtml(pick.byLayer, pick.byLayerOff)}
    ${groupHtml("Colors", PRESET_COLORS, current)}
    ${recent.length ? `<div class="fs-pop-sub">Recent</div>${groupHtml("Recent colors", recent.map((value) => ({ value, label: value })), current)}` : ""}
    <div class="cp-view" data-view="${view}">
      ${gridHtml(pick, current)}
      <hex-color-picker class="fs-picker"></hex-color-picker>
    </div>
    ${alpha === null ? "" : `<div class="fs-pop-sub">Opacity</div>${alphaBarHtml(color, alpha)}`}
    ${bottomRowHtml(current ?? (pick.none?.on ? "#ffffff" : ""), alpha, view)}
    <p class="fs-pop-error" role="alert" hidden></p>
    </div>`;
}

/** Above a button on the tools' card or the selection bar, beside one in a panel, past the end of a dialog's row. */
function hangOf(anchor: HTMLElement) {
  return { placement: anchor.closest("[data-command-stack], [data-selection-bar]") ? "top-start" : anchor.closest(".home-dialog") ? "right-start" : "left-start", gap: 8, fitHeight: true, minHeight: 200 } as const;
}

export function openColorPopover(pick: ColorPick): void {
  // A second press on its own button shuts it, as every other menu's does.
  const pressed = globalThis.event?.type === "click" && globalThis.event.target instanceof Node ? globalThis.event.target : null;
  const again = pressed !== null && open !== null && open.button().contains(pressed);
  closeColorPopover();
  if (again) return;
  pickerLoaded ??= import("../../vendor/vanilla-colorful/hex-color-picker.js").catch((error: unknown) => {
    pickerLoaded = null;
    throw error;
  });
  installSwatchKeys();
  const withAlpha = pick.opacity !== undefined;
  let color = normalizeHex(pick.value) ?? "#000000";
  let alpha = pick.opacity ?? 1;
  let anchor = pick.anchor;
  const root = document.createElement("div");
  root.className = "fs-pop fs-color-pop";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", pick.label);
  root.innerHTML = popoverHtml(pick, recentColors());
  if (pick.sample) root.style.cssText = pick.sample.style;
  root.classList.toggle("is-none", pick.none?.on === true);
  paintRim(root);
  document.body.append(root);
  const leaveModal = letIntoModal(root);
  const picker = root.querySelector("hex-color-picker") as (HTMLElement & { color: string }) | null;
  const hexField = root.querySelector<HTMLInputElement>(".cp-hex input")!;
  const pctField = root.querySelector<HTMLInputElement>("[data-cp-opacity]");
  const bar = root.querySelector<HTMLElement>(".cp-alpha");
  const error = root.querySelector<HTMLElement>(".fs-pop-error")!;
  void pickerLoaded.then(() => {
    if (picker) picker.color = color;
  });

  /** Every control shows `color` and `alpha`, except the one he is using. */
  const show = (from?: Element): void => {
    if (picker && from !== picker) picker.color = color;
    if (from !== hexField) hexField.value = color.replace("#", "");
    if (pctField && from !== pctField) pctField.value = String(Math.round(alpha * 100));
    if (bar) paintAlphaBar(bar, color, alpha);
    if (pick.paintAnchor) pick.paintAnchor(anchor, color);
    else anchor.style.setProperty("--swatch", color);
    const side = pick.tabs?.on === "fill" ? "fill" : "line";
    root.style.setProperty(`--cp-${side}`, color);
    root.style.setProperty(`--cp-${side}-a`, String(alpha));
    paintRim(root);
  };
  const say = (words: string, field?: HTMLElement): void => {
    error.hidden = false;
    error.textContent = words;
    field?.setAttribute("aria-invalid", "true");
  };
  const clear = (): void => {
    error.hidden = true;
    root.querySelectorAll("[aria-invalid]").forEach((field) => field.removeAttribute("aria-invalid"));
  };
  let stop = floatBeside(root, anchor, hangOf(anchor));
  /** The panel draws itself anew after a change: stay beside the new swatch. */
  const reanchor = (): void => {
    if (anchor.isConnected) return;
    const next = pick.findAnchor?.();
    if (!next) return;
    anchor = next;
    stop();
    stop = floatBeside(root, anchor, hangOf(anchor));
  };

  const button = (): HTMLElement => {
    reanchor();
    return anchor;
  };

  const commit = (hex: string, opacity: number, from?: Element): boolean => {
    const refused = pick.onPick(hex, withAlpha ? opacity : undefined);
    if (typeof refused === "string") {
      say(refused);
      return false;
    }
    color = hex;
    alpha = opacity;
    clear();
    remember(hex);
    root.classList.remove("is-none");
    root.querySelector("[data-cp-none]")?.setAttribute("aria-pressed", "false");
    show(from);
    root.querySelectorAll(".sw-group").forEach((group) => markSwatch(group, hex));
    reanchor();
    return true;
  };
  const typedHex = (): boolean => {
    const read = parseHexAlpha(hexField.value);
    if (!read) {
      say("Type a hex code, like 1e6fd9 or #1e6fd9.", hexField);
      return false;
    }
    return commit(read.hex, read.opacity ?? alpha, hexField);
  };
  const typedPct = (): boolean => {
    const value = pctField ? parsePercent(pctField.value) : null;
    if (value === null) {
      say("Type an opacity from 0 to 100.", pctField ?? undefined);
      return false;
    }
    return commitOpacity(value);
  };

  root.addEventListener("click", (event) => {
    const target = event.target as Element;
    const chip = target.closest<HTMLElement>("[data-pick]");
    if (chip) commit(normalizeHex(chip.dataset.pick) ?? color, alpha);
    const tab = target.closest<HTMLElement>("[data-cp-view]");
    if (tab) {
      const view = tab.dataset.cpView as ColorView;
      root.querySelector<HTMLElement>(".cp-view")!.dataset.view = view;
      root.querySelectorAll("[data-cp-view]").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    }
    const side = target.closest<HTMLElement>("[data-cp-side]")?.dataset.cpSide;
    if (side && pick.tabs && side !== pick.tabs.on) {
      pick.tabs.pick(side as "fill" | "border");
      return;
    }
    if (target.closest("[data-cp-none]") && pick.none) {
      const refused = pick.none.pick();
      if (typeof refused === "string") return say(refused);
      clear();
      root.classList.add("is-none");
      root.style.setProperty("--cp-fill-a", "0");
      root.querySelector("[data-cp-none]")?.setAttribute("aria-pressed", "true");
      root.querySelectorAll(".sw-group").forEach((group) => markSwatch(group, null));
      reanchor();
      return;
    }
    if (target.closest("[data-cp-bylayer]") && pick.byLayer) {
      const refused = pick.byLayer.pick();
      if (typeof refused === "string") say(refused);
      else close();
      return;
    }
    if (target.closest("[data-cp-dropper]")) void pickFromScreen().then((hex) => hex && normalizeHex(hex) && commit(normalizeHex(hex)!, alpha));
  });
  // A drag in the square or on the hue bar previews; letting go commits once.
  let dragged: string | null = null;
  picker?.addEventListener("color-changed", (event) => {
    dragged = (event as CustomEvent<{ value: string }>).detail.value;
    color = dragged;
    show(picker);
  });
  const release = (): void => {
    if (dragged) {
      const hex = dragged;
      dragged = null;
      commit(hex, alpha, picker ?? undefined);
    }
  };
  window.addEventListener("pointerup", release);
  // The square and the hue bar move with the arrow keys too: each key is a change.
  picker?.addEventListener("keyup", release);

  const commitOpacity = (next: number): boolean => {
    if (!pick.onPickOpacity) return commit(color, next, bar ?? undefined);
    const refused = pick.onPickOpacity(next);
    if (typeof refused === "string") {
      say(refused);
      return false;
    }
    alpha = next;
    clear();
    show();
    reanchor();
    return true;
  };
  const cancelAlpha = bar && bindAlphaDrag({
    bar,
    current: () => alpha,
    preview: (next) => {
      pick.onPreviewOpacity?.(next);
      paintAlphaBar(bar, color, next ?? alpha);
      root.style.setProperty(`--cp-${pick.tabs?.on === "fill" ? "fill" : "line"}-a`, String(next ?? alpha));
      if (pctField) pctField.value = String(Math.round((next ?? alpha) * 100));
    },
    commit: commitOpacity,
  });
  hexField.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (typedHex()) close(false);
  });
  hexField.addEventListener("change", () => {
    if (parseHexAlpha(hexField.value)) typedHex();
  });
  pctField?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    typedPct();
  });
  pctField?.addEventListener("change", () => typedPct());

  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !button().contains(event.target as Node)) close();
  };
  document.addEventListener("pointerdown", onDown, true);

  /** `keep`: a color half typed is taken, as a click on the page does it. Escape drops it. */
  function close(keep = true): void {
    if (!open || open.root !== root) return;
    leaveField(root, keep);
    if (!open || open.root !== root) return;
    cancelAlpha?.();
    release();
    stop();
    window.removeEventListener("pointerup", release);
    document.removeEventListener("pointerdown", onDown, true);
    root.remove();
    leaveModal();
    open = null;
  }
  open = { root, button, close };
  (root.querySelector<HTMLElement>('.sw[aria-checked="true"], .cp-none[aria-pressed="true"]') ?? root.querySelector<HTMLElement>(".sw"))?.focus();
}

/** Escape drops a color half typed, and the button has the keys again. */
function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !open) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const button = open.button();
  open.close(false);
  button.focus();
}

// On the window, from the start: an armed tool must not hear this Escape first (line-card.ts).
if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

watchLightMenu({
  isOpen: () => open !== null,
  holds: (target) => Boolean(open && (open.root.contains(target) || open.button().contains(target))),
  close: () => open?.close(),
});
