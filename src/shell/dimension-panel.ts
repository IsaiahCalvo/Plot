import { DIMENSION_ROUND_DEG, DIMENSION_ROUND_IN, DIMENSION_TEXT_PT, DIMENSION_WORDS_MAX, type DimensionEnds, type DimensionGeom, type DimensionStyle } from "../document/dimension.ts";
import { dimensionMeasured } from "../document/dimension-figure.ts";
import { layerSelectHtml } from "../sheet/layer-move.ts";
import { decimalFractions, formatFeetInchesFraction } from "../document/dimension-format.ts";
import { parseTypedLength } from "../sheet/canvas-feedback.ts";
import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import type { Shape } from "../document/shapes.ts";
import { annotateModes } from "../sheet/annotate-state.ts";
import { sheetScale } from "../sheet/dimension-svg.ts";
import { icon } from "./icons.ts";
import { panelAction } from "./selection-panel.ts";

/**
 * The right panel for a Dimension, on the property grid's rows (Rayon's
 * Annotation style: text size, ends, and here the rounding and offset), plus
 * its Length and whether its ends are tied. While the Dimension command is
 * armed with nothing picked, the same rows set the next Dimension's style.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function section(key: string, title: string, rows: string, extra = ""): string {
  return `<div class="pp-sect" data-pp-sect="${esc(key)}"><button type="button" class="pp-title" data-pp-fold="${esc(key)}" aria-expanded="true"><span>${esc(title)}</span>${extra}<svg class="pp-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></button><div class="pp-body">${rows}</div></div>`;
}

function row(label: string, value: string): string {
  return `<div class="pp-row"><span class="pp-label">${esc(label)}</span><div class="pp-val">${value}</div></div>`;
}

function select(attrs: string, label: string, options: readonly { value: string; label: string; on: boolean }[]): string {
  const opts = options.map((o) => `<option value="${esc(o.value)}" ${o.on ? "selected" : ""}>${esc(o.label)}</option>`).join("");
  return `<span class="pp-select"><select ${attrs} aria-label="${esc(label)}">${opts}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
}

const ENDS: readonly [DimensionEnds, string][] = [["arrow", "Arrows"], ["tick", "Ticks"], ["dot", "Dots"]];
const ROUND_WORD = (step: number): string => (step >= 1 ? "1 in" : `1/${Math.round(1 / step)} in`);

function styleRows(style: DimensionStyle, target: string, roundDeg: number | null = null): string {
  const round =
    roundDeg === null
      ? select(`data-dim-style="roundIn" ${target}`, "Round to", DIMENSION_ROUND_IN.map((step) => ({ value: String(step), label: ROUND_WORD(step), on: Math.abs(style.roundIn - step) < 1e-9 })))
      : select(`data-dim-style="roundDeg" ${target}`, "Round to", DIMENSION_ROUND_DEG.map((step) => ({ value: String(step), label: `${step}°`, on: Math.abs(roundDeg - step) < 1e-9 })));
  return [
    row("Text", select(`data-dim-style="textPt" ${target}`, "Text size", DIMENSION_TEXT_PT.map((pt) => ({ value: String(pt), label: `${pt} pt`, on: style.textPt === pt })))),
    row("Ends", select(`data-dim-style="ends" ${target}`, "Ends", ENDS.map(([value, label]) => ({ value, label, on: style.ends === value })))),
    row("Round to", round),
  ].join("");
}

/** What the Properties row calls the number, by what the Dimension measures. */
const MEASURE_WORD = { angle: "Angle", radius: "Radius", diameter: "Diameter" } as const;

function tieWord(geom: DimensionGeom): string {
  if (geom.aLink && geom.bLink) {
    return "Both ends";
  }
  return geom.aLink || geom.bLink ? "One end" : "Not linked";
}

/**
 * The Offset field, said in the Sheet's own units as the Offset pill takes it.
 * A tape length says its own unit (1'-6"), so only the bare paper number of a
 * Page with no scale gets "in" beside it: the unit shows once.
 */
export function dimensionOffsetFieldHtml(offsetIn: number, scale: number | null, target: string): string {
  const shown = scale ? formatFeetInchesFraction(Math.abs(offsetIn) / scale, 1 / 2) : Math.abs(offsetIn).toFixed(2);
  return `<label class="pp-input ${scale ? "" : "has-unit"}"><input type="text" data-kind="length" spellcheck="false" autocomplete="off" data-dim-offset ${target} value="${esc(shown)}" data-was="${esc(shown)}" aria-label="Offset from the points" />${scale ? "" : `<span class="pp-unit">in</span>`}</label>`;
}

/** AutoCAD's text override: empty is the length alone, and `<>` is the length inside the words. */
export function dimensionWordsFieldHtml(words: string | undefined, target: string): string {
  const value = esc(words ?? "");
  return `<label class="pp-input"><input type="text" data-kind="text" spellcheck="false" autocomplete="off" maxlength="${DIMENSION_WORDS_MAX}" data-dim-words ${target} value="${value}" data-was="${value}" placeholder="&lt;&gt; TYP." aria-label="Words. &lt;&gt; is the length" data-tip="Words to print. &lt;&gt; is the length, so &lt;&gt; TYP. reads 12'-6&quot; TYP. Empty shows the length alone." /></label>`;
}

