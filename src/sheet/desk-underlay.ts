import { planLayersKey } from "../document/plan-layers.ts";
import type { CalibrateDrawingScaleInput, Sheet, Underlay } from "../document/model.ts";
import { PLAN_SNAP_KIND } from "../document/snap.ts";
import { isSnapKindOn } from "../document/snap-curves.ts";
import { warmPlanLines } from "./underlay-vector-cache.ts";
import type { CalibrateSession } from "./calibrate-ui.ts";
import { paperDistanceInches, parseWorldInches, resolveScalePages } from "../document/scale.ts";
import { PX_PER_IN } from "./camera.ts";
import { calibrate, clearCalibrate, printedNote, readApplyScope, scalePreview, setButtonWords, snapButtonHtml, snapSuggestion, startCalibrate } from "./calibrate-ui.ts";
import { calibrateFormHtml } from "./calibrate-form.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";
import { underlayPaintKey } from "./underlay-paint-key.ts";
import { isLayerHidden } from "../document/layers.ts";
import { underlayDisplayOf, underlayLevelsOf, underlayWeightOf } from "../document/underlay-display.ts";
import { syncPictureTone } from "./picture-tone.ts";
import { levelsMark, paintTone, syncToneFilter } from "./underlay-tone.ts";
import { plainLoadWords } from "../shell/load-failure.ts";
import { underlayHostClip } from "./underlay-host-clip.ts";
import { planMarksKey, shownUnderlay } from "../document/plan-marks.ts";

export { underlayHostClip };

function applyHostClip(host: HTMLElement | null | undefined, underlay: Underlay | null): void {
  if (!host) return;
  const want = underlayHostClip(underlay);
  host.style.clipPath = want === "none" ? "" : want;
}

/**
 * Placing an Underlay and walking the Drawing Scale form. Moved out of
 * `desk-tools.ts` verbatim so W2 owns the Underlay and the calibrate chrome
 * while W3 keeps the drawing gestures. Behavior is unchanged; only the file
 * these functions live in moved.
 *
 * The calibrate *pointer* steps and the Underlay nudge drag still live in
 * `desk-tools.ts`, because they sit inside the same shared `pointerdown` /
 * `pointermove` handlers as the draw and pick gestures and cannot be lifted
 * without rewriting them. See `docs/ui/integration-requests/w2.md`.
 */

export type CalibrateFormInput = {
  root: HTMLElement;
  sheet: Sheet;
  onCalibrate?: (input: CalibrateDrawingScaleInput) => void;
  onCalibrateChange?: () => void;
};

/** Re-paint the calibrate form from the live session and bind it again. */
export function repaintCalibrateForm(input: CalibrateFormInput): void {
  const form = input.root.querySelector("[data-calibrate-form]");
  if (form && calibrate.session) {
    form.outerHTML = calibrateFormHtml(input.sheet, calibrate.session);
    bindCalibrateForm(input);
  }
}

let exactNext = false;
/** The session whose Length field was already focused once, so a repaint never steals the caret back. */
let focusedFor: CalibrateSession | null = null;

/**
 * Bluebeam's Calibrate: after the second point the caret waits in Length, so
 * typing 120' and Enter is the whole step.
 */
function focusLength(root: HTMLElement): void {
  const session = calibrate.session;
  const field = root.querySelector<HTMLInputElement>("[data-calibrate-length]");
  if (!session || session.step !== "length" || !field || focusedFor === session) {
    return;
  }
  focusedFor = session;
  const put = (): void => {
    const live = root.querySelector<HTMLInputElement>("[data-calibrate-length]") ?? field;
    if (live.isConnected && document.activeElement !== live) {
      live.focus({ preventScroll: true });
      live.setSelectionRange(live.value.length, live.value.length);
    }
  };
  put();
  // The press that set the second point ends after this paint; take focus back from it.
  window.setTimeout(put, 0);
}

