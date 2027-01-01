import type { Device } from "../document/device.ts";
import type { DimensionGeom, DimensionLink } from "../document/dimension.ts";
import { findDimensionLink } from "../document/dimension-links.ts";
import { constrainSegmentTo15, type Point } from "../document/geom.ts";
import type { PlotAction } from "../document/model.ts";
import { snapPoint, type SnapHit } from "../document/snap.ts";
import type { Sheet } from "../document/sheet.ts";
import { chromeState } from "../shell/chrome-state.ts";
import { armTool } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { annotatePillLabel, annotatePromptHtml } from "../shell/annotate-bar.ts";
import { annotate, annotateModes, annotatePrompt, resetAnnotate, type AnnotateTool } from "./annotate-state.ts";
import { measureReadout, paintAnnotateOverlay } from "./annotate-overlay.ts";
import { continueRun, draftDimension } from "./dimension-draft.ts";
import { kindClick } from "./dimension-kinds.ts";
import { apertureInches } from "../document/snap.ts";
import { isSnapping } from "./draw-ui.ts";
import { cameraFor, viewportInchesFromClient } from "./desk.ts";
import { paintedScale } from "./viewport-camera.ts";
import { editHost } from "./edit-spec.ts";
import { frameWhere } from "../document/measure-frame.ts";
import { clearFramedMeasure, paintFramedMeasure } from "./measure-frame-ui.ts";

/**
 * Dimension and Measure on the paper. `main.ts` calls `bindAnnotate` after each
 * paint, as it calls `bindDesk`. Presses are taken in the capture phase on the
 * Viewport so no other gesture (pick, nudge the Underlay, select a Device) also
 * runs; a held Space still pans, because the desk owns that.
 */

type Live = { root: HTMLElement; sheet: Sheet; devices: readonly Device[]; tool: AnnotateTool; overlay: SVGSVGElement | null; viewport: HTMLElement };

let live: Live | null = null;

export function liveAnnotate(): Live | null {
  return live;
}

export function setLiveAnnotate(next: Live | null): void {
  // Leaving Dimension or Measure: a paint that keeps the desk's nodes keeps the
  // overlay too, so what the command last drew there has to go with it.
  if (!next) {
    clearAnnotateOverlay();
  }
  live = next;
}

/**
 * Empty the overlay now. The placed Dimension's draft sat on top of the real
 * one after the command went back to Select, so Delete and Undo looked as if
 * they did nothing (Isaiah, 2026-11-10).
 */
export function clearAnnotateOverlay(): void {
  live?.overlay?.replaceChildren();
  clearFramedMeasure();
}

export type { Live as LiveAnnotate };
export { anchor as annotateAnchor, resolve as resolveAnnotatePoint, screenScale as annotateScreenScale, send as sendAnnotate };

function send(action: PlotAction, done: string): void {
  panelAction.peek()?.(action, done);
}

/** Screen px per paper px, both cameras at once, for screen-sized marks. */
function screenScale(viewport: HTMLElement): number {
  const world = viewport.querySelector<HTMLElement>("[data-viewport-world]");
  const painted = world && world.offsetWidth > 0 ? paintedScale(world) : 0;
  if (painted > 0) {
    return painted;
  }
  const desk = viewport.closest<HTMLElement>("[data-desk]");
  return cameraFor(desk?.dataset.sheetId ?? "").zoom;
}

function anchor(): Point | null {
  if (live?.tool === "measure") {
    // Both arms of an angle run from its corner.
    return (annotateModes.measure === "angle" ? annotate.points[0] : annotate.points[annotate.points.length - 1]) ?? null;
  }
  if (annotateModes.kind === "angle") {
    return annotate.vertex;
  }
  return annotate.step === "end" ? annotate.a : null;
}

function linkFor(snap: SnapHit | null): DimensionLink | null {
  if (!live || !snap || (snap.kind !== "endpoint" && snap.kind !== "midpoint" && snap.kind !== "center")) {
    return null;
  }
  return findDimensionLink(live.sheet, live.devices, snap.point);
}

function resolve(event: PointerEvent | MouseEvent): { point: Point; snap: SnapHit | null; raw: Point } {
  const l = live!;
  const raw = viewportInchesFromClient(l.viewport, cameraFor(l.sheet.id).zoom, event.clientX, event.clientY);
  const from = anchor();
  // Quick reads the gaps round the pointer itself; a snap would sit it on a line.
  const quick = l.tool === "measure" && annotateModes.measure === "quick";
  const snap = isSnapping() && !quick ? snapPoint({ cursor: raw, sheet: l.sheet, devices: l.devices, from, zoom: screenScale(l.viewport) }) : null;
  let point = snap?.point ?? raw;
  if (!snap && from && event.shiftKey) {
    point = constrainSegmentTo15(from, point, true);
  }
  return { point, snap, raw };
}

