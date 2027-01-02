import {
  ACTIVITY_KINDS,
  ACTIVITY_PAGE_SIZE,
  acceptCompanyInvite,
  activitySentence,
  activityToCsv,
  cancelCompanyInvite,
  declineCompanyInvite,
  deleteCompany,
  companyFileSlug,
  createCompany,
  emailCompanyInvite,
  formatBytesShort,
  getCompanyDetails,
  getMyCompany,
  inviteEmailSummary,
  inviteToCompany,
  leaveCompany,
  listCompanyActivity,
  listCompanyInvites,
  listCompanyMembers,
  myCompanyInvites,
  parseEmails,
  removeFromCompany,
  renameCompany,
  roleLabel,
  saveCompanyDetails,
  setCompanyRole,
  type ActivityKind,
  type Company,
  type CompanyActivity,
  type CompanyInvite,
  type CompanyMember,
  type InviteMail,
  type MyCompanyInvite,
} from "../suite/company.ts";
import { DETAILS_MAX, keepCompanyDetails, keptCompanyDetails, type CompanyDetails, type CompanyDetailsDraft } from "../suite/company-details.ts";
import { fileDay } from "../suite/file-day.ts";
import { suiteState } from "../suite/suite-account.ts";
import { SURVEY_ORIGIN } from "../suite/suite-config.ts";
import { companyLogoAddress, LOGO_ACCEPT } from "./company-logo-file.ts";
import { homeConfirm } from "./home-dialog.ts";
import { clearSettingsNote, drawSettings, failInSettings, sayInSettings } from "./settings-page.ts";
import { button, empty, esc, failed, link, part, pick, row, waiting } from "./settings-rows.ts";
import { settingLabel } from "../vendor/survey-feel/home/settingsSections.js";

/**
 * Settings > Company (KAL-1001 E6, KAL-1088): Survey's CompanyPanel.jsx, over the same company. Everyone signed in
 * has the section: start a company, take an invite, see the people, leave. The buttons a role can't use are left
 * out, and the database checks the role again. Paying for seats and company sign-in are set up in Survey; a row
 * for each opens it.
 */

type View = {
  user: string | null;
  company: Company | null;
  members: CompanyMember[];
  invites: CompanyInvite[];
  mine: MyCompanyInvite[];
  /** A failed read is not "no company": the page never offers to start one over it. */
  state: "reading" | "failed" | "read";
  why: string;
  busy: boolean;
  /** The name typed under Start a company. */
  starting: string;
  renaming: string | null;
  /** Its address, phone, website, license and logo: read by itself, so a server without them breaks one row only. */
  details: CompanyDetails | null;
  detailsState: "reading" | "failed" | "read";
  /** What is typed in their form; null while it is shut. */
  draft: CompanyDetailsDraft | null;
  emails: string;
  inviteRole: string;
  removing: string | null;
  handoff: string | null;
  log: { rows: CompanyActivity[]; kind: ActivityKind; actor: string; loading: boolean; more: boolean; failed: boolean; said: string };
};

const fresh = (user: string | null): View => ({
  user,
  company: null,
  members: [],
  invites: [],
  mine: [],
  state: "reading",
  why: "",
  busy: false,
  starting: "",
  renaming: null,
  details: keptCompanyDetails(user),
  detailsState: "reading",
  draft: null,
  emails: "",
  inviteRole: "member",
  removing: null,
  handoff: null,
  log: { rows: [], kind: "all", actor: "", loading: false, more: false, failed: false, said: "" },
});

let view = fresh(null);
const repaint = (): void => drawSettings("company");

/** For a test, and for a picture of each state. */
export function setCompanyView(next: Partial<View>): void {
  view = { ...fresh(view.user), state: "read", ...next };
}

const isAdmin = (): boolean => view.company?.my_role === "owner" || view.company?.my_role === "admin";
/** The company whose sign-in this person can set up: its name for an owner or an admin, else empty. */
export const ownCompany = (): string => (isAdmin() ? view.company?.name ?? "" : "");
const isOwner = (): boolean => view.company?.my_role === "owner";
const words = (error: unknown): string => (error instanceof Error && error.message) || "Could not load your company.";

