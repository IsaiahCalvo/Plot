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

export type ProjectInviteRole = "viewer" | "editor";

export type ProjectInvite = {
  readonly id: string;
  readonly email: string;
  readonly role: ProjectInviteRole;
  readonly state: "invited" | "joined" | "expired";
  readonly expiresAt: string | null;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** One @, something on each side, a dot after it, no spaces. Survey checks it again. */
export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** A Project invite row as Survey stores it, or null when it is not a live person invite. */
export function readProjectInvite(row: Record<string, unknown>, now = Date.now()): ProjectInvite | null {
  const id = typeof row.id === "string" ? row.id : "";
  const email = typeof row.target_email === "string" ? row.target_email : "";
  if (!id || !email || row.revoked_at) return null;
  const wanted = typeof row.intended_role === "string" ? row.intended_role : row.role;
  const role: ProjectInviteRole = wanted === "editor" || wanted === "owner" ? "editor" : "viewer";
  const expiresAt = typeof row.expires_at === "string" ? row.expires_at : null;
  const expired = expiresAt !== null && Date.parse(expiresAt) <= now;
  return { id, email, role, state: row.accepted_at ? "joined" : expired ? "expired" : "invited", expiresAt };
}

/** The row Plot writes for a new invite; the token is a fresh 128-bit secret. */
export function newInviteRow(input: { projectId: string; email: string; role: ProjectInviteRole; userId: string; token: string; now?: number }) {
  return {
    project_id: input.projectId,
    token: input.token,
    role: input.role,
    intended_role: input.role,
    target_email: normalizeEmail(input.email),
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

/** The words under an invite in the list. */
export function inviteStatus(invite: ProjectInvite): string {
  if (invite.state === "joined") return "Joined";
  if (invite.state === "expired") return "Invite ended. Resend it.";
  return "Invited, not accepted yet";
}

/** Why Survey's mailer said no, in Plot's words. */
export function inviteMailWords(status: number, error: string): string {
  if (status === 403) return "Survey emails invites only from a Pro plan. The invite is saved: upgrade in Survey, then press Resend.";
  if (status === 429) return "Too many invites this hour. The invite is saved; press Resend later.";
  return error ? `The invite is saved, but the email didn't go out: ${error}` : "The invite is saved, but the email didn't go out. Press Resend.";
}
