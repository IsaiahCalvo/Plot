/**
 * The job number's line in Title block mode (Isaiah, 2026-11-10: "I should be
 * able to see the job number if one exists, but not sure how to remove it if
 * one doesn't").
 *
 * Decision 7 stands: a job with a number prints "Job Number: 24-117" under the
 * address on every Sheet, and a job with none prints no label, no blank line
 * and no box. What this adds is a place to type it. In Title block mode the
 * number is a field like the others. With no number yet, the line is there in
 * gray and says it does not print; it takes no room, so the lines above stay
 * where they print. Type a number and the line prints; clear it and the line
 * goes away again.
 *
 * No DOM at import: title-block.ts reads the lead from here in Node tests.
 */

export const JOB_NUMBER = "jobNumber";

/** The words the line starts with, on the Sheet and in the PDF (front-matter.ts `jobNumberLine`). */
export const JOB_LINE_LEAD = "Job Number: ";

const FIELD = `[data-field="${JOB_NUMBER}"]`;

/** The job number field of a strip, adding the empty line when the job has no number. */
export function ensureJobLine(root: ParentNode): HTMLElement | null {
  const found = root.querySelector<HTMLElement>(FIELD);
  if (found) return found;
  const info = root.querySelector<HTMLElement>(".proj-info");
  if (!info) return null;
  const line = document.createElement("div");
  line.className = "proj-job is-empty";
  const field = document.createElement("span");
  field.dataset.field = JOB_NUMBER;
  line.append(JOB_LINE_LEAD, field);
  info.append(line);
  return field;
}

/** The line prints when its field holds a number; empty, it is the gray line that takes no room. */
export function markJobLine(field: HTMLElement, text = field.textContent ?? ""): void {
  field.closest(".proj-job")?.classList.toggle("is-empty", text.trim() === "");
}

/** Leaving the mode: an empty line was only ever a place to type. */
export function dropEmptyJobLine(root: ParentNode): void {
  for (const line of root.querySelectorAll(".proj-job.is-empty")) line.remove();
}
