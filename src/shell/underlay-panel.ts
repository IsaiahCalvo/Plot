import { removeCrop, startCropPlan, trimMargins } from "../sheet/crop-plan.ts";
import type { PlotAction } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { planTurnRefusal, turnFitGain } from "../document/turn-plan.ts";
import type { Shape } from "../document/shapes.ts";
import { TEXT_BACKGROUNDS, textBackgroundOf, parseTextBackground } from "../document/text-background.ts";
import { parseTextSize, textRegular, textSizeChoices, textSizeLabel, textSizeOf } from "../document/text-size.ts";
import { MAX_UNDERLAY_LEVELS, MIN_UNDERLAY_OPACITY, clampUnderlayLevels, clampUnderlayOpacity, clampUnderlayWeight, isUnderlayTone, underlayDisplayOf, underlayWeightOf, type UnderlayTone } from "../document/underlay-display.ts";
import { previewUnderlayLevels } from "../sheet/underlay-tone.ts";
import { currentDocument, showStatus } from "./contracts.ts";
import { findSheet } from "../document/sheet.ts";
import { hasEyeDropper, pickFromScreen } from "./color-popover-parts.ts";
import { panelAction, ppKit } from "./selection-panel.ts";
import { pageScaleOf, printedScaleOn, scaleLabelOnPaper } from "../document/scale.ts";
import { printedScaleLabel } from "../document/printed-scale.ts";
import { isLayerLocked } from "../document/layers.ts";
import { icon } from "./icons.ts";
import { traceSectionHtml } from "./trace-panel.ts";
import { planLayersRowHtml } from "./plan-layers-panel.ts";
import { cleansTones, DEFAULT_ERASE_TOLERANCE, type ScanClean } from "../document/scan-clean.ts";
import { clampTurn, MAX_TURN_DEG } from "../document/scan-tilt.ts";
import type { DeskCleanAsk } from "../sheet/clean-scan-desk.ts";
import { eraseFromWords } from "../sheet/clean-scan-erase.ts";
import { installFillStyleListeners } from "./fill-style-bind.ts";
import { textAlignButtonHtml, textAlignFacts } from "./text-align-card.ts";
import { markButtonsHtml } from "./text-side.ts";

/**
 * The right panel's Underlay section (nothing picked) and the Background row on
 * a Text box or Callout. Display is two words, Faded and Color, on Rayon's
 * segmented toggle; Opacity is a slider with its percent beside it. A Faded
 * plan also has Contrast: how far its levels stretch before the fade, so a
 * plan drawn in gray, a scan or a pre-screened PDF prints at the gray a black
 * line drawing does. It starts at the plan's own measured line tone; Set from
 * plan, behind More, measures it again. Both sliders preview on the desk while they move and
 * write one undo step when let go.
 */

const TONES: readonly { value: UnderlayTone; label: string; tip: string }[] = [
  { value: "faded", label: "Faded", tip: "Gray, for line drawings, so your work stands out" },
  { value: "photo", label: "Photo", tip: "For an aerial or a photo: muted and light, with its roofs, roads and lawns still apart" },
  { value: "color", label: "Color", tip: "True color, for a colored plan" },
];

const WEIGHTS: readonly number[] = [0, 0.25, 0.5, 0.75, 1, 1.5, 2];

/**
 * Line weight, PDF plans only: points added to every line of the plan, for an
 * architect's plan plotted in hairlines. A choice, not a slider: each step
 * draws the plan again, and seven named weights are all a plot style offers.
 */
function weightRow(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf") return "";
  const now = underlayWeightOf(underlay);
  const options = WEIGHTS.map((w) => ({ value: String(w), label: w === 0 ? "As drawn" : `+${w} pt`, on: w === now }));
  return ppKit.row("Line weight", ppKit.selectBox(`data-underlay-weight title="Thickens every line of the plan, for a plan drawn in hairlines that is too faint to read" ${off}`, options, "Plan line weight"));
}

/**
 * Clean scan, picture plans only (scan-clean.ts): the paper goes white and the specks go. The scan is kept in the
 * job beside the cleaned picture, so As scanned puts it back. The numbers are the command line's
 * (plot sheet clean-scan); here it is on or off.
 */
