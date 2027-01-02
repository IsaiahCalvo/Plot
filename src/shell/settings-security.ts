import { bindTurnstile, siteKey, turnstileBroken, turnstileResponse } from "../suite/turnstile.ts";
import { EMPTY_PASSWORD, HUMAN_CHECK_FOR_LINK, HUMAN_CHECK_TO_SAVE, passwordChangeProblem, passwordTyped, resetLinkSentWords, type PasswordDraft } from "../suite/password-change.ts";
import type { PasswordOwner } from "../suite/auth-flow.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { accountsUrl, usesAccountsPage } from "../vendor/survey-feel/kalvoeAccounts.js";
import {
  readSignInSecurity, SECURITY_UNREAD, SIGN_OUT_ELSEWHERE, signInSecurityRows, signOutEverywhereElse,
  type SignInSecurity, type SignInSecurityRow, type SignInServer,
} from "../vendor/survey-feel/settingsSecurity.js";
import { accountView, type AccountView } from "./head-menus.ts";
import { homeConfirm } from "./home-dialog.ts";
import { fillPasswords, passwordFormHtml, passwordRulesLineHtml } from "./settings-password.ts";
import { button, esc, group, noteHtml, row, type SettingsNote } from "./settings-rows.ts";

/**
 * Settings > Sign-in and security (KAL-1088): a password, passkeys, two-step sign-in, Google and Microsoft, and
 * Sign out everywhere else. The rows and words are Survey's own file, which all three apps share. Passkeys and
 * two-step sign-in change on the one Kal Voe account page; the password does too, but for the desktop app, which
 * keeps a form of its own.
 */

type Answer = { problem: string } | { message: string };

export type SecurityActions = {
  /** What the sign-in server needs to be asked; throws once the sign-in has ended. */
  signInServer?: () => Promise<SignInServer>;
  savePassword?: (input: { current: string; next: string; captchaToken?: string }) => Promise<Answer>;
  /** Emails a link that sets a new password: null when it went, else why not. */
  resetLink?: (email: string, captchaToken?: string) => Promise<string | null>;
};

const PANE = '[data-settings-pane="security"]';
let actions: SecurityActions = {};
/** Draws the pane again in place (settings-window.ts). */
let repaint: () => void = () => {};

/** What the server last said, and for whom: another account never sees it. */
let now: SignInSecurity | null = null;
let readFor: string | null = null;
let unread = false;

let note: SettingsNote | null = null;
let changing = false;
/** Kept here and in the boxes only, never in the markup; gone when the form closes. */
let draft: PasswordDraft = EMPTY_PASSWORD;
let rulesOpen = false;
let saving = false;
let signingOut = false;

const who = (view: AccountView = accountView()): string | null => (view.available && view.email ? view.userId || view.email : null);
const owner = (): PasswordOwner => {
  const view = accountView();
  return { email: view.email ?? "", firstName: view.firstName ?? "", lastName: view.lastName ?? "" };
};

function control(one: SignInSecurityRow, known: SignInSecurity | null): string {
  if (!one.button) return "";
  if (one.key === "companies") return button(one.button, 'data-settings-act="security-companies"');
  const here = usesAccountsPage();
  // The form proves it is them by the old password, so it needs one; with two-step sign-in on, the page also asks for the code.
  if (one.key === "password" && !here && known?.password && !known.twoStep && actions.savePassword) {
    return changing ? "" : button(one.button, 'data-settings-act="change-password"');
  }
  return `<a class="settings-btn" href="${esc(accountsUrl(one.page || "security"))}"${here ? "" : ' target="_blank" rel="noreferrer"'}>${esc(one.button)}</a>`;
}

/** Each row stands with its plain words before the answer, so nothing moves when it comes. */
export function securityHtml(view: AccountView = accountView()): string {
  const account = who(view);
  if (!account) return "";
  const known = readFor === account ? now : null;
  const missing = unread && !known
    ? `<p class="settings-row-hint settings-note-above" role="status">${esc(SECURITY_UNREAD)} <button type="button" class="settings-text-link" data-settings-act="security-again">Try again</button></p>`
    : "";
  const rows = signInSecurityRows(known)
    .map((one) => row(one.title, control(one, known), one.hint, { action: true, state: one.state, attrs: `data-pref-row="security-${one.key}"` })
      + (one.key === "password" && changing ? passwordFormHtml({ off: saving, ready: passwordTyped(draft), rulesOpen, draft, owner: owner() }) : ""))
    .join("");
  const out = button(SIGN_OUT_ELSEWHERE.button, `data-settings-act="sign-out-others"${signingOut ? " disabled" : ""}`, "", signingOut ? "Signing out…" : "");
  return noteHtml(note)
    + group("Signing in", missing + rows, "settings-security-heading")
    + group("Your devices", row(SIGN_OUT_ELSEWHERE.title, out, SIGN_OUT_ELSEWHERE.hint, { action: true, attrs: 'data-pref-row="security-sign-out-others"' }), "settings-devices-heading");
}