export function dimensionBodyHtml(document: PlotDocument, sheet: Sheet, shape: Shape, facts = ""): string {
  if (shape.geom.kind !== "dimension") {
    return "";
  }
  const geom = shape.geom;
  const target = `data-dim-shape="${esc(shape.id)}"`;
  const selection = row("Layer", layerSelectHtml(document, shape.layerId, [{ kind: "shape", id: shape.id }], true));
  const scale = sheetScale(sheet);
  // An angle or a radius has no offset: its arc or leader is where he placed it.
  const offset = geom.measure ? "" : row("Offset", dimensionOffsetFieldHtml(geom.offsetIn, scale, target));
  const length = dimensionMeasured(geom, scale);
  const unlink = geom.aLink || geom.bLink
    ? `<button type="button" class="pp-join" data-dim-unlink ${target} title="Let go of the Annotations it is tied to" aria-label="Unlink">${icon("unlock", 14)}</button>`
    : "";
  const props = [
    row(geom.measure ? MEASURE_WORD[geom.measure] : "Length", `<span class="pp-static num">${esc(length)}</span>`),
    row("Words", dimensionWordsFieldHtml(geom.words, target)),
    scale || geom.measure === "angle" ? "" : `<p class="pp-note">No Drawing Scale on this Page, so this reads paper inches.</p>`,
    // With nothing to unlink it reads as plain words, as Length does, not as a field.
    row("Linked", unlink ? `<div class="pp-joined"><span class="pp-static">${tieWord(geom)}</span>${unlink}</div>` : `<span class="pp-static">${tieWord(geom)}</span>`),
  ].join("");
  return `${section("selection", "Selection", selection, `<span class="pp-kind">${geom.measure ? `${MEASURE_WORD[geom.measure]} dimension` : "Dimension"}</span>`)}${facts}${section("style", "Style", styleRows(geom, target, geom.measure === "angle" ? (geom.roundDeg ?? 1) : null) + offset)}${section("properties", "Properties", props)}<div class="pp-actions"><button type="button" class="pp-btn" data-forward="[data-delete-selected]">${icon("trash", 14)}Delete</button></div>`;
}

export function nextDimensionHtml(): string {
  return section("next", "Next dimension", styleRows(annotateModes.style, ""));
}

function sheetIdOnDesk(): string {
  return (document.querySelector("[data-desk]") as HTMLElement | null)?.dataset.sheetId ?? "";
}

function readStyle(field: HTMLSelectElement): (Partial<DimensionStyle> & { roundDeg?: number }) | null {
  const key = field.dataset.dimStyle;
  if (key === "textPt" || key === "roundIn" || key === "roundDeg") {
    const value = Number(field.value);
    return Number.isFinite(value) && value > 0 ? { [key]: value } : null;
  }
  if (key === "ends" && (field.value === "arrow" || field.value === "tick" || field.value === "dot")) {
    return { ends: field.value };
  }
  return null;
}

let lookup: (shapeId: string) => DimensionGeom | null = () => null;
let lastScale: number | null = null;

/** The panel reads offsets off the Sheet it last painted. */
export function rememberDimensionSheet(sheet: Sheet | null): void {
  lastScale = sheet ? sheetScale(sheet) : null;
  lookup = (shapeId) => {
    const geom = sheet?.shapes.find((item) => item.id === shapeId)?.geom;
    return geom?.kind === "dimension" ? geom : null;
  };
}

function onChange(event: Event): void {
  const field = event.target;
  if (field instanceof HTMLSelectElement && field.dataset.dimStyle) {
    const style = readStyle(field);
    const shapeId = field.dataset.dimShape;
    if (!style) {
      return;
    }
    if (shapeId) {
      panelAction.peek()?.({ type: "setDimensionStyle", sheetId: sheetIdOnDesk(), shapeIds: [shapeId], style }, "Dimension changed");
    } else {
      Object.assign(annotateModes.style, style);
    }
    return;
  }
  if (field instanceof HTMLInputElement && field.dataset.dimWords !== undefined && field.dataset.dimShape) {
    if (field.value.trim() === (field.dataset.was ?? "").trim()) {
      return;
    }
    panelAction.peek()?.({ type: "setDimensionStyle", sheetId: sheetIdOnDesk(), shapeIds: [field.dataset.dimShape], style: { words: field.value } }, "Dimension words changed");
    return;
  }
  if (field instanceof HTMLInputElement && field.dataset.dimOffset !== undefined && field.dataset.dimShape) {
    const value = parseTypedLength(decimalFractions(field.value), lastScale);
    if (value === null || value > 24) {
      field.value = field.dataset.was ?? "";
      return;
    }
    const sign = (lookup(field.dataset.dimShape)?.offsetIn ?? 1) < 0 ? -1 : 1;
    panelAction.peek()?.(
      { type: "setDimensionStyle", sheetId: sheetIdOnDesk(), shapeIds: [field.dataset.dimShape], style: { offsetIn: sign * value } },
      "Dimension moved",
    );
  }
}

/** One set of delegated listeners, installed once, like the property grid's. */
export function installDimensionPanel(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotDimensionPanel) {
    return;
  }
  marks.__plotDimensionPanel = true;
  document.addEventListener("change", onChange);
  document.addEventListener("keydown", (event) => {
    const field = event.target;
    if (event.key === "Enter" && field instanceof HTMLInputElement && (field.dataset.dimOffset !== undefined || field.dataset.dimWords !== undefined)) {
      event.preventDefault();
      field.blur();
    }
  });
  // Capture, so the old words are back before any other Esc handler blurs the field and saves.
  window.addEventListener(
    "keydown",
    (event) => {
      const field = event.target;
      if (event.key === "Escape" && field instanceof HTMLInputElement && field.dataset.dimWords !== undefined) {
        field.value = field.dataset.was ?? "";
        field.blur();
      }
    },
    true,
  );
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-dim-unlink]") : null;
    const shapeId = button?.dataset.dimShape;
    if (shapeId) {
      panelAction.peek()?.({ type: "unlinkDimension", sheetId: sheetIdOnDesk(), shapeId }, "Dimension unlinked");
    }
  });
}
