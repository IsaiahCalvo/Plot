/**
 * The Kal Voe company, as Survey's services/companyService.js (KAL-1001 E6). One company serves Survey, Walkthru
 * and Plot: every read and change here is the same database function Survey calls, and the database checks the
 * caller's role itself. Paying for seats and setting up company sign-in stay in Survey.
 */
import { companyDetailsIn, type CompanyDetails, type CompanyDetailsDraft } from "./company-details.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { SURVEY_ORIGIN } from "./suite-config.ts";
import { suiteFunction, suiteRpc, suiteTable } from "./suite-account.ts";

export type CompanyRole = "owner" | "admin" | "member";

export type Company = {
  readonly id: string;
  readonly name: string;
  readonly my_role: CompanyRole;
  readonly seat_limit: number;
  readonly seats_used: number;
  readonly member_count: number;
  readonly storage_used_bytes: number;
  readonly storage_limit_bytes: number;
  readonly billing_status: string | null;
};

export type CompanyMember = { readonly user_id: string; readonly email: string; readonly full_name: string | null; readonly role: CompanyRole; readonly last_sign_in_at: string | null; readonly storage_bytes: number };
export type CompanyInvite = { readonly id: string; readonly email: string; readonly role: CompanyRole; readonly created_at: string; readonly expires_at: string };
/** An invite waiting for the person signed in. */
export type MyCompanyInvite = { readonly id: string; readonly organization_name: string; readonly role: CompanyRole; readonly invited_by_email: string | null };
export type CompanyActivity = { readonly id: number; readonly actor_email: string | null; readonly action: string; readonly target_label: string | null; readonly details: Record<string, unknown> | null; readonly created_at: string };

export const ACTIVITY_PAGE_SIZE = 50;

/** What each logged action reads as ("ann@example.com renamed project Maple"). */
const ACTION_WORDS: Readonly<Record<string, string>> = {
  "company.created": "created the company",
  "company.renamed": "renamed the company",
  "member.invited": "invited",
  "member.invite_canceled": "canceled the invite for",
  "member.invite_declined": "declined the invite",
  "member.joined": "joined the company",
  "member.role_changed": "changed the role of",
  "member.removed": "removed",
  "member.left": "left the company",
  "project.created": "created project",
  "project.renamed": "renamed project",
  "project.archived": "archived project",
  "project.restored": "restored project",
  "project.deleted": "deleted project",
  "project.shared": "shared project",
  "project.role_changed": "changed access to project",
  "project.unshared": "removed access to project",
  "project.invite_sent": "sent an invite to project",
  "document.uploaded": "uploaded",
  "document.renamed": "renamed",
  "document.moved": "moved",
  "document.deleted": "deleted",
  "document.edited": "marked up",
  "document.shared": "shared",
  "document.role_changed": "changed access to",
  "document.unshared": "removed access to",
  "domain.added": "added the domain",
  "domain.verified": "proved the domain",
  "domain.removed": "removed the domain",
  "sso.connected": "connected company sign-in",
  "sso.updated": "updated company sign-in",
  "sso.disconnected": "disconnected company sign-in",
  "sso.required": "required company sign-in",
  "sso.optional": "stopped requiring company sign-in",
  "billing.updated": "updated the company plan",
};
const BILLING_WORDS: Readonly<Record<string, string>> = { active: "paid", trialing: "on trial", past_due: "payment due", canceled: "ended", none: "not paid" };

export type ActivityKind = "all" | "people" | "sharing" | "projects" | "documents";
export const ACTIVITY_KINDS: readonly { readonly id: ActivityKind; readonly label: string; readonly prefix: string }[] = [
  { id: "all", label: "Everything", prefix: "" },
  { id: "people", label: "People", prefix: "member." },
  { id: "sharing", label: "Sharing", prefix: "" },
  { id: "projects", label: "Projects", prefix: "project." },
  { id: "documents", label: "Documents", prefix: "document." },
];

const ROLE_WORDS: Readonly<Record<string, string>> = { owner: "Owner", admin: "Admin", member: "Member", editor: "Editor", viewer: "Viewer" };
export const roleLabel = (role: unknown): string => ROLE_WORDS[String(role)] ?? (role ? String(role) : "");

