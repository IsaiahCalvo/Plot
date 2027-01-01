import { icon } from "./icons.ts";

/**
 * The color popover's lower half (UI audit 20, Isaiah 2026-10-07), Kibo UI's
 * color picker (Hayden Bleasel, MIT) built on vanilla-colorful: under the
 * saturation square and the hue bar, an opacity bar over a checkerboard, then
 * one row with the eyedropper, the hex field and the opacity field.
 */

export const OPACITY_STEP = 1;

/** "#1e6fd9" with an opacity as 8 digits, "#1e6fd980"; plain 6 digits at 100 percent. */
export function hexWithAlpha(hex: string, opacity: number): string {
  if (opacity >= 1) return hex;
  return `${hex}${Math.round(opacity * 255).toString(16).padStart(2, "0")}`;
}

/** A typed opacity ("50", "50%", " 7 ") as 0 to 1; null when it is not a number from 0 to 100. */
export function parsePercent(text: string): number | null {
  const raw = text.trim().replace(/%$/, "").trim();
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const value = Number(raw);
  return value >= 0 && value <= 100 ? Math.round(value) / 100 : null;
}

/** Whether this browser has the EyeDropper API (Chrome and Edge); the button hides otherwise. */
export function hasEyeDropper(): boolean {
  return typeof window !== "undefined" && "EyeDropper" in window;
}

/** One pick from the screen, or null when he pressed Esc. */
export async function pickFromScreen(): Promise<string | null> {
  const Dropper = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
  if (!Dropper) return null;
  try {
    return (await new Dropper().open()).sRGBHex;
  } catch {
    return null;
  }
}

export function alphaBarHtml(hex: string, opacity: number): string {
  const pct = Math.round(opacity * 100);
  return `<div class="cp-alpha" role="slider" tabindex="0" aria-label="Opacity" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="${pct} percent" style="--cp-color:${hex};--cp-at:${pct}%"><span class="cp-alpha-thumb" aria-hidden="true"></span></div>`;
}

export function bottomRowHtml(hex: string, opacity: number | null, view: ColorView = "grid"): string {
  const dropper = hasEyeDropper() ? `<button type="button" class="cp-dropper" data-cp-dropper aria-label="Pick a color from the screen" title="Pick a color from the screen">${icon("pipette", 13)}</button>` : "";
  const alpha = opacity === null ? "" : `<label class="cp-field cp-pct"><input type="text" inputmode="numeric" spellcheck="false" autocomplete="off" maxlength="4" data-kind="percent" data-cp-opacity aria-label="Opacity in percent" value="${Math.round(opacity * 100)}" /><span aria-hidden="true">%</span></label>`;
  return `<div class="cp-row">${viewSwitchHtml(view)}<div class="cp-fields">${dropper}<label class="cp-field cp-hex fs-hex"><span aria-hidden="true">#</span><input type="text" data-kind="hex" spellcheck="false" autocomplete="off" maxlength="9" aria-label="Hex code" value="${hex.replace("#", "")}" placeholder="1e6fd9" /></label>${alpha}</div></div>`;
}

/** The opacity under a pointer on the bar, 0 to 1. */
export function alphaAt(bar: HTMLElement, clientX: number): number {
  const box = bar.getBoundingClientRect();
  const t = box.width > 0 ? (clientX - box.left) / box.width : 1;
  return Math.round(Math.min(1, Math.max(0, t)) * 100) / 100;
}

/** Show `hex` and `opacity` on the bar. */
export function paintAlphaBar(bar: HTMLElement, hex: string, opacity: number): void {
  const pct = Math.round(opacity * 100);
  bar.style.setProperty("--cp-color", hex);
  bar.style.setProperty("--cp-at", `${pct}%`);
  bar.setAttribute("aria-valuenow", String(pct));
  bar.setAttribute("aria-valuetext", `${pct} percent`);
}