function scanRow(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image") return "";
  // A plan only straightened keeps its tones as scanned, so it reads As scanned here.
  const cleaned = Boolean(underlay.source.asScanned && underlay.source.clean && cleansTones(underlay.source.clean));
  const options = [
    { value: "scan", label: "As scanned", on: !cleaned },
    { value: "clean", label: "Cleaned", on: cleaned },
  ];
  return ppKit.row("Scan", ppKit.selectBox(`data-underlay-scan title="Cleaned makes a scan's paper white and takes its specks out. The scan is kept, so As scanned puts it back" ${off}`, options, "Clean scan"));
}

/**
 * Erase colors and Tolerance, picture plans only: the command line's --erase-color and --tolerance. Old markup
 * baked into a scan (Survey tags, cones, callouts in their own colors) is wiped and filled from the paper round it.
 * A change cleans the scan again from the scan as it was, so nothing is lost.
 */
function eraseRows(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image") return "";
  const erase = underlay.source.clean?.erase;
  const colors = erase ? erase.colors.map((c) => c.replace(/^#/, "")).join(", ") : "";
  const swatches = erase ? `<span class="pp-erase-swatches" aria-hidden="true">${erase.colors.map((c) => `<i style="background:${ppKit.esc(c)}"></i>`).join("")}</span>` : "";
  // The color to wipe is on the plan itself, so the pick is off the screen: nobody reads a hex code off a scan.
  const dropper = hasEyeDropper() ? `<button type="button" class="pp-btn pp-btn-inline" data-underlay-erase-pick aria-label="Pick a color off the plan" title="Pick a color off the plan" ${off}>${icon("pipette", 14)}</button>` : "";
  const box = (attrs: string, value: string, label: string, placeholder: string, title: string): string =>
    `<label class="pp-input"><input type="text" data-kind="text" ${attrs} spellcheck="false" autocomplete="off" value="${ppKit.esc(value)}" aria-label="${ppKit.esc(label)}" placeholder="${ppKit.esc(placeholder)}" title="${ppKit.esc(title)}" ${off} /></label>`;
  return `${ppKit.row("Erase colors", `<div class="pp-erase">${box("data-underlay-erase", colors, "Erase colors", "None", "Wipes old markup in these colors, like ff0000, 00a0ff, and fills it from the paper round it. Leave blank to keep every color.")}${swatches}${dropper}</div>`)}
    ${ppKit.row("Tolerance", box(`data-underlay-tolerance inputmode="numeric"`, String(erase?.tolerance ?? DEFAULT_ERASE_TOLERANCE), "Erase tolerance", String(DEFAULT_ERASE_TOLERANCE), "How close a color must be to go, 0 to 255. Raise it when some markup stays."))}`;
}

/**
 * Straighten, picture plans only (scan-tilt.ts): the turn in degrees that levels a crooked scan, and Find tilt,
 * which reads it off the plan's walls. The scan is kept, so 0 puts it back as it came in.
 */
function straightenRow(sheet: Sheet, off: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image") return "";
  const turn = clampTurn(underlay.source.clean?.turnDeg ?? 0);
  const field = `<label class="pp-input pp-input-turn"><input type="text" data-kind="text" data-underlay-turn inputmode="decimal" spellcheck="false" autocomplete="off" value="${turn ? `${turn}°` : ""}" placeholder="0°" aria-label="Straighten, in degrees" title="Turns the plan this many degrees, up to ${MAX_TURN_DEG}. Plus turns it right, minus turns it left. 0 puts it back as scanned." ${off} /></label>`;
  const find = `<button type="button" class="pp-btn pp-btn-inline" data-underlay-level title="Plot reads the tilt off the plan's walls and turns it level" ${off}>Find tilt</button>`;
  return ppKit.row("Straighten", `<div class="pp-inline-actions">${field}${find}</div>`);
}

function percent(opacity: number): string {
  return `${Math.round(opacity * 100)}%`;
}

function underlayParts(sheet: Sheet): { everyday: string; contrast: string; file: string } | null {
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
      <input type="range" min="${Math.round(MIN_UNDERLAY_OPACITY * 100)}" max="100" step="5" value="${value}" data-underlay-opacity aria-label="Floor plan opacity" aria-valuetext="${percent(display.opacity)}" style="--fill-pct:${value}%" ${off} />
      <output class="pp-slider-value num" data-underlay-opacity-value>${percent(display.opacity)}</output>
    </div>`;
  const contrastValue = Math.round((display.levels ?? 0) * 100);
  const contrastMax = Math.round(MAX_UNDERLAY_LEVELS * 100);
  // Color shows the file as it is, so it has no Contrast.
  const contrast = display.tone !== "faded" ? "" : ppKit.row("Contrast", `<div class="pp-slider">
      <input type="range" min="0" max="${contrastMax}" step="1" value="${contrastValue}" data-underlay-levels aria-label="Floor plan contrast" aria-valuetext="${contrastValue}%" title="Darkens a pale plan: its own line tone prints as black lines do. 0% leaves the plan as drawn." style="--fill-pct:${(contrastValue / contrastMax) * 100}%" ${off} />
      <output class="pp-slider-value num" data-underlay-levels-value>${contrastValue}%</output>
    </div>`);
  installUnderlayPanelListeners();
  settleSliders();
  return {
    everyday: `
    ${ppKit.row("Display", `<div class="seg pp-seg" role="group" aria-label="Floor plan display">${tones}</div>`)}
    ${ppKit.row("Opacity", slider)}
    ${planLayersRowHtml(sheet)}`,
    contrast,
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
  return parts ? ppKit.section("underlay", "Floor plan", parts.everyday + parts.contrast) : "";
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
    ${parts.contrast}
    ${underlayDisplayOf(sheet.viewport.underlay).tone === "faded" ? ppKit.row("", `<button type="button" class="pp-btn pp-btn-inline" data-underlay-levels-auto title="Measure the plan's own line tone again, over the part that shows, and set Contrast from it" ${off}>Set from plan</button>`) : ""}
    ${weightRow(sheet, off)}
    ${scanRow(sheet, off)}
    ${eraseRows(sheet, off)}
    ${straightenRow(sheet, off)}
    ${turnRow(sheet, off)}
    ${ppKit.row("Plan", `<div class="pp-inline-actions"><button type="button" class="pp-btn pp-btn-inline" data-underlay-replace title="Choose another PDF or image for this Viewport" ${off}>Replace…</button><button type="button" class="pp-btn pp-btn-inline" data-underlay-remove title="Take the floor plan off this Page; your work stays" ${off}>Remove</button></div>`)}`;
  return ppKit.section("underlay-more", "Floor plan", rows) + traceSectionHtml(sheet);
}

/**
 * Rotate plan 90° (turn-plan.ts), and a hint when a quarter turn would let the
 * plan fill the frame at a larger scale (Davion gap 24: a mezzanine strip filled a tenth of the sheet).
 */
function turnRow(sheet: Sheet, canEdit: string): string {
  const underlay = sheet.viewport.underlay;
  if (!underlay) return "";
  // Greyed on a locked plan, as the right-click menu's own rows are.
  const off = canEdit || (planTurnRefusal(sheet, true) ? "disabled" : "");
  const gain = turnFitGain(sheet, viewportBoxInches(sheet));
  const hint = gain >= 1.4 ? `<p class="pp-note" data-turn-hint>Turned a quarter, this plan would fit the frame about ${gain.toFixed(1)} times larger. Rotate it, then use Resize everything by ratio on the plan's right-click menu.</p>` : "";
  const buttons = `<div class="pp-inline-actions"><button type="button" class="pp-btn pp-btn-inline" data-turn-plan="-90" title="Turn the plan and everything on it a quarter to the left" ${off}>90° left</button><button type="button" class="pp-btn pp-btn-inline" data-turn-plan="90" title="Turn the plan and everything on it a quarter to the right" ${off}>90° right</button></div>`;
  return `${ppKit.row("Rotate", buttons)}${hint}`;
}

/** The Underlay's Layer is locked on this Sheet: the plan holds still, so it cannot be cropped or turned. */
function planIsLocked(sheet: Sheet): boolean {
  const underlay = sheet.viewport.underlay;
  return Boolean(underlay && isLayerLocked(sheet.layerStates, underlay.layerId));
}

/** Crop plan (AutoCAD's XCLIP): pick two corners; Remove crop shows the whole page again. */
function cropButtons(sheet: Sheet, canEdit: string): string {
  const off = canEdit || (planIsLocked(sheet) ? "disabled" : "");
  const cropped = Boolean(sheet.viewport.underlay?.clip);
  const crop = `<button type="button" class="pp-btn pp-btn-inline" data-crop-plan title="Pick two corners. The plan outside them hides, on screen and in print." ${off}>${cropped ? "Crop again" : "Crop plan"}</button>`;
  const remove = cropped ? `<button type="button" class="pp-btn pp-btn-inline" data-remove-crop title="Show the whole page again" ${off}>Remove crop</button>` : "";
  const trim = `<button type="button" class="pp-btn pp-btn-inline" data-trim-margins title="Crop to the drawing: the blank paper round it hides" ${off}>Trim margins</button>`;
  return `<div class="pp-inline-actions">${crop}${cropped ? remove : trim}</div>`;
}

/**
 * Lock plan: the Underlay's own Layer lock on this Sheet, the same one the
 * Layers panel shows. Locked, the PDF holds still and cannot be picked or
 * moved; Move plan then slides only the work over it.
 */
function planLockButton(sheet: Sheet, off: string): string {
  const locked = planIsLocked(sheet);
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
  // The scale as the paper prints it: canvas inches are 24/11 of 11x17's, so comparing those called every plan wrong.
  const paper = currentDocument.peek()?.()?.printPaper === "ansiB" ? "half" : "arch-d";
  if (!(native > 0) || Math.abs(native / printedScaleOn(scale.paperInPerWorldIn, paper) - 1) < 0.02) return "";
  const own = printedScaleLabel(native);
  return `<p class="pp-note is-warn">The plan was drawn at ${ppKit.esc(own)}, so its own scale note and bar are wrong on this Page. It prints at ${ppKit.esc(scaleLabelOnPaper(scale.paperInPerWorldIn, paper))}, as the title block says.</p>`;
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
  // Weight, said outright: a box drawn at a size was regular and nothing on the card could change it (hub, 2026-11-10).
  const bold = (shape: Shape): boolean => (shape.geom.kind === "text" && shape.geom.face ? shape.geom.face === "bold" : (shape.geom.kind === "text" || shape.geom.kind === "callout") && !textRegular(shape.geom));
  const weights = new Set(texts.map(bold));
  const weightNow = weights.size === 1 ? [...weights][0]! : null;
  const weightOptions = [
    ...(weightNow === null ? [{ value: "", label: "Mixed", on: true }] : []),
    { value: "regular", label: "Regular", on: weightNow === false },
    { value: "bold", label: "Bold", on: weightNow === true },
  ];
  const weightRow = ppKit.row("Weight", ppKit.selectBox(`data-text-weight="${ids}" ${off}`, weightOptions, "Text weight"));
  // Italic, underline and strikethrough, and the words' own color, as Survey's text settings.
  const looks = texts.map((shape) => shape.geom).filter((geom) => geom.kind === "text" || geom.kind === "callout");
  const marks = { ...(looks.every((geom) => geom.italic) ? { italic: true as const } : {}), ...(looks.every((geom) => geom.underline) ? { underline: true as const } : {}), ...(looks.every((geom) => geom.strike) ? { strike: true as const } : {}) };
  installFillStyleListeners();
  const marksRow = ppKit.row("Style", `<span class="pp-marks" role="group" aria-label="Text style">${markButtonsHtml(marks, "dock-btn sel-bar-btn", (mark) => `data-fs-ids="${ids}" data-fs-mark="${mark}" ${off}`)}</span>`);
  const align = textAlignFacts(looks);
  const alignRow = align ? ppKit.row("Alignment", `<span class="pp-marks">${textAlignButtonHtml(align, "panel", "dock-btn sel-bar-btn", `data-fs-ids="${ids}" ${off}`)}</span>`) : "";
  // One line lifted or turned (`face`) has no box behind it to set.
  const boxed = texts.some((shape) => !(shape.geom.kind === "text" && shape.geom.face));
  return sizeRow + weightRow + marksRow + alignRow + (boxed ? ppKit.row("Background", ppKit.selectBox(`data-text-bg="${ids}" ${off}`, options, "Text background")) : "");
}

let sliderHeld = false;
let settleQueued = false;

/**
 * A range input keeps the value he last dragged it to, whatever its `value`
 * attribute says after a repaint, so Undo moved the plan and the percent but
 * left the thumb behind. Once the panel has painted, each slider takes its
 * attribute again, unless he is on it (held, or keys not yet committed).
 */
function settleSliders(): void {
  if (settleQueued || typeof document === "undefined") return;
  settleQueued = true;
  requestAnimationFrame(() => {
    settleQueued = false;
    if (sliderHeld || levelsTimer || opacityTimer) return;
    document.querySelectorAll<HTMLInputElement>("[data-underlay-levels], [data-underlay-opacity]").forEach((field) => {
      const painted = field.getAttribute("value");
      if (painted !== null && field.value !== painted) field.value = painted;
    });
  });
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
    send({ type: "removeUnderlay", sheetId: sheetId() }, "Floor plan removed. Your Blocks and Annotations stay.");
    return;
  }
  if (from?.closest("[data-crop-plan]:not(:disabled)")) {
    startCropPlan();
    return;
  }
  if (from?.closest("[data-trim-margins]:not(:disabled)")) {
    void trimMargins();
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
  if (from?.closest("[data-underlay-level]:not(:disabled)")) {
    void cleanScanNow({ turn: "auto" });
    return;
  }
  if (from?.closest("[data-underlay-erase-pick]:not(:disabled)")) {
    void pickErase();
    return;
  }
  if (from?.closest("[data-underlay-levels-auto]:not(:disabled)")) {
    void autoLevels();
    return;
  }
  const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-underlay-tone]") : null;
  const tone = button?.dataset.underlayTone;
  if (!button || button.disabled || !isUnderlayTone(tone) || button.getAttribute("aria-pressed") === "true") {
    return;
  }
  send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { tone } }, tone === "color" ? "Floor plan in color" : tone === "photo" ? "Floor plan as a photo" : "Floor plan faded");
}

