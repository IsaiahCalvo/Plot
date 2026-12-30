/**
 * The screen's sharpness can change with a job open: the browser is zoomed, or the window goes to a sharper screen.
 * Whatever is drawn in pixels must then be drawn again, or it stays blurred until the next zoom of the page (KAL-1016).
 */
export const DENSITY_EVENT = "plot-screen-density";

let watching = false;

export function watchScreenDensity(): void {
  if (watching) return;
  watching = true;
  let seen = window.devicePixelRatio;
  let query: MediaQueryList | null = null;
  // A window that goes to a sharper screen may keep its size, so all that asks for the new sharpness on a resize gets one.
  const turned = (): void => void window.dispatchEvent(new Event("resize"));
  const arm = (): void => {
    query?.removeEventListener("change", turned);
    query = window.matchMedia(`(resolution: ${seen}dppx)`);
    query.addEventListener("change", turned);
  };
  arm();
  window.addEventListener("resize", () => {
    if (window.devicePixelRatio === seen) return;
    seen = window.devicePixelRatio;
    arm();
    // The desk sharpens its plan again at rest, as after a zoom.
    for (const desk of document.querySelectorAll("[data-desk]")) desk.dispatchEvent(new Event("plot-underlay-drawn"));
    window.dispatchEvent(new Event(DENSITY_EVENT));
  });
}
