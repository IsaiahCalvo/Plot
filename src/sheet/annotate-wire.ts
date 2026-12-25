import type { PlotDocument } from "../document/model.ts";
import { findDimensionLink } from "../document/dimension-links.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { annotate, annotateModes, isAnnotateTool, resetAnnotate } from "./annotate-state.ts";
import { commitTyped, finishAnnotate, keepMeasure } from "./annotate-bind.ts";
import { installAnnotateKeys } from "./annotate-keys.ts";
import { continueRun } from "./dimension-draft.ts";
import { annotateScreenScale, dimensionClick, liveAnnotate, repaintAnnotate, resolveAnnotatePoint, setLiveAnnotate } from "./dimension-ui.ts";
import { angleLineAt, measureClick } from "./measure-ui.ts";
import { kindHover } from "./dimension-kinds.ts";
import { apertureInches } from "../document/snap.ts";
import { isCalibrating } from "./calibrate-ui.ts";
import { armTool } from "../shell/contracts.ts";
import { bindMeasureFrames } from "./measure-frame-ui.ts";

/**
 * Wires Dimension and Measure to one paint of the desk. `main.ts` calls this
 * right after `bindDesk`, every render, with the tool that is armed.
 */

/** A length's choices show pressed only while the next Dimension is a length, and one kind at most. */
function syncKindButtons(root: HTMLElement): void {
  const kind = annotateModes.kind;
  root.querySelectorAll<HTMLElement>("[data-annot-kind]").forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.annotKind === kind)));
  root.querySelectorAll<HTMLElement>("[data-annot-chain]").forEach((item) => item.setAttribute("aria-pressed", String(kind === "length" && item.dataset.annotChain === annotateModes.chain)));
  root.querySelectorAll<HTMLElement>("[data-annot-orient]").forEach((item) => item.setAttribute("aria-pressed", String(kind === "length" && item.dataset.annotOrient === annotateModes.orient)));
}

function bindBar(root: HTMLElement): void {
  root.querySelector<HTMLElement>("[data-annotate-stack]")?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("button") : null;
    if (!button) {
      return;
    }
    const { annotChain, annotOrient, annotMeasure, annotSign, annotKind } = button.dataset;
    if (annotKind === "angle" || annotKind === "radius" || annotKind === "diameter") {
      // Each is its own command, as in AutoCAD: a second press goes back to a length.
      annotateModes.kind = annotateModes.kind === annotKind ? "length" : annotKind;
      resetAnnotate(liveAnnotate()?.sheet.id ?? null);
      syncKindButtons(root);
      repaintAnnotate();
      return;
    }
    if (annotChain || annotOrient) {
      const was = annotateModes.kind;
      annotateModes.kind = "length";
      if (was !== "length") {
        resetAnnotate(liveAnnotate()?.sheet.id ?? null);
      }
    }
    if (annotChain === "single" || annotChain === "chained" || annotChain === "baseline") {
      annotateModes.chain = annotChain;
      if (annotChain === "single" && annotate.chainLine) {
        resetAnnotate(liveAnnotate()?.sheet.id ?? null);
      } else if (annotChain !== "single" && annotate.last) {
        continueRun(annotate.last, annotChain);
      }
    } else if (annotOrient === "linear" || annotOrient === "aligned") {
      annotateModes.orient = annotOrient;
    } else if (annotMeasure === "distance" || annotMeasure === "perimeter" || annotMeasure === "area" || annotMeasure === "angle" || annotMeasure === "quick") {
      annotateModes.measure = annotMeasure;
      resetAnnotate(liveAnnotate()?.sheet.id ?? null);
    } else if (annotSign === "add" || annotSign === "subtract") {
      // The run goes on: only the next outline counts the other way.
      annotateModes.areaSign = annotSign;
    } else if (button.hasAttribute("data-annot-keep")) {
      keepMeasure();
      return;
    } else if (button.hasAttribute("data-annot-calibrate")) {
      // Calibrate takes the next two presses, so the command steps aside first.
      resetAnnotate(null);
      armTool.peek()?.("select");
      document.querySelector<HTMLButtonElement>("[data-calibrate-start]")?.click();
      return;
    } else {
      return;
    }
    button
      .closest(".seg")
      ?.querySelectorAll<HTMLElement>(".seg-item")
      .forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    syncKindButtons(root);
    repaintAnnotate();
  });
  // Done belongs to this command while it runs; the desk's own Done handler must not also fire.
  root.addEventListener(
    "click",
    (event) => {
      if (event.target instanceof Element && event.target.closest("[data-command-done]") && liveAnnotate()) {
        event.stopImmediatePropagation();
        event.preventDefault();
        finishAnnotate();
      }
    },
    true,
  );
  const field = root.querySelector<HTMLInputElement>("[data-annot-value]");
  field?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (commitTyped(field.value)) {
        field.value = "";
        field.blur();
      } else {
        field.select();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      field.value = "";
      field.blur();
    }
  });
}

