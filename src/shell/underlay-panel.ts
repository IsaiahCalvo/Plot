import { removeCrop, startCropPlan } from "../sheet/crop-plan.ts";
import type { PlotAction } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { turnFitGain } from "../document/turn-plan.ts";
import type { Shape } from "../document/shapes.ts";
import { TEXT_BACKGROUNDS, textBackgroundOf, parseTextBackground } from "../document/text-background.ts";
import { parseTextSize, textSizeChoices, textSizeLabel, textSizeOf } from "../document/text-size.ts";
import { MIN_UNDERLAY_OPACITY, clampUnderlayOpacity, underlayDisplayOf, type UnderlayTone } from "../document/underlay-display.ts";
import { panelAction, ppKit } from "./selection-panel.ts";
import { pageScaleOf } from "../document/scale.ts";
import { printedScaleLabel } from "../document/printed-scale.ts";
import { isLayerLocked } from "../document/layers.ts";
import { icon } from "./icons.ts";
import { traceSectionHtml } from "./trace-panel.ts";

/**
 * The right panel's Underlay section (nothing picked) and the Background row on
 * a Text box or Callout. Display is two words, Faded and Color, on Rayon's
 * segmented toggle; Opacity is a slider with its percent beside it. The slider
 * previews on the desk while it moves and writes one undo step when let go.
 */

const TONES: readonly { value: UnderlayTone; label: string; tip: string }[] = [
  { value: "faded", label: "Faded", tip: "Gray, for line drawings, so your work stands out" },
  { value: "color", label: "Color", tip: "True color, for an aerial or a colored plan" },
];

function percent(opacity: number): string {
  return `${Math.round(opacity * 100)}%`;
}

function underlayParts(sheet: Sheet): { everyday: string; file: string } | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay) {
    return null;
  }
  const source = underlay.source;
  const file = source.kind === "pdf" ? `${source.fileName}, page ${source.page}` : source.fileName;
  const display = underlayDisplayOf(underlay);
  const off = ppKit.canEdit() ? "" : "disabled";
  const tones = TONES.map(
    (tone) =>
      `<button type="button" class="seg-item" data-underlay-tone="${tone.value}" aria-pressed="${display.tone === tone.value}" title="${ppKit.esc(tone.tip)}" ${off}>${tone.label}</button>`,
  ).join("");
  const value = Math.round(display.opacity * 100);
  const slider = `<div class="pp-slider">
      <input type="range" min="${Math.round(MIN_UNDERLAY_OPACITY * 100)}" max="100" step="5" value="${value}" data-underlay-opacity aria-label="Underlay opacity" aria-valuetext="${percent(display.opacity)}" style="--fill-pct:${value}%" ${off} />
      <output class="pp-slider-value num" data-underlay-opacity-value>${percent(display.opacity)}</output>
    </div>`;
  installUnderlayPanelListeners();
  return {
    everyday: `
    ${ppKit.row("Display", `<div class="seg pp-seg" role="group" aria-label="Underlay display">${tones}</div>`)}
    ${ppKit.row("Opacity", slider)}`,
    file,
  };
}

/**
 * Underlay in the rail (right-rail redesign): Display and Opacity, the two he
 * changes. The file, the scale warning, Move, Lock, Replace, Remove and Trace
 * go behind More; Move and Lock are also on a right-click on the plan.
 */
export function underlaySectionHtml(sheet: Sheet): string {
  const parts = underlayParts(sheet);
  return parts ? ppKit.section("underlay", "Underlay", parts.everyday) : "";
}

/** The Underlay's two everyday rows, for the page rail's own section. */
export function underlayRowsHtml(sheet: Sheet): string {
  return underlayParts(sheet)?.everyday ?? "";
}

/** True when the plan's own scale note is wrong on this Sheet: More gets a warning mark. */
export function underlayNeedsLook(sheet: Sheet): boolean {
  return planScaleNote(sheet) !== "";
}

/** What More holds for the Underlay: its file, the warning, the rare verbs, and Trace. */
export function underlayMoreHtml(sheet: Sheet): string {
  const parts = underlayParts(sheet);
  if (!parts) return "";
  const off = ppKit.canEdit() ? "" : "disabled";
  const rows = `
    ${ppKit.row("File", `<span class="pp-static pp-ellipsis" title="${ppKit.esc(parts.file)}">${ppKit.esc(parts.file)}</span>`)}
    ${planScaleNote(sheet)}
    ${ppKit.row("Position", `<button type="button" class="p-btn" data-move-plan title="Slide the plan in its frame; everything on an unlocked Layer goes with it" ${off}>Move plan</button>`)}
    ${ppKit.row("Lock", planLockButton(sheet, off))}
    ${ppKit.row("Crop", cropButtons(sheet, off))}
    ${turnRow(sheet, off)}
    ${ppKit.row("Plan", `<div class="pp-inline-actions"><button type="button" class="pp-btn pp-btn-inline" data-underlay-replace title="Choose another PDF or image for this Viewport" ${off}>Replace…</button><button type="button" class="pp-btn pp-btn-inline" data-underlay-remove title="Take the floor plan off this Sheet; your work stays" ${off}>Remove</button></div>`)}`;
  return ppKit.section("underlay-more", "Floor plan", rows) + traceSectionHtml(sheet);
}

