/**
 * A file let go where nothing takes it (a rail, a panel, the tab strip) must not open in the browser: the browser
 * leaves Plot for the file, and the page on screen is gone. Same rule as Survey's `installStrayFileDropGuard`
 * (src/utils/fileDrop.js). It listens on the window, after every place that takes files has had its turn.
 */

/** True when the drag carries files from the computer. A row or a Block dragged inside Plot never lists them. */
export function carriesFiles(event: Pick<DragEvent, "dataTransfer">): boolean {
  return [...(event.dataTransfer?.types ?? [])].includes("Files");
}

/** A file picker takes a drop by itself, so it keeps it. */
function onFilePicker(event: Event): boolean {
  const at = (event.composedPath()[0] ?? event.target) as Partial<HTMLInputElement> | null;
  return at?.tagName === "INPUT" && at.type === "file" && !at.disabled;
}

const watched = new WeakSet<EventTarget>();

export function watchStrayDrops(target: EventTarget = window): void {
  if (watched.has(target)) return;
  watched.add(target);
  target.addEventListener("dragover", (raised) => {
    const event = raised as DragEvent;
    if (event.defaultPrevented || !carriesFiles(event) || onFilePicker(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
  });
  target.addEventListener("drop", (raised) => {
    const event = raised as DragEvent;
    if (!event.defaultPrevented && carriesFiles(event) && !onFilePicker(event)) event.preventDefault();
  });
}
