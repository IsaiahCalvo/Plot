import { busyLabelHtml } from "./busy-label.ts";
import { glideDialog } from "./dialog-glide.ts";
import { focusByKey, focusKeyOf } from "./home-focus.ts";
import { icon } from "./icons.ts";

/**
 * Survey's DialogCard for Home (components/DialogCard.jsx, KAL-907 round 5):
 * the scrim (--overlay, plain, no blur) and a card (panel, a 1px
 * line, 10px corners), its head 18px 18px 14px with the 16/700 title, an
 * optional 12px muted message under it and Survey's 24px × with a 13px
 * glyph; the body 0 18px 16px at 12/1.5; the foot 12px 16px on the ground
 * colour with a line above, its buttons to the right 8px apart. It fades
 * and grows from 0.98 in over the dialog time, and leaves the same way.
 * Escape, the × and a press on the scrim close it; Tab stays inside; the
 * focus goes back to what opened it.
 */
export type HomeDialog = {
  readonly card: HTMLElement;
  close: () => void;
  /** False from the moment it starts to leave. */
  isOpen: () => boolean;
  /** While its work runs nothing closes it (Survey's `busy`). */
  hold: (busy: boolean) => void;
};

export type HomeDialogInput = {
  readonly title: string;
  /** A small line over the title that says which dialog this is, when the title is a file's name (Survey's Move or copy). */
  readonly eyebrow?: string;
  readonly message?: string;
  readonly bodyHtml?: string;
  readonly footerHtml?: string;
  readonly width?: number;
  readonly role?: "dialog" | "alertdialog";
  /** A form submits on Enter. */
  readonly form?: boolean;
  readonly className?: string;
  /** Called once it has gone (after its exit). */
  readonly onClose?: () => void;
  /** A press on the scrim closes it only while this says so (Survey's prompt: not once something is typed). */
  readonly scrimCloses?: () => boolean;
};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export const homeDialogEsc = esc;

let serial = 0;

/** The open dialogs, last opened last: only the top one answers Escape and Tab (Document access under its Invite). */
const stack: HTMLElement[] = [];

/** The markup, for tests and for openHomeDialog. */
export function homeDialogHtml(input: HomeDialogInput, id = "home-dialog"): string {
  const tag = input.form ? "form" : "div";
  const message = input.message ? `<p class="home-dialog-message" id="${id}-message">${esc(input.message)}</p>` : "";
  return `<div class="home-dialog-scrim" data-home-dialog-scrim>
    <${tag} class="home-dialog${input.className ? ` ${input.className}` : ""}" role="${input.role ?? "dialog"}" aria-modal="true" aria-labelledby="${id}-title"${input.message ? ` aria-describedby="${id}-message"` : ""} style="width:${input.width ?? 380}px" data-home-dialog>
      <div class="home-dialog-head"><div class="home-dialog-heading">${input.eyebrow ? `<div class="home-dialog-eyebrow">${esc(input.eyebrow)}</div>` : ""}<h2 class="home-dialog-title" id="${id}-title">${esc(input.title)}</h2>${message}</div><button type="button" class="home-dialog-x" data-home-dialog-close aria-label="Close" data-tip="Close">${icon("sClose", 13)}</button></div>
      ${input.bodyHtml ? `<div class="home-dialog-body">${input.bodyHtml}</div>` : ""}
      ${input.footerHtml ? `<div class="home-dialog-foot">${input.footerHtml}</div>` : ""}
    </${tag}>
  </div>`;
}

/** The color popover (color-popover.ts), open over a dialog. */
const overDialog = (): boolean => document.querySelector(".fs-color-pop") !== null;

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

