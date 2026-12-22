import { constrainSegmentTo15, type Point } from "../document/geom.ts";
import { frameInches, frameReadsPlan, measureFrameAt, type MeasureFrame } from "../document/measure-frame.ts";
import { apertureInches, snapPoint, type SnapHit } from "../document/snap.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { currentDocument } from "../shell/contracts.ts";
import { annotate, annotateModes } from "./annotate-state.ts";
import { annotateOverlayMarkup } from "./annotate-overlay.ts";
import { PX_PER_IN } from "./camera.ts";
import { annotateAnchor, liveAnnotate, repaintAnnotate, type LiveAnnotate } from "./dimension-ui.ts";
import { isSnapping } from "./draw-ui.ts";
import { angleLineAt, measureClick } from "./measure-ui.ts";

// notes.ts has these too, but it pulls in the PDF code, which a test of the command bar cannot load.
function paperPxPerIn(paper: HTMLElement, sheet: Sheet): number {
  return (paper.getBoundingClientRect().width || 1) / sheet.template.paper.widthIn;
}

function paperInchesFromClient(paper: HTMLElement, sheet: Sheet, clientX: number, clientY: number): Point {
  const rect = paper.getBoundingClientRect();
  return { xIn: ((clientX - rect.left) / (rect.width || 1)) * sheet.template.paper.widthIn, yIn: ((clientY - rect.top) / (rect.height || 1)) * sheet.template.paper.heightIn };
}

/**
 * Measure over an added view or enlarged plan, or on the bare paper (Rayon,
 * June 2026). The floor plan's own clicks stay with annotate-wire.ts; this
 * takes the rest of the paper while Measure is armed, picks the frame at the
 * first click (measure-frame.ts) and paints the run inside that drawing.
 */

/** This paint's listeners. The desk's bind scope (bind-scope.ts) also takes them off at the next desk bind. */
let binding: AbortController | null = null;

/** A run he has started keeps its frame. A finished one keeps it too, until the next click. */
function held(): boolean {
  return annotate.points.length > 0 || annotate.pieces.length > 0 || annotate.line !== null;
}

function frameKey(frame: MeasureFrame): string {
  return frame.kind === "view" ? `view:${frame.viewId}` : frame.kind;
}

/** Screen px per frame px: the paper's, times k inside a view. */
function frameZoom(paper: HTMLElement, sheet: Sheet): number {
  const z = paperPxPerIn(paper, sheet) / PX_PER_IN;
  return annotate.frame.kind === "view" ? z * annotate.frame.k : z;
}

function resolve(l: LiveAnnotate, paper: HTMLElement, event: MouseEvent): { point: Point; raw: Point; snap: SnapHit | null; zoom: number } {
  const raw = frameInches(l.sheet, annotate.frame, paperInchesFromClient(paper, l.sheet, event.clientX, event.clientY));
  const zoom = frameZoom(paper, l.sheet);
  const from = annotateAnchor();
  const snaps = frameReadsPlan(annotate.frame) && isSnapping() && annotateModes.measure !== "quick";
  const snap = snaps ? snapPoint({ cursor: raw, sheet: l.sheet, devices: l.devices, from, zoom }) : null;
  let point = snap?.point ?? raw;
  if (!snap && from && event.shiftKey) point = constrainSegmentTo15(from, point, true);
  return { point, raw, snap, zoom };
}

/** The live Measure on this paper, unless `busy` says a pan or Calibrate has the pointer. */
function measuring(paper: HTMLElement, busy: () => boolean): LiveAnnotate | null {
  const l = liveAnnotate();
  return !l || l.tool !== "measure" || !paper.isConnected || !paper.contains(l.viewport) || busy() ? null : l;
}

/** Choose the frame from where the pointer is, while no run holds one. True when it is a view or the paper. */
function chooseFrame(l: LiveAnnotate, paper: HTMLElement, event: MouseEvent, press: boolean): boolean {
  if (!held() && (press || !annotate.done)) {
    const q = paperInchesFromClient(paper, l.sheet, event.clientX, event.clientY);
    annotate.frame = measureFrameAt(l.sheet, q, currentDocument.peek()?.()?.printPaper);
  }
  return annotate.frame.kind !== "plan";
}

const onPlan = (l: LiveAnnotate, event: Event): boolean => event.target instanceof Node && l.viewport.contains(event.target);

