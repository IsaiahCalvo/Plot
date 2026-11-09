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

export function bottomRowHtml(hex: string, opacity: number | null): string {
  const dropper = hasEyeDropper() ? `<button type="button" class="cp-dropper" data-cp-dropper aria-label="Pick a color from the screen" title="Pick a color from the screen">${icon("pipette", 16)}</button>` : "";
  const alpha = opacity === null ? "" : `<label class="cp-field cp-pct"><input type="text" inputmode="numeric" spellcheck="false" autocomplete="off" maxlength="4" data-kind="percent" data-cp-opacity aria-label="Opacity in percent" value="${Math.round(opacity * 100)}" /><span aria-hidden="true">%</span></label>`;
  return `<div class="cp-row">${dropper}<label class="cp-field cp-hex fs-hex"><span aria-hidden="true">#</span><input type="text" data-kind="hex" spellcheck="false" autocomplete="off" maxlength="9" aria-label="Hex code" value="${hex.replace("#", "")}" placeholder="1e6fd9" /></label>${alpha}</div>`;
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
