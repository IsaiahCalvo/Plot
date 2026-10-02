import type { DeskFocus } from "../sheet/title-block.ts";

/**
 * Sheet mode and Viewport mode differ in four places of the paint: the desk's
 * data-focus, the Viewport hit box's is-live, the Viewport border's class, and
 * the blue "Editing Viewport" bar in the dock. A switch between the two that
 * changes nothing else is done in place (BUGHUNT-1, finding 11): 330 ms of
 * repaint, bind and camera start became a few class flips.
 *
 * `skeletonInMode` rewrites the last paint's skeleton into the other mode.
 * When the result is not exactly the new skeleton, something else changed
 * too, and the caller paints in full as before.
 */

export type PlainMode = Extract<DeskFocus, "sheet" | "viewport">;

export function isPlainMode(focus: DeskFocus): focus is PlainMode {
  return focus === "sheet" || focus === "viewport";
}

function swapOnce(text: string, from: string, to: string): string | null {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + from.length) >= 0) return null;
  return text.slice(0, at) + to + text.slice(at + from.length);
}

/** The skeleton `from` mode painted, as `to` mode would paint it; null when a mark is missing. */
export function skeletonInMode(skeleton: string, from: PlainMode, to: PlainMode, bars: { readonly from: string; readonly to: string }): string | null {
  if (from === to) return skeleton;
  let out: string | null = swapOnce(skeleton, ` data-focus="${from}" data-tool=`, ` data-focus="${to}" data-tool=`);
  const live = (mode: PlainMode): string => (mode === "viewport" ? "is-live" : "");
  out = out && swapOnce(out, `class="viewport-hit ${live(from)} `, `class="viewport-hit ${live(to)} `);
  if (!out) return null;
  // A frame picked in Sheet mode is let go on the way in (frame-pick.ts).
  const edges = out.match(/class="viewport-edge(?: is-live| is-picked)?"/g);
  if (!edges || edges.length !== 1) return null;
  out = out.replace(edges[0]!, `class="viewport-edge${to === "viewport" ? " is-live" : ""}"`);
  // tool-bar.ts: the dock slot's mode, then the bar, on the next line.
  return swapOnce(out, `data-edit-mode="${from}">\n      ${bars.from}`, `data-edit-mode="${to}">\n      ${bars.to}`);
}

/** The dock's half of the switch: its mode and the blue bar above it. */
export function setDockMode(root: ParentNode, to: PlainMode, barHtml: string): boolean {
  const dock = root.querySelector<HTMLElement>("[data-dock-slot]");
  if (!dock) return false;
  dock.dataset.editMode = to;
  for (const bar of dock.querySelectorAll(":scope > .edit-crumbs")) bar.remove();
  if (barHtml) dock.insertAdjacentHTML("afterbegin", barHtml);
  return true;
}
