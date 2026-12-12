/**
 * Every dialog closes the same way: an X at the right of its title, as every
 * Survey dialog card has one (KAL-798, tester A#17). Issue and Duplicate Page
 * had an X; New Project, Delete Page and Open had none, so the way out moved
 * from one dialog to the next.
 *
 * Plot's dialogs are built all over the app, so none opts in: the modal
 * observer (`modal-trap.ts`) hands each dialog here as it lands. A dialog that
 * draws its own X keeps it. The added X presses the dialog's own Cancel (or
 * Close, Done, OK), so each dialog still owns what closing means.
 */

const DISMISS_WORDS = ["cancel", "close", "not now", "done", "ok"];

const X_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

/** The button that already closes this dialog without doing anything, if it has one. */
export function dismissButtonOf(modal: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(modal.querySelectorAll<HTMLButtonElement>(".dialog-actions button"));
  const word = (button: HTMLButtonElement): string => (button.textContent ?? "").trim().toLowerCase();
  for (const wanted of DISMISS_WORDS) {
    const found = buttons.find((button) => word(button) === wanted && button.type !== "submit");
    if (found) return found;
  }
  return null;
}

function titleOf(modal: HTMLElement): HTMLElement | null {
  const id = modal.getAttribute("aria-labelledby");
  const named = id ? modal.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null;
  return named ?? modal.querySelector<HTMLElement>("h2");
}

/** Puts the X on a dialog that has a title and a way out but no X. Safe to call again. */
export function ensureDialogX(modal: HTMLElement): void {
  if (!modal.classList.contains("dialog") || modal.querySelector(".dialog-x")) return;
  const dismiss = dismissButtonOf(modal);
  const title = titleOf(modal);
  if (!dismiss || !title || title.closest(".dialog") !== modal) return;
  let head = title.parentElement?.classList.contains("dialog-head") ? title.parentElement : null;
  if (!head) {
    head = document.createElement("div");
    head.className = "dialog-head";
    title.before(head);
    head.append(title);
  }
  const x = document.createElement("button");
  x.type = "button";
  x.className = "p-btn is-icon dialog-x";
  x.setAttribute("aria-label", "Close");
  x.dataset.dialogXAdded = "";
  x.innerHTML = X_SVG;
  x.addEventListener("click", (event) => {
    event.preventDefault();
    const now = dismissButtonOf(modal);
    if (now && !now.disabled) now.click();
  });
  head.append(x);
}