export function bindCalibrateForm(input: CalibrateFormInput): void {
  input.root.querySelector<HTMLInputElement>("[data-calibrate-length]")?.addEventListener("input", (event) => {
    const field = event.currentTarget;
    if (!(field instanceof HTMLInputElement) || !calibrate.session || calibrate.session.sheetId !== input.sheet.id) {
      return;
    }
    calibrate.session.length = field.value;
    calibrate.session.error = "";
    const preview = input.root.querySelector("[data-calibrate-preview]");
    if (preview) {
      preview.textContent = scalePreview(calibrate.session);
    }
    const printed = input.root.querySelector("[data-calibrate-printed]");
    if (printed) {
      printed.classList.toggle("is-off", printedNote(input.sheet, calibrate.session)?.off === true);
    }
    const snapSlot = input.root.querySelector("[data-calibrate-snap-slot]");
    if (snapSlot) {
      snapSlot.innerHTML = snapButtonHtml(calibrate.session, input.sheet);
    }
    const set = input.root.querySelector<HTMLElement>("[data-calibrate-apply-btn]");
    if (set) {
      const words = setButtonWords(calibrate.session, input.sheet);
      set.textContent = words.label;
      set.title = words.title;
    }
    input.root.querySelector("[data-calibrate-error]")?.remove();
  });
  const form = input.root.querySelector<HTMLFormElement>("[data-calibrate-form]");
  // Set (and Enter) goes to the standard scale offered; this chip keeps the measured one.
  form?.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-calibrate-exact]")) {
      exactNext = true;
      form.requestSubmit();
    }
  });
  focusLength(input.root);
  input.root.querySelectorAll<HTMLInputElement>("[data-calibrate-apply]").forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!calibrate.session || calibrate.session.sheetId !== input.sheet.id) {
        return;
      }
      if (radio.value === "thisPage" || radio.value === "allPages" || radio.value === "range") {
        calibrate.session.applyKind = radio.value;
      }
    });
  });
  input.root.querySelector<HTMLInputElement>("[data-calibrate-from]")?.addEventListener("input", (event) => {
    if (calibrate.session && event.currentTarget instanceof HTMLInputElement) {
      calibrate.session.rangeFrom = event.currentTarget.value;
    }
  });
  input.root.querySelector<HTMLInputElement>("[data-calibrate-to]")?.addEventListener("input", (event) => {
    if (calibrate.session && event.currentTarget instanceof HTMLInputElement) {
      calibrate.session.rangeTo = event.currentTarget.value;
    }
  });
  input.root.querySelector<HTMLFormElement>("[data-calibrate-form]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const session = calibrate.session;
    if (!session || session.sheetId !== input.sheet.id || !session.a || !session.b) {
      return;
    }
    try {
      parseWorldInches(session.length);
      if (paperDistanceInches(session.a, session.b) < 1e-4) {
        throw new Error("Those two points are the same place");
      }
      const apply = readApplyScope(session);
      const underlay = input.sheet.viewport.underlay;
      if (!underlay) {
        throw new Error("Place an Underlay before you set Drawing Scale");
      }
      resolveScalePages({
        apply,
        page: underlay.source.page,
        pageCount: underlay.source.pageCount,
        kind: underlay.source.kind,
      });
      const snap = exactNext ? null : snapSuggestion(session, input.sheet);
      exactNext = false;
      // A snap resizes the plan about its own middle: a plan centred in its Viewport stays centred.
      const at = underlay.placement;
      const about = { xIn: at.xIn + at.widthIn / 2, yIn: at.yIn + at.heightIn / 2 };
      const payload = { a: session.a, b: session.b, length: session.length, apply, ...(snap ? { snapTo: snap.paperInPerWorldIn, snapAbout: about } : {}) };
      clearCalibrate(input.sheet.id);
      input.onCalibrate?.(payload);
    } catch (error) {
      session.error = error instanceof Error ? error.message : "Plot can't set the Drawing Scale";
      repaintCalibrateForm(input);
    }
  });
  input.root.querySelector<HTMLButtonElement>("[data-calibrate-cancel]")?.addEventListener("click", () => {
    clearCalibrate(input.sheet.id);
    input.onCalibrateChange?.();
  });
}

/** The `Set Drawing Scale` button. It arms the two-point pick and enters Viewport. */
export function bindCalibrateStart(input: {
  root: HTMLElement;
  sheet: Sheet;
  onFocus: (focus: "viewport") => void;
}): void {
  input.root.querySelector<HTMLButtonElement>("[data-calibrate-start]")?.addEventListener("click", () => {
    const underlay = input.sheet.viewport.underlay;
    if (!underlay) {
      return;
    }
    startCalibrate(input.sheet.id);
    if (calibrate.session) {
      calibrate.session.rangeTo = String(underlay.source.pageCount);
    }
    input.onFocus("viewport");
  });
}

