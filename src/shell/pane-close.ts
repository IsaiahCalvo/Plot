import { icon } from "./icons.ts";
import { keyText } from "./keymap.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * Every pane's own way out, top right, as AutoCAD's palettes and Bluebeam's
 * panels close: Isaiah opened panes from the rail and could not see how to
 * shut them (2026-10-21). The rail icon again, Alt+0 and Esc do the same.
 */
export function paneCloseHtml(): string {
  return `<button type="button" class="icon-btn pane-close" data-left-close ${tipAttrs("Close panel", keyText("pane-fold"))}>${icon("x", 16)}</button>`;
}
