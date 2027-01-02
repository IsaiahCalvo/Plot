import {
  DELETE_ACCOUNT_CONFIRM, DELETE_ACCOUNT_FAILED, DELETE_ACCOUNT_NOT_TYPED, DELETE_ACCOUNT_PROMPT, isAccountDeletionConfirmed,
} from "../suite/account-deletion.ts";
import { accountDisplayName } from "../vendor/survey-feel/accountName.js";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { inDesktopApp } from "./desktop-words.ts";
import { accountView, type AccountView } from "./head-menus.ts";
import { homeConfirm, homeTypedConfirm } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { accountInitials, avatarFill } from "./person-face.ts";
import { clearSettingsNote, closeSettings, drawSettings, failInSettings, goToSettings, sayInSettings } from "./settings-page.ts";
import { button, esc, part, row } from "./settings-rows.ts";

/**
 * Settings > Account (KAL-1088), Survey's AccountPage: whose account this is, the name (changed in place), the email,
 * Sign out, and Delete account last, in a card of its own.
 */
type Answer = { problem: string } | { message: string };
export type AccountActions = {
  /** Saves the account's name in the shared Kal Voe account. */
  saveName?: (first: string, last: string) => Promise<Answer>;
  /** Deletes the Kal Voe account, signs out here and goes Home. Throws Survey's words when it could not. */
  deleteAccount?: () => Promise<void>;
};

/** The two dialogs Delete account asks through (Survey's prompt, then its confirm); tests hand in their own. */
export type DeleteAccountDialogs = { prompt: typeof homeTypedConfirm; confirm: typeof homeConfirm };
let dialogs: DeleteAccountDialogs = { prompt: homeTypedConfirm, confirm: homeConfirm };
export function setDeleteAccountDialogs(next: DeleteAccountDialogs): void {
  dialogs = next;
}

let actions: AccountActions = {};
/** The name's form, with what is typed so far. */
let editing = false;
let draft = { first: "", last: "" };
let busy: "" | "name" | "delete" = "";

/** The hosted Plot and the desktop app: only there does a server look after the account and its data. */
export const plotHosted = (): boolean => typeof document !== "undefined" && document.documentElement?.dataset?.plotHosted !== undefined;
export const signedIn = (view: AccountView = accountView()): boolean => Boolean(view.email && view.available);

const fullName = (view: AccountView): string => [view.firstName, view.lastName].filter(Boolean).join(" ");
const differs = (view: AccountView): boolean => draft.first.trim() !== (view.firstName ?? "") || draft.last.trim() !== (view.lastName ?? "");

function personHtml(view: AccountView): string {
  const name = fullName(view) || accountDisplayName({ email: view.email ?? "", name: view.name ?? "" }, "Your account");
  const fill = avatarFill(view.userId || view.email || name);
  return `<div class="kvset-person"><span class="kvset-person__face settings-face" style="background-color:${fill}" aria-hidden="true">${esc(accountInitials(name))}</span><div class="kvset-words"><div class="kvset-person__name">${esc(name)}</div><div class="kvset-person__mail">One Kal Voe account for Survey, Walkthru and Plot</div></div><span class="kvset-person__logo">${icon("kalVoe", 20)}</span></div>`;
}

function nameHtml(view: AccountView): string {
  if (!editing) return row({ id: "name", state: fullName(view) || "Not set", control: button("Change", 'data-settings-act="change-name"', { label: "Change your name" }) });
  const off = busy ? " disabled" : "";
  const field = (which: "first" | "last", label: string, auto: string) => `<label class="kvset-field">${label}<input class="kvset-input" id="settings-name-${which}" type="text" data-kind="name" data-settings-name="${which}" value="${esc(draft[which])}" autocomplete="${auto}"${off}></label>`;
  return `<form class="kvset-form" data-setting="name" data-settings-name-form aria-label="Your name" novalidate><div class="kvset-fields">${field("first", "First name", "given-name")}${field("last", "Last name", "family-name")}</div><div class="kvset-buttons">${button("Save", "data-settings-save-name", { kind: "accent", submit: true, off: !differs(view), doing: busy === "name" ? "Saving…" : "" })}${button("Cancel", 'data-settings-act="cancel-name"', { off: Boolean(busy) })}</div></form>`;
}