/** Set from plan: the plan's own line tone, measured again (after a crop, or on a job placed before Contrast). */
async function autoLevels(): Promise<void> {
  const id = sheetId();
  const open = currentDocument.peek()?.();
  const underlay = open ? findSheet(open, id)?.viewport.underlay : null;
  if (!underlay) return;
  // Loaded when pressed: the measure draws the page with pdf.js, which this panel's own tests do not load.
  const { lineToneOfUnderlay } = await import("../sheet/underlay-measure.ts");
  const levels = await lineToneOfUnderlay(underlay);
  if (sheetId() !== id) return;
  if (levels === undefined) {
    showStatus.peek()?.("Plot can't measure that plan. Set Contrast by hand.", "error");
    return;
  }
  const now = clampUnderlayLevels(underlayDisplayOf(underlay).levels);
  if (levels === now) {
    showStatus.peek()?.(`Contrast already matches the plan, ${Math.round(levels * 100)}%`);
    return;
  }
  send({ type: "setUnderlayDisplay", sheetId: id, display: { levels } }, `Contrast set from the plan, ${Math.round(levels * 100)}%`);
}

/** "turned 1.25° right" or "left", from a turn in degrees clockwise. */
function turnWords(deg: number): string {
  return `${Math.abs(deg)}° ${deg > 0 ? "right" : "left"}`;
}