/**
 * Rotate plan 90° (turn-plan.ts), and a hint when a quarter turn would let the
 * plan fill the frame at a larger scale (Davion gap 24: a mezzanine strip filled a tenth of the sheet).
 */
function turnRow(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf") return "";
  const gain = turnFitGain(sheet, viewportBoxInches(sheet));
  const hint = gain >= 1.4 ? `<p class="pp-note" data-turn-hint>Turned a quarter, this plan would fit the frame about ${gain.toFixed(1)} times larger. Rotate it, then use Resize everything by ratio on the plan's right-click menu.</p>` : "";
  const buttons = `<div class="pp-inline-actions"><button type="button" class="pp-btn pp-btn-inline" data-turn-plan="-90" title="Turn the plan and everything on it a quarter to the left" ${off}>90° left</button><button type="button" class="pp-btn pp-btn-inline" data-turn-plan="90" title="Turn the plan and everything on it a quarter to the right" ${off}>90° right</button></div>`;
  return `${ppKit.row("Rotate", buttons)}${hint}`;
}

/** Crop plan (AutoCAD's XCLIP): pick two corners; Remove crop shows the whole page again. */
function cropButtons(sheet: Sheet, off: string): string {
  const cropped = Boolean(sheet.viewport.underlay?.clip);
  const crop = `<button type="button" class="pp-btn pp-btn-inline" data-crop-plan title="Pick two corners. The plan outside them hides, on screen and in print." ${off}>${cropped ? "Crop again" : "Crop plan"}</button>`;
  const remove = cropped ? `<button type="button" class="pp-btn pp-btn-inline" data-remove-crop title="Show the whole page again" ${off}>Remove crop</button>` : "";
  return `<div class="pp-inline-actions">${crop}${remove}</div>`;
}

/**
 * Lock plan: the Underlay's own Layer lock on this Sheet, the same one the
 * Layers panel shows. Locked, the PDF holds still and cannot be picked or
 * moved; Move plan then slides only the work over it.
 */
function planLockButton(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  const locked = Boolean(underlay && isLayerLocked(sheet.layerStates, underlay.layerId));
  const tip = locked ? "Let the plan move again" : "Hold the PDF still. Move plan then moves only your work.";
  return `<button type="button" class="p-btn is-ghost ${locked ? "is-on" : ""}" data-plan-lock aria-pressed="${locked}" title="${tip}" ${off}>${icon(locked ? "lock" : "unlock", 14)}<span>${locked ? "Unlock plan" : "Lock plan"}</span></button>`;
}

/**
 * Critique 3 item 5, still open in 4: the Demo's plan prints its own "SCALE:
 * 1/4" = 1'-0"" and scale bar, but sits on the Sheet at 3/16". The title block
 * is right; the plan's own note is not, and he should know before he issues.
 */
function planScaleNote(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  const scale = underlay ? pageScaleOf(underlay) : null;
  if (!underlay || !scale || underlay.source.kind !== "pdf" || !(scale.worldInches > 0)) return "";
  const du = (scale.b.u - scale.a.u) * underlay.source.width;
  const dv = (scale.b.v - scale.a.v) * underlay.source.height;
  const native = Math.hypot(du, dv) / 72 / scale.worldInches;
  if (!(native > 0) || Math.abs(native / scale.paperInPerWorldIn - 1) < 0.02) return "";
  const own = printedScaleLabel(native);
  return `<p class="pp-note is-warn">The plan was drawn at ${ppKit.esc(own)}, so its own scale note and bar are wrong on this Sheet. It prints at ${ppKit.esc(scale.label)}, as the title block says.</p>`;
}

