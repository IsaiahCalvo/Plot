/**
 * Who can open a shared job, the pure part (KAL-1001 E41). Survey's Document access dialog
 * (home/AccessManagementModal.jsx, home/accessRows.js), over what a Plot job really has: a job is open to
 * everyone in its Survey Project, so its people, roles, invites and invite links are the Project's.
 */
import { icon } from "../shell/icons.ts";
import { accountInitials, avatarFill } from "../shell/person-face.ts";
import type { ProjectInviteRole } from "./suite-invites.ts";

export type AccessRole = "owner" | "editor" | "commenter" | "viewer";

export type AccessPerson = { readonly userId: string; readonly name: string; readonly email: string; readonly role: AccessRole;
  /** When they last opened this job; null for not yet, and left out when it couldn't be read. */
  readonly lastOpenedAt?: string | null;
};

/** An invite still to be answered: to an address, or a link anyone can join by (no email). */
export type AccessInvite = {
  readonly id: string;
  readonly token: string;
  readonly email: string;
  readonly role: ProjectInviteRole;
  readonly expiresAt: string;
  readonly createdAt: string;
};

export type ProjectAccess = {
  readonly people: readonly AccessPerson[];
  readonly invites: readonly AccessInvite[];
  /** Whoever made the Project: they keep it whatever their row says, so nobody can change or remove them. */
  readonly creator: string;
};

export type AccessSort = "role" | "name" | "activity";

const text = (value: unknown): string => (typeof value === "string" ? value : "");

function roleOf(value: unknown): AccessRole {
  const role = text(value).toLowerCase();
  return role === "owner" || role === "editor" || role === "commenter" ? role : "viewer";
}

/** One row per person: the Project's members, and its owner, who has no member row of their own (Survey's projectAccessRows). */
export function readPeople(members: readonly Record<string, unknown>[], names: readonly Record<string, unknown>[]): AccessPerson[] {
  const named = new Map(names.map((each) => [text(each.user_id), each]));
  const people = new Map<string, AccessPerson>();
  for (const member of members) {
    const userId = text(member.user_id);
    if (!userId || people.has(userId)) continue;
    const who = named.get(userId);
    people.set(userId, { userId, name: text(who?.name), email: text(member.email) || text(who?.email), role: roleOf(member.role) });
  }
  for (const who of names) {
    const userId = text(who.user_id);
    if (userId && !people.has(userId)) people.set(userId, { userId, name: text(who.name), email: text(who.email), role: "owner" });
  }
  return [...people.values()];
}

/** Each person with when they last opened the job, from the server's rows. No rows (it couldn't say) leaves it out. */
export function withLastOpened(people: readonly AccessPerson[], opens: readonly Record<string, unknown>[] | null): AccessPerson[] {
  if (!opens) return [...people];
  const at = new Map(opens.map((each) => [text(each.user_id), text(each.last_opened_at)]));
  return people.map((person) => ({ ...person, lastOpenedAt: at.get(person.userId) || null }));
}

/** "Opened 5 mins ago", in Survey's words (openedLabel in home/accessRows.js). */
export function openedLabel(iso: string | null | undefined, now = Date.now()): string {
  if (iso === undefined) return "Couldn't check";
  const ms = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return "Not opened yet";
  const mins = Math.floor(Math.max(0, now - ms) / 60_000);
  if (mins < 1) return "Opened just now";
  if (mins < 60) return `Opened ${plural(mins, "min")} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Opened ${plural(hours, "hour")} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Opened yesterday";
  if (days < 30) return `Opened ${plural(days, "day")} ago`;
  return `Opened ${new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

/** The invites still open, less any for someone who is already in (Survey's visibleOpenInvites). */
export function readOpenInvites(rows: readonly Record<string, unknown>[], people: readonly AccessPerson[], now = Date.now()): AccessInvite[] {
  const inside = new Set(people.map((person) => person.email.trim().toLowerCase()).filter(Boolean));
  return rows.flatMap((row) => {
    const email = text(row.target_email).trim().toLowerCase();
    const expiresAt = text(row.expires_at);
    if (row.accepted_at || row.revoked_at || Date.parse(expiresAt) <= now || inside.has(email)) return [];
    const wanted = roleOf(row.intended_role ?? row.role);
    return [{ id: text(row.id), token: text(row.token), email, role: wanted === "commenter" ? "viewer" : wanted, expiresAt, createdAt: text(row.created_at) }];
  });
}

const RANK: Record<AccessRole, number> = { owner: 0, editor: 1, commenter: 2, viewer: 3 };

/** By role, by name, or by who opened the job last, under whoever made the Project (Survey's sortAccessMembers). */
export function sortPeople(people: readonly AccessPerson[], sort: AccessSort, creator = ""): AccessPerson[] {
  const opened = (person: AccessPerson) => Date.parse(person.lastOpenedAt ?? "") || 0;
  const byName = (a: AccessPerson, b: AccessPerson) => (a.name || a.email).localeCompare(b.name || b.email, undefined, { sensitivity: "base" });
  return [...people].sort((a, b) => {
    if (sort === "role") return RANK[a.role] - RANK[b.role] || byName(a, b);
    if (sort === "activity") return Number(b.userId === creator) - Number(a.userId === creator) || opened(b) - opened(a) || byName(a, b);
    return byName(a, b);
  });
}

export const roleWord = (role: string): string => role.charAt(0).toUpperCase() + role.slice(1);

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** "Dec 10", and the year only when it isn't this one (Survey's shortDate). */
function shortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
}

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

