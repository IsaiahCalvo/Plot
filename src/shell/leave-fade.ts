import { ghostOf, identity, reducedMotion } from "./dialog-fade.ts";

/**
 * Menus, popovers and the rail's windows fade out as they faded in. Each plays
 * `plot-pop-up`, `plot-pop-down` or `plot-overlay-in` on open, but left in the
 * frame it was hidden or taken off the page: the Legend rows window, the
 * More menu and the canvas menu all vanished in one frame (jump hunt,
 * 2026-10-21). macOS menus and Radix popovers fade on the way out too.
 *
 * As with dialogs (dialog-fade.ts), one observer covers them all: when one is
 * hidden or removed and no copy of it is shown in the same task, a still copy
 * goes back beside where it was, in the same parent so the same rules place
 * and style it, and fades. The copy is inert and has no ids or data hooks.
 */

// Toasts too: one left in a single frame when its time was up (Sonner and Rayon fade theirs out).
// The selection bar and Find too: they vanished on every pick and press on the canvas, and on Esc (KAL-864).
// A table's column filter menu and its Find and Replace box too: they came in on the menu time and went in one frame.
// The file banner too (save-banner.ts), on the toast's exit time (save-guard.css).
const LEAVERS = ".rw-backdrop, .pp-more-pop, .popover, .canvas-menu, .schedule-dock, .toast, .toast-stack, .selection-bar, .find-pop, .sc-filter-menu, .sc-find-box, .save-banner, .pm-card, .save-details, .view-card, .view-flyout, .marks-hidden-chip, .text-align-card";

/** Things that rise into place when they first come, and are not menus: the Schedule dock. */
const RISERS = ".schedule-dock";

function shownCopy(el: Element): boolean {
  const id = identity(el);
  return [...document.querySelectorAll(LEAVERS)].some((other) => other !== el && other.isConnected && !other.closest("[hidden]") && !other.classList.contains("is-leaving") && identity(other) === id);
}

function fadeBeside(el: Element, parent: Node, before: Node | null): void {
  const ghost = ghostOf(el);
  ghost.classList.remove("is-leaving");
  ghost.classList.add("is-leaving-pop");
  ghost.removeAttribute("hidden");
  // Not the app's own chrome: a paint while it fades lines the screen up without it (sheet-paint.ts).
  ghost.setAttribute("data-paint-kept", "");
  parent.insertBefore(ghost, before && before.parentNode === parent ? before : null);
  const sinking = ghost.matches(RISERS);
  if (sinking) setDockMotion("is-dock-sinking");
  const done = (): void => {
    ghost.remove();
    if (sinking && document.documentElement.classList.contains("is-dock-sinking") && !document.querySelector(`${RISERS}.is-leaving-pop`)) setDockMotion(null);
  };
  ghost.addEventListener("animationend", (event) => {
    if (event.target === ghost) done();
  });
  // A backstop if the animation never runs (a hidden tab, a duration of zero).
  window.setTimeout(done, 400);
}

/**
 * While the dock rises the plan keeps its full height under it, and while it
 * sinks the tool bar rides down with it (panels.css): the band the dock takes
 * never shows empty, and the tool bar never jumps 400 px in one frame. A
 * class on the root, not a `:has()` on the app (a whole-app `:has()` cost
 * about 7 ms a restyle).
 */
function setDockMotion(motion: "is-dock-rising" | "is-dock-sinking" | null): void {
  const root = document.documentElement;
  root.classList.toggle("is-dock-rising", motion === "is-dock-rising");
  root.classList.toggle("is-dock-sinking", motion === "is-dock-sinking");
}

/**
 * The Schedule dock rises from the bottom edge the first time it comes, as a
 * bottom panel does, instead of standing there in one frame (jump hunt,
 * 2026-10-21). A paint that draws it again (another schedule, an edit) has
 * taken the old one off in the same task and does not replay the rise.
 */
function rise(records: MutationRecord[]): void {
  const went = records.some((record) => [...record.removedNodes].some((node) => node instanceof Element && !node.classList.contains("is-leaving-pop") && (node.matches(RISERS) || node.querySelector(RISERS) !== null)));
  if (went) return;
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (!(node instanceof Element) || node.classList.contains("is-leaving-pop")) continue;
      const dock = node.matches(RISERS) ? node : node.querySelector(RISERS);
      if (!dock || !dock.isConnected || dock.closest("[hidden]")) continue;
      // Rising over a copy still sinking: that copy goes at once.
      document.querySelectorAll(`${RISERS}.is-leaving-pop`).forEach((ghost) => ghost.remove());
      dock.classList.add("is-rising");
      setDockMotion("is-dock-rising");
      const landed = (): void => {
        dock.classList.remove("is-rising");
        if (document.documentElement.classList.contains("is-dock-rising")) setDockMotion(null);
      };
      dock.addEventListener("animationend", (event) => event.target === dock && landed());
      window.setTimeout(landed, 400);
      return;
    }
  }
}

function onMutations(records: MutationRecord[]): void {
  if (reducedMotion()) return;
  rise(records);
  const seen = new Set<string>();
  const leave = (el: Element, parent: Node, before: Node | null): void => {
    const id = identity(el);
    if (seen.has(id) || shownCopy(el)) return;
    seen.add(id);
    fadeBeside(el, parent, before);
  };
  // Hidden when this batch began: shown and hidden again inside one task, it was never on screen.
  const hiddenBefore = new Set<Element>();
  const firstSeen = new Set<Element>();
  for (const record of records) {
    if (record.type !== "attributes" || firstSeen.has(record.target as Element)) continue;
    firstSeen.add(record.target as Element);
    if (record.oldValue !== null) hiddenBefore.add(record.target as Element);
  }
  for (const record of records) {
    if (record.type === "attributes") {
      const el = record.target as Element;
      // Shown, then hidden: it was on screen.
      if (record.oldValue !== null || hiddenBefore.has(el) || !el.hasAttribute("hidden") || !el.matches(LEAVERS) || el.classList.contains("is-leaving-pop")) continue;
      if (!el.parentNode || el.parentElement?.closest("[hidden]")) continue;
      leave(el, el.parentNode, el.nextSibling);
      continue;
    }
    if (!(record.target as Node).isConnected) continue;
    for (const node of record.removedNodes) {
      if (!(node instanceof Element) || node.isConnected || node.classList.contains("is-leaving-pop") || node.hasAttribute("hidden")) continue;
      // The save dot is drawn again as its card shuts, card and all: the copy fades under the new dot.
      const card = node.matches(".save-state") ? node.querySelector(".save-details") : null;
      const dot = card && (record.target as Element).querySelector(".save-state");
      if (card && dot) leave(card, dot, null);
      if (!node.matches(LEAVERS) || (record.target as Element).closest?.("[hidden]")) continue;
      leave(node, record.target, record.nextSibling);
    }
  }
}

let bound = false;

/** Called once from `main.ts`. */
export function bindLeaveFade(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"], attributeOldValue: true });
}