/** Cleaned or Straighten: the pass runs here in the browser on the scan at its full size, then one undo step swaps the picture. */
async function cleanScanNow(ask: DeskCleanAsk = {}): Promise<void> {
  const id = sheetId();
  const open = currentDocument.peek()?.();
  const underlay = open ? findSheet(open, id)?.viewport.underlay : null;
  if (!underlay) return;
  showStatus.peek()?.(ask.turn === "auto" ? "Finding the tilt…" : ask.turn !== undefined ? "Turning the plan…" : "Cleaning the scan…");
  // Loaded when chosen: the pass and its PNG writer are no part of opening a job.
  const { cleanedForDesk } = await import("../sheet/clean-scan-desk.ts");
  const done = await cleanedForDesk(underlay, ask);
  if (sheetId() !== id) return;
  if (!done) {
    showStatus.peek()?.("Plot can't clean that picture. Bring in a cleaner scan, or change its Display.", "error");
    return;
  }
  const turn = done.clean.turnDeg ?? 0;
  if (ask.turn !== undefined || ask.tones === "off") {
    const had = clampTurn(underlay.source.clean?.turnDeg ?? 0);
    if (ask.turn === "auto" && turn === had) {
      showStatus.peek()?.(turn ? `The plan is level: it is already turned ${turnWords(turn)}` : "Plot found no tilt: the plan's walls are level already");
      return;
    }
    // Nothing left to change: the scan goes back as it came in.
    if (!turn && !cleansTones(done.clean)) {
      if (underlay.source.asScanned) send({ type: "restoreUnderlayScan", sheetId: id }, "Plan as scanned");
      return;
    }
    const said = ask.tones === "off" ? `Plan as scanned, still turned ${turnWords(turn)}` : ask.turn === "auto" ? `Plan turned ${turnWords(turn)} to level its walls` : turn ? `Plan turned ${turnWords(turn)}` : "Plan no longer turned";
    send({ type: "cleanUnderlayScan", sheetId: id, mimeType: "image/png", bytesBase64: done.bytesBase64, clean: done.clean }, said);
    return;
  }
  const erase = ask.erase;
  const said = erase !== undefined
    ? erase ? `Scan cleaned: ${erase.colors.length === 1 ? "1 color" : `${erase.colors.length} colors`} erased` : "Scan cleaned: no color erased"
    : done.specks > 0 ? `Scan cleaned: paper white, ${done.specks} specks out` : "Scan cleaned: paper white";
  send({ type: "cleanUnderlayScan", sheetId: id, mimeType: "image/png", bytesBase64: done.bytesBase64, clean: done.clean }, said);
}

