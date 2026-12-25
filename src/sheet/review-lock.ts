/**
 * An import review over a job another tab has open (KAL-1005). This tab only reads the job then, so Import and
 * Accept used to close the box and change nothing. The box says so now, and its button takes the job over first.
 */
import { saveState } from "../shell/contracts.ts";

/** The line under the title, by what the button does. */
export function lockLine(verb: "import" | "accept", readOnly: boolean): string {
  return readOnly
    ? `This job is open in another tab. If you ${verb} here, that tab saves its work first and turns read-only.`
    : "";
}

export function lockLabel(label: string, readOnly: boolean): string {
  return readOnly ? `Take over and ${label.charAt(0).toLowerCase()}${label.slice(1)}` : label;
}

/** Keep the line and the button true to this tab while the box is up. `label` gives the button's own words. */
export function followReviewLock(root: HTMLElement, go: HTMLButtonElement | null, verb: "import" | "accept", label: () => string): () => void {
  if (!go) return () => undefined;
  const line = document.createElement("p");
  line.className = "dialog-sub";
  line.dataset.reviewLock = "";
  line.setAttribute("role", "status");
  root.querySelector(".dialog-sub")?.after(line);
  const paint = (): void => {
    if (!root.isConnected) return stop();
    if (go.getAttribute("aria-busy") === "true") return;
    const readOnly = saveState.get() === "readonly";
    line.textContent = lockLine(verb, readOnly);
    line.hidden = !readOnly;
    go.textContent = lockLabel(label(), readOnly);
  };
  const stop = saveState.onChange(paint);
  paint();
  return paint;
}
