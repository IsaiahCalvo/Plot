/**
 * The checks and words behind Plot's sign-in dialog, Survey's part for part (KAL-1001 E35, E36, E38):
 * components/authFlow.js (the password rules, the resend wait), utils/companySignIn.js (the work email or
 * domain, why a company sign-in failed) and legal/legalVersions.js (which Terms a new account agreed to).
 * One Kal Voe account opens all three apps, so these must stay the same as Survey's.
 */

/** How long "Resend" stays off after each email. */
export const RESEND_WAIT_MS = 30_000;

export function resendWaitSeconds(sentAt: number, now = Date.now()): number {
  return sentAt ? Math.max(0, Math.ceil((RESEND_WAIT_MS - (now - sentAt)) / 1000)) : 0;
}

export const PASSWORD_MIN_LENGTH = 12;

export type PasswordRule = {
  readonly id: "length" | "upper" | "lower" | "number" | "special" | "nospace" | "nopersonal";
  /** Survey's whole sentence, in the card behind the "i". */
  readonly label: string;
  /** The short form, for the open list on Create account. */
  readonly short: string;
  readonly met: boolean;
};

export type PasswordOwner = { readonly email?: string; readonly firstName?: string; readonly lastName?: string };

export function passwordRules(password = "", owner: PasswordOwner = {}): PasswordRule[] {
  const lower = password.toLowerCase();
  const personal = [(owner.email ?? "").trim().split("@")[0], owner.firstName, owner.lastName]
    .map((part) => (part ?? "").trim().toLowerCase())
    .filter((part) => part.length >= 3);
  return [
    { id: "length", label: `Be at least ${PASSWORD_MIN_LENGTH} characters long`, short: `${PASSWORD_MIN_LENGTH}+ characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    { id: "upper", label: "Contain an uppercase letter (A–Z)", short: "A capital letter", met: /[A-Z]/.test(password) },
    { id: "lower", label: "Contain a lowercase letter (a–z)", short: "A small letter", met: /[a-z]/.test(password) },
    { id: "number", label: "Contain a number (0–9)", short: "A number", met: /[0-9]/.test(password) },
    { id: "special", label: "Contain a special character (e.g. ! @ # $ % ^ & *)", short: "A symbol (! @ # …)", met: /[^A-Za-z0-9\s]/.test(password) },
    { id: "nospace", label: "Not contain any spaces", short: "No spaces", met: password.length > 0 && !/\s/.test(password) },
    { id: "nopersonal", label: "Not contain your name or email", short: "Not your name or email", met: password.length > 0 && !personal.some((part) => lower.includes(part)) },
  ];
}

export function passwordMeetsRules(password: string, owner: PasswordOwner = {}): boolean {
  return passwordRules(password, owner).every((rule) => rule.met);
}

/** Why a new password can't be saved, or null. */
export function newPasswordProblem(password: string, confirm: string, owner: PasswordOwner = {}): string | null {
  if (!password) return "Please enter a new password";
  if (!passwordMeetsRules(password, owner)) return "Password does not meet requirements";
  if (password !== confirm) return "Passwords do not match";
  return null;
}

/** The dates of the Terms and the Privacy Policy a new account agrees to, as Survey stores them (TERMS_VERSION). */
export const TERMS_VERSION = "2026-11-02";
export const PRIVACY_VERSION = "2026-11-02";

export function termsAccepted(now = new Date()): { terms: string; privacy: string; at: string } {
  return { terms: TERMS_VERSION, privacy: PRIVACY_VERSION, at: now.toISOString() };
}

type AuthErrorLike = { readonly message?: string; readonly code?: string; readonly name?: string; readonly status?: number };

/** What the person was doing, for the words when the server can't be reached (Walkthru's sentences). */
export type AuthAct = "sign in" | "create your account" | "send a reset link" | "start company sign-in" | "send the email" | "change your password";

const NO_ANSWER = /fetch|network|timed? ?out|abort|load failed/i;

/** True when nothing answered, or the server was down: not the person's mistake. */
export function isNoAnswer(error: unknown): boolean {
  const info = (error ?? {}) as AuthErrorLike;
  return info.name === "AuthRetryableFetchError" || info.name === "TimeoutError" || info.name === "AbortError" || NO_ANSWER.test(String(info.message ?? ""));
}

/** True when the password is right but the link in the confirmation email was never opened. */
export function isUnconfirmed(error: unknown): boolean {
  const info = (error ?? {}) as AuthErrorLike;
  return info.code === "email_not_confirmed" || /^email not confirmed$/i.test(String(info.message ?? ""));
}

/** True when the "are you a person?" check was not passed (vendor/survey-feel/humanCheck.js): the email and password were never looked at. */
export function isHumanCheck(error: unknown): boolean {
  return /^(captcha|human_check)_failed$/.test(String((error as AuthErrorLike | null)?.code ?? ""));
}

/** Survey's HUMAN_CHECK_MESSAGE. */
export const HUMAN_CHECK_WORDS = "The check that you are a person did not finish. Try again.";

export function noAnswerWords(act: AuthAct): string {
  return `Could not ${act} right now. Check your connection and try again.`;
}

/** Survey's words for what the sign-in server said (authErrorMessage), after Walkthru's for no answer at all. */
export function authWords(error: unknown, act: AuthAct): string {
  if (isNoAnswer(error)) return noAnswerWords(act);
  if (isHumanCheck(error)) return HUMAN_CHECK_WORDS;
  const info = (error ?? {}) as AuthErrorLike;
  const text = String(info.message ?? "");
  const code = String(info.code ?? "");
  if (code === "invalid_credentials" || /^invalid login credentials$/i.test(text)) return "That email and password don't match. Try again, or use Forgot password.";
  if (code === "user_already_exists" || /^user already registered$/i.test(text)) return "There is already an account for this email. Sign in instead, or use Forgot password.";
  if (isUnconfirmed(error)) return "Confirm your email first: open the link we sent you, then sign in.";
  if (/captcha|verification|human/i.test(text)) return "Verification failed — please redo the \"I'm human\" check and try again.";
  return text || `Could not ${act} right now. Try again.`;
}

/** What a refused code or recovery code says (Survey's secondStepErrorMessage). */
export function secondStepWords(error: unknown): string {
  if (isNoAnswer(error)) return "Couldn't reach the sign-in server. Check your connection and try again.";
  const { code = "", status } = (error ?? {}) as AuthErrorLike;
  if (code === "mfa_verification_failed") return "That code isn't right. Enter the newest one your app shows.";
  if (code === "recovery_code_wrong") return "That recovery code isn't right. Check it and try again.";
  if (code === "recovery_code_wait") return "Too many wrong codes. Try again in an hour.";
  if (code === "over_request_rate_limit" || status === 429) return "Too many tries. Wait a few minutes, then try again.";
  return "Something went wrong on our side. Please try again.";
}

/** Where the tab keeps a passkey ask while the person is in their browser (passkey.ts). */
export const PASSKEY_ASK = "plot.passkey-ask";
export const PASSKEY_FAILED = "That passkey didn't work. Try again, or sign in another way.";

/** "jane@acme.com", "https://acme.com/x" or "acme.com" as "acme.com"; empty when it is none of them. */
export function companyDomainFrom(input: string): string {
  let value = input.trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at !== -1) value = value.slice(at + 1);
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").replace(/^www\./, "");
  value = (value.split(/[/?#:]/)[0] ?? "").replace(/\.+$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) ? value : "";
}

export const COMPANY_DOMAIN_MISSING = "Enter your work email or company domain, like acme.com.";

export function companySignInWords(error: unknown, domain: string): string {
  const info = (error ?? {}) as AuthErrorLike & { error_code?: string };
  const code = info.code || info.error_code || "";
  const text = String(info.message ?? "");
  if (code === "saml_provider_disabled" || code === "sso_provider_not_found" || /saml 2\.0 is disabled|no sso provider/i.test(text)) {
    return `Company sign-in isn't set up${domain ? ` for ${domain}` : ""} yet. Your company's owner sets it up in Survey, under Company. Sign in with your email for now.`;
  }
  if (isNoAnswer(error)) return noAnswerWords("start company sign-in");
  if (isHumanCheck(error)) return HUMAN_CHECK_WORDS;
  return text || "Company sign-in failed. Please try again.";
}

export const companyOfferWords = (domain: string): string => `${domain ? `${domain} signs in` : "Your company signs in"} with its work account. Continue with company SSO below.`;

export const companyRequiredWords = (domain: string): string => `${domain ? `${domain} asks` : "Your company asks"} you to sign in with your work account. Continue with company SSO below.`;

const ATTEMPT_KEY = "plot.companySignInAttempt";

export function noteCompanyAttempt(storage: Storage | undefined, domain: string): void {
  try {
    storage?.setItem(ATTEMPT_KEY, domain);
  } catch {
    // Storage off: a failure on the way back reads as a plain sign-in failure.
  }
}

/** The company sign-in failure in the address Plot was sent back to, or null. Forgets the attempt either way. */
export function companyFailureIn(href: string, storage?: Storage): { domain: string; message: string } | null {
  let attempt: string | null = null;
  try {
    attempt = storage?.getItem(ATTEMPT_KEY) ?? null;
    storage?.removeItem(ATTEMPT_KEY);
  } catch {
    // Storage off.
  }
  const url = new URL(href);
  const from = url.searchParams.has("error") || url.searchParams.has("error_code") ? url.searchParams : new URLSearchParams(url.hash.replace(/^#/, ""));
  const code = from.get("error_code") ?? "";
  const description = from.get("error_description") ?? "";
  if (!code && !from.get("error")) return null;
  if (attempt === null && !/^(saml|sso)_/.test(code) && !/saml|sso/i.test(description)) return null;
  const message = code === "saml_assertion_no_email" || /does not contain an email/i.test(description)
    ? "Your company's sign-in didn't send your email address to Plot. Ask your IT team to include the email claim, then try again."
    : /relaystate has expired|try logging in again/i.test(description)
      ? "Company sign-in took too long to finish. Please try again."
      : `Company sign-in didn't finish${description ? `: ${description}` : "."} Please try again.`;
  return { domain: attempt ?? "", message };
}
