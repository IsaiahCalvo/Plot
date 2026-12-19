/**
 * A drop-down list, a tick box or a radio button holds no text, so Delete,
 * Backspace, Undo and Redo pressed on one are meant for the picked thing on the
 * paper. The app's key handlers leave every form field alone, so these keys
 * died there: double-click a Dimension (focus lands on its Text size list),
 * press Delete, and nothing happened. The key is handed to the desk instead.
 */

function holdsNoText(target: EventTarget | null): target is HTMLElement {
  if (target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio");
}

function meantForThePaper(event: KeyboardEvent): boolean {
  const mod = event.ctrlKey || event.metaKey;
  if (event.altKey) return false;
  if (!mod && !event.shiftKey && (event.key === "Delete" || event.key === "Backspace")) return true;
  const key = event.key.toLowerCase();
  return mod && (key === "z" || key === "y");
}

let installed = false;

export function installChoiceKeys(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted || !holdsNoText(event.target) || !meantForThePaper(event)) return;
      // Inside a dialog or a menu the field's own surroundings own the key.
      if (event.target.closest(".dialog, [aria-modal='true'], .popover, .canvas-menu")) return;
      // Undo and Redo on a list in a side panel walk the job from where they are (field-rest.ts in main's
      // handler), and the list keeps the keys: handed to the desk, the next arrow nudged the plan
      // (round four, fault 89).
      if ((event.ctrlKey || event.metaKey) && event.target.closest(".props-panel, .left-panel")) return;
      const desk = document.querySelector<HTMLElement>("[data-desk]");
      if (!desk) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      desk.focus({ preventScroll: true });
      desk.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, code: event.code, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, bubbles: true, cancelable: true }));
    },
    true,
  );
}