/** Straighten typed: a turn in degrees, or say what is wrong. */
function commitTurn(field: HTMLInputElement): void {
  const words = field.value.replace(/[°\s]|deg(rees?)?/gi, "");
  const deg = words === "" ? 0 : Number(words);
  if (!Number.isFinite(deg) || Math.abs(deg) > MAX_TURN_DEG) {
    showStatus.peek()?.(`Straighten takes degrees from -${MAX_TURN_DEG} to ${MAX_TURN_DEG}, like 1.5 or -0.75.`, "error");
    return;
  }
  const open = currentDocument.peek()?.();
  const was = open ? findSheet(open, sheetId())?.viewport.underlay : null;
  if (was?.source.kind !== "image" || clampTurn(deg) === clampTurn(was.source.clean?.turnDeg ?? 0)) return;
  void cleanScanNow({ turn: deg });
}

/** Erase colors or Tolerance typed: clean the scan again with them, or say what is wrong. */
function commitErase(field: HTMLInputElement): void {
  const body = field.closest(".pp-body") ?? document;
  const colors = body.querySelector<HTMLInputElement>("[data-underlay-erase]")?.value ?? "";
  const tolerance = body.querySelector<HTMLInputElement>("[data-underlay-tolerance]")?.value ?? "";
  const read = eraseFromWords(colors, tolerance);
  if ("error" in read) {
    showStatus.peek()?.(read.error, "error");
    return;
  }
  const open = currentDocument.peek()?.();
  const was = open ? findSheet(open, sheetId())?.viewport.underlay : null;
  const now = was?.source.kind === "image" ? was.source.clean?.erase : undefined;
  if (JSON.stringify(now ?? null) === JSON.stringify(read.erase)) return;
  void cleanScanNow({ erase: read.erase });
}