export function repaintAnnotate(): void {
  if (!live) {
    return;
  }
  if (!paintFramedMeasure(live) && live.overlay) {
    paintAnnotateOverlay(live.overlay, live.sheet, live.tool, screenScale(live.viewport));
  }
  const root = live.root;
  const prompt = root.querySelector<HTMLElement>("[data-command-prompt]");
  if (prompt) {
    prompt.innerHTML = annotatePromptHtml(annotatePrompt(live.tool));
  }
  const readout = root.querySelector<HTMLElement>("[data-command-readout]");
  const read = live.tool === "measure" ? measureReadout(live.sheet) : null;
  if (readout) {
    readout.textContent = read ? read.text + frameWhere(annotate.frame) : "";
  }
  const sign = root.querySelector<HTMLElement>("[data-annot-sign-group]");
  if (sign) {
    sign.hidden = !(live.tool === "measure" && annotateModes.measure === "area");
  }
  const keep = root.querySelector<HTMLButtonElement>("[data-annot-keep]");
  if (keep) {
    // Keep as text drops plan words; a run on the bare paper has no plan to drop them on.
    keep.hidden = !(live.tool === "measure" && annotate.done && annotate.frame.kind !== "paper");
  }
  const fields = root.querySelector<HTMLElement>("[data-annot-fields]");
  const label = annotatePillLabel(live.tool);
  if (fields) {
    const was = fields.hidden;
    fields.hidden = label === null;
    const word = fields.querySelector<HTMLElement>("[data-annot-label]");
    if (word && label && word.textContent !== label) {
      word.textContent = label;
      fields.querySelector<HTMLInputElement>("[data-annot-value]")!.value = "";
    }
    if (was !== fields.hidden) {
      fields.querySelector<HTMLInputElement>("[data-annot-value]")!.value = "";
    }
  }
}

/** Place one Dimension and move the command on: chain, baseline, loop, or back to Select with it picked. */
export function commitDimension(geom: DimensionGeom): void {
  const l = live;
  if (!l) {
    return;
  }
  const id = crypto.randomUUID();
  const { a, b, angleRad, offsetIn, aLink, bLink, measure, vertex, at } = geom;
  const kind = measure ? { measure, ...(vertex ? { vertex } : {}), ...(at ? { at } : {}) } : {};
  const draw: PlotAction = { type: "drawDimension", sheetId: l.sheet.id, id, a, b, angleRad, offsetIn, aLink, bLink, style: annotateModes.style, ...kind };
  const host = editHost.peek();
  // An angle, radius or diameter is one at a time: Chained and Baseline are for lengths.
  const single = annotateModes.chain === "single" || Boolean(measure);
  if (single && chromeState().drawRepeat === "once" && host) {
    // Placed, picked and back on Select in one paint: three paints took 640 ms on B01.
    resetAnnotate(l.sheet.id);
    clearAnnotateOverlay();
    host.run(draw, "Dimension placed", undefined, { pick: [{ kind: "shape", id }], tool: "select" });
    return;
  }
  send(draw, "Dimension placed");
  if (!single && annotateModes.chain !== "single") {
    continueRun(geom, annotateModes.chain);
    repaintAnnotate();
    return;
  }
  resetAnnotate(l.sheet.id);
  if (chromeState().drawRepeat === "once") {
    send({ type: "selectItems", sheetId: l.sheet.id, items: [{ kind: "shape", id }] }, "Dimension placed");
    armTool.peek()?.("select");
  } else {
    repaintAnnotate();
  }
}

export function dimensionClick(point: Point, snap: SnapHit | null, raw: Point = point): void {
  if (annotateModes.kind !== "length" && live) {
    if (annotate.step === "place") {
      const geom = draftDimension(point);
      if (geom) {
        commitDimension(geom);
        return;
      }
    } else {
      kindClick({ sheet: live.sheet, point, raw, snap, apertureIn: apertureInches(screenScale(live.viewport)) });
    }
    repaintAnnotate();
    return;
  }
  const link = linkFor(snap);
  if (annotate.chainLine && annotate.a) {
    if (Math.hypot(point.xIn - annotate.a.xIn, point.yIn - annotate.a.yIn) < 0.01) {
      return;
    }
    annotate.snapLink = link;
    const geom = draftDimension(point);
    if (geom) {
      commitDimension({ ...geom, bLink: link });
    }
    return;
  }
  if (annotate.step === "start") {
    annotate.a = point;
    annotate.aLink = link;
    annotate.step = "end";
  } else if (annotate.step === "end" && annotate.a) {
    if (Math.hypot(point.xIn - annotate.a.xIn, point.yIn - annotate.a.yIn) < 0.01) {
      return;
    }
    annotate.b = point;
    annotate.bLink = link;
    annotate.step = "place";
  } else if (annotate.step === "place") {
    const geom = draftDimension(point);
    if (geom) {
      commitDimension(geom);
      return;
    }
  }
  repaintAnnotate();
}
