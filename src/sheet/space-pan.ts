import { pickBoxOpen } from "./marquee-flip.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { CHROME_SURFACES } from "../shell/layout.ts";

/**
 * Survey's pan: hold Space and drag, or arm the Pan tool (the hand) and drag,
 * and the view moves whatever is under the pointer: a symbol, a tag, a Shape,
 * a grip. Survey: "Space always overrides the active tool"
 * (PdfjsViewerContainer.jsx). Space is held for the whole window, so it works
 * after a click in a panel or on the dock too, not only with the desk focused.
 *
 * A tap of Space keeps its AutoCAD job (main.ts bindSpaceTap: Done, or the
 * last command again); only a hold with a drag pans.
 */

/** Space presses a focused button, box or menu item, as in every desktop app (main.ts PRESSABLE). */
const PRESSABLE = "button, a[href], summary, select, input, [role='button'], [role^='menuitem'], [role='checkbox'], [role='switch'], [role='radio'], [role='tab'], [role='option']";

/** Inside the desk but not the plan: these keep their own presses even with Space held. */
const OWN_PRESS = `.schedule-dock, [data-scroll-rails], .scroll-thumb, .calibrate-form, .canvas-menu, ${CHROME_SURFACES}`;

/** The big title block pans the same way while it is up (title-block-expand-gestures.ts). */
const CARD = ".tb-expand";

/** One pan in flight, as the desk runs it. */
export type PanSession = {
  move: (event: PointerEvent) => void;
  end: (event: PointerEvent | null) => void;
};

let held = false;
let installed = false;
let session: { pointerId: number; x: number; y: number; pan: PanSession } | null = null;
const starters = new WeakMap<HTMLElement, (event: PointerEvent) => PanSession | null>();

/** True while Space is held down for a pan. */
export function spacePanHeld(): boolean {
  return held;
}

/** True while a Space or Pan tool drag is moving the view. */
export function panDragging(): boolean {
  return session !== null;
}

function setHeld(next: boolean): void {
  if (held === next) return;
  held = next;
  // html[data-space-pan] shows the open hand over the desk (desk.css).
  if (next) document.documentElement.dataset.spacePan = "";
  else delete document.documentElement.dataset.spacePan;
  // The class other tools read to stand aside (desk-tools.ts, area-select.ts, whole-set.ts).
  for (const desk of document.querySelectorAll<HTMLElement>(`.desk, ${CARD}`)) desk.classList.toggle("space-pan", next);
}

/** The desk a press starts a pan on, or null when the press belongs to something else. */
function panDeskFor(event: PointerEvent): HTMLElement | null {
  if (!(event.target instanceof Element)) return null;
  const desk = event.target.closest<HTMLElement>(`.desk, ${CARD}`);
  if (!desk || !starters.has(desk)) return null;
  // Pan arms on the left button; the middle button and a finger pan in the desk's own handler.
  if (event.button !== 0 || event.pointerType === "touch") return null;
  // The Pan tool is the desk's. On the big title block a plain drag selects text, so only Space pans.
  if (!held && (desk.matches(CARD) || desk.dataset.tool !== "pan")) return null;
  if (event.target.closest(OWN_PRESS)) return null;
  return desk;
}

/**
 * The desk hands over how it pans. Called on each bind; the WeakMap lets a
 * desk that is thrown away go with its starter.
 */
export function registerDeskPan(desk: HTMLElement, start: (event: PointerEvent) => PanSession | null): void {
  install();
  starters.set(desk, start);
  desk.classList.toggle("space-pan", held);
}

function install(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "keydown",
    (event) => {
      // A box select owns Space: it swaps Window and Crossing (marquee-flip.ts).
      if (pickBoxOpen()) return;
      if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTextEntryTarget(event.target) || (event.target instanceof Element && event.target.closest(PRESSABLE))) return;
      setHeld(true);
    },
    true,
  );
  window.addEventListener(
    "keyup",
    (event) => {
      if (event.code === "Space") setHeld(false);
    },
    true,
  );
  // A held key's keyup never comes once the window loses focus.
  window.addEventListener("blur", () => {
    setHeld(false);
    finish(null);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setHeld(false);
  });
  // Capture on the window: the pan takes the press before any tool, grip or
  // Device under it sees it. Other window listeners still run (only the trip
  // down to the desk is stopped), so Space's tap timer sees the press too.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (session) return;
      const desk = panDeskFor(event);
      const pan = desk ? starters.get(desk)?.(event) : null;
      if (!pan) return;
      session = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, pan };
      event.stopPropagation();
      event.preventDefault();
    },
    true,
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!session || event.pointerId !== session.pointerId) return;
      event.stopPropagation();
      session.pan.move(event);
    },
    true,
  );
  const up = (event: PointerEvent): void => {
    if (!session || event.pointerId !== session.pointerId) return;
    event.stopPropagation();
    const moved = Math.hypot(event.clientX - session.x, event.clientY - session.y) > 3;
    finish(event.type === "pointerup" ? event : null);
    if (!moved) return;
    // The click that follows a pan is not a click on what was under it.
    window.addEventListener("click", swallow, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 60);
  };
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
}

function finish(event: PointerEvent | null): void {
  const done = session;
  session = null;
  done?.pan.end(event);
}

function swallow(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}
