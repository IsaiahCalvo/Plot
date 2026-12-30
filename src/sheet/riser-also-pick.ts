import type { PlotSelection } from "../document/notes.ts";
import { selection } from "../shell/contracts.ts";
import { writeSheetCss } from "./write-sheet-css.ts";

/**
 * A riser page shows every floor, but the job's pick holds one plan Sheet's
 * Devices (show-on.ts). Visio adds any shape on the page to a selection with
 * Shift or Ctrl+click ("Select, move, resize, and rotate shapes"), so a group
 * whose Devices are all on another plan is kept here: it is outlined, and
 * dragged, nudged, aligned and distributed with the rest. The Device verbs
 * (Typical, Status, Delete) still act on the pick's own plan, and the
 * selection bar says so.
 *
 * The list lives only as long as the Device pick it was added to: any other
 * pick, or none, lets go of it.
 */

let keys: string[] = [];
let sig = "";
let was = "";
let sheet: CSSStyleSheet | null = null;
let watching = false;

function sigOf(now: PlotSelection | null | undefined): string {
  if (!now || now.kind !== "pick") return "";
  const ids = now.items.filter((item) => item.kind === "device").map((item) => item.id);
  return ids.length > 0 ? `${now.sheetId} ${ids.join(" ")}` : "";
}

/** The outline rules for these groups, as show-on.ts draws a picked group. */
export function alsoPickedCss(of: readonly string[]): string {
  if (of.length === 0) return "";
  const all = `:is(${of.map((key) => `[data-riser-group="${typeof CSS === "undefined" ? key : CSS.escape(key)}"]`).join(", ")})`;
  return [
    `.riser-sheet :is(line, path, ellipse, rect)${all} { stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }`,
    `.riser-sheet text${all} { fill: var(--accent); stroke: none; }`,
    `.riser-sheet rect.rs-label-box${all} { stroke-width: var(--screen-px, 1px); stroke-dasharray: calc(4 * var(--screen-px, 1px)) calc(3 * var(--screen-px, 1px)); }`,
  ].join("\n");
}

function paint(): void {
  if (typeof CSSStyleSheet === "undefined" || typeof document === "undefined") return;
  if (!sheet) {
    if (keys.length === 0) return;
    try {
      sheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch {
      return;
    }
  }
  writeSheetCss(sheet, alsoPickedCss(keys));
}

/**
 * The groups picked beside the Device pick `now`; none once the pick is
 * another one. The selection store follows a pick by a paint, so the pick
 * the list was set from stays good until the new one shows.
 */
export function alsoPickedGroups(now: PlotSelection | null | undefined): readonly string[] {
  if (keys.length === 0) return keys;
  const at = sigOf(now);
  if (at === sig) was = sig;
  else if (at !== was || at === "") {
    keys = [];
    sig = "";
    was = "";
    paint();
  }
  return keys;
}

/** Keep these groups picked beside the Device pick `next`, asked for while the pick was `from`. */
export function setAlsoPicked(groups: readonly string[], next: PlotSelection | null | undefined, from: PlotSelection | null | undefined = next): void {
  sig = sigOf(next);
  was = sigOf(from) || sig;
  keys = sig ? [...new Set(groups)] : [];
  // Esc or another pick takes the outlines off at once, with no one asking for the list.
  if (keys.length > 0 && !watching) {
    watching = true;
    selection.onChange((now) => void alsoPickedGroups(now));
  }
  paint();
}
