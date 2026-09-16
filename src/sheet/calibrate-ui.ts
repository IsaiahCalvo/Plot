import type { ScaleApplyScope, ScalePoint, Sheet } from "../document/model.ts";
import { formatDrawingScale, pageScaleOf, paperDistanceInches, parseWorldInches, underlayToViewport } from "../document/scale.ts";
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

export function scalePreview(session: CalibrateSession): string {
  if (!session.a || !session.b || session.length.trim().length === 0) {
    return "Drawing Scale preview appears after a length";
  }
  try {
    const world = parseWorldInches(session.length);
    const paper = paperDistanceInches(session.a, session.b);
    if (paper < 1e-4) {
      return "Those two points are the same place";
    }
    return `Will set Drawing Scale to ${formatDrawingScale(paper / world)}`;
  } catch (error) {
    return error instanceof Error ? error.message : "Type a length such as 20' or 10'-6\"";
  }
}

export function calibrateHint(sheet: Sheet): string {
  const session = calibrateSessionFor(sheet.id);
  if (!session) {
    return sheet.viewport.underlay
      ? "Viewport · Drag the Underlay to nudge · Calibrate Drawing Scale · Esc returns to the Sheet"
      : "Viewport · Drop a PDF or image · Esc returns to the Sheet";
  }
  if (session.step === "a") {
    return "Calibrate · Click the first point on the Underlay · Esc cancels";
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
  if (!a && !b && underlay) {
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
