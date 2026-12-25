/**
 * Survey's rule 11 (selectModes.js CHROME_HIDDEN_DURING): while a pick is being
 * moved, resized or turned, its frame, handles and bar step out of the way, and
 * come back on release. The styles hide them by opacity (handles.css), so the
 * handle being dragged keeps its pointer.
 */
export function gestureLook(on: boolean): void {
  if (typeof document === "undefined" || !document.body) return;
  if (document.body.hasAttribute("data-selection-gesture") !== on) document.body.toggleAttribute("data-selection-gesture", on);
}
