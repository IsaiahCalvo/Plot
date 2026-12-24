/**
 * While a job opens from Home or on a reload, its rails stand as they last looked
 * (public/rail-paint.js, KAL-999) over plain ground, with Survey's opening line in the
 * middle (QuietLoading.jsx there): nothing for 300 ms, then a thin bar over "Opening <name>…".
 * With no drawing kept yet, Home stays in view until the job is there, as before.
 */
type RailPaint = { show(page: string, cover?: boolean): boolean; hide(): void };

const LINE = "data-job-opening";

function railPaint(): RailPaint | undefined {
  return (window as { railPaint?: RailPaint }).railPaint;
}

/** "Opening Sample School…", from the job file's own name. */
export function openingWords(path: string): string {
  const name = (path.split("/").pop() ?? "").replace(/\.plt$/i, "").trim();
  return name ? `Opening ${name}…` : "Opening…";
}

export function showJobOpening(path: string): void {
  if (!railPaint()?.show("doc", true)) return;
  document.querySelector(`[${LINE}]`)?.remove();
  const line = document.createElement("div");
  line.className = "job-opening";
  line.setAttribute(LINE, "");
  line.setAttribute("role", "status");
  const words = document.createElement("span");
  words.textContent = openingWords(path);
  line.append(words);
  document.body.append(line);
}

/** The job is on screen, or it didn't open (`opened` false): then Home shows again at once. */
export function endJobOpening(opened: boolean): void {
  document.querySelector(`[${LINE}]`)?.remove();
  if (!opened) railPaint()?.hide();
}