/** The eyedropper beside Erase colors: the color he presses joins the ones in the box, and the scan is cleaned again. */
async function pickErase(): Promise<void> {
  const plan = document.querySelector("[data-underlay-host]");
  plan?.classList.add("is-picking");
  await new Promise((shown) => requestAnimationFrame(() => requestAnimationFrame(shown)));
  const hex = await pickFromScreen().finally(() => plan?.classList.remove("is-picking"));
  const field = document.querySelector<HTMLInputElement>("[data-underlay-erase]");
  if (!hex || !field) return;
  field.value = [field.value.trim(), hex.replace("#", "").toLowerCase()].filter(Boolean).join(", ");
  commitErase(field);
}

/** While a slider moves, the desk shows the new opacity or contrast without a repaint. */
function onInput(event: Event): void {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.dataset.underlayLevels !== undefined) {
    const levels = clampUnderlayLevels(Number(field.value) / 100);
    field.style.setProperty("--fill-pct", `${(Number(field.value) / Number(field.max)) * 100}%`);
    field.setAttribute("aria-valuetext", `${field.value}%`);
    const out = field.parentElement?.querySelector("[data-underlay-levels-value]");
    if (out) out.textContent = `${field.value}%`;
    previewUnderlayLevels(levels);
    return;
  }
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
  send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { opacity } }, `Floor plan at ${percent(opacity)}`);
  if (refocus) {
    document.querySelector<HTMLInputElement>("[data-underlay-opacity]")?.focus({ preventScroll: true });
  }
}

