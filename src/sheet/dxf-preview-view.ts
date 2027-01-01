import type { PaneSize, PreviewView } from "./dxf-preview-paint.ts";
import { DENSITY_EVENT } from "./screen-density.ts";

/**
 * One camera for both sides of the DXF preview: the wheel zooms both about the
 * pointer, a drag moves both, and Fit goes back to the whole Viewport. Each
 * side repaints from the same view, so a wall sits at the same spot on both.
 */

type Box = { x: number; y: number; w: number; h: number };

const MIN_PPI = 2;
const MAX_PPI = 3000;
const PAD_PX = 16;

export type SharedView = {
  readonly view: PreviewView;
  /** The pane's CSS size and pixel ratio, read from the first stage. */
  size(): PaneSize;
  fit(): void;
  /** The Page-inch box a pane shows now. */
  shown(): Box;
  destroy(): void;
};

export function sharedView(stages: readonly HTMLElement[], frame: Box, onChange: (resized: boolean) => void): SharedView {
  const view: PreviewView = { cx: frame.x + frame.w / 2, cy: frame.y + frame.h / 2, ppi: 10 };
  let fitted = false;
  const size = (): PaneSize => {
    const box = stages[0]!.getBoundingClientRect();
    return { w: Math.max(1, box.width), h: Math.max(1, box.height), dpr: window.devicePixelRatio || 1 };
  };
  const fit = (): void => {
    const { w, h } = size();
    view.ppi = Math.max(MIN_PPI, Math.min((w - PAD_PX * 2) / frame.w, (h - PAD_PX * 2) / frame.h));
    view.cx = frame.x + frame.w / 2;
    view.cy = frame.y + frame.h / 2;
    fitted = true;
  };
  const zoomAt = (stage: HTMLElement, clientX: number, clientY: number, factor: number): void => {
    const box = stage.getBoundingClientRect();
    const px = clientX - box.left - box.width / 2;
    const py = clientY - box.top - box.height / 2;
    const ppi = Math.min(MAX_PPI, Math.max(MIN_PPI, view.ppi * factor));
    // The Page inch under the pointer stays under it.
    view.cx += px / view.ppi - px / ppi;
    view.cy += py / view.ppi - py / ppi;
    view.ppi = ppi;
    onChange(false);
  };
  const cleanups: (() => void)[] = [];
  for (const stage of stages) {
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoomAt(stage, event.clientX, event.clientY, Math.exp(-delta * 0.0015));
    };
    let drag: { id: number; x: number; y: number } | null = null;
    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      stage.setPointerCapture(event.pointerId);
      stage.classList.add("is-dragging");
    };
    const onMove = (event: PointerEvent): void => {
      if (!drag || drag.id !== event.pointerId) return;
      view.cx -= (event.clientX - drag.x) / view.ppi;
      view.cy -= (event.clientY - drag.y) / view.ppi;
      drag = { ...drag, x: event.clientX, y: event.clientY };
      onChange(false);
    };
    const onUp = (event: PointerEvent): void => {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null;
      stage.classList.remove("is-dragging");
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("dblclick", () => (fit(), onChange(false)));
    cleanups.push(() => stage.removeEventListener("wheel", onWheel));
  }
  const resize = new ResizeObserver(() => {
    if (!fitted) fit();
    onChange(true);
  });
  for (const stage of stages) resize.observe(stage);
  const sharper = (): void => onChange(true);
  window.addEventListener(DENSITY_EVENT, sharper);
  return {
    view,
    size,
    fit: () => (fit(), onChange(false)),
    shown: () => {
      const { w, h } = size();
      return { x: view.cx - w / 2 / view.ppi, y: view.cy - h / 2 / view.ppi, w: w / view.ppi, h: h / view.ppi };
    },
    destroy: () => {
      resize.disconnect();
      window.removeEventListener(DENSITY_EVENT, sharper);
      cleanups.forEach((one) => one());
    },
  };
}
