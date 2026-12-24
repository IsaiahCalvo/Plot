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
  /** The access the owner invited them with. */
  readonly role: ProjectInviteRole;
  readonly state: "invited" | "joined" | "expired";
  readonly expiresAt: string | null;
  /**
   * The access they really have once joined. Survey gives a free account view
   * access even when the invite said Can edit (accepted_role, or the person's
   * live row in the Project). Null until they join.
   */
  readonly joinedAs: JoinedRole | null;
};

export type JoinedRole = "viewer" | "commenter" | "editor";

function readJoinedRole(value: unknown): JoinedRole | null {
  if (value === "editor" || value === "owner") return "editor";
  if (value === "commenter") return "commenter";
  if (value === "viewer") return "viewer";
  return null;
}

/** True when they joined with less access than the invite gave. */
export function joinedBelowInvite(invite: ProjectInvite): boolean {
  return invite.state === "joined" && invite.role === "editor" && invite.joinedAs !== null && invite.joinedAs !== "editor";
}

/** The role in the list, in Survey's words: what they have once joined, else what the invite gives. */
export function inviteRoleWords(invite: ProjectInvite): string {
  const role = invite.state === "joined" && invite.joinedAs ? invite.joinedAs : invite.role;
  if (role === "editor") return "Editor";
  if (role === "commenter") return "Commenter";
  return "Viewer";
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** One @, something on each side, a dot after it, no spaces. Survey checks it again. */
export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * A Project invite row as Survey stores it, or null when it is not a live person invite.
 * liveRoles maps a person's user id to their role in the Project now, which wins
 * over the invite's accepted_role (it changes when they upgrade or the owner edits it).
 */
export function readProjectInvite(
  row: Record<string, unknown>,
  now = Date.now(),
  liveRoles: ReadonlyMap<string, string> = new Map(),
): ProjectInvite | null {
  const id = typeof row.id === "string" ? row.id : "";
  const email = typeof row.target_email === "string" ? row.target_email : "";
  if (!id || !email || row.revoked_at) return null;
  const wanted = typeof row.intended_role === "string" ? row.intended_role : row.role;
  const role: ProjectInviteRole = wanted === "editor" || wanted === "owner" ? "editor" : "viewer";
  const expiresAt = typeof row.expires_at === "string" ? row.expires_at : null;
  const expired = expiresAt !== null && Date.parse(expiresAt) <= now;
  const joined = Boolean(row.accepted_at);
  const live = typeof row.accepted_by === "string" ? liveRoles.get(row.accepted_by) : undefined;
  const joinedAs = joined ? readJoinedRole(live) ?? readJoinedRole(row.accepted_role) : null;
  return { id, email, role, state: joined ? "joined" : expired ? "expired" : "invited", expiresAt, joinedAs };
}

/** The row Plot writes for a new invite; the token is a fresh 128-bit secret. */
export function newInviteRow(input: { projectId: string; email: string; role: ProjectInviteRole | "owner"; userId: string; token: string; now?: number }) {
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

/** The status word, as Survey's Share > Manage access shows it. */
export function inviteStatusWord(invite: ProjectInvite): "Active" | "Pending" | "Expired" {
  if (invite.state === "joined") return "Active";
  if (invite.state === "expired") return "Expired";
  return "Pending";
}

/** The words after the status word: when a pending invite ends, or what to do next. */
export function inviteStatusDetail(invite: ProjectInvite): string {
  if (joinedBelowInvite(invite)) return "Invited as Editor, but a free Survey account can only view until it upgrades.";
  if (invite.state === "expired") return "Resend it to give them 7 more days.";
  if (invite.state === "invited" && invite.expiresAt) return `Expires ${shortDate(invite.expiresAt)}`;
  return "";
}

/** The whole line under an invite: "Active", "Pending · Expires Dec 10". */
export function inviteStatus(invite: ProjectInvite): string {
  const detail = inviteStatusDetail(invite);
  return detail ? `${inviteStatusWord(invite)} · ${detail}` : inviteStatusWord(invite);
}

/** Survey's short date: "Dec 10", with the year only when it isn't this year. */
function shortDate(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

/** Why Survey's mailer said no, in Plot's words. */
export function inviteMailWords(status: number, _error: string): string {
  if (status === 403) return "Survey emails invites only from a Pro plan. The invite is saved: upgrade in Survey, then press Resend invite.";
  if (status === 429) return "Too many invites this hour. The invite is saved; press Resend invite later.";
  return "The invite is saved, but the email didn't go out. Press Resend invite.";
}
