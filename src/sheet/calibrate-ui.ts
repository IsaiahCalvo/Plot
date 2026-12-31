import type { ScaleApplyScope, ScalePoint, Sheet } from "../document/model.ts";
import {
  scaleLabelOnPaper,
  nearestStandardScale,
  pageScaleOf,
  paperDistanceInches,
  parseWorldInches,
  standardScales,
  underlayToViewport,
  type StandardScale,
} from "../document/scale.ts";
import { offPrinted, printedLineNote } from "../document/printed-check.ts";
import { PX_PER_IN } from "./camera.ts";
import { viewportBoxInches } from "./title-block.ts";

/**
 * The two-point Drawing Scale flow: its session, its form, and the overlay it
 * paints on the Viewport. Moved out of desk.ts unchanged so the desk file is
 * camera, scroll, zoom and pan and nothing else.
 */
export type CalibrateSession = {
  sheetId: string;
  step: "a" | "b" | "length";
  a: ScalePoint | null;
  b: ScalePoint | null;
  length: string;
  applyKind: "thisPage" | "allPages" | "range";
  rangeFrom: string;
  rangeTo: string;
  error: string;
};

/**
 * The live session, in a holder so a pointer handler can read it, write
 * `session.step` and clear it by name the way it did when this state was a
 * module variable in desk.ts.
 */
export const calibrate: { session: CalibrateSession | null } = { session: null };

export function calibrateSessionFor(sheetId: string): CalibrateSession | null {
  return calibrate.session?.sheetId === sheetId ? calibrate.session : null;
}

/**
 * The paper the open job's set prints on, so Snap offers a scale true on it (S11: Arch D). The desk sets
 * it each paint from the document.
 */
export const calibratePaper: { paper: "half" | "arch-d" } = { paper: "half" };

/** Settings' Units, as the desk hands them in: where Set scale starts (Survey's default units). */
export const calibrateUnits: { units: "imperial" | "metric" } = { units: "imperial" };

/** The typed length, with its unit: a plain number is feet, or meters with Units on Metric. */
export function lengthTyped(session: CalibrateSession): string {
  const text = session.length.trim();
  return calibrateUnits.units === "metric" && /^\d+(?:\.\d+)?$/.test(text) ? `${text} m` : session.length;
}

/** What the empty Length field shows. */
export function lengthPlaceholder(): string {
  return calibrateUnits.units === "metric" ? "6, 250 cm or 20'" : `20', 10'-6" or 6 m`;
}

export function isCalibrating(sheetId: string): boolean {
  return calibrateSessionFor(sheetId) !== null;
}

export function startCalibrate(sheetId: string): void {
  calibrate.session = {
    sheetId,
    step: "a",
    a: null,
    b: null,
    length: "",
    applyKind: "thisPage",
    rangeFrom: "1",
    rangeTo: "1",
    error: "",
  };
}

export function clearCalibrate(sheetId?: string): void {
  if (!sheetId || calibrate.session?.sheetId === sheetId) {
    calibrate.session = null;
  }
}

export function readApplyScope(session: CalibrateSession): ScaleApplyScope {
  if (session.applyKind === "allPages") {
    return { kind: "allPages" };
  }
  if (session.applyKind === "range") {
    return { kind: "range", from: Number(session.rangeFrom), to: Number(session.rangeTo) };
  }
  return { kind: "thisPage" };
}

/**
 * The standard scale this calibration goes to. The nearest one when it is close and the plan still fits its
 * Viewport at that size. Otherwise the next smaller one: a picture fitted to the page measures an odd scale
 * (1" = 17'-3 5/8" on a 240 ft school, hard walk 2026-11-10) that is close to nothing, or close to one that
 * would push the plan off the page. Null when the measured scale is already a standard one.
 */
export function snapSuggestion(session: CalibrateSession, sheet?: Sheet): StandardScale | null {
  if (!session.a || !session.b || session.length.trim().length === 0) {
    return null;
  }
  try {
    const paper = paperDistanceInches(session.a, session.b);
    if (paper < 1e-4) return null;
    const measured = paper / parseWorldInches(lengthTyped(session));
    const metric = calibrateUnits.units === "metric";
    const all = standardScales(metric ? "metric" : "architectural", calibratePaper.paper);
    if (all.some((scale) => Math.abs(scale.paperInPerWorldIn / measured - 1) < 1e-4)) return null;
    const at = sheet?.viewport.underlay?.placement;
    const box = sheet ? viewportBoxInches(sheet) : null;
    const fits = (scale: StandardScale): boolean => !at || !box || (at.widthIn * (scale.paperInPerWorldIn / measured) <= box.w + 1e-6 && at.heightIn * (scale.paperInPerWorldIn / measured) <= box.h + 1e-6);
    const near = nearestStandardScale(measured, undefined, calibratePaper.paper, metric ? "metric" : "architectural");
    if (near && fits(near)) return near;
    // Without the Sheet there is no page to fit: only the near one is offered, as before.
    if (!sheet) return near;
    // Architectural first; a plan too big for the smallest of them takes an engineer's scale, as Place Floor Plan does.
    for (const kind of metric ? (["metric"] as const) : (["architectural", "engineering"] as const)) {
      const list = standardScales(kind, calibratePaper.paper);
      if (list.some((scale) => Math.abs(scale.paperInPerWorldIn / measured - 1) < 1e-4)) return null;
      const smaller = list.filter((scale) => scale.paperInPerWorldIn < measured && fits(scale)).sort((x, y) => y.paperInPerWorldIn - x.paperInPerWorldIn)[0];
      if (smaller) return smaller;
    }
    return null;
  } catch {
    return null;
  }
}