/** The plan pickers under `root`: a file picked is placed as the Underlay. */
export function bindUnderlayFiles(root: ParentNode, onPlaceUnderlay: ((file: File) => void) | undefined): void {
  root.querySelectorAll<HTMLInputElement>("[data-underlay-file]").forEach((field) => {
    field.addEventListener("change", () => {
      const picked = field.files?.[0];
      if (!picked || !onPlaceUnderlay) {
        return;
      }
      void picked.arrayBuffer().then((buffer) => {
        onPlaceUnderlay(new File([buffer], picked.name, { type: picked.type, lastModified: picked.lastModified }));
      });
    });
  });
}

/** Paint the Underlay for this Sheet, then take a file from the picker or a drop. */
export function bindUnderlayPlacement(input: {
  root: HTMLElement;
  viewport: HTMLElement;
  host: HTMLElement;
  sheet: Sheet;
  onPlaceUnderlay?: (file: File) => void;
}): void {
  const underlay = shownUnderlay(input.sheet);
  if (!underlay || isLayerHidden(input.sheet.layerStates, underlay.layerId)) {
    input.host.replaceChildren();
  } else {
    void paintUnderlay(input.host, underlay);
  }

  const takeFile = (file: File | undefined): void => {
    if (file && input.onPlaceUnderlay) {
      input.onPlaceUnderlay(file);
    }
  };

  bindUnderlayFiles(input.root, input.onPlaceUnderlay);

  input.viewport.addEventListener("dragover", (event) => {
    event.preventDefault();
    input.viewport.classList.add("is-drop");
  });
  input.viewport.addEventListener("dragleave", () => {
    input.viewport.classList.remove("is-drop");
  });
  input.viewport.addEventListener("drop", (event) => {
    event.preventDefault();
    input.viewport.classList.remove("is-drop");
    takeFile(event.dataTransfer?.files[0]);
  });
}

/**
 * Drawn plans kept off the page, by paint key, newest last. A PDF plan takes
 * 150 ms and more to draw, so the last few Sheets' plans are kept: going back
 * to a Sheet shows its plan at once (BUGHUNT-1, finding 11). The key holds the
 * file, page, placement and scale, so an edit to any of them draws it again.
 * Each is a canvas the size of the plan on paper, so only a few are kept.
 */
const STASH_LIMIT = 3;
const stashedUnderlays = new Map<string, HTMLElement>();

function takeStashed(key: string): HTMLElement | null {
  const el = stashedUnderlays.get(key) ?? null;
  stashedUnderlays.delete(key);
  return el;
}

/** Call before wiping the desk HTML so the Underlay graphic survives the next paint. */
export function stashUnderlayGraphic(root: ParentNode = document): void {
  const graphic = root.querySelector<HTMLElement>("[data-underlay]");
  const key = graphic?.dataset.underlayKey;
  if (!graphic || !key) {
    return;
  }
  graphic.remove();
  stashedUnderlays.delete(key);
  stashedUnderlays.set(key, graphic);
  while (stashedUnderlays.size > STASH_LIMIT) stashedUnderlays.delete(stashedUnderlays.keys().next().value!);
}

function applyUnderlayPlacement(el: HTMLElement, underlay: Underlay): void {
  const left = underlay.placement.xIn * PX_PER_IN;
  const top = underlay.placement.yIn * PX_PER_IN;
  const width = underlay.placement.widthIn * PX_PER_IN;
  const height = underlay.placement.heightIn * PX_PER_IN;
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  // No frame marks a calibrated Underlay: it read as drawn ink that never
  // printed. The Scale field in the right panel and the status strip say it.
  applyUnderlayDisplay(el, underlay);
}

/**
 * Faded or Color, and opacity (src/document/underlay-display.ts). The fade is
 * the `#underlay-tone` filter; Color drops it. Opacity mixes toward the white
 * paper under the Viewport, which the PDF matches with a white wash.
 */
