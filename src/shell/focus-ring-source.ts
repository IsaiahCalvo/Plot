/**
 * Draw the keyboard focus ring only while the keyboard is moving focus,
 * as Survey does (src/utils/focusRingSource.js).
 *
 * Chrome lights :focus-visible on a clicked button as soon as any key is
 * pressed while it holds focus (a tool shortcut, Delete, Ctrl+Z), so a mouse
 * user who uses shortcuts got rings at random. A press (mouse, pen or finger)
 * turns rings off; Tab, or an arrow / Home / End / Page key that moves focus,
 * turns them back on. Other keys leave the choice alone. Typing fields keep
 * their own focus look either way (chrome.css).
 *
 * Published as <html data-focus-ring="pointer|keyboard">; no attribute until
 * the first input, so the browser's own rule applies at start.
 */

const ROOT_ATTRIBUTE = "data-focus-ring";
const NAVIGATION_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);

export type FocusSource = "keyboard" | "maybe-keyboard" | null;

/** Which source a key press says, or null when it says nothing. */
export function focusSourceFromKey(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey"> | null | undefined): FocusSource {
  if (!event || event.metaKey || event.ctrlKey || event.altKey) return null;
  if (event.key === "Tab") return "keyboard";
  return NAVIGATION_KEYS.has(event.key) ? "maybe-keyboard" : null;
}

let installed = false;

export function installFocusRingSource(win: Window | undefined = typeof window === "undefined" ? undefined : window): void {
  if (installed || !win || typeof win.addEventListener !== "function") return;
  installed = true;
  const doc = win.document;
  const setSource = (source: "pointer" | "keyboard"): void => {
    const root = doc?.documentElement;
    if (root && root.getAttribute(ROOT_ATTRIBUTE) !== source) root.setAttribute(ROOT_ATTRIBUTE, source);
  };
  let pendingKeyFocus: Element | null = null;
  const options = { capture: true, passive: true } as const;
  win.addEventListener("pointerdown", () => {
    pendingKeyFocus = null;
    setSource("pointer");
  }, options);
  win.addEventListener("keydown", (event) => {
    const source = focusSourceFromKey(event);
    if (source === "keyboard") {
      setSource("keyboard");
      return;
    }
    if (source !== "maybe-keyboard") return;
    // An arrow key counts only when it moves focus (a menu, a list); on the
    // desk it nudges or pans and must not light the toolbar.
    const before = doc.activeElement;
    pendingKeyFocus = before;
    win.setTimeout(() => {
      if (pendingKeyFocus === before && doc.activeElement !== before) setSource("keyboard");
      pendingKeyFocus = null;
    }, 0);
  }, options);
}

installFocusRingSource();
