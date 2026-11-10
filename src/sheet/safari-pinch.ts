/**
 * Safari's trackpad pinch. Chrome, Edge and Firefox send a pinch as wheel
 * events with Ctrl held (wheel.ts). Safari on a Mac sends none: it fires its
 * own `gesturestart`, `gesturechange` and `gestureend`, and zooms the whole
 * page unless each is cancelled. This turns them into the same step the wheel
 * path takes: a factor since the last event, about the pointer.
 *
 * On an iPad the same events fire beside the touch pointers the desk already
 * reads, so `busy` lets the owner keep its own two-finger pinch.
 */

/** Safari's GestureEvent, which TypeScript's DOM types leave out. */
type GestureLike = Event & { readonly scale?: number; readonly clientX?: number; readonly clientY?: number };

export type SafariPinch = {
  /** One step: multiply the zoom by `factor`, keeping what is under `at` under it. */
  zoom(factor: number, at: { clientX: number; clientY: number }): void;
  /** The fingers lifted. */
  end?(): void;
  /** True while a touch pinch is already being read from pointer events. */
  busy?(): boolean;
};

export function bindSafariPinch(target: HTMLElement, pinch: SafariPinch): () => void {
  let last = 1;
  let live = false;
  let at = { clientX: 0, clientY: 0 };
  const where = (event: GestureLike): { clientX: number; clientY: number } => {
    if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) at = { clientX: event.clientX as number, clientY: event.clientY as number };
    return at;
  };
  const start = (raw: Event): void => {
    const event = raw as GestureLike;
    // Always cancelled: otherwise Safari zooms the page under the app.
    event.preventDefault();
    if (pinch.busy?.()) return;
    const box = target.getBoundingClientRect();
    at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    where(event);
    last = 1;
    live = true;
  };
  const change = (raw: Event): void => {
    const event = raw as GestureLike;
    event.preventDefault();
    if (!live || pinch.busy?.()) return;
    const scale = event.scale;
    if (typeof scale !== "number" || !Number.isFinite(scale) || scale <= 0) return;
    const factor = scale / last;
    last = scale;
    if (factor !== 1) pinch.zoom(factor, where(event));
  };
  const end = (raw: Event): void => {
    raw.preventDefault();
    if (!live) return;
    live = false;
    pinch.end?.();
  };
  const options: AddEventListenerOptions = { passive: false };
  target.addEventListener("gesturestart", start, options);
  target.addEventListener("gesturechange", change, options);
  target.addEventListener("gestureend", end, options);
  return () => {
    target.removeEventListener("gesturestart", start, options);
    target.removeEventListener("gesturechange", change, options);
    target.removeEventListener("gestureend", end, options);
  };
}
