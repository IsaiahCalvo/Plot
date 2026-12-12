import { icon } from "./icons.ts";

/**
 * Add an abbreviation (Isaiah, 2026-10-21: "there's no add button"): the
 * button opens a blank row at the top of the list, Code then Meaning, the
 * caret in Code. The row is the panel's own two fields, so Enter in Meaning
 * (or Tab out of it) adds the pair as one step, through the same action the
 * old fields at the foot used. Esc, or leaving both blank, drops the row.
 * After the repaint the new code's row is scrolled into view and glows once.
 */

const DRAFT = "fp-abbr-draft";

function draftHtml(): string {
  const field = (edit: string, label: string, placeholder: string, max: number): string =>
    `<label class="pp-input"><input type="text" data-kind="name" spellcheck="false" autocomplete="off" maxlength="${max}" data-pp-edit="${edit}" value="" data-pp-was="" aria-label="${label}" placeholder="${placeholder}" /></label>`;
  return `<div class="pp-row fp-row fp-abbr ${DRAFT}" role="listitem">${field("front-abbr-code", "New abbreviation code", "EOL", 12)}${field("front-abbr-meaning", "What the code means. Enter adds it", "End of Line Resistor", 80)}<button type="button" class="row-toggle fp-toggle" data-abbr-draft-cancel aria-label="Don't add it" title="Don't add it">${icon("x", 14)}</button></div>`;
}

/** The code he just added, to find its row after the repaint. */
let added: string | null = null;

function openDraft(button: HTMLElement): void {
  const list = button.closest(".pp-body, .rw-body")?.querySelector<HTMLElement>("[data-abbr-list]");
  if (!list) return;
  let draft = list.querySelector<HTMLElement>(`.${DRAFT}`);
  if (!draft) {
    list.insertAdjacentHTML("afterbegin", draftHtml());
    draft = list.querySelector<HTMLElement>(`.${DRAFT}`);
  }
  draft?.scrollIntoView({ block: "nearest" });
  draft?.querySelector<HTMLInputElement>('[data-pp-edit="front-abbr-code"]')?.focus({ preventScroll: true });
}

function closeDraft(draft: Element): void {
  draft.remove();
}

function glowAdded(): void {
  if (!added) return;
  const code = added;
  const row = document.querySelector<HTMLElement>(`[data-abbr-list] [data-abbr-code="${CSS.escape(code)}"]`);
  if (!row) return;
  added = null;
  row.scrollIntoView({ block: "nearest" });
  row.classList.remove("is-new");
  void row.offsetWidth;
  row.classList.add("is-new");
  // The caret goes back to Add, so Enter adds the next one; the repaint had put it in a neighbour's meaning.
  const button = row.closest(".pp-body, .rw-body")?.querySelector<HTMLElement>("[data-front-abbr-add]");
  requestAnimationFrame(() => button?.focus({ preventScroll: true }));
}

let bound = false;

export function bindAbbreviationAdd(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const add = target?.closest<HTMLElement>("[data-front-abbr-add]");
    if (add) {
      openDraft(add);
      return;
    }
    const cancel = target?.closest(`[data-abbr-draft-cancel]`)?.closest(`.${DRAFT}`);
    if (cancel) closeDraft(cancel);
  });
  // Esc in an empty draft drops it; with words typed, the field's own Esc clears them first.
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      const draft = event.target instanceof Element ? event.target.closest(`.${DRAFT}`) : null;
      if (!draft) return;
      // Words in this field: its own Esc clears them first. A blank field drops the row, whatever the other holds.
      if (event.target instanceof HTMLInputElement && event.target.value.trim()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const window = draft.closest(".rw-body")?.querySelector<HTMLElement>("[data-front-abbr-add]");
      closeDraft(draft);
      window?.focus({ preventScroll: true });
    },
    true,
  );
  // A blank draft left behind goes when he clicks away.
  document.addEventListener("focusout", (event) => {
    const draft = event.target instanceof Element ? event.target.closest(`.${DRAFT}`) : null;
    if (!draft) return;
    window.setTimeout(() => {
      if (!draft.isConnected || draft.contains(document.activeElement)) return;
      const typed = [...draft.querySelectorAll<HTMLInputElement>("input")].some((input) => input.value.trim());
      if (!typed) closeDraft(draft);
    }, 0);
  });
  // Note the code as it is sent, so its new row can be found after the paint.
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" && event.key !== "Tab") return;
      const draft = event.target instanceof Element ? event.target.closest(`.${DRAFT}`) : null;
      const code = draft?.querySelector<HTMLInputElement>('[data-pp-edit="front-abbr-code"]')?.value.trim();
      if (!code) return;
      added = code;
      // A refused code never gets a row: forget it soon, so no later row glows for it.
      window.setTimeout(() => {
        if (added === code) added = null;
      }, 1500);
    },
    true,
  );
  new MutationObserver(() => {
    if (added) glowAdded();
  }).observe(document.body, { childList: true, subtree: true });
}
