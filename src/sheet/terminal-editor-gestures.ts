import { STEP, fitStage, panBy, regime, zoomAt } from "./terminal-editor-camera.ts";
import { rootEl } from "./terminal-editor.ts";
import { wheelIntent } from "./wheel.ts";

/**
 * Pointer, wheel and key gestures on the terminal editor's picture. Bound
 * once on the document; each one acts only inside the open editor's stage.
 */

const NOT_PAPER = "[data-te-term], [data-te-wire], [data-te-net], .te-zoom";
/** Arrow keys pan this many screen pixels, as the desk's nudge of the view. */
const ARROW_PX = 48;

type Pointer = { x: number; y: number };
const pointers = new Map<number, Pointer>();
let stageNow: HTMLElement | null = null;

function stageAt(target: EventTarget | null): HTMLElement | null {
  const root = rootEl();
  const el = target instanceof Element ? target.closest<HTMLElement>("[data-te-stage]") : null;
  return el && root?.contains(el) ? el : null;
}

function onWheel(event: WheelEvent): void {
  const stage = stageAt(event.target);
  if (!stage) return;
  event.preventDefault();
  const intent = wheelIntent(event, stage.clientHeight, regime(event, stage.clientHeight));
  if (intent.kind === "zoom") zoomAt(stage, intent.factor, event.clientX, event.clientY);
  else panBy(stage, intent.dxPx, intent.dyPx);
}

function onDown(event: PointerEvent): void {
  const stage = stageAt(event.target);
  if (!stage || (event.button !== 0 && event.button !== 1)) return;
  if (event.target instanceof Element && event.target.closest(NOT_PAPER)) return;
  event.preventDefault();
  stage.focus({ preventScroll: true });
  stageNow = stage;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  stage.setPointerCapture?.(event.pointerId);
  stage.classList.add("is-panning");
}

function mid(list: Pointer[]): Pointer {
  return { x: (list[0]!.x + list[1]!.x) / 2, y: (list[0]!.y + list[1]!.y) / 2 };
}

function onMove(event: PointerEvent): void {
  const was = pointers.get(event.pointerId);
  if (!was || !stageNow) return;
  const now = { x: event.clientX, y: event.clientY };
  if (pointers.size === 2) {
    const before = [...pointers.values()];
    pointers.set(event.pointerId, now);
    const after = [...pointers.values()];
    const gap = (l: Pointer[]): number => Math.hypot(l[0]!.x - l[1]!.x, l[0]!.y - l[1]!.y) || 1;
    const a = mid(before);
    const b = mid(after);
    zoomAt(stageNow, gap(after) / gap(before), b.x, b.y);
    panBy(stageNow, a.x - b.x, a.y - b.y);
    return;
  }
  pointers.set(event.pointerId, now);
  panBy(stageNow, was.x - now.x, was.y - now.y);
}

function onUp(event: PointerEvent): void {
  if (!pointers.delete(event.pointerId) || pointers.size > 0) return;
  stageNow?.classList.remove("is-panning");
  stageNow = null;
}

function onDouble(event: MouseEvent): void {
  const stage = stageAt(event.target);
  if (!stage || (event.target instanceof Element && event.target.closest(".te-zoom"))) return;
  // A double-click on a part opens its terminals instead (terminal-editor-bind.ts).
  if (document.elementsFromPoint(event.clientX, event.clientY).some((el) => el.matches("[data-te-part-hit]"))) return;
  event.preventDefault();
  fitStage(stage);
}

function onClick(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-te-zoom]") : null;
  const stage = button ? stageAt(button) : null;
  if (!button || !stage) return;
  const zoom = button.dataset.teZoom;
  if (zoom === "fit") fitStage(stage);
  else zoomAt(stage, zoom === "in" ? STEP : 1 / STEP);
}

/** Keys on the focused stage: + and - zoom, 0 fits, arrows pan. True when the key was the picture's. */
export function stageKey(event: KeyboardEvent): boolean {
  const stage = event.target instanceof HTMLElement && event.target.matches("[data-te-stage]") ? event.target : null;
  if (!stage || event.ctrlKey || event.metaKey || event.altKey) return false;
  const pan: Record<string, [number, number]> = { ArrowLeft: [-ARROW_PX, 0], ArrowRight: [ARROW_PX, 0], ArrowUp: [0, -ARROW_PX], ArrowDown: [0, ARROW_PX] };
  if (event.key === "+" || event.key === "=") zoomAt(stage, STEP);
  else if (event.key === "-" || event.key === "_") zoomAt(stage, 1 / STEP);
  else if (event.key === "0") fitStage(stage);
  else if (pan[event.key]) panBy(stage, ...pan[event.key]!);
  else return false;
  event.preventDefault();
  return true;
}

let bound = false;

export function bindStageGestures(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("pointerdown", onDown);
  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
  document.addEventListener("pointercancel", onUp);
  document.addEventListener("dblclick", onDouble);
  document.addEventListener("click", onClick);
}
