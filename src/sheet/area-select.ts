/**
 * Visio's area select on a drawn page: a drag from empty paper draws a box,
 * and the shapes "completely inside the area" are picked ("Select shapes on
 * a page", Visio). Shift or Ctrl adds them to the pick. A press that does not
 * travel is a click. Esc lets go without a pick. Wall layouts
 * (wall-box-drag.ts) and risers (riser-trace.ts) both use it.
 */

const SLOP_PX = 3;

export type AreaRect = { left: number; top: number; right: number; bottom: number };

/** Is the element's drawn box wholly inside the area? */
export function insideArea(el: Element, area: AreaRect): boolean {
  const r = el.getBoundingClientRect();
  return r.width + r.height > 0 && r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom;
}

/** Does the element's drawn box touch the area at all? Visio's "Select shapes partially within area". */
export function touchesArea(el: Element, area: AreaRect): boolean {
  const r = el.getBoundingClientRect();
  return r.width + r.height > 0 && r.left <= area.right && r.right >= area.left && r.top <= area.bottom && r.bottom >= area.top;
}

/** Start the area select from a press; returns the way to cancel it. */
export function startAreaSelect(event: PointerEvent, then: { area: (rect: AreaRect, adding: boolean) => void; click: () => void; ended?: () => void }): () => void {
  const sx = event.clientX, sy = event.clientY;
  const adding = event.shiftKey || event.ctrlKey || event.metaKey;
  let box: HTMLDivElement | null = null;
  let rect: AreaRect = { left: sx, top: sy, right: sx, bottom: sy };
  const move = (e: PointerEvent): void => {
    if (!box && Math.hypot(e.clientX - sx, e.clientY - sy) < SLOP_PX) return;
    if (!box) {
      box = document.createElement("div");
      box.className = "wall-area-pick";
      box.setAttribute("aria-hidden", "true");
      document.body.append(box);
    }
    rect = { left: Math.min(sx, e.clientX), top: Math.min(sy, e.clientY), right: Math.max(sx, e.clientX), bottom: Math.max(sy, e.clientY) };
    box.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
    box.style.width = `${rect.right - rect.left}px`;
    box.style.height = `${rect.bottom - rect.top}px`;
  };
  const end = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", end, true);
    window.removeEventListener("keydown", key, true);
    box?.remove();
    then.ended?.();
  };
  const up = (): void => {
    const drew = box !== null;
    end();
    if (drew) then.area(rect, adding);
    else then.click();
  };
  const key = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    end();
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", end, true);
  window.addEventListener("keydown", key, true);
  return end;
}

/**
 * Is a tool other than Select armed on the desk under this press? Then the press is the tool's (a Rectangle's
 * corner, a Line's end), not a pick of what Plot drew under it: with Rectangle armed, a click on a wall box
 * picked the box and set no corner, so no Shape could start over a box (hand walk 2026-11-10).
 */
export function toolPress(event: Event): boolean {
  const desk = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-desk]") : null;
  return desk !== null && (desk.dataset.tool ?? "select") !== "select";
}

/** A press on a drawn page's paper, away from his own Shapes and the page's other controls, in Sheet or Viewport mode with the pick tool. */
export function paperPressOn(event: PointerEvent, page: string): { svg: SVGSVGElement; sheetId: string } | null {
  const target = event.target instanceof Element ? event.target : null;
  const desk = target?.closest<HTMLElement>("[data-desk]");
  // Viewport mode on a page Plot draws is only its zoom and pan: the page's shapes pick the same in it.
  if (!desk || event.button !== 0 || (desk.dataset.focus !== "sheet" && desk.dataset.focus !== "viewport") || (desk.dataset.tool ?? "select") !== "select") return null;
  if (desk.classList.contains("space-pan") || desk.classList.contains("is-panning")) return null;
  if (!target?.closest("[data-viewport]") || target.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id], .viewport-tools, .sheet-tools")) return null;
  const svg = desk.querySelector<SVGSVGElement>(page);
  return svg && desk.dataset.sheetId ? { svg, sheetId: desk.dataset.sheetId } : null;
}