const pane = (): HTMLElement | null => (typeof document === "undefined" ? null : document.querySelector<HTMLElement>(PANE));

function paint(focus?: string): void {
  repaint();
  afterSecurityPaint();
  if (focus) pane()?.querySelector<HTMLElement>(focus)?.focus();
}

/** After any paint: what was typed goes back in its boxes, and the security check in its place. */
export function afterSecurityPaint(): void {
  const at = pane();
  if (!changing || !at) return;
  fillPasswords(at, draft);
  if (siteKey) void bindTurnstile(at.querySelector<HTMLElement>("[data-suite-captcha]"));
}

/** Ask the sign-in server how this account signs in: each time the section comes on screen, and back from the accounts page. */
export async function readSecurity(): Promise<void> {
  const account = who();
  if (!account || !actions.signInServer) return;
  const before = JSON.stringify([readFor, unread, now]);
  let read: SignInSecurity | null = null;
  try {
    read = await readSignInSecurity(await actions.signInServer());
  } catch {
    // Said in the pane, with Try again. What was read before still stands.
  }
  if (who() !== account) return;
  if (read || readFor !== account) now = read;
  unread = !read;
  readFor = account;
  // The same answer paints nothing, so a look at another window never takes the focus from a box.
  if (JSON.stringify([readFor, unread, now]) !== before) paint();
}

/** Settings opens fresh: no form, no note from before. */
export function leaveSecurity(): void {
  closeForm();
  note = null;
}

function closeForm(): void {
  changing = false;
  saving = false;
  draft = EMPTY_PASSWORD;
  rulesOpen = false;
}

function say(next: SettingsNote | null, focus?: string): void {
  note = next;
  paint(focus);
  pane()?.querySelector<HTMLElement>(".settings-note")?.scrollIntoView?.({ block: "nearest" });
}

export function startPassword(): void {
  closeForm();
  changing = true;
  say(null, "#settings-password-current");
}

export function cancelPassword(): void {
  closeForm();
  say(null, '[data-settings-act="change-password"]');
}

/** What is typed in one of the boxes; true once Change password can be pressed. */
export function typePassword(which: keyof PasswordDraft, value: string): boolean {
  draft = { ...draft, [which]: value };
  return !saving && passwordTyped(draft);
}

/** A problem stays above the form, in view, with what was typed kept. */
const refuse = (words: string, focus: string): void => say({ kind: "error", words }, focus);

export async function savePasswordForm(): Promise<void> {
  if (saving || !actions.savePassword || !passwordTyped(draft)) return;
  const problem = passwordChangeProblem(draft, owner());
  if (problem) return refuse(problem, !draft.current ? "#settings-password-current" : /match/.test(problem) ? "#settings-password-confirm" : "#settings-password-next");
  const captchaToken = turnstileResponse();
  if (siteKey && !captchaToken && !turnstileBroken()) return refuse(HUMAN_CHECK_TO_SAVE, "[data-settings-save-password]");
  saving = true;
  say(null);
  const answer = await actions.savePassword({ current: draft.current, next: draft.next, captchaToken })
    .catch((error: unknown): Answer => ({ problem: failureWords("Plot couldn’t change your password. Try again.", error) }));
  saving = false;
  if ("problem" in answer) return refuse(answer.problem, "#settings-password-current");
  closeForm();
  say({ kind: "message", words: answer.message }, '[data-settings-act="change-password"]');
}

