import type { DeskFocus } from "../sheet/title-block.ts";

/**
 * Sheet mode, Viewport mode and Title block mode differ in four places of the paint: the desk's
 * data-focus, the Viewport hit box's is-live, the Viewport border's class, and
 * the blue "Editing Viewport" bar in the dock. A switch between the two that
 * changes nothing else is done in place (BUGHUNT-1, finding 11): 330 ms of
 * repaint, bind and camera start became a few class flips.
 *
 * `skeletonInMode` rewrites the last paint's skeleton into the other mode.
 * When the result is not exactly the new skeleton, something else changed
 * too, and the caller paints in full as before.
 */

export type PlainMode = Extract<DeskFocus, "sheet" | "viewport" | "titleBlock">;

export function isPlainMode(focus: DeskFocus): focus is PlainMode {
  return focus === "sheet" || focus === "viewport" || focus === "titleBlock";
}

/**
 * Title block mode paints the strip as Sheet mode does, plus `is-editing` and the
 * hidden commit inputs, which the switch adds in place (desk.ts `modeSwitch`).
 * Both skeletons are compared without them.
 */
export function withoutTitleEdit(skeleton: string): string {
  return skeleton
    .replace(/<div class="title-edit">[^]*?<\/div>/, "")
    .replace(`<div class="title-strip is-editing" data-title-block`, `<div class="title-strip " data-title-block`);
}

function swapOnce(text: string, from: string, to: string): string | null {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + from.length) >= 0) return null;
  return text.slice(0, at) + to + text.slice(at + from.length);
}

/** The skeleton `from` mode painted, as `to` mode would paint it; null when a mark is missing. */
export function skeletonInMode(skeleton: string, from: PlainMode, to: PlainMode, bars: { readonly from: string; readonly to: string }): string | null {
  if (from === to) return withoutTitleEdit(skeleton);
  let out: string | null = swapOnce(withoutTitleEdit(skeleton), ` data-focus="${from}" data-tool=`, ` data-focus="${to}" data-tool=`);
  const live = (mode: PlainMode): string => (mode === "viewport" ? "is-live" : "");
  out = out && swapOnce(out, `class="viewport-hit ${live(from)} `, `class="viewport-hit ${live(to)} `);
  if (!out) return null;
  // A frame picked in Sheet mode is let go on the way in (frame-pick.ts).
  const edges = out.match(/class="viewport-edge(?: is-live| is-picked)?"/g);
  if (!edges || edges.length !== 1) return null;
  out = out.replace(edges[0]!, `class="viewport-edge${to === "viewport" ? " is-live" : ""}"`);
  // tool-bar.ts: the dock slot's mode; title-bar.ts: the mode strip under the tab card.
  const dock = out.match(/<div class="dock-slot" data-dock-slot [^>]*>/g);
  if (!dock || dock.length !== 1) return null;
  // Read inside the dock slot's tag, so an attribute added after it keeps the match.
  const dockTo = swapOnce(dock[0]!, ` data-edit-mode="${from}"`, ` data-edit-mode="${to}"`);
  out = dockTo && out.replace(dock[0]!, () => dockTo);
  return out && swapOnce(out, stripSlot(bars.from), stripSlot(bars.to));
}

/** Where the mode strip sits in the paint (edit-mode.ts `modeStripSlotHtml`). */
export function stripSlot(stripHtml: string): string {
  return `<!--mode-strip-->${stripHtml}<!--/mode-strip-->`;
}

/** The chrome's half of the switch: the dock's mode and the strip under the tab card. */
export function setDockMode(root: ParentNode, to: PlainMode, barHtml: string): boolean {
  const dock = root.querySelector<HTMLElement>("[data-dock-slot]");
  const rail = root.querySelector<HTMLElement>("[data-sheet-tab-card] > [data-sheet-tab-rail]");
  if (!dock || !rail) return false;
  dock.dataset.editMode = to;
  for (const strip of rail.parentElement!.querySelectorAll(":scope > [data-edit-crumbs]")) strip.remove();
  if (barHtml) rail.insertAdjacentHTML("afterend", barHtml);
  return true;
}
