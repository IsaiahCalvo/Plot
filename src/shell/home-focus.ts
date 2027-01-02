/**
 * Home paints its page again on most changes, which makes every control new
 * and drops the focus to the page. Survey's list keeps it: rename a file and
 * the focus is back on its ⋮. This names the focused control by its own data
 * hooks (and the row it is in), so the paint, or a dialog that closes after
 * one, can hand the focus to the control that took its place (KAL-988).
 */

const SKIP = /^data-(tip|kind|focus|motion)/;
const ROWS = ["data-home-doc", "data-home-archived", "data-home-project-row", "data-library-row"];

/** A selector that finds this control again after a paint, or null when it has nothing to be known by. */
export function focusKeyOf(el: Element | null): string | null {
  if (!(el instanceof HTMLElement) || !el.closest(".home-shell")) return null;
  // A menu shuts with the paint: its button is the one to come back to.
  const menu = el.closest(".home-menu");
  const control = menu ? menu.parentElement?.querySelector<HTMLElement>("[data-home-menu]") ?? el : el;
  const hooks = [...control.attributes].filter((attr) => attr.name.startsWith("data-") && !SKIP.test(attr.name)).map((attr) => `[${attr.name}="${CSS.escape(attr.value)}"]`);
  const own = hooks.length ? hooks.join("") : control.id ? `#${CSS.escape(control.id)}` : "";
  if (!own) return null;
  for (const name of ROWS) {
    const row = control.closest(`[${name}]`);
    if (row && row !== control) return `[${name}="${CSS.escape(row.getAttribute(name) ?? "")}"] ${own}`;
  }
  return own;
}

/** Focus the control a key names, if nothing else has taken the focus since. */
export function focusByKey(key: string | null): boolean {
  if (!key) return false;
  const now = document.activeElement;
  if (now && now !== document.body && now.isConnected) return false;
  const el = document.querySelector<HTMLElement>(key);
  if (!el) return false;
  el.focus({ preventScroll: true });
  return document.activeElement === el;
}

/**
 * A field he is typing in, in a window the paint makes again (New Document): found again by its id, with the caret
 * where it was. The paint gave the keys to the plan, and the window's focus trap took them back a moment later with
 * every word picked, so what he typed in that moment was lost, and Enter with it.
 */
export function typingSpot(): () => void {
  const el = document.activeElement;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.id || !el.closest('[aria-modal="true"]')) return () => {};
  const { id, selectionStart, selectionEnd, selectionDirection } = el;
  return () => {
    // The same field is still there, or another part of the window took the keys. A whole paint hands them to the
    // plan behind (focusDeskForKeys), where his next letters ran as commands: never with a window over it.
    if (document.activeElement?.closest('[aria-modal="true"]')) return;
    const again = document.getElementById(id);
    if (!(again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement) || again.disabled || !again.closest('[aria-modal="true"]')) return;
    again.focus({ preventScroll: true });
    if (selectionStart !== null) again.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
  };
}