/** Bind the paper for this paint. The handlers read the live command at event time. */
export function bindMeasureFrames(root: HTMLElement, busy: () => boolean): void {
  binding?.abort();
  binding = null;
  const paper = root.querySelector<HTMLElement>("[data-desk] [data-paper]");
  if (!paper) return;
  binding = new AbortController();
  const opts = { capture: true, signal: binding.signal };
  paper.addEventListener(
    "pointermove",
    (event) => {
      const l = measuring(paper, busy);
      if (!l || !chooseFrame(l, paper, event, false)) return;
      const hit = resolve(l, paper, event);
      const quickOnPaper = annotateModes.measure === "quick" && !frameReadsPlan(annotate.frame);
      annotate.cursor = quickOnPaper ? null : hit.point;
      annotate.snap = hit.snap;
      if (annotateModes.measure === "angle") {
        const looking = !annotate.done && annotate.points.length === 0;
        annotate.hoverLine = looking ? angleLineAt(l.sheet, annotate.line ? hit.raw : hit.point, { snap: annotate.line ? null : hit.snap, apertureIn: apertureInches(hit.zoom), raw: hit.raw }) : null;
      }
      repaintAnnotate();
    },
    opts,
  );
  paper.addEventListener(
    "pointerdown",
    (event) => {
      const l = event.button === 0 ? measuring(paper, busy) : null;
      if (!l) return;
      if (!chooseFrame(l, paper, event, true)) {
        // A run on the floor plan takes no point off the plan, and a view's frame must not pick up instead.
        if (!onPlan(l, event)) {
          event.stopImmediatePropagation();
          event.preventDefault();
        }
        return;
      }
      event.stopImmediatePropagation();
      event.preventDefault();
      const hit = resolve(l, paper, event);
      annotate.cursor = hit.point;
      measureClick(l.sheet, hit.point, 8 / PX_PER_IN / hit.zoom, { snap: hit.snap, apertureIn: apertureInches(hit.zoom), raw: hit.raw });
      repaintAnnotate();
    },
    opts,
  );
  // A click or double-click off the floor plan is a Measure point, not a pick or a trip into a view.
  for (const type of ["click", "dblclick"] as const) {
    paper.addEventListener(
      type,
      (event) => {
        const l = measuring(paper, busy);
        if (l && !onPlan(l, event)) event.stopImmediatePropagation();
      },
      opts,
    );
  }
}

/**
 * Paint a run that reads a view or the paper inside that drawing, and empty
 * the floor plan's overlay. False when the run reads the floor plan.
 */
export function paintFramedMeasure(l: LiveAnnotate): boolean {
  const paper = l.root.querySelector<HTMLElement>("[data-desk] [data-paper]");
  const frame = l.tool === "measure" && annotate.frame.kind !== "plan" && paper ? annotate.frame : null;
  paper?.querySelectorAll<SVGSVGElement>("[data-measure-frame]").forEach((svg) => {
    if (!frame || svg.dataset.measureFrame !== frameKey(frame)) svg.remove();
  });
  if (!frame || !paper) return false;
  l.overlay?.replaceChildren();
  const host = frame.kind === "view" ? paper.querySelector<HTMLElement>(`[data-enlarged-plan="${CSS.escape(frame.viewId)}"] .enlarged-plan-world`) : paper;
  if (!host) return true;
  let svg = host.querySelector<SVGSVGElement>(":scope > [data-measure-frame]");
  if (!svg) {
    svg = window.document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("measure-frame-overlay");
    svg.dataset.measureFrame = frameKey(frame);
    svg.setAttribute("aria-hidden", "true");
    host.append(svg);
  }
  const box = frame.kind === "view" ? viewportBoxInches(l.sheet) : { w: l.sheet.template.paper.widthIn, h: l.sheet.template.paper.heightIn };
  svg.setAttribute("viewBox", `0 0 ${box.w * PX_PER_IN} ${box.h * PX_PER_IN}`);
  svg.innerHTML = annotateOverlayMarkup(l.sheet, l.tool, frameZoom(paper, l.sheet));
  return true;
}

/** Take every framed run's marks off the paper, when Measure ends. */
export function clearFramedMeasure(): void {
  window.document.querySelectorAll("[data-measure-frame]").forEach((svg) => svg.remove());
}
