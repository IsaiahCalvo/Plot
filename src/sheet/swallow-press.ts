/**
 * A press that already did its work (it set a closet's tag down, it gave a
 * callout its arrow): its release and its click must not also pick what lies
 * under it. When the press redraws what it landed on, the browser sends no
 * click at all, and a listener left waiting for one ate the next real click:
 * the first button pressed after placing a closet did nothing. So the wait
 * ends just after the release.
 */
export function swallowRestOfPress(): void {
  const swallow = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const stop = (): void => {
    window.removeEventListener("pointerup", up, { capture: true });
    window.removeEventListener("pointercancel", stop, { capture: true });
    window.removeEventListener("click", swallow, { capture: true });
  };
  const up = (event: Event): void => {
    swallow(event);
    window.setTimeout(stop, 60);
  };
  window.addEventListener("pointerup", up, { capture: true });
  window.addEventListener("pointercancel", stop, { capture: true });
  window.addEventListener("click", swallow, { capture: true });
}