function describe(row: CompanyActivity): { verb: string; target: string; extra: string } {
  const { action } = row;
  const verb = ACTION_WORDS[action] ?? action.replace(/[._]/g, " ");
  const d = row.details ?? {};
  let extra = "";
  if (action === "billing.updated") {
    const state = BILLING_WORDS[String(d.status)] ?? "";
    return { verb, target: "", extra: d.status === "canceled" ? "(ended)" : `to ${String(d.seats)} seats${state ? ` (${state})` : ""}` };
  }
  if (action === "member.role_changed" && d.from && d.to) extra = `${roleLabel(d.from)} to ${roleLabel(d.to)}`;
  else if (action === "member.invited" && d.role) extra = `as ${roleLabel(d.role).toLowerCase()}`;
  else if (action === "member.removed" && Number(d.projects_handed_off) > 0 && d.handoff_to) extra = `${String(d.projects_handed_off)} project${d.projects_handed_off === 1 ? "" : "s"} handed to ${String(d.handoff_to)}`;
  else if (/\.(shared|role_changed|unshared|invite_sent)$/.test(action) && d.person) extra = action.endsWith("unshared") ? `for ${String(d.person)}` : `with ${String(d.person)}${d.role ? ` as ${roleLabel(d.role).toLowerCase()}` : ""}`;
  else if (action.endsWith(".renamed") && d.from) extra = `from ${String(d.from)}`;
  if (action.startsWith("sso.") && Array.isArray(d.domains)) extra = `for ${d.domains.join(", ")}`;
  const selfOnly = ["member.joined", "member.left", "member.invite_declined", "sso.disconnected"].includes(action);
  return { verb, target: selfOnly ? "" : (row.target_label ?? ""), extra };
}

export function activitySentence(row: CompanyActivity): string {
  const { verb, target, extra } = describe(row);
  return [row.actor_email || "Someone", verb, target, extra].filter(Boolean).join(" ");
}

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  // A cell that starts with = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function activityToCsv(rows: readonly CompanyActivity[]): string {
  const lines = rows.map((row) => [row.created_at, row.actor_email ?? "", row.action, row.target_label ?? "", describe(row).extra].map(csvCell).join(","));
  return `${["When (UTC),Person,Action,What,Details", ...lines].join("\r\n")}\r\n`;
}