/** Open a dialog over the page; it returns the card (to bind its parts) and its close. */
export function openHomeDialog(input: HomeDialogInput): HomeDialog {
  const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const backKey = focusKeyOf(back);
  const id = `home-dialog-${++serial}`;
  const holder = document.createElement("div");
  holder.innerHTML = homeDialogHtml(input, id);
  const scrim = holder.firstElementChild as HTMLElement;
  const card = scrim.querySelector<HTMLElement>("[data-home-dialog]")!;
  document.body.append(scrim);
  const unglide = glideDialog(scrim, card);
  const app = document.querySelector<HTMLElement>("#app");
  const wasInert = app?.inert ?? false;
  if (app) app.inert = true;
  let closed = false;
  let busy = false;
  stack.push(scrim);
  const onKey = (event: KeyboardEvent) => {
    if (stack.at(-1) !== scrim || event.defaultPrevented) return;
    // The color popover over it takes its own keys: Escape shuts the popover, not the dialog under it too.
    if (overDialog()) return;
    if (event.key === "Escape") {
      // A box with words in it clears first; the next Escape shuts the dialog.
      if (event.target instanceof Element && event.target.closest("[data-cancel-edit-on-escape]")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!busy) close();
    } else if (event.key === "Tab") {
      const items = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((each) => each.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  function close(): void {
    if (closed) return;
    closed = true;
    unglide();
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onAnyDown, true);
    stack.splice(stack.indexOf(scrim), 1);
    if (app) app.inert = wasInert;
    // Leaving, it is no longer a dialog for anything that asks (a New Document waits for open dialogs to go).
    card.removeAttribute("aria-modal");
    card.setAttribute("role", "presentation");
    scrim.classList.add("is-leaving");
    scrim.inert = true;
    const done = () => {
      scrim.remove();
      input.onClose?.();
    };
    let gone = false;
    const once = () => {
      if (gone) return;
      gone = true;
      done();
    };
    card.addEventListener("animationend", once, { once: true });
    window.setTimeout(once, 300);
    if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true });
    else {
      // The page was painted under the dialog: the control that took the opener's place.
      if (card.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      // A file that moved has a new path, so its row is found as the picked one; else the page's title takes it.
      if (!focusByKey(backKey) && backKey) {
        const next = document.querySelector<HTMLElement>(".home-row.is-picked > [data-home-menu], .home-tile.is-picked > [data-home-menu]") ?? document.querySelector<HTMLElement>(".home-shell .landing-title");
        next?.focus({ preventScroll: true });
      }
    }
  }
  document.addEventListener("keydown", onKey, true);
  let popoverWasOpen = false;
  const onAnyDown = (): void => { popoverWasOpen = overDialog(); };
  window.addEventListener("pointerdown", onAnyDown, true);
  // A press that starts and ends on the scrim closes it (Survey's onClick), not one that ends there from a drag.
  let downOnScrim = false;
  // On the way in, before the press shuts an open color popover: that press does no more than that.
  scrim.addEventListener("pointerdown", (event) => { downOnScrim = event.target === scrim && !popoverWasOpen; });
  scrim.addEventListener("click", (event) => {
    if (event.target === scrim && downOnScrim && !busy && (input.scrimCloses?.() ?? true)) close();
  });
  card.querySelector("[data-home-dialog-close]")?.addEventListener("click", close);
  requestAnimationFrame(() => {
    // Survey's useFocusTrap: the field, else the first control. A question with no field starts on its ×, so an
    // Enter held over from the menu never says yes to a delete.
    const first = card.querySelector<HTMLElement>("[autofocus], [data-autofocus]") ?? card.querySelector<HTMLElement>("input:not(:disabled):not([type=file]), textarea, select:not(:disabled)") ?? card.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus({ preventScroll: true });
  });
  return {
    card,
    close,
    isOpen: () => !closed,
    hold: (on) => {
      busy = on;
      const x = card.querySelector<HTMLButtonElement>("[data-home-dialog-close]");
      if (x) x.disabled = on;
    },
  };
}

/**
 * Survey's in-app confirm (a DialogCard with Cancel and a red action): the
 * question, a sentence on what happens, then Cancel and the action. Resolves
 * true for the action, false for anything else.
 */
export function homeConfirm(input: { title: string; message: string; confirm: string; danger?: boolean; strong?: string; busy?: string; run?: () => Promise<void> }): Promise<boolean> {
  return new Promise((resolve) => {
    let answer = false;
    const dialog = openHomeDialog({
      title: input.title,
      message: input.message,
      role: input.danger ? "alertdialog" : "dialog",
      bodyHtml: input.strong ? `<strong class="home-dialog-strong">${esc(input.strong)}</strong>` : undefined,
      footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="button" class="home-dialog-btn ${input.danger ? "is-danger" : "is-primary"}" data-home-dialog-ok>${esc(input.confirm)}</button>`,
      onClose: () => resolve(answer),
    });
    const cancel = dialog.card.querySelector<HTMLButtonElement>("[data-home-dialog-cancel]")!;
    const ok = dialog.card.querySelector<HTMLButtonElement>("[data-home-dialog-ok]")!;
    cancel.addEventListener("click", () => dialog.close());
    ok.addEventListener("click", () => {
      if (ok.disabled) return;
      answer = true;
      if (!input.run) {
        dialog.close();
        return;
      }
      // Survey's: the question stays up while the work runs, its action says so, and it can't be shut or pressed twice.
      dialog.hold(true);
      cancel.disabled = true;
      ok.disabled = true;
      if (input.busy) ok.innerHTML = busyLabelHtml(ok.innerHTML, esc(input.busy), true);
      void input.run().finally(() => {
        dialog.hold(false);
        dialog.close();
      });
    });
  });
}

/**
 * Survey's prompt (Rename, Create project): one field, Cancel and the action;
 * resolves the trimmed words, or null. The action stays off while the field is
 * empty or still holds the name it opened with, so a press always does something.
 */
export function homePrompt(input: { title: string; label: string; value: string; confirm: string; maxLength?: number; placeholder?: string }): Promise<string | null> {
  return new Promise((resolve) => {
    let answer: string | null = null;
    const dialog = openHomeDialog({
      title: input.title,
      form: true,
      bodyHtml: `<label class="home-dialog-label" for="home-prompt-field">${esc(input.label)}</label><input id="home-prompt-field" class="home-dialog-field" data-kind="name" name="value" value="${esc(input.value)}"${input.placeholder ? ` placeholder="${esc(input.placeholder)}"` : ""} maxlength="${input.maxLength ?? 120}" autocomplete="off" spellcheck="false" autofocus />`,
      footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" disabled>${esc(input.confirm)}</button>`,
      onClose: () => resolve(answer),
    });
    const field = dialog.card.querySelector<HTMLInputElement>("input")!;
    const ok = dialog.card.querySelector<HTMLButtonElement>("button[type=submit]")!;
    const typed = () => field.value.replace(/\s+/g, " ").trim();
    const ready = () => typed() !== "" && typed() !== input.value.trim();
    field.addEventListener("input", () => {
      ok.disabled = !ready();
    });
    requestAnimationFrame(() => field.select());
    dialog.card.querySelector("[data-home-dialog-cancel]")?.addEventListener("click", () => dialog.close());
    dialog.card.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!ready()) return;
      answer = typed();
      dialog.close();
    });
  });
}

