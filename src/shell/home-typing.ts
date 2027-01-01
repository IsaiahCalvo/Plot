/**
 * Leaving a field on Home, Survey's rule R3 (dismissRules.js, KAL-988): while
 * you type in a search box or in the label popover, the first press anywhere
 * else only ends the typing. A press on another field, on a button that opens
 * a menu or a dialog, or on Clear search works at once. Escape ends the typing
 * in a search box and keeps the words (in the label popover it closes it).
 * A row still drags on that first press: only its click is spent (KAL-1001).
 */
const SEARCH = ".home-search";
const SURFACES = `${SEARCH}, [data-home-label-pop]`;
const FIELD = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="color"], [type="file"]), textarea';
const WORKS_AT_ONCE = `[aria-haspopup]:not([aria-haspopup="false"]), ${FIELD}, [data-landing-start], .home-empty button`;
/** The click comes right after the release; a later one is another press. */
const CLICK_WINDOW_MS = 300;

/** The field being typed in, when the press at `target` should only leave it. */
export function pressEndsTyping(active: Element | null, target: Element | null): HTMLElement | null {
  if (!active || !target || !active.matches(FIELD)) return null;
  const surface = active.closest(SURFACES);
  if (!surface || surface.contains(target) || target.closest(WORKS_AT_ONCE)) return null;
  return active as HTMLElement;
}

function stop(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** The rest of this press (its release and its click) does nothing either; the next press works. `drags`: the browser may still start a drag from it. */
function swallowPress(press: PointerEvent, drags: boolean): void {
  let timer = 0;
  const kinds = ["mousedown", "mouseup", "click"] as const;
  const done = (): void => {
    window.clearTimeout(timer);
    for (const kind of kinds) window.removeEventListener(kind, eat, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", done, true);
  };
  const eat = (event: Event): void => {
    if (drags && event.type === "mousedown") event.stopImmediatePropagation();
    else stop(event);
    if (event.type === "click") done();
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId === press.pointerId) timer = window.setTimeout(done, CLICK_WINDOW_MS);
  };
  for (const kind of kinds) window.addEventListener(kind, eat, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", done, true);
}

let watching = false;

/** Once, from Home's first paint. */
export function watchHomeTyping(): void {
  if (watching) return;
  watching = true;
  window.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const field = pressEndsTyping(document.activeElement, event.target instanceof Element ? event.target : null);
    if (!field) return;
    const drags = event.target instanceof Element && event.target.closest('[draggable="true"]') !== null;
    // preventDefault here or on the mousedown would also stop the browser's drag.
    if (drags) event.stopImmediatePropagation();
    else stop(event);
    swallowPress(event, drags);
    field.blur();
  }, true);
  window.addEventListener("keydown", (event) => {
    const field = event.target;
    if (event.key !== "Escape" || !(field instanceof HTMLInputElement) || !field.closest(SEARCH)) return;
    stop(event);
    field.blur();
  }, true);
}
