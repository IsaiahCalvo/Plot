import type { Sheet } from "./sheet.ts";

/**
 * The one next step of a new job, in the order a set gets made: floor plan,
 * scale, Devices, the main closet, Issue. A first-job walk (2026-11-09) found
 * nothing on screen said what came next until the Issue box listed what was
 * missing. Plan-and-design tools that sell a straight line from plan to
 * hand-over (System Surveyor, CCTV Design Tool) name the step the same way.
 */

export type NextStepKind = "plan" | "scale" | "devices" | "closet" | "issue";

export type NextStep = {
  readonly kind: NextStepKind;
  /** The button's words. */
  readonly label: string;
  /** Why, in one short line. */
  readonly why: string;
  /** The Sheet the step happens on, when it is not job-wide. */
  readonly sheetId?: string;
};

export type NextStepHost = {
  readonly sheets: readonly Sheet[];
  readonly deviceCount: number;
  readonly closetCount: number;
};

export function nextStep(host: NextStepHost): NextStep | null {
  const plans = host.sheets.filter((sheet) => sheet.kind === "plan");
  if (plans.length === 0) return null;
  const bare = plans.find((sheet) => !sheet.viewport.underlay);
  if (bare && plans.every((sheet) => !sheet.viewport.underlay)) {
    return { kind: "plan", label: "Place the floor plan", why: "A PDF or a picture from the architect.", sheetId: bare.id };
  }
  const unscaled = plans.find((sheet) => sheet.viewport.underlay && !sheet.viewport.drawingScale?.trim());
  if (unscaled) {
    return { kind: "scale", label: "Set the scale", why: "Click two points and type the real length between them.", sheetId: unscaled.id };
  }
  if (host.deviceCount === 0) {
    return { kind: "devices", label: "Place Devices", why: "Drag them from the Stencil onto the plan." };
  }
  if (host.closetCount === 0) {
    return { kind: "closet", label: "Add the main closet", why: "Cables run to it, and Plot draws the riser from it." };
  }
  return { kind: "issue", label: "Issue the set", why: "Plot checks the set, then makes the PDF." };
}

/** The control each step presses (bind-chrome.ts `data-forward`). */
export const NEXT_STEP_TARGET: Readonly<Record<NextStepKind, string>> = {
  plan: ".viewport-file-btn",
  scale: "[data-calibrate-start]",
  devices: '[data-left-panel="stencil"][aria-pressed="false"], [data-stencil-search]',
  closet: '[data-left-panel="closets"][aria-pressed="false"], [data-cl-add]',
  issue: "#print-set",
};
