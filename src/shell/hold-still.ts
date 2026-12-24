import { find, pathOf } from "./keep-scroll.ts";

/**
 * What was open stays open without opening again (Isaiah, 2026-10-21: "there
 * is still a jump when I change the Legend"). A paint that rebuilt the app (the
 * Menu opening, a tool armed, a Sheet of another kind) made the Legend rows
 * window, a toast or a dialog new, so its pop-in played again: the window
 * vanished for a frame and faded back while he worked in it. holdOpenMenus
 * (flyouts.ts) already did this for menus. Here every open window, backdrop,
 * dialog, popover and toast that the paint draws again is found by its key and
 * its opening animation is finished before the frame is drawn, so it shows as
 * it was. A thing opening for the first time still pops in.
 */
const OPENS = ".rw-backdrop, [data-rail-window-pop], .pp-more-pop, .dialog-backdrop, .dialog, .popover, .toast, .find-pop, .sc-menu, .calibrate-form, .device-card";

/** Attributes that name one thing the same from paint to paint. */
const NAMES = ["data-rail-window-pop", "data-rail-more-pop", "data-tab-menu", "id"] as const;

function keyOf(root: Element, el: Element): string | null {
  for (const name of NAMES) {
    const value = el.getAttribute(name);
    if (value) return `[${name}="${CSS.escape(value)}"]`;
  }
  const path = pathOf(root, el);
  return path ? `path:${path.join(">")}` : null;
}

function findKey(root: Element, key: string): Element | null {
  return key.startsWith("path:") ? find(root, key.slice(5).split(">")) : root.querySelector(key);
}

/** Read what is open under `root` before a paint; the returned call stills the new copies after it. */
export function holdStill(root: Element): () => void {
  if (typeof Element.prototype.getAnimations !== "function") return () => {};
  const open: { key: string; el: Element }[] = [];
  for (const el of root.querySelectorAll(OPENS)) {
    if ((el as HTMLElement).hidden || el.getClientRects().length === 0) continue;
    const key = keyOf(root, el);
    if (key) open.push({ key, el });
  }
  if (open.length === 0) return () => {};
  return () => {
    for (const { key, el } of open) {
      if (el.isConnected) continue;
      const now = findKey(root, key);
      if (!now) continue;
      for (const animation of now.getAnimations({ subtree: true })) {
        // A spinner turns for ever: it has no end to jump to, and asking for one threw, so "Signing in…" never sent (KAL-1001 E38).
        if (animation instanceof CSSAnimation && animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
      }
    }
  };
}
