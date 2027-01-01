/**
 * Plot's sign-in dialog, Survey's AuthModal part for part (KAL-988, KAL-1001 E35, E36): one card that turns
 * into Welcome back, Create account, Check your email, Company sign-in, Reset password or Enter your code in place. The words,
 * the fields and their order are Survey's. suite-main.ts binds it and calls the account server.
 */
import { icon } from "../shell/icons.ts";
import { passwordRules, resendWaitSeconds, type PasswordOwner } from "./auth-flow.ts";
import { siteKey } from "./turnstile.ts";

export type AuthMode = "login" | "signup" | "confirm" | "sso" | "reset" | "code";

/** What is typed, kept here because every paint draws the card afresh. */
export type AuthFields = { first: string; last: string; password: string; confirm: string; domain: string; code: string; agreed: boolean };

export const EMPTY_AUTH_FIELDS: AuthFields = { first: "", last: "", password: "", confirm: "", domain: "", code: "", agreed: false };

export type AuthDialog = {
  kind: "sign-in";
  email: string;
  error: string;
  busy: boolean;
  provider?: "google" | "azure" | "passkey";
  /** Which form the card shows; Welcome back when absent. */
  mode?: AuthMode;
  /** A calm note over the form ("check your email for a reset link"). */
  message?: string;
  fields?: AuthFields;
  /** When the last email went out, for the wait on Resend. */
  sentAt?: number;
  /** Enter your code: the recovery code, for a lost phone, in place of the app's. */
  lost?: boolean;
};

const TERMS = '<a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms of Service</a> and <a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.';

const HEAD: Record<AuthMode, readonly [title: string, sub: string]> = {
  login: ["Welcome back", "Sign in to your Kal Voe account"],
  signup: ["Create account", "One free Kal Voe account for Survey, Walkthru and Plot"],
  confirm: ["Check your email", "Verify your account to finish signing up"],
  sso: ["Company sign-in", "Sign in with your company credentials"],
  reset: ["Reset password", "We'll send you a password reset link"],
  code: ["Enter your code", "Two-step sign-in is on for"],
};

const SUBMIT: Record<Exclude<AuthMode, "confirm">, readonly [rest: string, busy: string]> = {
  login: ["Sign in", "Signing in…"],
  signup: ["Create account", "Creating account…"],
  sso: ["Continue with SSO", "Continuing…"],
  reset: ["Send reset link", "Sending link…"],
  code: ["Continue", "Checking…"],
};

const GOOGLE = icon("google");
const MICROSOFT = icon("microsoft");

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The open list of password rules under Create account's Password (Survey's inline PasswordRequirements). */
export function passwordRulesHtml(password: string, owner: PasswordOwner): string {
  const rules = passwordRules(password, owner);
  const wrong = password.length > 0 && rules.some((rule) => !rule.met);
  return rules
    .map((rule) => `<li class="${rule.met ? "is-met" : wrong ? "is-unmet" : ""}"><span class="suite-auth-rule-mark" aria-hidden="true">${rule.met ? icon("check", 12) : "○"}</span><span>${esc(rule.short)}<span class="sr-only">${rule.met ? " (done)" : ""}</span></span></li>`)
    .join("");
}

/** Whether the main button waits after an email went out, and what it says. */
export function resendWords(mode: "confirm" | "reset", sentAt: number, busy: boolean, now = Date.now()): { label: string; off: boolean } {
  const wait = resendWaitSeconds(sentAt, now);
  if (busy) return { label: mode === "confirm" ? "Please wait…" : SUBMIT.reset[1], off: true };
  if (wait > 0) return { label: `Resend available in ${wait}s`, off: true };
  return { label: mode === "confirm" ? "Resend confirmation email" : SUBMIT.reset[0], off: false };
}