function inView(sheet: Sheet, point: { xIn: number; yIn: number }): boolean {
  const view = viewportBoxInches(sheet);
  return point.xIn >= 0 && point.yIn >= 0 && point.xIn <= view.w && point.yIn <= view.h;
}

export function bindAnnotate(input: { root: HTMLElement; sheet: Sheet | null; document: PlotDocument; tool: string }): void {
  installAnnotateKeys();
  const viewport = input.root.querySelector<HTMLElement>("[data-desk] [data-viewport]");
  if (!input.sheet || !viewport || !isAnnotateTool(input.tool)) {
    setLiveAnnotate(null);
    if (annotate.sheetId !== null) {
      resetAnnotate(null);
    }
    return;
  }
  const sheet = input.sheet;
  if (annotate.sheetId !== sheet.id) {
    resetAnnotate(sheet.id);
  }
  const overlay = input.root.querySelector<SVGSVGElement>("[data-draw-overlay]");
  setLiveAnnotate({ root: input.root, sheet, devices: input.document.devices, tool: input.tool, overlay, viewport });
  bindBar(input.root);
  const desk = viewport.closest<HTMLElement>("[data-desk]");
  const panned = (): boolean => Boolean(desk?.classList.contains("space-pan") || desk?.classList.contains("is-panning"));
  if (input.tool === "measure") {
    bindMeasureFrames(input.root, () => panned() || isCalibrating(sheet.id));
  }
  // A Measure run over a view or the paper belongs to measure-frame-ui.ts, even when the pointer crosses the plan.
  const panning = (): boolean => panned() || (input.tool === "measure" && annotate.frame.kind !== "plan");

  viewport.addEventListener(
    "pointermove",
    (event) => {
      if (panning() || isCalibrating(sheet.id)) {
        return;
      }
      const { point, snap, raw } = resolveAnnotatePoint(event);
      annotate.cursor = point;
      annotate.snap = snap;
      if (input.tool === "dimension" && annotateModes.kind !== "length") {
        kindHover({ sheet, point, raw, snap, apertureIn: apertureInches(annotateScreenScale(viewport)) });
      }
      annotate.snapLink = snap && annotate.chainLine ? findDimensionLink(sheet, input.document.devices, snap.point) : null;
      if (input.tool === "measure" && annotateModes.measure === "angle") {
        // Show which line a click would take: the first, or the second once one is picked.
        const looking = !annotate.done && annotate.points.length === 0;
        const aperture = apertureInches(annotateScreenScale(viewport));
        annotate.hoverLine = looking ? angleLineAt(sheet, annotate.line ? raw : point, { snap: annotate.line ? null : snap, apertureIn: aperture, raw }) : null;
      }
      if (annotate.hoverLine && (input.tool === "dimension" ? annotateModes.kind : annotateModes.measure) === "angle") {
        // The press takes this line, so the cursor doesn't also point at a spot beside it.
        annotate.cursor = raw;
        annotate.snap = null;
      }
      repaintAnnotate();
    },
    true,
  );
  viewport.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || panning() || isCalibrating(sheet.id)) {
        return;
      }
      event.stopImmediatePropagation();
      event.preventDefault();
      const { point, snap, raw } = resolveAnnotatePoint(event);
      if (!inView(sheet, point)) {
        return;
      }
      annotate.cursor = point;
      if (input.tool === "dimension") {
        dimensionClick(point, snap, raw);
      } else {
        const zoom = annotateScreenScale(viewport);
        measureClick(sheet, point, 8 / 96 / zoom, { snap, apertureIn: apertureInches(zoom), raw });
        repaintAnnotate();
      }
    },
    true,
  );
  // A double-click here is two points, not a trip into or out of Viewport mode.
  viewport.addEventListener("dblclick", (event) => event.stopImmediatePropagation(), true);
  repaintAnnotate();
}