/** Read the company of the person signed in; false when it could not be read. `log` reads the activity too. */
export async function loadCompany(user: string | null, log = false): Promise<boolean> {
  if (view.user !== user) view = fresh(user);
  if (!user) {
    repaint();
    return true;
  }
  try {
    const company = (await getMyCompany()) ?? null;
    const [members, invites, mine] = company
      ? await Promise.all([listCompanyMembers(company.id), company.my_role === "member" ? [] : listCompanyInvites(company.id), []])
      : [[], [], await myCompanyInvites()];
    if (view.user !== user) return true;
    view = { ...view, company, members, invites, mine, state: "read", why: "" };
    if (company) void loadDetails();
    else {
      view = { ...view, details: null, detailsState: "read", draft: null };
      keepCompanyDetails(user, null);
    }
  } catch (error) {
    if (view.user !== user) return false;
    // What was read before still stands.
    if (view.state !== "read") view = { ...view, state: "failed", why: words(error) };
    else if (log) failInSettings(words(error));
    repaint();
    return false;
  }
  repaint();
  if (log && isAdmin()) await loadLog(false);
  return true;
}

/** The company's lines, which new jobs start with: a copy stays on this device for one made with no internet. */
async function loadDetails(): Promise<void> {
  const { user, company } = view;
  if (!user || !company) return;
  let got: CompanyDetails | null = null;
  try {
    got = await getCompanyDetails();
  } catch {
    // Said in the row, with Try again. The copy on this device still stands.
  }
  if (view.user !== user || view.company?.id !== company.id) return;
  view.detailsState = got ? "read" : "failed";
  if (got) {
    view.details = got;
    keepCompanyDetails(user, got);
  }
  repaint();
}

/** The section came on screen: read it all again, with no half-finished form from before. */
export function openCompany(user: string | null): void {
  view = { ...view, renaming: null, removing: null, draft: null, ...(view.state === "failed" ? { state: "reading" as const } : {}) };
  void loadCompany(user, true);
}

/** Company settings with no row just now: a person in a company can't start one, and only its people can leave it. */
export function companyMissing(): string[] {
  if (view.state !== "read") return [];
  return view.company ? ["company-start", ...(isAdmin() ? [] : ["company-activity", "company-sign-in"])] : ["company-people", "company-leave", "company-activity", "company-details", "company-sign-in"];
}

/** What the search says beside People. */
export const companyValue = (id: string): string => (id === "company-people" && view.company ? `${view.company.member_count} of ${view.company.seat_limit} seats` : "");

async function loadLog(older: boolean): Promise<void> {
  const { company, log } = view;
  if (!company) return;
  log.loading = true;
  log.failed = false;
  if (older) repaint();
  try {
    const page = await listCompanyActivity(company.id, { beforeId: older ? (log.rows.at(-1)?.id ?? null) : null, actorId: log.actor, kind: log.kind });
    // A newer pick of what to show has its own read on the way.
    if (view.log !== log) return;
    log.rows = older ? [...log.rows, ...page] : page;
    log.more = page.length === ACTIVITY_PAGE_SIZE;
  } catch (error) {
    if (view.log !== log) return;
    log.failed = true;
    if (log.rows.length) failInSettings(words(error));
  }
  log.loading = false;
  repaint();
}

/** One change: the buttons wait, the note says how it went, and the lists are read again. */
async function act(run: () => Promise<string | void>): Promise<void> {
  if (view.busy) return;
  view.busy = true;
  clearSettingsNote();
  repaint();
  let said = "";
  let wrong = "";
  try {
    said = (await run()) ?? "";
  } catch (error) {
    wrong = words(error);
  }
  await loadCompany(view.user);
  view.busy = false;
  if (wrong) failInSettings(wrong);
  else if (said) sayInSettings(said);
  repaint();
  if (isAdmin()) await loadLog(false);
}

const inviterName = (): string => suiteState().name || suiteState().email || "";

