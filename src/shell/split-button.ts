import { icon } from "./icons.ts";

/** The split button in the bottom strip, beside the zoom. */
export function splitButtonHtml(): string {
  return `<button type="button" class="icon-btn strip-split" data-split-menu aria-haspopup="menu" aria-label="Split view" title="Split view: compare Sheets and tables side by side">${icon("splitColumns")}</button>`;
}