/** `passkeys`: this window has a way to one, and the server takes them (passkey.ts). */
export function authDialogHtml(dialog: AuthDialog, passkeys = false): string {
  const mode = dialog.mode ?? "login";
  const fields = dialog.fields ?? EMPTY_AUTH_FIELDS;
  const off = dialog.busy ? "disabled" : "";
  const working = dialog.busy && !dialog.provider;
  const [title, sub] = HEAD[mode];
  const link = (to: AuthMode, words: string, kind = "suite-auth-link") => `<button type="button" class="${kind}" data-suite-auth="${to}" ${off}>${words}</button>`;
  const field = (id: string, label: string, attrs: string, value: string, after = "") => `
          <div class="suite-auth-field">
            <label for="${id}">${label}</label>
            <input id="${id}" data-kind="text" ${attrs} value="${esc(value)}" ${off} />${after}
          </div>`;
  // A wrong email and password is said on the password; the other forms say it on the field itself (suite-main.ts).
  const wrong = dialog.error ? 'aria-invalid="true" aria-describedby="suite-sign-in-error"' : "";

  const email = field("suite-email", "Email", 'type="email" data-kind="text" data-suite-field="email" name="username" autocomplete="username" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="you@example.com"', dialog.email);
  // The password is never put back into the page's markup: suite-main.ts sets it on the field.
  const forgot = `
            ${link("reset", "Forgot password?", "suite-auth-forgot")}`;
  const rules = `
            <ul class="suite-auth-rules" aria-live="polite" aria-label="Password requirements" data-suite-password-rules>${passwordRulesHtml(fields.password, { email: dialog.email, firstName: fields.first, lastName: fields.last })}</ul>`;
  const body: Record<Exclude<AuthMode, "confirm">, string> = {
    login: email + field("suite-password", "Password", `type="password" data-suite-field="password" name="password" autocomplete="current-password" ${wrong}`, "", forgot),
    signup: `${email}
          <div class="suite-auth-names">${field("suite-first-name", "First name", 'type="text" data-kind="name" data-suite-field="first" name="given-name" autocomplete="given-name" placeholder="John"', fields.first)}${field("suite-last-name", "Last name", 'type="text" data-kind="name" data-suite-field="last" name="family-name" autocomplete="family-name" placeholder="Doe"', fields.last)}</div>
          ${field("suite-password", "Password", 'type="password" data-suite-field="password" name="password" autocomplete="new-password"', "", rules)}
          ${field("suite-confirm-password", "Confirm password", 'type="password" data-suite-field="confirm" name="confirm-password" autocomplete="new-password"', "")}
          <label class="suite-auth-agree"><input type="checkbox" data-suite-agree ${fields.agreed ? "checked" : ""} ${off} /><span>I agree to the ${TERMS}</span></label>`,
    sso: `${field("suite-sso-domain", "Work email or company domain", 'type="text" data-kind="text" data-suite-field="domain" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@company.com"', fields.domain)}
          <p class="suite-auth-terms">By continuing you agree to the ${TERMS}</p>`,
    reset: email,
    // Survey's SecondStepForm.
    code: dialog.lost
      ? `${field("suite-code", "Recovery code", `type="text" data-suite-field="code" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" ${wrong}`, fields.code)}
          <p class="suite-auth-terms">This turns two-step sign-in off. You can turn it on again with your new phone.</p>`
      : field("suite-code", "Code from your authenticator app", `type="text" data-suite-field="code" inputmode="numeric" autocomplete="one-time-code" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="123456" ${wrong}`, fields.code),
  };

  const ring = '<span class="home-spinner" aria-hidden="true"></span>';
  const resend = mode === "confirm" || mode === "reset" ? resendWords(mode, dialog.sentAt ?? 0, dialog.busy) : null;
  const main =
    mode === "confirm"
      ? `<p class="suite-auth-sent">We sent a confirmation link to <strong>${esc(dialog.email)}</strong>. Click the link in that email to verify your account, then sign in.</p>
        <button type="button" class="suite-auth-submit" data-suite-resend ${resend!.off ? "disabled" : ""}>${resend!.label}</button>`
      : `<form id="suite-sign-in-form" data-suite-auth-mode="${mode}" novalidate>${body[mode]}
          ${siteKey && !dialog.busy && mode !== "code" ? `<div class="suite-auth-check" data-suite-captcha="${mode}"></div>` : ""}
          <button type="submit" class="suite-auth-submit" ${off || (resend?.off ? "disabled" : "")} ${mode === "reset" ? "data-suite-reset-send" : ""}>${working ? `${ring}${SUBMIT[mode][1]}` : resend ? resend.label : SUBMIT[mode][0]}</button>
        </form>`;

  const providers = `
        <div class="suite-auth-or"><span>or</span></div>
        <div class="suite-oauth" aria-busy="${Boolean(dialog.provider)}">${passkeys && mode === "login" ? `
          <button type="button" class="suite-auth-provider" data-suite-passkey ${off}>
            ${icon("passkey", 18)}
            ${dialog.provider === "passkey" ? "Opening your browser…" : "Sign in with a passkey"}
          </button>` : ""}
          <button type="button" class="suite-auth-provider" data-suite-oauth="google" ${off}>
            ${GOOGLE}
            ${dialog.provider === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <button type="button" class="suite-auth-provider" data-suite-oauth="azure" ${off}>
            ${MICROSOFT}
            ${dialog.provider === "azure" ? "Opening Microsoft…" : "Continue with Microsoft"}
          </button>
        </div>
        <p class="suite-auth-terms">By continuing with Google or Microsoft you agree to the ${TERMS}</p>`;

  const back = `<p>${link("login", "← Back to sign in")}</p>`;
  const foot: Record<AuthMode, string> = {
    login: `<p>Don't have an account? ${link("signup", "Create an account")}</p>`,
    signup: `<p>Already have an account? ${link("login", "Sign in")}</p>`,
    confirm: `<p>Wrong address? <button type="button" class="suite-auth-link" data-suite-auth="signup" data-suite-other-email ${off}>Use a different email</button></p>${back}`,
    sso: back,
    reset: back,
    code: `<div class="suite-auth-code-foot"><button type="button" class="suite-auth-link" data-suite-lost ${off}>${dialog.lost ? "Use my authenticator app" : "Lost your phone?"}</button><button type="button" class="suite-auth-link" data-suite-other-account ${off}>Use another account</button></div>`,
  };

  return `
    <div class="dialog-backdrop suite-auth-backdrop" data-suite-dialog>
      <div class="dialog suite-dialog suite-auth" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="suite-sign-in-title">
        <button type="button" class="dialog-x suite-auth-x" data-suite-cancel aria-label="Close" ${off}>${icon("sClose", 13)}</button>
        <h2 id="suite-sign-in-title">${title}</h2>
        <p class="suite-auth-sub">${sub}${mode === "code" ? ` ${esc(dialog.email)}` : ""}</p>
        ${dialog.error ? `<p class="suite-auth-error" id="suite-sign-in-error" role="alert">${esc(dialog.error)}</p>` : ""}
        ${dialog.message ? `<p class="suite-auth-message" role="status">${esc(dialog.message)}</p>` : ""}
        ${main}
        ${mode === "login" || mode === "signup" ? providers : ""}
        ${mode === "login" ? link("sso", "Sign in with company SSO", "suite-auth-sso") : ""}
        <div class="suite-auth-foot">${foot[mode]}</div>
        <button type="button" class="suite-auth-skip" data-suite-cancel ${off}>Continue without an account</button>
      </div>
    </div>`;
}