async function sendInvites(): Promise<void> {
  const org = view.company?.id;
  const list = parseEmails(view.emails);
  if (!org || !list.length || view.busy) return;
  await act(async () => {
    const sent: { address: string; mail: InviteMail }[] = [];
    const refused: { email: string; why: string }[] = [];
    for (const email of list) {
      try {
        const invite = await inviteToCompany(org, email, view.inviteRole);
        sent.push({ address: email, mail: invite ? await emailCompanyInvite(invite, inviterName()) : "failed" });
      } catch (error) {
        refused.push({ email, why: words(error) });
      }
    }
    // What did not go stays typed, and says which one it was.
    view.emails = refused.map((one) => one.email).join(", ");
    const summary = inviteEmailSummary(sent);
    if (refused.length) throw new Error([summary, ...refused.map((one) => (list.length > 1 ? `${one.email}: ${one.why}` : one.why))].filter(Boolean).join(" "));
    return summary;
  });
}

async function downloadLog(): Promise<void> {
  const { company, log } = view;
  if (!company) return;
  log.said = "Getting the whole log…";
  repaint();
  try {
    const all: CompanyActivity[] = [];
    while (all.length < 10_000) {
      const page = await listCompanyActivity(company.id, { beforeId: all.at(-1)?.id ?? null, actorId: log.actor, kind: log.kind, limit: 1000 });
      all.push(...page);
      if (page.length < 1000) break;
    }
    const slug = companyFileSlug(company.name);
    const url = URL.createObjectURL(new Blob([activityToCsv(all)], { type: "text/csv" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `${slug}-activity-${fileDay()}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    log.said = `Downloaded ${all.length} ${all.length === 1 ? "row" : "rows"}.`;
  } catch (error) {
    log.said = "";
    failInSettings(words(error));
  }
  repaint();
}

/* ---------- What it looks like ---------- */

const choose = (id: string, label: string, options: readonly (readonly [string, string])[], value: string, width = 0): string => pick(`data-company-pick="${esc(id)}"`, label, options, value, { off: view.busy, width });
const small = (name: string, act: string, more: { kind?: "accent" | "danger"; off?: boolean; doing?: string; label?: string } = {}): string => button(name, `data-company-act="${esc(act)}"`, { ...more, off: more.off ?? view.busy });

function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const ROLES = [["member", "Member"], ["admin", "Admin"], ["owner", "Owner"]] as const;
const YOU_ARE: Readonly<Record<string, string>> = { owner: "You are an owner.", admin: "You are an admin.", member: "You are a member." };
const face = (letter: string): string => `<span class="company-avatar">${esc(letter)}</span>`;

function meter(label: string, used: number, limit: number): string {
  const share = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return `<div class="kvset-meter" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${limit}" aria-valuenow="${used}"><span style="width:${Math.max(share, used > 0 ? 1 : 0)}%"></span></div>`;
}

/** A form with one box and its button. */
function nameForm(form: string, field: string, id: string, value: string, placeholder: string, foot: string, intro = ""): string {
  return `<form class="kvset-form" data-company-form="${form}" novalidate>${intro ? `<p class="kvset-line">${esc(intro)}</p>` : ""}<label class="kvset-field">Company name<input class="kvset-input" id="${id}" type="text" data-kind="name" data-company-field="${field}" value="${esc(value)}" maxlength="120"${placeholder ? ` placeholder="${placeholder}"` : ""}${view.busy ? " disabled" : ""}></label><div class="kvset-buttons">${foot}</div></form>`;
}

function headHtml(company: Company): string {
  const paid = company.billing_status === "active" || company.billing_status === "trialing";
  const late = company.billing_status === "past_due";
  const name = view.renaming !== null
    ? nameForm("rename", "renaming", "company-rename", view.renaming, "", button("Save", "data-company-submit", { kind: "accent", submit: true, off: view.busy || !view.renaming.trim() }) + small("Cancel", "rename-cancel"))
    : row({ name: company.name, line: YOU_ARE[company.my_role] ?? "You are a member.", control: isAdmin() ? small("Rename", "rename", { label: "Rename the company" }) : "" });
  const storage = `<div class="kvset-row"><div class="kvset-words"><div class="kvset-name">Shared storage</div>${meter("Shared storage", company.storage_used_bytes, company.storage_limit_bytes)}</div><div class="kvset-control"><span class="kvset-state">${esc(`${formatBytesShort(company.storage_used_bytes)} of ${formatBytesShort(company.storage_limit_bytes)}`)}</span></div></div>`;
  const unpaid = paid || late ? null : isOwner() ? "Everyone in a seat gets Survey Enterprise. Until then, people keep their own plan." : "Until an owner pays for the company plan, everyone keeps their own plan.";
  const plan = row({ name: "Company plan", line: unpaid, state: paid ? "Enterprise" : late ? "Payment due" : "Not paid yet", ...(late ? { tone: "bad" as const } : {}) });
  const inSurvey = (what: string): string => link("Open in Survey", `${SURVEY_ORIGIN}/?settings=company`, { label: `Open ${what} in Survey` });
  const seats = isOwner() ? row({ name: "Seats and card", line: "Only the owner who paid can open it.", control: inSurvey("seats and card") }) : "";
  const signIn = isAdmin() ? row({ id: "company-sign-in", line: "Set up in Survey, for all three apps.", control: inSurvey("company sign-in") }) : "";
  return part(name) + part(detailsHtml(company)) + part(storage + plan + seats + signIn);
}

const PICTURE = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
const logoHtml = (logo: string): string => (PICTURE.test(logo) ? `<span class="company-logo"><img src="${logo}" alt=""></span>` : "");

/** Logo and address, which a new job's title blocks and cover start with. */
function detailsHtml(company: Company): string {
  const { details, detailsState, draft } = view;
  if (draft && isAdmin()) return detailsFormHtml(draft);
  const known = details?.organizationId === company.id ? details : null;
  if (!known) {
    if (detailsState === "failed") return row({ id: "company-details", line: "Couldn’t load this.", bad: true, control: small("Try again", "details-again", { label: "Try again to load the logo and address" }) });
    return row({ id: "company-details", lineHtml: '<span class="kvset-wait" role="status" aria-label="Loading…"></span>' });
  }
  const any = [known.logo, known.address, known.phone, known.website, known.license].some((one) => one.trim());
  const first = known.address.split("\n").map((one) => one.trim()).find(Boolean) || known.phone.trim() || known.website.trim();
  const line = any ? first || "On the title blocks and cover of new jobs." : isAdmin() ? "Goes on the title blocks and cover of new jobs." : "An owner or admin can add them.";
  const change = isAdmin() ? small(any ? "Change" : "Add", "details", { label: any ? "Change the logo and address" : "Add a logo and address" }) : "";
  return row({ id: "company-details", line, control: logoHtml(known.logo) + change });
}

const DETAILS_FIELDS = ["address", "phone", "website", "license", "logo"] as const;
/** What the form holds that the company doesn't have yet. */
function changedDetails(): Partial<CompanyDetailsDraft> {
  const { details, draft } = view;
  if (!draft || !details) return {};
  return Object.fromEntries(DETAILS_FIELDS.map((one) => [one, one === "logo" ? draft[one] : draft[one].trim()] as const).filter(([one, value]) => value !== details[one]));
}
const canSaveDetails = (): boolean => !view.busy && Object.keys(changedDetails()).length > 0;

function detailsFormHtml(draft: CompanyDetailsDraft): string {
  const off = view.busy ? " disabled" : "";
  const field = (which: "phone" | "website" | "license", label: string, kind: string, hint = "") => `<label class="kvset-field">${label}<input class="kvset-input" id="company-${which}" type="${kind}" data-company-detail="${which}" value="${esc(draft[which])}" maxlength="${DETAILS_MAX[which]}"${hint ? ` placeholder="${esc(hint)}"` : ""}${off}></label>`;
  const logo = `<div class="kvset-field"><span>Logo</span><div class="kvset-buttons">${logoHtml(draft.logo)}${small(draft.logo ? "Choose another" : "Choose a picture", "logo", { label: draft.logo ? "Choose another logo" : "Choose a logo" })}${draft.logo ? small("Remove", "logo-remove", { kind: "danger", label: "Remove the logo" }) : ""}<input type="file" accept="${LOGO_ACCEPT}" data-company-logo-file aria-label="Logo" hidden></div></div>`;
  return `<form class="kvset-form" data-setting="company-details" data-company-form="details" aria-label="Logo and address" novalidate>${logo}<label class="kvset-field">Address<textarea class="kvset-input" id="company-address" rows="2" data-company-detail="address" maxlength="${DETAILS_MAX.address}"${off}>\n${esc(draft.address)}</textarea></label><div class="kvset-fields">${field("phone", "Phone", "tel")}${field("website", "Website", "text", "acmebuilders.com")}</div>${field("license", "License line", "text", "NJ Fire Alarm License 34FA00012345")}<p class="kvset-line">New jobs start with these on their title blocks and cover. Jobs you have stay as they are.</p><div class="kvset-buttons">${button("Save", "data-company-submit", { kind: "accent", submit: true, off: !canSaveDetails() })}${small("Cancel", "details-cancel")}</div></form>`;
}

async function saveDetails(): Promise<void> {
  const org = view.company?.id;
  const { user, details } = view;
  const changed = changedDetails();
  if (!org || !user || !details || !canSaveDetails()) return;
  await act(async () => {
    await saveCompanyDetails(org, changed);
    view.details = { ...details, ...changed };
    view.draft = null;
    keepCompanyDetails(user, view.details);
    return "Saved. New jobs start with it.";
  });
}

async function pickLogo(file: File): Promise<void> {
  clearSettingsNote();
  try {
    const logo = await companyLogoAddress(file);
    if (!view.draft) return;
    view.draft = { ...view.draft, logo };
  } catch (error) {
    failInSettings(words(error));
  }
  repaint();
}

function memberHtml(member: CompanyMember): string {
  const name = member.full_name || member.email;
  const self = member.user_id === view.user;
  const editable = isAdmin() && !self && (isOwner() || member.role !== "owner");
  const role = editable ? choose(`role:${member.user_id}`, `Role for ${member.email}`, isOwner() ? ROLES : ROLES.slice(0, 2), member.role, 116) : "";
  const remove = editable && view.removing !== member.user_id ? small("Remove", `remove:${member.user_id}`, { kind: "danger", label: `Remove ${member.email}` }) : "";
  return row({
    name: `${name}${self ? " (you)" : ""}`,
    logo: face((name || "?").slice(0, 1).toUpperCase()),
    line: `${member.full_name ? `${member.email} · ` : ""}${member.last_sign_in_at ? `Last signed in ${day(member.last_sign_in_at)}` : "Never signed in"} · ${formatBytesShort(member.storage_bytes)}`,
    state: editable ? null : roleLabel(member.role),
    two: Boolean(role && remove),
    control: role + remove,
  }) + (view.removing === member.user_id ? removeHtml(member) : "");
}

function removeHtml(member: CompanyMember): string {
  const admins = view.members.filter((one) => one.role !== "member" && one.user_id !== member.user_id);
  const who = view.handoff && admins.length > 1 ? choose("handoff", "Who gets their projects", admins.map((one) => [one.user_id, one.full_name || one.email] as const), view.handoff, 220) : "";
  return `<div class="kvset-form"><p class="kvset-line">${esc(`Take ${member.full_name || member.email} out of ${view.company?.name ?? ""}? They keep their own account and projects.`)}</p><label class="company-check"><input type="checkbox" data-company-handoff${view.handoff ? " checked" : ""}${view.busy ? " disabled" : ""}>Give an admin edit access to the projects they made while in the company</label>${who}<div class="kvset-buttons">${small("Remove", `remove-now:${member.user_id}`, { kind: "danger" })}${small("Cancel", "remove-cancel")}</div></div>`;
}

function peopleHtml(company: Company): string {
  const { invites, members } = view;
  const left = Math.max(0, company.seat_limit - company.seats_used);
  const off = view.busy || left === 0;
  const form = isAdmin()
    ? `<form class="kvset-form" data-company-form="invite" novalidate><label class="kvset-field">Invite by email<input class="kvset-input" id="company-invite-emails" type="text" data-kind="text" data-company-field="emails" value="${esc(view.emails)}" placeholder="name@company.com, another@company.com"${off ? " disabled" : ""}></label><div class="kvset-buttons">${choose("invite-role", "Role for new people", ROLES.slice(0, 2), view.inviteRole, 110)}${button("Invite", "data-company-submit", { kind: "accent", submit: true, off: off || !parseEmails(view.emails).length })}</div>${left === 0 ? '<p class="kvset-line">All seats are taken. Remove someone, or an owner adds seats in Survey.</p>' : ""}</form>`
    : "";
  const asked = invites.map((one) => row({
    name: one.email,
    logo: face("@"),
    line: `Invited as ${roleLabel(one.role).toLowerCase()} · sent ${day(one.created_at)} · ends ${day(one.expires_at)}`,
    two: isAdmin(),
    control: isAdmin() ? small("Email again", `mail:${one.id}`, { label: `Email ${one.email} again` }) + small("Cancel", `cancel:${one.id}`, { kind: "danger", label: `Cancel the invite for ${one.email}` }) : "",
  }));
  const aside = `<span class="kvset-state">${esc(`${company.member_count} of ${company.seat_limit} seats${invites.length ? `, ${invites.length} invited` : ""}`)}</span>`;
  return part(form + members.map(memberHtml).join("") + asked.join(""), { title: settingLabel("company-people", "plot"), setting: "company-people", aside });
}

function logHtml(): string {
  const { log, members } = view;
  const chips = ACTIVITY_KINDS.map((one) => `<button type="button" class="company-chip" data-company-act="kind:${one.id}" aria-pressed="${log.kind === one.id}">${esc(one.label)}</button>`).join("");
  const people = [["", "Everyone"] as const, ...members.map((one) => [one.user_id, one.full_name || one.email] as const)];
  const head = `<div class="kvset-form"><p class="kvset-line">Who made, shared, moved, marked up or deleted what. Only owners and admins see it, and nobody can edit it.</p><div class="company-chips" role="group" aria-label="What to show">${chips}</div><div class="kvset-buttons">${choose("actor", "Person", people, log.actor, 180)}${small("Download CSV", "csv", { off: view.busy || !log.rows.length })}<span class="kvset-state" role="status">${esc(log.said)}</span></div></div>`;
  const list = log.rows.length
    ? `<ul class="company-log" aria-label="Activity">${log.rows.map((one) => `<li><span>${esc(activitySentence(one))}</span><time datetime="${esc(one.created_at)}">${esc(when(one.created_at))}</time></li>`).join("")}</ul>`
    : log.loading
      ? waiting(3)
      : log.failed
        ? failed("The activity log didn't load.", 'data-company-act="log-again"')
        : log.kind !== "all" || log.actor
          ? row({ name: "Nothing matches what you picked.", control: small("Show all", "log-all") })
          : empty("Nothing here yet.");
  const more = log.more ? `<div class="kvset-form"><div class="kvset-buttons">${small("Show older", "older", { off: log.loading, doing: log.loading ? "Loading…" : "" })}</div></div>` : "";
  return part(head + list + more, { title: settingLabel("company-activity", "plot"), setting: "company-activity" });
}

function endHtml(company: Company): string {
  const lastOwner = isOwner() && view.members.filter((one) => one.role === "owner").length <= 1;
  const paid = company.billing_status === "active" || company.billing_status === "trialing";
  return part(
    (lastOwner ? "" : row({ name: "Leave this company", line: "Your projects and documents stay yours.", control: small("Leave", "leave", { kind: "danger", label: "Leave company" }) }))
    + (isOwner() ? row({ name: "Delete this company", line: paid ? "Cancel the company plan in Survey first." : "Everyone keeps their own account, projects and documents.", control: small("Delete", "delete", { kind: "danger", label: "Delete company", off: view.busy || paid }) }) : ""),
    { danger: true, setting: "company-leave" },
  );
}

function noneHtml(): string {
  const invites = view.mine.map((one) => row({
    name: one.organization_name,
    line: `${one.invited_by_email ? `${one.invited_by_email} invited you` : "You are invited"} as ${roleLabel(one.role).toLowerCase()}.`,
    control: small("Decline", `decline:${one.id}`, { label: `Decline ${one.organization_name}` }) + small("Join", `join:${one.id}`, { kind: "accent", label: `Join ${one.organization_name}` }),
  })).join("");
  return (invites ? part(invites, { title: "You are invited" }) : "")
    + part(
      nameForm("start", "starting", "company-start", view.starting, "Acme Builders", button("Create", "data-company-submit", { kind: "accent", submit: true, off: view.busy || !view.starting.trim() }),
        "One list of your people for Survey, Walkthru and Plot, with roles, shared storage and a log of who did what. To join a company instead, ask its admin to invite you by email."),
      { title: "Start a company", setting: "company-start" },
    );
}

export function companyHtml(): string {
  const { company } = view;
  if (view.state === "reading") return part(waiting(3, "Loading your company…"));
  if (view.state === "failed") return part(failed(view.why || "Could not load your company.", 'data-company-act="again"'));
  return company ? [headHtml(company), peopleHtml(company), isAdmin() ? logHtml() : "", endHtml(company)].join("") : noneHtml();
}

/* ---------- What it does ---------- */

async function press(what: string): Promise<void> {
  const [verb, id = ""] = what.split(":") as [string, string?];
  const org = view.company;
  const member = view.members.find((one) => one.user_id === id);
  const invite = view.invites.find((one) => one.id === id);
  if (verb === "again") {
    view = { ...view, state: "reading" };
    repaint();
    await loadCompany(view.user, true);
    return;
  }
  if (verb === "join") return act(async () => {
    const name = view.mine.find((one) => one.id === id)?.organization_name ?? "";
    await acceptCompanyInvite(id);
    return `You joined ${name}.`;
  });
  if (verb === "decline") return act(async () => {
    await declineCompanyInvite(id);
    return "Invite declined.";
  });
  if (!org) return;
  if (verb === "rename" || verb === "rename-cancel") {
    view.renaming = verb === "rename" ? org.name : null;
    repaint();
    if (verb === "rename") document.querySelector<HTMLInputElement>("#company-rename")?.select();
    else document.querySelector<HTMLElement>('[data-company-act="rename"]')?.focus();
  } else if (verb === "details" || verb === "details-cancel") {
    const { details } = view;
    view.draft = verb === "details" && details ? { address: details.address, phone: details.phone, website: details.website, license: details.license, logo: details.logo } : null;
    clearSettingsNote();
    repaint();
    document.querySelector<HTMLElement>(view.draft ? '[data-company-act="logo"]' : '[data-company-act="details"]')?.focus();
  } else if (verb === "details-again") {
    view.detailsState = "reading";
    repaint();
    await loadDetails();
  } else if (verb === "logo") {
    document.querySelector<HTMLInputElement>("[data-company-logo-file]")?.click();
  } else if (verb === "logo-remove" && view.draft) {
    view.draft = { ...view.draft, logo: "" };
    repaint();
    document.querySelector<HTMLElement>('[data-company-act="logo"]')?.focus();
  } else if (verb === "remove" || verb === "remove-cancel") {
    const was = view.removing;
    view.removing = verb === "remove" ? id : null;
    view.handoff = view.user;
    repaint();
    document.querySelector<HTMLElement>(verb === "remove" ? '[data-company-act="remove-cancel"]' : `[data-company-act="remove:${was}"]`)?.focus();
  } else if (verb === "remove-now" && member) {
    await act(async () => {
      const handed = Number(await removeFromCompany(org.id, id, view.handoff)) || 0;
      view.removing = null;
      return `Removed ${member.email}.${handed ? ` ${handed} project${handed === 1 ? "" : "s"} handed over.` : ""}`;
    });
  } else if (verb === "mail" && invite) {
    await act(async () => {
      const how = await emailCompanyInvite(id, inviterName());
      if (how === "sent") return `Emailed ${invite.email} again.`;
      throw new Error(how === "needs-plan" ? "Invite emails need Pro or a paid company plan." : how === "recent" ? `We emailed ${invite.email} a few minutes ago. You can email them again 10 minutes after the last one.` : `Could not email ${invite.email} right now. Try again in a minute.`);
    });
  } else if (verb === "cancel" && invite) {
    await act(async () => {
      await cancelCompanyInvite(id);
      return `Invite for ${invite.email} canceled.`;
    });
  } else if (verb === "kind") {
    view.log = { ...view.log, kind: id as ActivityKind, rows: [], more: false, loading: true };
    repaint();
    await loadLog(false);
  } else if (verb === "log-all" || verb === "log-again") {
    view.log = { ...view.log, ...(verb === "log-all" ? { kind: "all" as const, actor: "" } : {}), rows: [], more: false, loading: true };
    if (verb === "log-again") clearSettingsNote();
    repaint();
    document.querySelector<HTMLElement>('[data-company-act^="kind:"][aria-pressed="true"]')?.focus();
    await loadLog(false);
  } else if (verb === "older") {
    await loadLog(true);
  } else if (verb === "csv") {
    await downloadLog();
  } else if (verb === "leave") {
    if (await homeConfirm({ title: `Leave ${org.name}?`, message: "You go back to the plan on your own account. An admin can invite you again.", confirm: "Leave company", danger: true })) {
      await act(async () => {
        await leaveCompany(org.id);
        return `You left ${org.name}.`;
      });
    }
  } else if (verb === "delete") {
    if (await homeConfirm({ title: `Delete ${org.name}?`, message: "The people list, invites and activity log are deleted. Everyone keeps their own account and projects.", confirm: "Delete company", danger: true })) {
      await act(async () => {
        await deleteCompany(org.id);
        return "Company deleted.";
      });
    }
  }
}

async function picked(what: string, value: string): Promise<void> {
  const [verb, id = ""] = what.split(":") as [string, string?];
  if (verb === "invite-role") view.inviteRole = value;
  else if (verb === "handoff") view.handoff = value;
  else if (verb === "actor") {
    view.log = { ...view.log, actor: value, rows: [], more: false, loading: true };
    repaint();
    await loadLog(false);
  } else if (verb === "role" && view.company) {
    const org = view.company.id;
    const member = view.members.find((one) => one.user_id === id);
    if (value === "owner" && !(await homeConfirm({ title: "Make an owner?", message: `${member?.email ?? "They"} will be able to change anyone's role, remove anyone and delete the company.`, confirm: "Make owner" }))) return repaint();
    await act(async () => {
      await setCompanyRole(org, id, value);
    });
  }
}

/** Once: the presses, picks and typing inside the section. */
export function installCompany(): void {
  const inside = <T extends Element>(event: Event, selector: string): T | null => (event.target instanceof Element ? event.target.closest<T>(`[data-settings-pane="company"] ${selector}`) : null);
  document.addEventListener("click", (event) => {
    const from = inside<HTMLButtonElement>(event, "[data-company-act]");
    if (from && !from.disabled) void press(from.dataset.companyAct ?? "");
  });
  document.addEventListener("change", (event) => {
    const from = inside<HTMLSelectElement>(event, "[data-company-pick]");
    if (from) void picked(from.dataset.companyPick ?? "", from.value);
    const file = inside<HTMLInputElement>(event, "[data-company-logo-file]");
    if (file) {
      const picked = file.files?.[0];
      // The same file can be picked again after a Remove.
      file.value = "";
      if (picked) void pickLogo(picked);
      return;
    }
    const box = inside<HTMLInputElement>(event, "[data-company-handoff]");
    if (!box) return;
    view.handoff = box.checked ? view.user : null;
    repaint();
  });
  document.addEventListener("input", (event) => {
    const detail = inside<HTMLInputElement | HTMLTextAreaElement>(event, "[data-company-detail]");
    if (detail && view.draft) {
      view.draft = { ...view.draft, [detail.dataset.companyDetail as keyof CompanyDetailsDraft]: detail.value };
      const save = detail.form?.querySelector<HTMLButtonElement>("[data-company-submit]");
      if (save) save.disabled = !canSaveDetails();
      return;
    }
    const box = inside<HTMLInputElement>(event, "[data-company-field]");
    if (!box) return;
    const field = box.dataset.companyField as "renaming" | "starting" | "emails";
    view[field] = box.value;
    const go = box.form?.querySelector<HTMLButtonElement>("[data-company-submit]");
    if (go) go.disabled = view.busy || (field === "emails" ? !parseEmails(box.value).length : !box.value.trim());
  });
  document.addEventListener("submit", (event) => {
    const form = inside<HTMLFormElement>(event, "[data-company-form]");
    if (!form) return;
    event.preventDefault();
    if (form.dataset.companyForm === "invite") return void sendInvites();
    if (form.dataset.companyForm === "details") return void saveDetails();
    if (form.dataset.companyForm === "start") {
      const starting = view.starting.trim();
      if (!starting) return;
      return void act(async () => {
        await createCompany(starting);
        view.starting = "";
        return "Your company is ready. Invite your people below.";
      });
    }
    const org = view.company?.id;
    const name = view.renaming?.trim();
    if (!org || !name) return;
    void act(async () => {
      await renameCompany(org, name);
      view.renaming = null;
      return "Company renamed.";
    });
  });
}