/** "Forgot your current password? Email me a reset link" (Survey's handleSendResetLink). */
async function sendPasswordLink(): Promise<void> {
  const email = accountView().email;
  if (saving || !actions.resetLink || !email) return;
  const captchaToken = turnstileResponse();
  if (siteKey && !captchaToken && !turnstileBroken()) return refuse(HUMAN_CHECK_FOR_LINK, '[data-settings-act="reset-link"]');
  saving = true;
  say(null);
  const problem = await actions.resetLink(email, captchaToken).catch(() => "Could not send a reset link right now. Try again.");
  saving = false;
  say(problem ? { kind: "error", words: problem } : { kind: "message", words: resetLinkSentWords(email) }, '[data-settings-act="reset-link"]');
}

/** Asks first: work another device has not sent online yet is lost with its sign-in. */
export async function signOutOthers(confirm: typeof homeConfirm = homeConfirm): Promise<void> {
  if (signingOut || !actions.signInServer) return;
  if (!(await confirm({ title: `${SIGN_OUT_ELSEWHERE.title}?`, message: SIGN_OUT_ELSEWHERE.ask, confirm: SIGN_OUT_ELSEWHERE.button }))) return;
  signingOut = true;
  say(null);
  let next: SettingsNote;
  try {
    await signOutEverywhereElse(await actions.signInServer());
    next = { kind: "message", words: SIGN_OUT_ELSEWHERE.done };
  } catch (error) {
    next = { kind: "error", words: failureWords(SIGN_OUT_ELSEWHERE.failed, error) };
  }
  signingOut = false;
  say(next, '[data-settings-act="sign-out-others"]');
}

/** The "i" by New password: hover, focus or a tap opens the list of rules. The button itself stays, so it keeps the focus. */
function paintRules(open: boolean): void {
  rulesOpen = open;
  document.querySelectorAll<HTMLElement>("[data-settings-rules]").forEach((line) => {
    const next = document.createElement("div");
    next.innerHTML = passwordRulesLineHtml(draft.next, owner(), open);
    const [words, dot, card] = [...next.children];
    const at = line.querySelector<HTMLElement>("[data-settings-rules-i]");
    if (!at || !words || !dot) return;
    line.querySelector(".settings-rules-card")?.remove();
    at.previousElementSibling?.replaceWith(words);
    at.className = dot.className;
    at.setAttribute("aria-expanded", String(open));
    if (card) at.after(card);
  });
}

/** What this section's buttons do, all in place. */
export const securityActs: Readonly<Record<string, () => void>> = {
  "change-password": startPassword,
  "cancel-password": cancelPassword,
  "reset-link": () => void sendPasswordLink(),
  "security-again": () => void readSecurity(),
  "sign-out-others": () => void signOutOthers(),
};

/** Once: the form's typing and its "i". Before the window's own keys, so Escape shuts the open list first. */
export function installSecurity(next: SecurityActions, draw: () => void): void {
  actions = next;
  repaint = draw;
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement ? event.target : null;
    const which = field?.dataset.settingsPassword as keyof PasswordDraft | undefined;
    if (!field || !which) return;
    const ready = typePassword(which, field.value);
    if (which === "next") paintRules(rulesOpen);
    const save = field.form?.querySelector<HTMLButtonElement>("[data-settings-save-password]");
    if (save) save.disabled = !ready;
  });
  document.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches("[data-settings-password-form]")) return;
    event.preventDefault();
    void savePasswordForm();
  });
  const rulesButton = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-rules-i]") : null);
  let touched = false;
  document.addEventListener("pointerdown", (event) => {
    touched = event.pointerType !== "mouse";
    // A tap on the "i" shuts or opens its list; a press anywhere else shuts it.
    if (rulesOpen && !rulesButton(event)) paintRules(false);
  });
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse" && rulesButton(event) && !rulesOpen) paintRules(true);
  });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse" || !rulesOpen) return;
    const line = event.target instanceof Element ? event.target.closest("[data-settings-rules]") : null;
    if (line && !(event.relatedTarget instanceof Node && line.contains(event.relatedTarget))) paintRules(false);
  });
  document.addEventListener("focusin", (event) => {
    if (!touched && rulesButton(event) && !rulesOpen) paintRules(true);
  });
  document.addEventListener("focusout", (event) => {
    if (rulesButton(event) && rulesOpen) paintRules(false);
  });
  document.addEventListener("click", (event) => {
    if (!rulesButton(event)) return;
    if (touched || (event as MouseEvent).detail === 0) paintRules(!rulesOpen);
    touched = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !rulesOpen) return;
    // Shuts this list only, not Settings.
    event.preventDefault();
    event.stopImmediatePropagation();
    paintRules(false);
  });
}