export function accessCountWords(access: ProjectAccess): string {
  const pending = access.invites.filter((invite) => invite.email).length;
  return `${plural(access.people.length, "member")} · ${pending} pending · ${plural(access.invites.length - pending, "share link")}`;
}

function rowHtml(row: { key: string; face: string; fill: string; name: string; you?: boolean; under: string; mono?: boolean; role: string; status: string; pending?: boolean }): string {
  return `<li class="access-row access-grid${row.pending ? " is-pending" : ""}" data-access-row="${esc(row.key)}">
      <span class="home-avatar is-row${row.mono ? " is-link" : ""}" style="background-color:${row.fill}" aria-hidden="true">${esc(row.face)}${row.you ? '<span class="access-here"></span>' : ""}</span>
      <span class="access-who"><span data-tip="${esc(row.name)}">${esc(row.name)}${row.you ? " <i>(you)</i>" : ""}</span>${row.under ? `<small class="${row.mono ? "is-mono" : ""}" data-tip="${esc(row.under)}">${esc(row.under)}</small>` : ""}</span>
      <span class="access-role">${esc(row.role)}</span>
      <span class="access-status">${row.status}</span>
      <button type="button" class="access-more" data-access-menu="${esc(row.key)}" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(row.name)}" data-tip="More">${icon("sMore", 14)}</button>
    </li>`;
}

/** The people, the invites still to be answered, and the share links, one row each. */
export function accessRowsHtml(access: ProjectAccess, input: { me: string; sort: AccessSort; linksOpen: boolean; linkUrl: (token: string) => string; local?: boolean }): string {
  const emails = access.invites.filter((invite) => invite.email);
  const links = access.invites.filter((invite) => !invite.email);
  const people = sortPeople(access.people, input.sort, access.creator).map((person) => {
    const name = person.name || person.email || (person.role === "owner" ? "Owner" : "Collaborator");
    return rowHtml({ key: `person:${person.userId}`, face: accountInitials(name), fill: avatarFill(person.userId), name, you: person.userId === input.me, under: person.name ? person.email : "", role: roleWord(person.role), status: input.local ? "On this computer" : esc(openedLabel(person.lastOpenedAt)) });
  });
  const pending = emails.map((invite) =>
    rowHtml({ key: `invite:${invite.id}`, face: accountInitials(invite.email), fill: "var(--ink-muted)", name: invite.email, under: `Expires ${shortDate(invite.expiresAt)}`, role: roleWord(invite.role), status: '<b class="access-waiting">Pending</b>', pending: true }));
  const group = links.length
    ? `<li class="access-links"><button type="button" class="access-links-head" data-access-links aria-expanded="${input.linksOpen}">${icon(input.linksOpen ? "sChevDown" : "sChevRight", 12)}Active share links (${links.length})</button></li>${input.linksOpen
      ? links.map((invite) => rowHtml({ key: `link:${invite.id}`, face: "L", fill: "var(--fill)", name: "Link invite", under: input.linkUrl(invite.token), mono: true, role: roleWord(invite.role), status: `<span class="access-quiet">Created ${esc(shortDate(invite.createdAt))}</span>` })).join("")
      : ""}`
    : "";
  return [...people, ...pending, group].join("");
}

/** Survey's words for a whole send (inviteSendSummary.js): one sentence, and a line per address that needs a hand. */
export type SentInvite = { readonly email: string; readonly sent: boolean; readonly words: string };

export function sendWords(sent: readonly SentInvite[], role: ProjectInviteRole): { good: boolean; words: string; lines: string[] } {
  const wrong = sent.filter((each) => !each.sent);
  if (!wrong.length) return { good: true, words: sent.length === 1 ? `Sent ${role} invite to ${sent[0]!.email}.` : `Sent ${sent.length} ${role} invites.`, lines: [] };
  if (sent.length === 1) return { good: false, words: `${wrong[0]!.email}: ${wrong[0]!.words}`, lines: [] };
  return { good: false, words: `${sent.length - wrong.length} of ${sent.length} invite emails sent.`, lines: wrong.map((each) => `${each.email}: ${each.words}`) };
}

/** Every address in what was typed, split by commas, spaces or lines (Survey's parseEmails). */
export function typedEmails(raw: string): string[] {
  return [...new Set(raw.split(/[\s,;]+/).map((each) => each.trim().toLowerCase()).filter((each) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(each)))];
}

const PAID = new Set(["pro", "enterprise", "developer"]);

/** Why this account can't invite, or nothing. An unknown plan is let through: Survey checks it again when it sends. */
export function inviteBlocked(tier: string | null | undefined): string {
  return !tier || PAID.has(tier.toLowerCase()) ? "" : "Free plan accounts can't create invite links. Upgrade to Pro or higher to share.";
}
