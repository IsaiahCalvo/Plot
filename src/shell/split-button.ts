import { icon } from "./icons.ts";

/**
 * The Views button, at the end of the Sheet tab card (UI audit 6): one Sheet,
 * a split, or the whole set. It sat in the bottom strip and cut the scale
 * word to "3/64"…" at 1440; Rayon keeps view controls up by the page tabs.
 */
export function splitButtonHtml(): string {
  return `<span class="tab-views-sep" aria-hidden="true"></span><button type="button" class="icon-btn strip-split tab-views" data-split-menu aria-haspopup="menu" aria-label="Views" data-tip="Views: one Sheet, a split, or the whole set" data-tip-side="bottom">${icon("splitColumns")}</button>`;
}
