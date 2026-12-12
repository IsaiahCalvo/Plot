import "../styles/fill-style.css";
import "../styles/color-picker.css";
import { FILL_PRESETS, normalizeHex, parseHexAlpha } from "../document/fill-style.ts";
import { alphaBarHtml, bindAlphaDrag, bottomRowHtml, gridColors, paintAlphaBar, parsePercent, pickFromScreen, viewSwitchHtml, type ColorView } from "./color-popover-parts.ts";
import { floatBeside } from "./float.ts";
import { installSwatchKeys, markSwatch, swatchGroupHtml, type Swatch } from "./swatch-picker.ts";

/**
 * The color popover behind every Fill and Outline swatch (and the Next shape
 * "More colors"): the drafting colors and the last colors you used as
 * swatches (swatch-picker.ts); then, as in Survey's picker (KAL-792), either
 * its 8 by 6 color grid or the saturation square and hue bar of
 * vanilla-colorful (MIT, vendor/vanilla-colorful), switched in the head; an
 * opacity bar, and a row
 * with the eyedropper, the hex field and the opacity field, after Kibo UI's
 * color picker (UI audit 20). Every control shows the others' changes. A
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
};

const RECENT_KEY = "plot.recentColors";
const RECENT_MAX = 6;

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

let open: { root: HTMLElement; close: () => void } | null = null;

export function closeColorPopover(): void {
  open?.close();
}

export function isColorPopoverOpen(): boolean {
  return open !== null;
}

function groupHtml(label: string, swatches: readonly Swatch[], current: string | null): string {
  return swatchGroupHtml({ label, swatches, current, attrsOf: (s) => `data-pick="${s.value}"`, cls: "fs-chip" });
}

/** The picker element defines itself on import; loaded on the first open, so Node tests never touch HTMLElement. */
let pickerLoaded: Promise<unknown> | null = null;

function byLayerHtml(by: ColorPick["byLayer"]): string {
  if (!by) return "";
  return `<button type="button" class="cp-bylayer" data-cp-bylayer aria-pressed="${by.on}"><i class="cp-bylayer-chip" style="--swatch:${by.color}" aria-hidden="true"></i><span>By layer</span></button>`;
}

export function popoverHtml(pick: Pick<ColorPick, "label" | "value" | "opacity" | "byLayer">, recent: readonly string[]): string {
  const current = normalizeHex(pick.value);
  const color = current ?? "#000000";
  const alpha = pick.opacity === undefined ? null : (pick.opacity ?? 1);
  const view: ColorView = "grid";
  return `
    <div class="cp-head"><div class="fs-pop-head">${pick.label}</div>${viewSwitchHtml(view)}</div>
    ${byLayerHtml(pick.byLayer)}
    ${groupHtml("Drafting colors", FILL_PRESETS, current)}
    ${recent.length ? `<div class="fs-pop-sub">Recent</div>${groupHtml("Recent colors", recent.map((value) => ({ value, label: value })), current)}` : ""}
    <div class="cp-view" data-view="${view}">
      ${swatchGroupHtml({ label: "Preset colors", swatches: gridColors().map((value) => ({ value, label: value })), current, attrsOf: (s) => `data-pick="${s.value}"`, cls: "fs-chip", groupCls: "cp-grid" })}
      <hex-color-picker class="fs-picker"></hex-color-picker>
    </div>
    ${alpha === null ? "" : `<div class="fs-pop-sub">Opacity</div>${alphaBarHtml(color, alpha)}`}
    ${bottomRowHtml(current ?? "", alpha)}
    <p class="fs-pop-error" role="alert" hidden></p>`;
}

export function openColorPopover(pick: ColorPick): void {
  closeColorPopover();
  pickerLoaded ??= import("../../vendor/vanilla-colorful/hex-color-picker.js");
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
  document.body.append(root);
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
    anchor.style.setProperty("--swatch", color);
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
  let stop = floatBeside(root, anchor, { placement: "left-start", gap: 8, fitHeight: true, minHeight: 200 });
  /** The panel draws itself anew after a change: stay beside the new swatch. */
  const reanchor = (): void => {
    if (anchor.isConnected) return;
    const next = pick.findAnchor?.();
    if (!next) return;
    anchor = next;
    stop();
    stop = floatBeside(root, anchor, { placement: "left-start", gap: 8, fitHeight: true, minHeight: 200 });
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
      if (pctField) pctField.value = String(Math.round((next ?? alpha) * 100));
    },
    commit: commitOpacity,
  });
  hexField.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (typedHex()) close();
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

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      anchor.focus();
    }
  };
  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !anchor.contains(event.target as Node)) close();
  };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);

  function close(): void {
    if (!open || open.root !== root) return;
    cancelAlpha?.();
    release();
    stop();
    window.removeEventListener("pointerup", release);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    root.remove();
    open = null;
  }
  open = { root, close };
  (root.querySelector<HTMLElement>('.sw[aria-checked="true"]') ?? root.querySelector<HTMLElement>(".sw"))?.focus();
}