let levelsTimer = 0;

function commitLevels(field: HTMLInputElement): void {
  const levels = clampUnderlayLevels(Number(field.value) / 100);
  const was = clampUnderlayLevels(Number(field.getAttribute("value")) / 100);
  if (levels === was) {
    return;
  }
  const refocus = document.activeElement === field;
  send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { levels } }, `Floor plan contrast at ${Math.round(levels * 100)}%`);
  if (refocus) {
    document.querySelector<HTMLInputElement>("[data-underlay-levels]")?.focus({ preventScroll: true });
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.dataset.underlayTurn !== undefined) {
    commitTurn(field);
    return;
  }
  if (field instanceof HTMLInputElement && (field.dataset.underlayErase !== undefined || field.dataset.underlayTolerance !== undefined)) {
    commitErase(field);
    return;
  }
  if (field instanceof HTMLInputElement && field.dataset.underlayLevels !== undefined) {
    // As Opacity: arrow keys fire `change` on every step, so wait for him to stop.
    window.clearTimeout(levelsTimer);
    levelsTimer = window.setTimeout(() => {
      levelsTimer = 0;
      commitLevels(field);
    }, 350);
    return;
  }
  if (field instanceof HTMLInputElement && field.dataset.underlayOpacity !== undefined) {
    // Arrow keys fire `change` on every step. Wait for him to stop, so ten
    // presses are one undo step and the panel does not repaint under him.
    window.clearTimeout(opacityTimer);
    opacityTimer = window.setTimeout(() => {
      opacityTimer = 0;
      commitOpacity(field);
    }, 350);
    return;
  }
  if (field instanceof HTMLSelectElement && field.dataset.underlayWeight !== undefined) {
    const weight = clampUnderlayWeight(Number(field.value));
    send({ type: "setUnderlayDisplay", sheetId: sheetId(), display: { weight } }, weight > 0 ? `Plan lines ${weight} pt heavier` : "Plan lines as drawn");
    return;
  }
  if (field instanceof HTMLSelectElement && field.dataset.underlayScan !== undefined) {
    const open = currentDocument.peek()?.();
    const turned = clampTurn((open ? findSheet(open, sheetId())?.viewport.underlay : null)?.source.clean?.turnDeg ?? 0);
    // A straightened plan stays straight: As scanned takes off only the tones.
    if (field.value === "clean") void cleanScanNow({ tones: "on" });
    else if (turned) void cleanScanNow({ tones: "off" });
    else send({ type: "restoreUnderlayScan", sheetId: sheetId() }, "Plan as scanned");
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
  if (field instanceof HTMLSelectElement && field.dataset.textWeight !== undefined) {
    const shapeIds = field.dataset.textWeight.split(",").filter(Boolean);
    if ((field.value === "bold" || field.value === "regular") && shapeIds.length > 0) {
      send({ type: "setTextLook", sheetId: sheetId(), shapeIds, look: { weight: field.value } }, field.value === "bold" ? "Text bold" : "Text regular");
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
  const onSlider = (event: Event): boolean => event.target instanceof HTMLInputElement && (event.target.dataset.underlayLevels !== undefined || event.target.dataset.underlayOpacity !== undefined);
  document.addEventListener("pointerdown", (event) => {
    if (onSlider(event)) sliderHeld = true;
  }, true);
  const release = (): void => {
    sliderHeld = false;
  };
  document.addEventListener("pointerup", release, true);
  document.addEventListener("pointercancel", release, true);
}
