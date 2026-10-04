import { icon } from "./icons.ts";

/** The split button in the bottom strip, beside the zoom. */
export function splitButtonHtml(): string {
  return `<button type="button" class="icon-btn strip-split" data-split-menu aria-haspopup="menu" aria-label="Views" title="Views: one Sheet, a split to compare side by side, or the whole set">${icon("splitColumns")}</button>`;
}