export function accountHtml(view: AccountView = accountView()): string {
  if (!view.email) {
    editing = false;
    const line = view.available ? "Sign in with your Kal Voe account to keep your work online and share it." : "This copy of Plot works on this device alone.";
    return part(row({ name: "Not signed in", line, control: view.available ? button("Sign in", 'data-settings-act="sign-in"', { kind: "accent" }) : "" }));
  }
  // Plot can't reach the account from here: it is shown, and not changed.
  if (!view.available) return part(personHtml(view) + row({ id: "email", state: view.email, line: "Plot can't reach your Kal Voe account here, so nothing in it can be changed." }));
  const download = plotHosted() ? ' <button type="button" class="kvset-link" data-settings-act="go-download">Download your data first</button>' : "";
  return part(personHtml(view) + nameHtml(view) + row({ id: "email", line: "You sign in with it, so it can’t be changed.", state: view.email }))
    + part(row({ id: "sign-out", line: inDesktopApp() ? "Of Plot, on this device." : "Of Survey, Walkthru and Plot, in this browser.", control: button("Sign out", 'data-settings-act="sign-out"', { label: inDesktopApp() ? "Sign out of Plot" : "Sign out of Survey, Walkthru and Plot" }) }))
    + (plotHosted()
      ? part(row({ id: "delete-account", lineHtml: `Removes everything in all three apps.${download}`, control: button("Delete", 'data-settings-act="delete-account"', { kind: "danger", label: "Delete account", doing: busy === "delete" ? "Deleting…" : "" }) }), { danger: true })
      : "");
}

const draw = (focus = ""): void => {
  drawSettings("account");
  if (focus && typeof document !== "undefined") document.querySelector<HTMLElement>(`.kvset-page ${focus}`)?.focus();
};

/** The form, filled with the saved name. */
export function startName(view: AccountView = accountView()): void {
  draft = { first: view.firstName ?? "", last: view.lastName ?? "" };
  editing = Boolean(view.email);
  clearSettingsNote();
  draw("#settings-name-first");
}

/** Back to the saved name, nothing kept. */
export function cancelName(): void {
  editing = false;
  clearSettingsNote();
  draw('[data-settings-act="change-name"]');
}

/** What is typed in First name or Last name; true once Save can be pressed: only a real change asks to be saved. */
export function typeName(which: "first" | "last", value: string): boolean {
  draft = { ...draft, [which]: value };
  return !busy && differs(accountView());
}

export async function saveName(): Promise<void> {
  if (busy || !actions.saveName || !differs(accountView())) return;
  busy = "name";
  clearSettingsNote();
  draw();
  const answer = await actions.saveName(draft.first, draft.last).catch((error: unknown): Answer => ({ problem: failureWords("Plot couldn’t save your name. Try again.", error) }));
  busy = "";
  // A problem stays over the form, with what was typed kept.
  if ("problem" in answer) {
    failInSettings(answer.problem);
    draw("#settings-name-first");
    return;
  }
  editing = false;
  sayInSettings(answer.message);
  draw('[data-settings-act="change-name"]');
}

/**
 * Delete account, Survey's: type DELETE in the first dialog, say so again in the second, then one call. On success the
 * caller has signed out and gone Home.
 */
export async function deleteAccountFlow(): Promise<void> {
  if (busy || !actions.deleteAccount) return;
  const typed = await dialogs.prompt({ ...DELETE_ACCOUNT_PROMPT, danger: true, canSubmit: isAccountDeletionConfirmed });
  if (typed === null) return;
  if (!isAccountDeletionConfirmed(typed)) return failInSettings(DELETE_ACCOUNT_NOT_TYPED);
  if (!(await dialogs.confirm({ ...DELETE_ACCOUNT_CONFIRM, danger: true }))) return;
  busy = "delete";
  clearSettingsNote();
  draw();
  try {
    await actions.deleteAccount();
    busy = "";
    closeSettings();
  } catch (error) {
    busy = "";
    failInSettings((error instanceof Error && error.message) || DELETE_ACCOUNT_FAILED);
    draw('[data-settings-act="delete-account"]');
  }
}

/** Settings opens fresh: no form from before. */
export function leaveAccount(): void {
  if (!busy) editing = false;
}

export const accountValue = (id: string): string => (id === "name" ? fullName(accountView()) : id === "email" ? accountView().email ?? "" : "");

export const accountActs: Readonly<Record<string, () => void>> = {
  "change-name": () => startName(),
  "cancel-name": cancelName,
  "delete-account": () => void deleteAccountFlow(),
  "go-download": () => goToSettings("privacy", "download-data"),
};

/** Once: the form's typing and its Save. */
export function installAccount(next: AccountActions): void {
  actions = next;
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement && event.target.closest("[data-settings-name-form]") ? event.target : null;
    const which = field?.dataset.settingsName as "first" | "last" | undefined;
    if (!field || !which) return;
    const ready = typeName(which, field.value);
    const save = field.form?.querySelector<HTMLButtonElement>("[data-settings-save-name]");
    if (save) save.disabled = !ready;
  });
  document.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches("[data-settings-name-form]")) return;
    event.preventDefault();
    void saveName();
  });
}