/**
 * Survey's typed-word prompt (dialogPrompts PromptModal with `canSubmit`, as
 * Delete account uses it): the title, what happens, one field under its label,
 * then Cancel and the red action, which stays off until the field holds the
 * right word, so it can never close on a wrong answer. Enter submits. A press
 * on the scrim cancels only while nothing has been typed. Resolves what was
 * typed, or null for Cancel, the x, Escape or the scrim.
 */
export function homeTypedConfirm(input: { title: string; message: string; label: string; confirm: string; danger?: boolean; canSubmit: (value: string) => boolean }): Promise<string | null> {
  return new Promise((resolve) => {
    let answer: string | null = null;
    let field: HTMLInputElement | null = null;
    const kind = input.danger ? "is-danger" : "is-primary";
    const dialog = openHomeDialog({
      title: input.title,
      message: input.message,
      width: 400,
      form: true,
      role: input.danger ? "alertdialog" : "dialog",
      bodyHtml: `<label class="home-dialog-label" for="home-typed-field">${esc(input.label)}</label><input id="home-typed-field" class="home-dialog-field" data-kind="name" name="value" type="text" value="" aria-label="${esc(input.label)}" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus data-home-typed-field />`,
      footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn ${kind}" data-home-dialog-ok disabled>${esc(input.confirm)}</button>`,
      onClose: () => resolve(answer),
      scrimCloses: () => !field?.value,
    });
    field = dialog.card.querySelector<HTMLInputElement>("[data-home-typed-field]");
    const ok = dialog.card.querySelector<HTMLButtonElement>("[data-home-dialog-ok]");
    field?.addEventListener("input", () => {
      if (ok) ok.disabled = !input.canSubmit(field?.value ?? "");
    });
    dialog.card.querySelector("[data-home-dialog-cancel]")?.addEventListener("click", () => dialog.close());
    dialog.card.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = field?.value ?? "";
      if (!input.canSubmit(value)) return;
      answer = value;
      dialog.close();
    });
  });
}
