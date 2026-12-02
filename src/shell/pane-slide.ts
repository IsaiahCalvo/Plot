import { reducedMotion } from "./dialog-fade.ts";

/**
 * The left panel slides in and out from behind the rail instead of popping:
 * it pushes the canvas, so the plan jumped sideways by the panel's width in
 * one frame each time a rail icon opened or shut it (jump hunt, 2026-10-21).
 * Finder, Mail and Notes slide their sidebars the same way.
 *
 * The panel keeps its width and slides on a negative left margin, so its rows
 * never wrap mid-slide and its grid column grows with it; a clip keeps it off
 * the rail while it is still behind it. Closing, the panel is already hidden
 * by the paint: it is shown again, inline, for the slide out, and the pane it
 * held with it. Anything that opens it again mid-slide ends the slide.
 */

const HOST = "[data-left-panel-host]";

type Slide = { host: HTMLElement; pane: HTMLElement | null; animation: Animation };
let current: Slide | null = null;

function duration(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-grow").trim();
  const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  return Number.isFinite(ms) ? ms : 200;
}

function easing(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--ease-grow").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
}

function endSlide(): void {
  if (!current) return;
  const { host, pane, animation } = current;
  current = null;
  animation.cancel();
  host.style.removeProperty("display");
  pane?.style.removeProperty("display");
}

function slide(host: HTMLElement, opening: boolean, pane: HTMLElement | null): void {
  endSlide();
  if (reducedMotion() || host.closest(".is-phone")) return;
  if (!opening) {
    // Back on screen for the slide out; the paint has hidden it already, and
    // base.css hides [hidden] with !important.
    host.style.setProperty("display", "flex", "important");
    pane?.style.setProperty("display", "flex", "important");
  }
  const width = host.getBoundingClientRect().width;
  if (width <= 0) {
    host.style.removeProperty("display");
    pane?.style.removeProperty("display");
    return;
  }
  const shut = { marginLeft: `${-width}px`, clipPath: `inset(0 0 0 ${width}px)` };
  const open = { marginLeft: "0px", clipPath: "inset(0 0 0 0)" };
  const animation = host.animate(opening ? [shut, open] : [open, shut], { duration: duration(), easing: easing(), fill: opening ? "none" : "forwards" });
  current = { host, pane: opening ? null : pane, animation };
  animation.finished.then(
    () => {
      if (current?.animation === animation) endSlide();
    },
    () => undefined,
  );
}

function onMutations(records: MutationRecord[]): void {
  let host: HTMLElement | null = null;
  let opening = false;
  let pane: HTMLElement | null = null;
  for (const record of records) {
    const el = record.target as HTMLElement;
    if (el.matches(HOST)) {
      const shownBefore = record.oldValue === null;
      const shownNow = !el.hasAttribute("hidden");
      if (shownBefore === shownNow) continue;
      host = el;
      opening = shownNow;
    } else if (el.matches("[data-left-pane]") && record.oldValue === null && el.hasAttribute("hidden")) {
      // The pane that was showing as the panel shut.
      pane = el;
    }
  }
  if (!host) {
    // The panel opened again over a slide out, or a paint drew it anew.
    if (current && !current.host.isConnected) endSlide();
    return;
  }
  slide(host, opening, opening ? null : pane);
}

let bound = false;

/** Called once from `main.ts`. */
export function bindPaneSlide(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  new MutationObserver(onMutations).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"], attributeOldValue: true });
}
