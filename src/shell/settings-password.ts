import { siteKey } from "../suite/turnstile.ts";
import { passwordRules, type PasswordOwner } from "../suite/auth-flow.ts";
import type { PasswordDraft } from "../suite/password-change.ts";
import { busyLabelHtml } from "./busy-label.ts";
import { icon } from "./icons.ts";
import { esc } from "./settings-rows.ts";

/**
 * Change password inside Settings > Sign-in and security, for where the accounts page can't be used in place: the
 * desktop app, and an address off kalvoe.com (KAL-1057, KAL-1088). What is typed is never written into the markup;
 * `fillPasswords` puts it back after a repaint.
 */
export function passwordFormHtml(input: { off: boolean; ready: boolean; rulesOpen: boolean; draft: PasswordDraft; owner: PasswordOwner }): string {
  const off = input.off ? " disabled" : "";
  const field = (which: keyof PasswordDraft, label: string, auto: string, after = "") =>
    `<div class="settings-form-group"><label for="settings-password-${which}">${label}</label><input id="settings-password-${which}" type="password" data-settings-password="${which}" autocomplete="${auto}"${off}>${after}</div>`;
  return `<form class="settings-password" aria-label="Change password" data-settings-password-form novalidate>
      <input type="email" data-kind="text" name="username" autocomplete="username" value="${esc(input.owner.email ?? "")}" readonly hidden>
      ${field("current", "Current password", "current-password")}
      ${field("next", "New password", "new-password", `<div class="settings-rules" data-settings-rules>${passwordRulesLineHtml(input.draft.next, input.owner, input.rulesOpen)}</div>`)}
      ${field("confirm", "Confirm new password", "new-password")}
      <button type="button" class="settings-text-link" data-settings-act="reset-link"${off}>Forgot your current password? Email me a reset link</button>
      ${siteKey ? '<div class="settings-human-check" data-suite-captcha="account"></div>' : ""}
      <div class="settings-btn-group"><button type="submit" class="settings-btn is-primary is-form" data-settings-save-password${input.off || !input.ready ? " disabled" : ""}>${busyLabelHtml("Change password", "Saving…", input.off)}</button><button type="button" class="settings-btn is-form" data-settings-act="cancel-password"${off}>Cancel</button></div>
    </form>`;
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
