/**
 * Shuts the window, card or menu that lies on top, for the browser's Back (job-back.ts). Each one already shuts itself
 * on Escape, so this presses Escape where the keys would go.
 */

const OVER = '[aria-modal="true"], dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]';

const shown = (): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>(OVER)).filter((el) => !el.closest("[hidden]") && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");

const isModal = (el: HTMLElement) => el.matches('[aria-modal="true"], dialog[open]');

/** Asked of the top window first. One with a step of its own to go back (a folder, a search) takes it and prevents the rest. */
export const BACK_INSIDE = "plot-back-inside";

/** The longest a window takes to fade out, and a little more. */
const GONE_MS = 300;

export async function shutTop(): Promise<"none" | "shut" | "stays"> {
  const before = shown();
  if (before.length === 0) return "none";
  // A window over the rest takes the key; without one, the last card or menu put on the page.
  const top = before.filter(isModal).at(-1) ?? before.at(-1)!;
  if (!top.dispatchEvent(new Event(BACK_INSIDE, { cancelable: true }))) return "stays";
  const active = document.activeElement;
  const at = active && active !== document.body && top.contains(active) ? active : top;
  at.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
  for (const until = performance.now() + GONE_MS; performance.now() < until; ) {
    if (shown().length < before.length) return "shut";
    await new Promise((done) => setTimeout(done, 30));
  }
  // A window that won't shut (it is busy) keeps the job. A card that is part of the desk doesn't.
  return isModal(top) ? "stays" : "none";
}
