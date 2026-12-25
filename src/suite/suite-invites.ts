/**
 * Invite people to the Survey Project a job is shared in, the pure part.
 *
 * Plot has no people of its own: a shared job lives in a Survey Project, and
 * whoever is in that Project sees the job in their Plot. So inviting someone
 * to a job is a Survey Project invite (public.project_invites). Survey emails
 * it from its one sender as a Plot invite: the email wears Plot's name and its
 * button opens Survey's invite page, which says to open Plot afterwards.
 * Only the Project's owner can invite (Survey's row rules).
 */

/** Survey's Commenter isn't offered: a Commenter of a Project doesn't get its Plot jobs yet (plot_my_projects). */
export type ProjectInviteRole = "viewer" | "editor" | "owner";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** One @, something on each side, a dot after it, no spaces. Survey checks it again. */
export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** The row Plot writes for a new invite; the token is a fresh 128-bit secret. With no email it is a link anyone can join by. */
export function newInviteRow(input: { projectId: string; email: string | null; role: ProjectInviteRole; userId: string; token: string; now?: number }) {
  return {
    project_id: input.projectId,
    token: input.token,
    role: input.role,
    intended_role: input.role,
    target_email: input.email ? normalizeEmail(input.email) : null,
    created_by: input.userId,
    expires_at: new Date((input.now ?? Date.now()) + SEVEN_DAYS_MS).toISOString(),
  };
}

/** A random invite token. Fails rather than make a guessable one. */
export function newInviteToken(): string {
  if (typeof crypto === "undefined" || !crypto.getRandomValues) throw new Error("No secure random numbers here.");
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Why Survey's mailer said no, in Plot's words. */
export function inviteMailWords(status: number, _error: string): string {
  if (status === 403) return "Survey emails invites only from a Pro plan. The invite is saved: upgrade in Survey, then press Resend invite.";
  if (status === 429) return "Too many invites this hour. The invite is saved; press Resend invite later.";
  return "The invite is saved, but the email didn't go out. Press Resend invite.";
}
