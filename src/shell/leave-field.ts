/**
 * A small card with a field in it is about to go. Taking a field away while
 * its words are half typed sends a last "change" in Chrome and none elsewhere,
 * after the card has let go of what it writes to (random walk, KAL-1016: a
 * width typed and left with a click on the page was lost). So the card says
 * which it is first: `keep` takes what he typed, as leaving any field does;
 * Escape, and Enter once it has taken it, do not.
 */
export function leaveField(root: HTMLElement, keep: boolean): void {
  const field = document.activeElement;
  if (!(field instanceof HTMLInputElement) || !root.contains(field)) return;
  if (keep) field.blur();
  else root.addEventListener("change", (event) => event.stopPropagation(), true);
}
