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
const LEAVERS = ".rw-backdrop, .pp-more-pop, .popover, .canvas-menu, .schedule-dock, .toast, .toast-stack";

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
  const done = (): void => ghost.remove();
  ghost.addEventListener("animationend", (event) => {
    if (event.target === ghost) done();
  });
  // A backstop if the animation never runs (a hidden tab, a duration of zero).
  window.setTimeout(done, 400);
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
      dock.addEventListener("animationend", () => dock.classList.remove("is-rising"), { once: true });
      window.setTimeout(() => dock.classList.remove("is-rising"), 400);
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
  for (const record of records) {
    if (record.type === "attributes") {
      const el = record.target as Element;
      // Shown, then hidden: it was on screen.
      if (record.oldValue !== null || !el.hasAttribute("hidden") || !el.matches(LEAVERS) || el.classList.contains("is-leaving-pop")) continue;
      if (!el.parentNode || el.parentElement?.closest("[hidden]")) continue;
      leave(el, el.parentNode, el.nextSibling);
      continue;
    }
    if (!(record.target as Node).isConnected) continue;
    for (const node of record.removedNodes) {
      if (!(node instanceof Element) || node.isConnected || node.classList.contains("is-leaving-pop") || node.hasAttribute("hidden")) continue;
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
