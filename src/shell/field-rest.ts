/**
 * Undo in a panel field with nothing typed in it is the job's Undo.
 *
 * Inside a field, Ctrl+Z is the browser's text undo (§8). But a field he has
 * not typed in since it was saved has no text to undo: he pressed Enter in a
 * Typical's part, the part was saved, the keys stayed in the field, and
 * Ctrl+Z did nothing and said nothing. The same on a list he had just chosen
 * from and a box he had just ticked, which hold no text at all (broken-feel
 * audit, 2026-11-10). A field is "at rest" until he types in it, and again
 * once Enter or a change saves it.
 */
const PANELS = ".props-panel, .left-panel";
const typedIn = new WeakSet<Element>();

/** A list, a tick box or a button-like input: no text of its own to undo. */
function holdsNoText(el: Element): boolean {
  return el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && /^(checkbox|radio|range|color|file|button)$/.test(el.type));
}

/** True when Undo in this field should walk the job's timeline. */
export function fieldAtRest(target: unknown): boolean {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return false;
  if (!target.closest(PANELS)) return false;
  return holdsNoText(target) || !typedIn.has(target);
}

/**
 * After a step from a field at rest: a paint leaves the field with the keys as
 * it is (he may be typing), so it would go on showing the words the step took back.
 */
export function showSavedInFieldAtRest(): void {
  const field = document.activeElement;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || holdsNoText(field) || !fieldAtRest(field)) return;
  if (field.value !== field.defaultValue) field.value = field.defaultValue;
  if (typeof field.selectionStart === "number") field.select();
}

/** Once per page. */
export function installFieldRest(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotFieldRest) return;
  marks.__plotFieldRest = true;
  window.addEventListener("input", (event) => {
    if (event.target instanceof Element) typedIn.add(event.target);
  }, true);
  window.addEventListener("change", (event) => {
    if (event.target instanceof Element) typedIn.delete(event.target);
  }, true);
  // Enter saves a field wherever one takes it; after the handlers that save have run.
  window.addEventListener("keydown", (event) => {
    const field = event.target;
    if (event.key === "Enter" && !event.isComposing && field instanceof HTMLInputElement) window.setTimeout(() => typedIn.delete(field), 0);
  }, true);
}