/** Faded or Color and opacity onto the graphic already on the desk, if there is one. */
export function syncUnderlayDisplay(sheet: Sheet): void {
  const underlay = sheet.viewport.underlay;
  const graphic = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-underlay]");
  if (underlay && graphic) {
    // Another plan altogether: replacing a PDF plan with another PDF lands as
    // a slot-only paint too, and the old plan stayed on screen under the new
    // one's Blocks and compare marks until a reload or a Sheet switch.
    const shown = shownUnderlay(sheet);
    // Only this Sheet's own desk: a split pane or the whole-set board shows other Sheets' plans.
    const host = graphic.closest<HTMLElement>(`[data-desk][data-sheet-id="${CSS.escape(sheet.id)}"] [data-underlay-host]`);
    if (shown && host && graphic instanceof HTMLCanvasElement && shown.source.kind === "pdf" && (graphic.dataset.underlaySource ?? "") !== underlaySourceKey(shown)) {
      void paintUnderlay(host, shown);
      return;
    }
    // Placement too: Move plan and its undo can land as a slot-only paint,
    // and the plan stayed where it was until a reload (critique 4, finding 1).
    applyUnderlayPlacement(graphic, underlay);
    applyHostClip(graphic.closest<HTMLElement>("[data-underlay-host]"), underlay);
  }
}

export function applyUnderlayDisplay(el: HTMLElement, underlay: Underlay): void {
  const display = underlayDisplayOf(underlay);
  el.dataset.tone = display.tone;
  if (el instanceof HTMLCanvasElement) {
    // A PDF's tone is in its pixels, not a filter (underlay-tone.ts).
    const levels = underlayLevelsOf(display);
    const weight = underlayWeightOf(underlay);
    paintTone(el, display.tone, levels, weight);
    // The sharp detail over it follows its opacity; a new tone or new levels paint it again from its own raster.
    el.parentElement?.querySelectorAll<HTMLCanvasElement>("canvas.underlay-detail").forEach((detail) => {
      paintTone(detail, display.tone, levels, weight);
      if (detail.dataset.baked !== display.tone || (detail.dataset.levels ?? "") !== levelsMark(levels) || (detail.dataset.weight ?? "") !== levelsMark(weight)) detail.remove();
      else detail.style.opacity = display.opacity >= 1 ? "" : String(display.opacity);
    });
  }
  // What the filter tones (a picture, the added views) follows the same levels.
  syncToneFilter(display);
  // A picture plan gets a toned copy instead of the filter (picture-tone.ts).
  if (el instanceof HTMLImageElement) {
    const levels = underlayLevelsOf(display);
    el.dataset.toneLevels = String(levels);
    syncPictureTone(el, display.tone, levels);
  }
  el.style.opacity = display.opacity >= 1 ? "" : String(display.opacity);
}

/** The plan itself, whatever its size and place: its layer, file and page. */
function underlaySourceKey(underlay: Underlay): string {
  return underlay.source.kind === "pdf" ? `${underlay.layerId}|${underlay.source.page}|${underlay.source.bytesBase64.length}|${underlay.source.fileName}${planMarksKey(underlay)}${planLayersKey(underlay)}` : "";
}

