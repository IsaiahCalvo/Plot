import { FLOATING_CHROME } from "./selection-bar-pick.ts";

/**
 * Which side of the frame the rotate handle hangs on: Survey's rule (rotateGrabberRoom.js, KAL-968).
 * It hangs below. When the desk's own bars cover that spot, or it falls out of view
 * or past the edge of the plan frame or Page (which cuts it off), it goes above
 * the frame; when neither side is free it stays, so it never flickers. The kit paints it below with
 * the way to the other side in `data-flip` (handle-svg.ts).
 */
const MAX_FLIPS_PER_PLACE = 2;
const place = { key: "", flips: 0, above: false };

/** The selection bar and the degree box move out of the handle's way by themselves, so they never count. */
const MOVES_ASIDE = "[data-selection-bar], .turn-pill, [data-turn-pill]";

/** What cuts the handle off: the desk, and the Page and plan frame it is drawn inside. */
function holders(desk: Element, group: Element): Element[] {
  return [desk, group.closest(".paper"), group.closest(".viewport-hit")].filter((node): node is Element => Boolean(node));
}

function spotFree(desk: Element, views: readonly DOMRect[], x: number, y: number, radius: number): boolean {
  for (const view of views) {
    if (y + radius > view.bottom || y - radius < view.top || x < view.left || x > view.right) return false;
  }
  const top = desk.ownerDocument.elementsFromPoint(x, y).find((node) => !node.closest(MOVES_ASIDE));
  return !top || (desk.contains(top) && !top.closest(FLOATING_CHROME));
}

/** The side to use: below unless it is taken and above is free. */
export function turnSide(input: { above: boolean; belowFree: () => boolean; aboveFree: () => boolean }): boolean {
  if (input.belowFree()) return false;
  if (input.aboveFree()) return true;
  return input.above;
}

function put(group: SVGGElement, above: boolean): void {
  if (above) group.setAttribute("transform", `translate(0 ${group.dataset.flip})`);
  else group.removeAttribute("transform");
}

/** The kit was drawn again in the middle of a zoom: the handle stays on the side it hung on. */
export function keepTurnSide(desk: Element): void {
  const group = desk.querySelector<SVGGElement>(".kit-rotate[data-flip]");
  if (group) put(group, place.above);
}

/** Run after each paint, camera move and pick change. */
export function placeTurnHandle(desk: Element): void {
  const group = desk.querySelector<SVGGElement>(".kit-rotate[data-flip]");
  const knob = group?.querySelector("circle.handle-rotate");
  if (!group || !knob) return;
  const middle = (): { x: number; y: number; r: number } => {
    const box = knob.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: Math.max(box.width, box.height) / 2 };
  };
  const views = holders(desk, group).map((node) => node.getBoundingClientRect());
  put(group, false);
  const below = middle();
  put(group, true);
  const above = middle();
  const key = `${Math.round(below.x)} ${Math.round(below.y)} ${Math.round(above.y)}`;
  if (place.key !== key) {
    place.key = key;
    place.flips = 0;
  }
  const next = turnSide({
    above: place.above,
    belowFree: () => spotFree(desk, views, below.x, below.y, below.r),
    aboveFree: () => spotFree(desk, views, above.x, above.y, above.r),
  });
  if (next !== place.above && place.flips < MAX_FLIPS_PER_PLACE) {
    place.flips += 1;
    place.above = next;
  }
  put(group, place.above);
}