/** The opacity one key moves the bar to, or null for any other key. */
export function alphaKey(key: string, opacity: number, big: boolean): number | null {
  const step = (big ? 10 : OPACITY_STEP) / 100;
  if (key === "ArrowRight" || key === "ArrowUp") return Math.min(1, Math.round((opacity + step) * 100) / 100);
  if (key === "ArrowLeft" || key === "ArrowDown") return Math.max(0, Math.round((opacity - step) * 100) / 100);
  if (key === "Home") return 0;
  if (key === "End") return 1;
  return null;
}

/*
 * Survey's color grid (CompactColorPicker.jsx, KAL-792): six rows of one
 * lightness each, one column per hue at a flat 85% saturation, and a grey
 * column on the right on its own ramp, so it reaches real white and near-black.
 */
const GRID_COLUMNS = 8;
const GRID_LIGHTNESS = [88, 72, 56, 44, 32, 20] as const;
const GRID_GRAY_LIGHTNESS = [100, 80, 60, 45, 25, 8] as const;
const GRID_SATURATION = 85;

const hexPair = (channel: number): string => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, "0");

/** HSL (degrees, percent, percent) as "#rrggbb". */
export function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = light - c / 2;
  return `#${hexPair((r + m) * 255)}${hexPair((g + m) * 255)}${hexPair((b + m) * 255)}`;
}

/** The grid's 48 colors, row by row. */
export function gridColors(): string[] {
  const hues = GRID_COLUMNS - 1;
  return GRID_LIGHTNESS.flatMap((lightness, row) => [
    ...Array.from({ length: hues }, (_, column) => hslToHex(Math.round((column * 360) / hues), GRID_SATURATION, lightness)),
    hslToHex(0, 0, GRID_GRAY_LIGHTNESS[row]!),
  ]);
}

export type ColorView = "grid" | "spectrum";

/** Survey's two views, as a small two-button switch: the grid, or the square and hue bar. */
export function viewSwitchHtml(view: ColorView): string {
  const tab = (id: ColorView, label: string, glyph: "layoutGrid" | "sparkle") =>
    `<button type="button" role="tab" class="cp-view-tab" data-cp-view="${id}" aria-selected="${view === id}" aria-label="${label}" title="${label}">${icon(glyph, 12)}</button>`;
  return `<div class="cp-views" role="tablist" aria-label="Color view">${tab("grid", "Preset colors", "layoutGrid")}${tab("spectrum", "Color spectrum", "sparkle")}</div>`;
}

/** One captured drag previews any number of values and commits once. */
export function bindAlphaDrag(input: {
  bar: HTMLElement;
  current: () => number;
  preview: (opacity: number | null) => void;
  commit: (opacity: number) => boolean | void;
}): () => void {
  const { bar } = input;
  let pointer: number | null = null;
  const release = (): void => {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    if (bar.hasPointerCapture(id)) bar.releasePointerCapture(id);
  };
  const cancel = (): void => {
    if (pointer === null) return;
    release();
    input.preview(null);
  };
  bar.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || pointer !== null) return;
    bar.focus({ preventScroll: true });
    bar.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    input.preview(alphaAt(bar, event.clientX));
  });
  bar.addEventListener("pointermove", (event) => {
    if (pointer === event.pointerId) input.preview(alphaAt(bar, event.clientX));
  });
  bar.addEventListener("pointerup", (event) => {
    if (pointer !== event.pointerId) return;
    const next = alphaAt(bar, event.clientX);
    release();
    if (input.commit(next) === false) input.preview(null);
  });
  const cancelPointer = (event: PointerEvent): void => {
    if (pointer === event.pointerId) cancel();
  };
  bar.addEventListener("pointercancel", cancelPointer);
  bar.addEventListener("lostpointercapture", cancelPointer);
  bar.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      cancel();
      return;
    }
    const next = alphaKey(event.key, input.current(), event.shiftKey || event.key.startsWith("Page"));
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
    input.commit(next);
  });
  return cancel;
}