/** Background on picked Text boxes and Callouts, or "" when none is picked. */
export function textBackgroundRowHtml(shapes: readonly Shape[]): string {
  const texts = shapes.filter((shape) => shape.geom.kind === "text" || shape.geom.kind === "callout");
  if (texts.length === 0) {
    return "";
  }
  const values = new Set(texts.map((shape) => (shape.geom.kind === "text" || shape.geom.kind === "callout" ? textBackgroundOf(shape.geom) : "border")));
  const mixed = values.size > 1;
  const now = [...values][0];
  const blank = mixed ? [{ value: "", label: "Mixed", on: true }] : [];
  const options = [...blank, ...TEXT_BACKGROUNDS.map((item) => ({ value: item.value, label: item.label, on: !mixed && item.value === now }))];
  const ids = ppKit.esc(texts.map((shape) => shape.id).join(","));
  const off = ppKit.canEdit() ? "" : "disabled";
  installUnderlayPanelListeners();
  // Size sits above Background, as on the Next shape panel (UI audit 21).
  const sizes = new Set(texts.map((shape) => (shape.geom.kind === "text" || shape.geom.kind === "callout" ? textSizeOf(shape.geom) : 0)));
  const sizeNow = sizes.size === 1 ? [...sizes][0]! : null;
  const sizeOptions = [...(sizeNow === null ? [{ value: "", label: "Mixed", on: true }] : []), ...textSizeChoices(sizeNow)];
  const sizeRow = ppKit.row("Size", ppKit.selectBox(`data-text-size="${ids}" ${off}`, sizeOptions, "Text size"));
  return sizeRow + ppKit.row("Background", ppKit.selectBox(`data-text-bg="${ids}" ${off}`, options, "Text background"));
}

function sheetId(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (from?.closest("[data-underlay-remove]:not(:disabled)")) {
    send({ type: "removeUnderlay", sheetId: sheetId() }, "Floor plan removed. Your Devices and Shapes stay.");
    return;
  }
  if (from?.closest("[data-crop-plan]:not(:disabled)")) {
    startCropPlan();
    return;
  }
  if (from?.closest("[data-remove-crop]:not(:disabled)")) {
    removeCrop();
    return;
  }
  if (from?.closest("[data-underlay-replace]:not(:disabled)")) {
    // The dock's own picker places the file, so Replace is the same door as Place.
    document.querySelector<HTMLInputElement>("input[data-underlay-file]")?.click();
    return;
  }
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-underlay-tone]") : null;
  const tone = button?.dataset.underlayTone;
  if (!button || button.disabled || (tone !== "faded" && tone !== "color") || button.getAttribute("aria-pressed") === "true") {
    return;
  }
  send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { tone } }, tone === "color" ? "Underlay in color" : "Underlay faded");
}

/** While the slider moves, the desk shows the new opacity without a repaint. */
function onInput(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || field.dataset.underlayOpacity === undefined) {
    return;
  }
  const opacity = clampUnderlayOpacity(Number(field.value) / 100);
  field.style.setProperty("--fill-pct", `${field.value}%`);
  field.setAttribute("aria-valuetext", percent(opacity));
  const out = field.parentElement?.querySelector("[data-underlay-opacity-value]");
  if (out) {
    out.textContent = percent(opacity);
  }
  const graphic = document.querySelector<HTMLElement>("[data-underlay]");
  if (graphic) {
    graphic.style.opacity = opacity >= 1 ? "" : String(opacity);
  }
}

let opacityTimer = 0;

function commitOpacity(field: HTMLInputElement): void {
  const opacity = clampUnderlayOpacity(Number(field.value) / 100);
  const was = clampUnderlayOpacity(Number(field.getAttribute("value")) / 100);
  if (opacity === was) {
    return;
  }
  const refocus = document.activeElement === field;
  send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { opacity } }, `Underlay at ${percent(opacity)}`);
  if (refocus) {
    document.querySelector<HTMLInputElement>("[data-underlay-opacity]")?.focus({ preventScroll: true });
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.dataset.underlayOpacity !== undefined) {
    // Arrow keys fire `change` on every step. Wait for him to stop, so ten
    // presses are one undo step and the panel does not repaint under him.
    window.clearTimeout(opacityTimer);
    opacityTimer = window.setTimeout(() => commitOpacity(field), 350);
    return;
  }
  if (field instanceof HTMLSelectElement && field.dataset.textSize !== undefined) {
    const sizePt = parseTextSize(Number(field.value));
    const shapeIds = field.dataset.textSize.split(",").filter(Boolean);
    if (sizePt !== null && shapeIds.length > 0) {
      send({ type: "setTextSize", sheetId: sheetId(), shapeIds, sizePt }, `Text at ${textSizeLabel(sizePt)}`);
    }
    return;
  }
  if (field instanceof HTMLSelectElement && field.dataset.textBg !== undefined) {
    const background = parseTextBackground(field.value);
    const shapeIds = field.dataset.textBg.split(",").filter(Boolean);
    if (background && shapeIds.length > 0) {
      send({ type: "setTextBackground", sheetId: sheetId(), shapeIds, background }, "Background changed");
    }
  }
}

function installUnderlayPanelListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotUnderlayPanel) {
    return;
  }
  marks.__plotUnderlayPanel = true;
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
}
