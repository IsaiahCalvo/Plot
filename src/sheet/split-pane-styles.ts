import { showOnStyleSheet } from "../shell/show-on.ts";

/**
 * The app's style sheets, adopted into each split view pane's shadow root, so
 * a pane's paper looks exactly like the desk's. Built once from the page's
 * sheets and shared by every pane; built again when the page gains a sheet
 * (a lazily loaded grid style, a dev reload).
 */

/** What a pane needs on top of the app's sheets: no scroll, its own camera. */
const PANE_CSS = `
:host { display: block; position: absolute; inset: 0; overflow: hidden; contain: strict; }
#app, #app > .app.sp-app { position: absolute; inset: 0; width: auto; height: auto; min-height: 0; margin: 0; display: block; overflow: hidden; }
#app > .app.sp-app > .sp-desk.desk { position: absolute; inset: 0; width: auto; height: auto; margin: 0; overflow: hidden; touch-action: none; cursor: default; }
.sp-desk.is-panning { cursor: grabbing; }
.sp-world { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
.sp-desk .paper-slot { position: relative; }
.sp-desk .viewport-empty, .sp-desk .empty-actions { display: none; }
`;

let cached: { count: number; sheets: CSSStyleSheet[] } | null = null;

function pageCss(): string {
  const parts: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) parts.push(rule.cssText);
    } catch {
      // A sheet from another origin can't be read; a pane goes without it.
    }
  }
  return parts.join("\n");
}

export function paneSheetStyles(): CSSStyleSheet[] {
  const count = document.styleSheets.length;
  if (cached && cached.count === count) return cached.sheets;
  try {
    const app = new CSSStyleSheet();
    app.replaceSync(pageCss());
    const pane = new CSSStyleSheet();
    pane.replaceSync(PANE_CSS);
    cached = { count, sheets: [app, pane] };
  } catch {
    cached = { count, sheets: [] };
  }
  // Show on's outline (slice 3) is an adopted sheet the page's list never holds: the same live object, so a pane follows every pick.
  const outline = showOnStyleSheet();
  return outline ? [...cached.sheets, outline] : cached.sheets;
}