export async function paintUnderlay(host: HTMLElement, underlay: Underlay | null): Promise<void> {
  applyHostClip(host, underlay);
  if (!underlay) {
    host.replaceChildren();
    return;
  }
  if (isSnapKindOn(PLAN_SNAP_KIND)) warmPlanLines(underlay);
  const key = underlayPaintKey(underlay);
  const existing = host.querySelector<HTMLElement>("[data-underlay]");
  if (existing?.dataset.underlayKey === key) {
    applyUnderlayPlacement(existing, underlay);
    return;
  }
  const kept = takeStashed(key);
  if (kept) {
    applyUnderlayPlacement(kept, underlay);
    host.replaceChildren(kept);
    return;
  }
  // The same plan at a new size (a scale snap, a resize): the drawn one stays up, stretched to the new
  // place, until the new raster is ready. Clearing it first left the Viewport blank for a tenth of a second.
  const source = underlaySourceKey(underlay);
  const drawn = (el: HTMLElement | null | undefined): el is HTMLCanvasElement => el instanceof HTMLCanvasElement && el.dataset.painted === "1" && source !== "" && el.dataset.underlaySource === source;
  // A full repaint put the old one in the stash under its old key.
  const stashed = drawn(existing) ? null : [...stashedUnderlays.entries()].reverse().find(([, el]) => drawn(el));
  if (stashed) stashedUnderlays.delete(stashed[0]);
  const held = drawn(existing) ? existing : ((stashed?.[1] as HTMLCanvasElement | undefined) ?? null);
  const size = `${Math.max(1, Math.round(underlay.placement.widthIn * PX_PER_IN))}x${Math.max(1, Math.round(underlay.placement.heightIn * PX_PER_IN))}`;
  if (held && held.dataset.rasterSize === size) {
    // The same plan at the same size in another place: the next Sheet shows another part of one big floor
    // plan (Watchung Hills: B01, B02 and B04 are one 8,500 px page). Its pixels are these pixels, so it moves
    // and nothing is drawn. Drawn again, each Sheet switch cost 300 ms and more of pdf.js and canvas work.
    if (held.parentElement !== host) host.replaceChildren(held);
    host.querySelectorAll("canvas.underlay-detail").forEach((detail) => detail.remove());
    held.dataset.underlayKey = key;
    applyUnderlayPlacement(held, underlay);
    window.dispatchEvent(new Event("plot:underlay-painted"));
    held.dispatchEvent(new Event("plot-underlay-drawn", { bubbles: true }));
    return;
  }
  if (held) {
    if (held.parentElement !== host) host.replaceChildren(held);
    host.querySelectorAll("canvas.underlay-detail").forEach((detail) => detail.remove());
    held.dataset.underlayKey = `${key}|held`;
    // Its place only: its pixels are toned already, and toning them again costs 50 ms and more.
    held.style.left = `${underlay.placement.xIn * PX_PER_IN}px`;
    held.style.top = `${underlay.placement.yIn * PX_PER_IN}px`;
    held.style.width = `${underlay.placement.widthIn * PX_PER_IN}px`;
    held.style.height = `${underlay.placement.heightIn * PX_PER_IN}px`;
  } else {
    host.replaceChildren();
  }
  const width = underlay.placement.widthIn * PX_PER_IN;
  const height = underlay.placement.heightIn * PX_PER_IN;
  if (underlay.source.kind === "image") {
    const image = document.createElement("img");
    image.className = "underlay-graphic";
    image.dataset.underlay = "image";
    image.dataset.underlayKey = key;
    image.alt = underlay.source.fileName;
    image.draggable = false;
    image.src = imageUnderlaySrc(underlay);
    applyUnderlayPlacement(image, underlay);
    host.append(image);
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.className = "underlay-graphic";
  canvas.dataset.underlay = "pdf";
  canvas.dataset.underlayKey = key;
  canvas.dataset.underlaySource = source;
  if (!held) {
    applyUnderlayPlacement(canvas, underlay);
    host.append(canvas);
  }
  try {
    await rasterPdfUnderlay({
      underlay,
      canvas,
      widthPx: Math.max(1, Math.round(width)),
      heightPx: Math.max(1, Math.round(height)),
      tone: underlayDisplayOf(underlay).tone,
      levels: underlayLevelsOf(underlayDisplayOf(underlay)),
      weightPt: underlayWeightOf(underlay),
    });
    if (held) {
      // A later paint took the host: this raster is stale.
      if (held.parentElement !== host || held.dataset.underlayKey !== `${key}|held`) return;
      held.replaceWith(canvas);
      applyUnderlayPlacement(canvas, underlay);
    }
    // Drawn: what reads the plan's ink (notes-settle.ts) may measure it now.
    canvas.dataset.painted = "1";
    canvas.dataset.rasterSize = size;
    // Notes waiting on the plan take their corner in this same frame (main.ts).
    window.dispatchEvent(new Event("plot:underlay-painted"));
    // The desk it sits on draws the part on screen at the pixels it shows (underlay-detail.ts): at fit zoom too.
    canvas.dispatchEvent(new Event("plot-underlay-drawn", { bubbles: true }));
  } catch (error) {
    (held?.parentElement === host ? held : canvas).replaceWith(Object.assign(document.createElement("p"), {
      className: "underlay-error",
      textContent: error instanceof Error ? plainLoadWords(error.message) : "Plot can't draw that PDF",
    }));
  }
}
