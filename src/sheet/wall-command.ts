import { OPENING_KINDS, OPENING_WORD, type OpeningKind } from "../document/walls.ts";
import { repaintApp } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";
import { draftOpeningWidthIn, draftThicknessIn, openSheetScale, wallDraft } from "./wall-focus.ts";
import { formatSpan, formatThickness, parseSpan, parseThickness, unitWord } from "./wall-units.ts";

/**
 * What the Wall and Opening commands add to Rayon's command bar: a Thickness
 * pill beside Distance and Angle for Wall, and for Opening the kind (door,
 * pair, slider, window) as mode toggles with a Width pill. Their values are the
 * next Wall's and the next Opening's, kept in wall-focus.ts.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function pill(label: string, attr: string, value: string, unit: string): string {
  return `<label class="arg-pill"><span class="arg-label">${esc(label)}</span><input ${attr} inputmode="decimal" autocomplete="off" spellcheck="false" value="${esc(value)}" data-was="${esc(value)}" /><span class="arg-unit">${esc(unit)}</span></label>`;
}

/** The args card for Wall and Opening, or null for every other tool. */
export function wallArgsCardHtml(tool: DeskTool, pending: number, scaled: boolean): string | null {
  const scale = openSheetScale();
  if (tool === "wall") {
    const thickness = pill("Thickness", "data-wall-thickness", formatThickness(draftThicknessIn(scale), scale), unitWord(scale, true));
    const span = `<span class="arg-run" data-command-fields ${pending > 0 ? "" : "hidden"}><label class="arg-pill"><span class="arg-label">Distance</span><input data-command-distance inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">${scaled ? "ft/in" : "in"}</span></label><label class="arg-pill"><span class="arg-label">Angle</span><input data-command-angle inputmode="decimal" autocomplete="off" spellcheck="false" /><span class="arg-unit">°</span></label></span>`;
    return `<div class="command-card command-args">${span}${thickness}</div>`;
  }
  if (tool === "opening") {
    const width = pill("Width", "data-opening-width", formatSpan(draftOpeningWidthIn(scale), scale), unitWord(scale));
    return `<div class="command-card command-args">${width}</div>`;
  }
  return null;
}

/** Door, Double, Sliding, Window, as Rayon's in-command mode toggles. */
export function wallModesHtml(tool: DeskTool): string {
  if (tool !== "opening") {
    return "";
  }
  const words: Readonly<Record<OpeningKind, string>> = { door: "Door", double: "Double", sliding: "Sliding", window: "Window" };
  const items = OPENING_KINDS.map(
    (kind) =>
      `<button type="button" class="seg-item" data-opening-kind="${kind}" aria-pressed="${wallDraft.openingKind === kind}" data-tip="${esc(OPENING_WORD[kind])}" aria-label="${esc(OPENING_WORD[kind])}">${words[kind]}</button>`,
  ).join("");
  return `<div class="seg" role="group" aria-label="Opening kind">${items}</div>`;
}

function readField(field: HTMLInputElement): void {
  const scale = openSheetScale();
  if (field.value.trim() === (field.dataset.was ?? "").trim()) {
    return;
  }
  if (field.dataset.wallThickness !== undefined) {
    const value = parseThickness(field.value, scale);
    if (value === null || value < 0.01 || value > 2) {
      field.classList.add("is-refused");
      field.select();
      return;
    }
    wallDraft.thicknessIn = value;
  } else if (field.dataset.openingWidth !== undefined) {
    const value = parseSpan(field.value, scale);
    if (value === null || value < 0.05) {
      field.classList.add("is-refused");
      field.select();
      return;
    }
    wallDraft.openingWidthIn = value;
  } else {
    return;
  }
  field.classList.remove("is-refused");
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