function measuredLabel(session: CalibrateSession): string {
  return scaleLabelOnPaper(paperDistanceInches(session.a!, session.b!) / parseWorldInches(lengthTyped(session)), calibratePaper.paper);
}

/**
 * With a standard scale to go to, Set takes it and this chip keeps the odd one: a set never prints
 * 1" = 5'-1 3/4" unless he asks (the chip used to be the standard one, and Enter set the odd scale).
 */
export function snapButtonHtml(session: CalibrateSession, sheet?: Sheet): string {
  const snap = snapSuggestion(session, sheet);
  if (!snap || !session.a || !session.b) {
    return "";
  }
  return `<button type="button" class="calibrate-snap" data-calibrate-exact title="Leaves the plan the size it is. The title block prints this scale.">Keep ${measuredLabel(session).replaceAll('"', "&quot;")}</button>`;
}

/** The Set button's words: the standard scale it goes to and how much that resizes the plan, or plain "Set scale". */
export function setButtonWords(session: CalibrateSession, sheet?: Sheet): { label: string; title: string } {
  const snap = snapSuggestion(session, sheet);
  if (!snap || !session.a || !session.b) return { label: "Set scale", title: "" };
  const measured = paperDistanceInches(session.a, session.b) / parseWorldInches(lengthTyped(session));
  const change = Math.round((snap.paperInPerWorldIn / measured - 1) * 1000) / 10;
  return { label: `Set ${snap.label}`, title: `Resizes the plan ${change > 0 ? "up" : "down"} ${Math.abs(change)}% so it prints at a standard scale` };
}

export function scalePreview(session: CalibrateSession): string {
  if (!session.a || !session.b || session.length.trim().length === 0) {
    return "Type a length to see the scale";
  }
  try {
    const world = parseWorldInches(lengthTyped(session));
    const paper = paperDistanceInches(session.a, session.b);
    if (paper < 1e-4) {
      return "Those two points are the same place";
    }
    return scaleLabelOnPaper(paper / world, calibratePaper.paper);
  } catch (error) {
    return error instanceof Error ? error.message : "Type a length such as 20', 10'-6\" or 6 m";
  }
}

/**
 * What the plan's own scale note makes the picked line, and whether the typed
 * length is more than a tenth off it (bughunt 35). Null when the PDF states no scale.
 */
export function printedNote(sheet: Sheet, session: CalibrateSession): { text: string; off: boolean } | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || !session.a || !session.b) return null;
  const paper = paperDistanceInches(session.a, session.b);
  const text = printedLineNote(underlay, paper);
  if (!text) return null;
  let off = false;
  try {
    off = session.length.trim().length > 0 && offPrinted(underlay, paper / parseWorldInches(lengthTyped(session)));
  } catch {
    off = false;
  }
  return { text, off };
}

export function calibrateHint(sheet: Sheet): string {
  const session = calibrateSessionFor(sheet.id);
  if (!session) {
    return sheet.viewport.underlay
      ? "Viewport · Drag the floor plan to nudge · Calibrate Drawing Scale · Esc returns to the Page"
      : "Viewport · Drop a PDF or image · Esc returns to the Page";
  }
  if (session.step === "a") {
    return "Calibrate · Click the first point on the floor plan · Esc cancels";
  }
  if (session.step === "b") {
    return "Calibrate · Click the second point · Esc cancels";
  }
  return "Calibrate · Type a length and choose which pages get this scale · Esc cancels";
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function scaleOverlayHtml(sheet: Sheet): string {
  const session = calibrateSessionFor(sheet.id);
  const underlay = sheet.viewport.underlay;
  let a = session?.a ?? null;
  let b = session?.b ?? null;
  let label = session?.step === "length" ? session.length : "";
  // The last calibration shows only while he calibrates again, as a reference;
  // once the scale is set the plan is clean (workflow audit 16).
  if (session && !a && !b && underlay) {
    const stored = pageScaleOf(underlay);
    if (stored) {
      a = underlayToViewport(stored.a, underlay.placement);
      b = underlayToViewport(stored.b, underlay.placement);
      label = stored.label;
    }
  }
  if (!a && !b) {
    return `<svg class="calibrate-overlay" data-calibrate-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
  }
  const marks = [a, b]
    .filter((point): point is ScalePoint => point !== null)
    .map((point, index) => {
      const x = point.xIn * PX_PER_IN;
      const y = point.yIn * PX_PER_IN;
      return `<circle class="calibrate-point" data-point="${index === 0 ? "a" : "b"}" cx="${x}" cy="${y}" r="7" />`;
    })
    .join("");
  const line =
    a && b
      ? `<line class="calibrate-line" x1="${a.xIn * PX_PER_IN}" y1="${a.yIn * PX_PER_IN}" x2="${b.xIn * PX_PER_IN}" y2="${b.yIn * PX_PER_IN}" />`
      : "";
  const text =
    a && b && label
      ? `<text class="calibrate-label" x="${((a.xIn + b.xIn) / 2) * PX_PER_IN}" y="${((a.yIn + b.yIn) / 2) * PX_PER_IN - 10}">${escapeAttr(label)}</text>`
      : "";
  const view = viewportBoxInches(sheet);
  return `<svg class="calibrate-overlay" data-calibrate-overlay viewBox="0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}" width="100%" height="100%" aria-hidden="true">${line}${marks}${text}</svg>`;
}
