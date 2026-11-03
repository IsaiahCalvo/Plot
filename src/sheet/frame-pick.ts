/**
 * In Sheet mode the Viewport is one object on the paper, like the title block
 * or a Notes frame. A click on a Device there picks the Viewport's frame, not
 * the Device: Devices are picked in Viewport mode, which a double-click enters
 * (Isaiah, 2026-10-02: "Devices can be selected whether I'm in the viewport or
 * not. That doesn't seem right.").
 *
 * The pick is screen-only: it is not part of the document's selection, so it
 * cannot be deleted or moved. It shows as the frame's border in the pick color.
 */

let pickedSheet: string | null = null;
const listeners = new Set<() => void>();

/** Told after each pick or drop of the frame (the selection bar names the picked Viewport). */
export function onFramePick(listener: () => void): void {
  listeners.add(listener);
}

/** Which Sheet's Viewport frame is picked, if any. */
export function framePickedOn(sheetId: string): boolean {
  return pickedSheet === sheetId;
}

/** Put the pick on the frame on screen: the desk's markup never carries it (desk.ts), so a pick or its end is no change to the page's skeleton. */
export function syncFramePick(): void {
  paint();
}

function paint(): void {
  if (typeof document === "undefined") return;
  for (const edge of document.querySelectorAll<SVGElement>("[data-viewport-edge]")) {
    const desk = edge.closest<HTMLElement>("[data-desk]");
    const on = pickedSheet !== null && desk?.dataset.sheetId === pickedSheet && desk.dataset.focus === "sheet";
    edge.classList.toggle("is-picked", on);
  }
  listeners.forEach((listener) => listener());
}

/** Pick the Viewport frame on this Sheet (a click on the plan in Sheet mode). */
export function pickFrame(sheetId: string): void {
  pickedSheet = sheetId;
  paint();
}

/** Drop the frame pick: any other pick, a click elsewhere, Esc, or Viewport mode. */
export function clearFramePick(): void {
  if (pickedSheet === null) return;
  pickedSheet = null;
  paint();
}
