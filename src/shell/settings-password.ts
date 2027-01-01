import { siteKey } from "../suite/turnstile.ts";
import { passwordRules, type PasswordOwner } from "../suite/auth-flow.ts";
import type { PasswordDraft } from "../suite/password-change.ts";
import { icon } from "./icons.ts";
import { esc } from "./settings-rows.ts";
import { accountsUrl, usesAccountsPage } from "../vendor/survey-feel/kalvoeAccounts.js";

/**
 * "Change password (optional)" in Settings > General > Edit profile (KAL-1001 E13): Survey's block, field for
 * field. What is typed is never written into the markup; `fillPasswords` puts it back after a repaint.
 */
export function passwordBlockHtml(input: { off: boolean; rulesOpen: boolean; draft: PasswordDraft; owner: PasswordOwner; twoStep?: boolean }): string {
  // On kalvoe.com a password is typed on the one Kal Voe sign-in page and nowhere else (KAL-1057).
  // With two-step sign-in on, that page also asks for the code (KAL-1086).
  const here = usesAccountsPage();
  if (here || input.twoStep) {
    return `<hr class="settings-divider"><div class="settings-password" role="group" aria-labelledby="settings-password-title">
      <div class="settings-password-title" id="settings-password-title">Password</div>
      <p class="settings-field-hint">One password for Survey, Walkthru and Plot.</p>
      <a class="settings-text-link" href="${esc(accountsUrl("password"))}"${here ? "" : ' target="_blank" rel="noreferrer"'}>Change password</a>
    </div>`;
  }
  const off = input.off ? " disabled" : "";
  const field = (which: keyof PasswordDraft, label: string, auto: string, more = "", after = "") =>
    `<div class="settings-form-group"><label for="settings-password-${which}">${label}</label><input id="settings-password-${which}" type="password" data-settings-password="${which}" autocomplete="${auto}"${more}${off}>${after}</div>`;
  return `<hr class="settings-divider"><div class="settings-password" role="group" aria-labelledby="settings-password-title">
      <div class="settings-password-title" id="settings-password-title">Change password (optional)</div>
      <p class="settings-field-hint">Leave blank if you don't want to change your password</p>
      ${field("current", "Current password", "current-password", ' placeholder="Required to change password"')}
      ${field("next", "New password", "new-password", "", `<div class="settings-rules" data-settings-rules>${passwordRulesLineHtml(input.draft.next, input.owner, input.rulesOpen)}</div>`)}
      ${field("confirm", "Confirm new password", "new-password")}
      <button type="button" class="settings-text-link" data-settings-act="reset-link"${off}>Forgot your current password? Email me a reset link</button>
      ${siteKey ? '<div class="settings-human-check" data-suite-captcha="account"></div>' : ""}
    </div>`;
}

/** One line and an "i" that opens the whole list (Survey's PasswordRequirements). */
export function passwordRulesLineHtml(password: string, owner: PasswordOwner, open: boolean): string {
  const rules = passwordRules(password, owner);
  const wrong = password.length > 0 && rules.some((rule) => !rule.met);
  const list = open
    ? `<div class="settings-rules-card" role="note"><strong>Your password must:</strong><ul>${rules
        .map((rule) => `<li${rule.met ? ' class="is-met"' : ""}><span aria-hidden="true">${rule.met ? icon("check", 12) : "○"}</span><span>${esc(rule.label)}${rule.met ? '<span class="sr-only"> (done)</span>' : ""}</span></li>`)
        .join("")}</ul><p>It must also be different from your current password, and can't be a common or breached password.</p></div>`
    : "";
  return `<span class="settings-rules-words${wrong ? " is-wrong" : ""}">${wrong ? "Password does not meet requirements" : "Password requirements"}</span><button type="button" class="settings-rules-i${wrong ? " is-wrong" : ""}" aria-label="Password requirements" aria-expanded="${open}" data-settings-rules-i>i</button>${list}`;
}

/** Put what was typed back in the boxes after the pane was painted again. */
export function fillPasswords(root: ParentNode, draft: PasswordDraft): void {
  root.querySelectorAll<HTMLInputElement>("[data-settings-password]").forEach((box) => {
    const kept = draft[box.dataset.settingsPassword as keyof PasswordDraft] ?? "";
    if (box.value !== kept) box.value = kept;
  });
}
