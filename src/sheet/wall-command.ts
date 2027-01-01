import { OPENING_KINDS, OPENING_WORD, type OpeningKind } from "../document/walls.ts";
import { repaintApp, showStatus } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";
import { draftOpeningWidthIn, draftThicknessIn, openSheetScale, wallDraft } from "./wall-focus.ts";
import { formatSpan, formatThickness, parseSpan, parseThickness } from "./wall-units.ts";

/**
 * What the Wall and Opening commands add to Rayon's command bar: a Thickness
 * pill beside Distance and Angle for Wall, and for Opening the kind (door,
 * pair, slider, window) as mode toggles with a Width pill. Their values are the
 * next Wall's and the next Opening's, kept in wall-focus.ts.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * A pill whose value says its own unit: `6"`, `3'-0"`. It carries no unit
 * word beside it, so the unit shows once (it read `6" in` and `3'-0" ft/in`).
 */
function pill(label: string, attr: string, value: string): string {
  return `<label class="arg-pill"><span class="arg-label">${esc(label)}</span><input ${attr} data-kind="length" inputmode="decimal" autocomplete="off" spellcheck="false" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(label)}" /></label>`;
}

/** The args card for Wall and Opening, or null for every other tool. */
export function wallArgsCardHtml(tool: DeskTool, pending: number, scaled: boolean): string | null {
  const scale = openSheetScale();
  if (tool === "wall") {
    const thickness = pill("Thickness", "data-wall-thickness", formatThickness(draftThicknessIn(scale), scale));
    const span = `<span class="arg-run" data-command-fields ${pending > 0 ? "" : "hidden"}><label class="arg-pill"><span class="arg-label">Distance</span><input data-command-distance data-kind="point" inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">${scaled ? "ft/in" : "in"}</span></label><label class="arg-pill"><span class="arg-label">Angle</span><input data-command-angle data-kind="degrees" inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">°</span></label></span>`;
    return `<div class="command-card command-args">${span}${thickness}</div>`;
  }
  if (tool === "opening") {
    const width = pill("Width", "data-opening-width", formatSpan(draftOpeningWidthIn(scale), scale));
    return `<div class="command-card command-args">${width}</div>`;
  }
  return null;
}

/** Door, Double, Sliding, Window, as Rayon's in-command mode toggles. */
export function wallModesHtml(tool: DeskTool): string {
  if (tool !== "opening") {
    return "";
  }
  const words: Readonly<Record<OpeningKind, string>> = { door: "Door", double: "Double", sliding: "Sliding", window: "Window", cased: "Cased" };
  const items = OPENING_KINDS.map(
    (kind) =>
      `<button type="button" class="seg-item" data-opening-kind="${kind}" aria-pressed="${wallDraft.openingKind === kind}" data-tip="${esc(OPENING_WORD[kind])}" aria-label="${esc(OPENING_WORD[kind])}">${words[kind]}</button>`,
  ).join("");
  return `<div class="seg" role="group" aria-label="Opening kind">${items}</div>`;
}

/** Limits on the next Wall's thickness, in paper inches. */
const THICK_MIN = 0.01;
const THICK_MAX = 2;
/** The smallest Opening width, in paper inches. */
const WIDTH_MIN = 0.05;

/**
 * Why a typed Thickness or Width was refused, in his units (UI audit 41).
 * Before, the box only turned red, and the red did not show.
 */
export function refusedWords(kind: "thickness" | "width", value: number | null, scale: number | null): string {
  if (kind === "thickness") {
    if (value === null) return `Type the wall thickness in inches, like ${formatThickness(draftThicknessIn(scale), scale)}.`;
    return value < THICK_MIN
      ? `Type a thickness of ${formatThickness(toEighth(THICK_MIN, scale, true), scale)} or more.`
      : `Type a thickness of ${formatThickness(toEighth(THICK_MAX, scale, false), scale)} or less.`;
  }
  if (value === null) return `Type the width in ${scale && scale > 0 ? "feet and inches" : "inches"}, like ${formatSpan(draftOpeningWidthIn(scale), scale)}.`;
  return `Type a width of ${formatSpan(toEighth(WIDTH_MIN, scale, true), scale)} or more.`;
}

/** A limit moved to the building's eighth inch on its own side, so the value the words name is one Plot takes. */
function toEighth(paperIn: number, scale: number | null, up: boolean): number {
  if (!scale || scale <= 0) return paperIn;
  const eighths = (paperIn / scale) * 8;
  return ((up ? Math.ceil(eighths - 1e-6) : Math.floor(eighths + 1e-6)) / 8) * scale;
}

/** A refused value goes back to the old one, picked, and the reason is said (field rules). */
function refuse(field: HTMLInputElement, words: string): void {
  field.value = field.dataset.was ?? field.value;
  field.select();
  const at = field.dataset.wallThickness !== undefined ? "[data-wall-thickness]" : "[data-opening-width]";
  showStatus.peek()?.(words, "error");
  // The message repaints the bar with the saved value; the caret goes back so he can type again.
  requestAnimationFrame(() => {
    const again = document.querySelector<HTMLInputElement>(at);
    if (again && again !== field) {
      again.focus({ preventScroll: true });
      again.select();
    }
  });
}

function readField(field: HTMLInputElement): void {
  const scale = openSheetScale();
  if (field.value.trim() === (field.dataset.was ?? "").trim()) {
    return;
  }
  if (field.dataset.wallThickness !== undefined) {
    const value = parseThickness(field.value, scale);
    if (value === null || value < THICK_MIN || value > THICK_MAX) {
      refuse(field, refusedWords("thickness", value, scale));
      return;
    }
    wallDraft.thicknessIn = value;
  } else if (field.dataset.openingWidth !== undefined) {
    const value = parseSpan(field.value, scale);
    if (value === null || value < WIDTH_MIN) {
      refuse(field, refusedWords("width", value, scale));
      return;
    }
    wallDraft.openingWidthIn = value;
  } else {
    return;
  }
  field.classList.remove("is-refused");
  field.removeAttribute("aria-invalid");
  repaintApp.peek()?.();
}

function isOurs(target: EventTarget | null): target is HTMLInputElement {
  return target instanceof HTMLInputElement && (target.dataset.wallThickness !== undefined || target.dataset.openingWidth !== undefined);
}

/** Delegated once on the document, so a repaint between keypress and read cannot lose the value. */
export function installWallCommandListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotWallCommand) {
    return;
  }
  marks.__plotWallCommand = true;
  document.addEventListener("change", (event) => {
    if (isOurs(event.target)) {
      readField(event.target);
    }
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (isOurs(event.target) && event.key === "Enter") {
        event.preventDefault();
        event.stopPropagation();
        readField(event.target);
      }
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-opening-kind]") : null;
    const kind = button?.dataset.openingKind as OpeningKind | undefined;
    if (kind && OPENING_KINDS.includes(kind)) {
      wallDraft.openingKind = kind;
      wallDraft.openingWidthIn = null;
      repaintApp.peek()?.();
    }
  });
}
