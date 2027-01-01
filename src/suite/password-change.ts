import { HUMAN_CHECK_WORDS, isHumanCheck, isNoAnswer, passwordMeetsRules, type PasswordOwner } from "./auth-flow.ts";

/** Settings > General > Edit profile > "Change password (optional)": Survey's checks and words (AccountSettings.jsx, KAL-1001 E13). */
export type PasswordDraft = { readonly current: string; readonly next: string; readonly confirm: string };

export const EMPTY_PASSWORD: PasswordDraft = { current: "", next: "", confirm: "" };

export function passwordTyped(draft: PasswordDraft): boolean {
  return Boolean(draft.current || draft.next || draft.confirm);
}

/** Why these three boxes can't be saved yet, or null, in Survey's order. */
export function passwordChangeProblem(draft: PasswordDraft, owner: PasswordOwner): string | null {
  if (!draft.current) return "Please enter your current password to change your password";
  if (!draft.next) return "Please enter a new password";
  if (draft.next !== draft.confirm) return "New passwords do not match";
  if (!passwordMeetsRules(draft.next, owner)) return "Password does not meet requirements";
  if (draft.next === draft.current) return "Your new password must be different from your current password";
  return null;
}

export const HUMAN_CHECK_TO_SAVE = "Please complete the \"I'm human\" check below, then save again.";
export const HUMAN_CHECK_FOR_LINK = "Please complete the \"I'm human\" check below, then request the link.";

export function resetLinkSentWords(email: string): string {
  return `A password reset link has been sent to ${email}. Check your inbox and follow the link to set a new password.`;
}

/** What a refused check of the current password says. */
export function currentPasswordProblem(error: unknown): string {
  if (isHumanCheck(error)) return HUMAN_CHECK_WORDS;
  const info = (error ?? {}) as { message?: string; code?: string };
  const text = String(info.message ?? "");
  if (/captcha|verification|human/i.test(text)) return "Verification failed — please redo the \"I'm human\" check and save again.";
  if (info.code === "invalid_credentials" || /invalid login credentials|incorrect password/i.test(text)) return "Current password is incorrect";
  if (isNoAnswer(error)) return "Could not check your current password right now. Check your connection and try again.";
  return "Could not verify your current password. Try again.";
}

export function savedWords(changed: readonly string[], mailed: boolean): string {
  return `Your ${changed.join(" and ")} has been updated successfully.${mailed ? " A confirmation email has been sent." : ""}`;
}

/** The name went through and the password did not. */
export function onlyNameSavedWords(problem: string): string {
  return `Your name was saved. Your password was not changed. ${problem}`;
}