export function formatBytesShort(bytes: unknown): string {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 || Number.isInteger(v) ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function parseEmails(raw: string): string[] {
  return [...new Set(raw.split(/[\s,;]+/).map((one) => one.trim().toLowerCase()).filter(Boolean))];
}

type Answer = { data: unknown; error: { message?: string } | null; status?: number };

/** The database writes its refusals for people, so those are shown as they come; words only a program writes never are. */
function unwrap<T>(answer: unknown, fallback: string): T {
  const { data, error, status } = answer as Answer;
  if (error) throw new Error(failureWords(fallback, { ...error, message: error.message, ...(status ? { status } : {}) }));
  return data as T;
}

async function rpc<T>(name: string, args: Record<string, unknown>, fallback: string): Promise<T> {
  return unwrap<T>(await suiteRpc(name, args), fallback);
}

export const getMyCompany = () => rpc<Company | null>("get_my_organization", {}, "Could not load your company.");
export const listCompanyMembers = async (org: string) => (await rpc<CompanyMember[] | null>("list_organization_members", { p_org: org }, "Could not load the people list.")) ?? [];
export const myCompanyInvites = async () => (await rpc<MyCompanyInvite[] | null>("my_organization_invites", {}, "Could not load your invites.")) ?? [];
/** Starts a company with the person signed in as its owner. */
export const createCompany = (name: string) => rpc("create_organization", { p_name: name }, "Could not create the company.");
export const renameCompany = (org: string, name: string) => rpc("rename_organization", { p_org: org, p_name: name }, "Could not rename the company.");
export const inviteToCompany = (org: string, email: string, role: string) => rpc<string | null>("invite_organization_member", { p_org: org, p_email: email, p_role: role }, `Could not invite ${email}.`);
export const cancelCompanyInvite = (invite: string) => rpc("revoke_organization_invite", { p_invite: invite }, "Could not cancel the invite.");
export const acceptCompanyInvite = (invite: string) => rpc("accept_organization_invite", { p_invite: invite }, "Could not join the company.");
export const declineCompanyInvite = (invite: string) => rpc("decline_organization_invite", { p_invite: invite }, "Could not decline the invite.");
export const setCompanyRole = (org: string, user: string, role: string) => rpc("set_organization_member_role", { p_org: org, p_user: user, p_role: role }, "Could not change the role.");
export const removeFromCompany = (org: string, user: string, handoffTo: string | null) => rpc<number | null>("remove_organization_member", { p_org: org, p_user: user, p_handoff_to: handoffTo }, "Could not remove this person.");
export const leaveCompany = (org: string) => rpc("leave_organization", { p_org: org }, "Could not leave the company.");
export const deleteCompany = (org: string) => rpc("delete_organization", { p_org: org }, "Could not delete the company.");

/** Its address, phone, website, license and logo (company-details.ts); null for a person in no company. */
export const getCompanyDetails = async (): Promise<CompanyDetails | null> => companyDetailsIn(await rpc("company_details", {}, "Couldn’t load this."));
/** Only what changed is sent: a line left out stays as it is. */
export const saveCompanyDetails = (org: string, changed: Partial<CompanyDetailsDraft>) => rpc("set_company_details", { p_organization_id: org, p_details: changed }, "Couldn’t save your company’s details.");

export async function listCompanyInvites(org: string): Promise<CompanyInvite[]> {
  const answer = await suiteTable("organization_invites")
    .select("id, email, role, created_at, expires_at")
    .eq("organization_id", org)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .is("declined_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  return unwrap<CompanyInvite[] | null>(answer, "Could not load invites.") ?? [];
}

/** One page of the log, newest first; `beforeId` pages back. */
export async function listCompanyActivity(org: string, { beforeId = null, actorId = "", kind = "all", limit = ACTIVITY_PAGE_SIZE }: { beforeId?: number | null; actorId?: string; kind?: ActivityKind; limit?: number } = {}): Promise<CompanyActivity[]> {
  let query = suiteTable("organization_activity").select("id, actor_email, action, target_label, details, created_at").eq("organization_id", org);
  if (beforeId !== null) query = query.lt("id", beforeId);
  if (actorId) query = query.eq("actor_id", actorId);
  const prefix = ACTIVITY_KINDS.find((one) => one.id === kind)?.prefix;
  if (prefix) query = query.like("action", `${prefix}%`);
  else if (kind === "sharing") query = query.or("action.like.*.shared,action.like.*.unshared,action.like.*_changed,action.like.*.invite_sent").not("action", "like", "member.%");
  return unwrap<CompanyActivity[] | null>(await query.order("id", { ascending: false }).limit(limit), "Could not load the activity log.") ?? [];
}

/** The company's name as part of a file name: accents off, letters of any alphabet kept. */
export function companyFileSlug(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "company";
}

/** "recent": the invite was emailed in the last 10 minutes, so the server sends no second one yet. */
export type InviteMail = "sent" | "recent" | "needs-plan" | "failed";

/** Email the person that an invite waits. The invite stands without the mail. Its link opens Survey, as Survey's own does. */
export async function emailCompanyInvite(invite: string, inviterName: string): Promise<InviteMail> {
  try {
    const { data, error } = await suiteFunction("send-invite-email", { companyInviteId: invite, inviterName, appOrigin: SURVEY_ORIGIN });
    if (!error && (data as { sent?: boolean } | null)?.sent) return "sent";
    const status = (error as { context?: { status?: number } } | null)?.context?.status;
    return status === 403 ? "needs-plan" : status === 409 ? "recent" : "failed";
  } catch {
    return "failed";
  }
}

export function inviteEmailSummary(results: readonly { address: string; mail: InviteMail }[]): string {
  const by = (mail: InviteMail) => results.filter((one) => one.mail === mail).map((one) => one.address);
  const sent = by("sent");
  const recent = by("recent");
  const plan = by("needs-plan");
  const failed = by("failed");
  const parts: string[] = [];
  if (sent.length) parts.push(`Invited ${sent.join(", ")}. We emailed them; they join from Settings, Company.`);
  if (recent.length) parts.push(`We emailed ${recent.join(", ")} a few minutes ago, so no second email went out. You can email them again 10 minutes after the last one.`);
  const quiet = [...plan, ...failed];
  if (quiet.length) {
    parts.push(`Invited ${quiet.join(", ")}. ${plan.length && !failed.length ? "Invite emails need Pro or a paid company plan, so tell them to sign in and open Settings, Company." : "The email did not go out, so tell them to sign in and open Settings, Company."}`);
  }
  return parts.join(" ");
}
