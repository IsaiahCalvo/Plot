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
  emailCompanyInvite,
  formatBytesShort,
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
  setCompanyRole,
  type ActivityKind,
  type Company,
  type CompanyActivity,
  type CompanyInvite,
  type CompanyMember,
  type InviteMail,
  type MyCompanyInvite,
} from "../suite/company.ts";
import { fileDay } from "../suite/file-day.ts";
import { suiteState } from "../suite/suite-account.ts";
import { SURVEY_ORIGIN } from "../suite/suite-config.ts";
import { homeConfirm } from "./home-dialog.ts";
import { button, esc, noteHtml, type SettingsNote } from "./settings-rows.ts";

/**
 * Settings > Company (KAL-1001 E6): Survey's CompanyPanel.jsx, over the same company. It shows only to a person
 * who is in a company or has an invite to one. The buttons a role can't use are left out, and the database
 * checks the role again. Paying for seats and company sign-in are set up in Survey; one row here opens it.
 */

type View = {
  user: string | null;
  company: Company | null;
  members: CompanyMember[];
  invites: CompanyInvite[];
  mine: MyCompanyInvite[];
  /** Someone who just left, or declined, reads what happened before the section goes. */
  stay: boolean;
  note: SettingsNote | null;
  busy: boolean;
  renaming: string | null;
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
  stay: false,
  note: null,
  busy: false,
  renaming: null,
  emails: "",
  inviteRole: "member",
  removing: null,
  handoff: null,
  log: { rows: [], kind: "all", actor: "", loading: false, more: false, failed: false, said: "" },
});

let view = fresh(null);
let repaint: () => void = () => {};

export function companyShown(): boolean {
  return view.company !== null || view.mine.length > 0 || view.stay;
}

/** For a test, and for a picture of each state. */
export function setCompanyView(next: Partial<View>): void {
  view = { ...fresh(view.user), ...next };
}

const isAdmin = (): boolean => view.company?.my_role === "owner" || view.company?.my_role === "admin";
const isOwner = (): boolean => view.company?.my_role === "owner";
const words = (error: unknown): string => (error instanceof Error && error.message) || "Could not load your company.";

/** Read the company of the person signed in; false when it could not be read. Quiet: a failure shows only once the section is on screen. */
export async function loadCompany(user: string | null, loud = false): Promise<boolean> {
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
    view = { ...view, company, members, invites, mine };
  } catch (error) {
    if (view.user !== user || !loud) return false;
    view.note = { kind: "error", words: words(error) };
  }
  repaint();
  if (loud && isAdmin()) await loadLog(false);
  return true;
}

/** The section came on screen: read it all again, with what was said before gone. */
export function openCompany(): void {
  view.note = null;
  view.stay = companyShown() && !view.company && !view.mine.length;
  void loadCompany(view.user, true);
}

export function leaveCompanySection(): void {
  view = { ...view, stay: false, note: null, renaming: null, removing: null };
}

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
    view.note = { kind: "error", words: words(error) };
  }
  log.loading = false;
  repaint();
}

/** One change: the buttons wait, the note says how it went, and the lists are read again. */
async function act(run: () => Promise<string | void>): Promise<void> {
  if (view.busy) return;
  view.busy = true;
  view.note = null;
  repaint();
  try {
    const said = await run();
    if (said) view.note = { kind: "message", words: said };
    view.stay = true;
  } catch (error) {
    view.note = { kind: "error", words: words(error) };
  }
  const { note } = view;
  await loadCompany(view.user);
  view.busy = false;
  view.note = note;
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
    const failed: string[] = [];
    for (const email of list) {
      try {
        const invite = await inviteToCompany(org, email, view.inviteRole);
        sent.push({ address: email, mail: invite ? await emailCompanyInvite(invite, inviterName()) : "failed" });
      } catch (error) {
        failed.push(words(error));
      }
    }
    if (sent.length) view.emails = "";
    const summary = inviteEmailSummary(sent);
    if (failed.length) throw new Error([summary, ...failed].filter(Boolean).join(" "));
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
    view.note = { kind: "error", words: words(error) };
  }
  repaint();
}

/* ---------- What it looks like ---------- */

const CARET = '<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>';

function pick(id: string, label: string, options: readonly (readonly [string, string])[], value: string, extra = ""): string {
  return `<span class="pp-select company-pick"${extra}><select data-company-pick="${esc(id)}" aria-label="${esc(label)}"${view.busy ? " disabled" : ""}>${options.map(([key, name]) => `<option value="${esc(key)}"${key === value ? " selected" : ""}>${esc(name)}</option>`).join("")}</select>${CARET}</span>`;
}

const small = (name: string, act: string, kind = "", off = view.busy, doing = ""): string => button(name, `data-company-act="${esc(act)}"${off ? " disabled" : ""}`, kind, doing);

function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function section(title: string, body: string, about = "", more = ""): string {
  return `<section class="settings-group${more}">${title ? `<h3 class="settings-group-title">${esc(title)}</h3>` : ""}${about ? `<p class="settings-row-hint">${esc(about)}</p>` : ""}${body}</section>`;
}

function stat(label: string, value: string, meter?: readonly [number, number]): string {
  const share = meter && meter[1] > 0 ? Math.min(100, (meter[0] / meter[1]) * 100) : 0;
  const bar = meter ? `<div class="company-meter" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${meter[1]}" aria-valuenow="${meter[0]}"><div style="width:${Math.max(share, meter[0] > 0 ? 1 : 0)}%"></div></div>` : "";
  return `<div class="company-stat"><div class="company-stat-label">${esc(label)}</div><div class="company-stat-value">${esc(value)}</div>${bar}</div>`;
}

const ROLES = [["member", "Member"], ["admin", "Admin"], ["owner", "Owner"]] as const;

function headHtml(company: Company): string {
  const paid = company.billing_status === "active" || company.billing_status === "trialing";
  const off = view.busy ? " disabled" : "";
  const head =
    view.renaming !== null
      ? `<form class="company-line" data-company-form="rename"><div class="settings-form-group company-grow"><label for="company-rename">Company name</label><input id="company-rename" data-kind="name" data-company-field="renaming" value="${esc(view.renaming)}" maxlength="120"${off}></div><button type="button" class="settings-btn is-form" data-company-act="rename-cancel"${off}>Cancel</button><button type="submit" class="settings-btn is-primary is-form" data-company-submit${view.busy || !view.renaming.trim() ? " disabled" : ""}>Save</button></form>`
      : `<div class="company-head"><h3 class="settings-group-title">${esc(company.name)}</h3><span class="company-tag">${roleLabel(company.my_role)}</span>${isAdmin() ? `<button type="button" class="settings-text-link" data-company-act="rename">Rename</button>` : ""}</div>`;
  const stats = `<div class="company-stats">${stat("Seats", `${company.seats_used} of ${company.seat_limit}`, [company.seats_used, company.seat_limit])}${stat("Shared storage", `${formatBytesShort(company.storage_used_bytes)} of ${formatBytesShort(company.storage_limit_bytes)}`, [company.storage_used_bytes, company.storage_limit_bytes])}${stat("Company plan", paid ? "Enterprise" : company.billing_status === "past_due" ? "Payment due" : "Not paid yet")}</div>`;
  const plan = paid || company.billing_status === "past_due" ? "" : isOwner() ? "Everyone in a seat gets Enterprise. Until then, people keep their own plan." : "Until an owner pays for the company plan, everyone keeps the plan on their own account.";
  const survey = isAdmin() ? `<div class="company-line is-middle"><span class="company-note company-grow">${isOwner() ? "Seats, billing and company sign-in are set up in Survey." : "Company sign-in is set up in Survey."}</span><a class="settings-btn" href="${SURVEY_ORIGIN}/?settings=company" target="_blank" rel="noopener noreferrer">Open in Survey</a></div>` : "";
  return `<section class="settings-group">${head}${stats}${plan ? `<p class="company-note">${plan}</p>` : ""}${survey}</section>`;
}

function memberHtml(member: CompanyMember): string {
  const me = view.user;
  const name = member.full_name || member.email;
  const self = member.user_id === me;
  const editable = isAdmin() && !self && (isOwner() || member.role !== "owner");
  const roles = isOwner() ? ROLES : ROLES.slice(0, 2);
  const role = editable ? pick(`role:${member.user_id}`, `Role for ${member.email}`, roles, member.role) : `<span class="company-role">${roleLabel(member.role)}</span>`;
  const remove = editable && view.removing !== member.user_id ? small("Remove", `remove:${member.user_id}`) : "";
  return `<li class="company-row"><span class="company-face" aria-hidden="true">${esc((name || "?").slice(0, 1).toUpperCase())}</span><div class="company-row-main"><div class="company-row-title">${esc(name)}${self ? '<span class="company-tag">You</span>' : ""}</div><div class="company-row-sub">${member.full_name ? `${esc(member.email)} · ` : ""}${member.last_sign_in_at ? `Last signed in ${day(member.last_sign_in_at)}` : "Never signed in"} · ${formatBytesShort(member.storage_bytes)}</div>${view.removing === member.user_id ? removeHtml(member) : ""}</div><div class="company-row-actions">${role}${remove}</div></li>`;
}

function removeHtml(member: CompanyMember): string {
  const off = view.busy ? " disabled" : "";
  const admins = view.members.filter((one) => one.role !== "member" && one.user_id !== member.user_id);
  const who = view.handoff && admins.length > 1 ? pick("handoff", "Who gets their projects", admins.map((one) => [one.user_id, one.full_name || one.email] as const), view.handoff, ' data-wide=""') : "";
  return `<div class="company-remove"><p>Take ${esc(member.full_name || member.email)} out of ${esc(view.company?.name ?? "")}? They keep their own account and projects.</p><label class="company-check"><input type="checkbox" data-company-handoff${view.handoff ? " checked" : ""}${off}><span>Give an admin edit access to the projects they made while in the company</span></label>${who}<div class="company-row-actions">${small("Cancel", "remove-cancel")}${small("Remove", `remove-now:${member.user_id}`, "is-danger")}</div></div>`;
}

function peopleHtml(company: Company): string {
  const { invites, members } = view;
  const left = Math.max(0, company.seat_limit - company.seats_used);
  const about = `${company.member_count} ${company.member_count === 1 ? "person" : "people"}${invites.length ? `, ${invites.length} invited` : ""}. Seats left: ${left} of ${company.seat_limit}.`;
  const off = view.busy || left === 0 ? " disabled" : "";
  const form = isAdmin()
    ? `<form class="company-line" data-company-form="invite" novalidate><div class="settings-form-group company-grow"><label for="company-invite-emails">Invite by email</label><input id="company-invite-emails" data-kind="text" data-company-field="emails" value="${esc(view.emails)}" placeholder="name@company.com, another@company.com"${off}></div>${pick("invite-role", "Role for new people", ROLES.slice(0, 2), view.inviteRole)}<button type="submit" class="settings-btn is-primary is-form" data-company-submit${off || (parseEmails(view.emails).length ? "" : " disabled")}>Invite</button></form>${left === 0 ? '<p class="company-note">All seats are taken. Remove someone, or an owner adds seats in Survey.</p>' : ""}`
    : "";
  const waiting = invites
    .map((one) => `<li class="company-row is-waiting"><span class="company-face" aria-hidden="true">@</span><div class="company-row-main"><div class="company-row-title">${esc(one.email)}<span class="company-tag">Invited</span></div><div class="company-row-sub">${roleLabel(one.role)} · sent ${day(one.created_at)} · ends ${day(one.expires_at)}</div></div>${isAdmin() ? `<div class="company-row-actions">${small("Email again", `mail:${one.id}`)}${small("Cancel invite", `cancel:${one.id}`)}</div>` : ""}</li>`)
    .join("");
  return section("People", `${form}<ul class="company-list" aria-label="People in the company">${members.map(memberHtml).join("")}${waiting}</ul>`, about);
}

function logHtml(): string {
  const { log, members } = view;
  const chips = ACTIVITY_KINDS.map((one) => `<button type="button" class="company-chip" data-company-act="kind:${one.id}" aria-pressed="${log.kind === one.id}">${one.label}</button>`).join("");
  const people = [["", "Everyone"] as const, ...members.map((one) => [one.user_id, one.full_name || one.email] as const)];
  const list = log.rows.length
    ? `<ul class="company-log" aria-label="Activity">${log.rows.map((one) => `<li><span>${esc(activitySentence(one))}</span><time datetime="${esc(one.created_at)}">${esc(when(one.created_at))}</time></li>`).join("")}</ul>`
    : log.loading
      ? '<p class="company-note">Loading…</p>'
      : log.failed
        ? `<div class="company-line is-middle"><span class="company-note">The activity log didn't load.</span>${small("Try again", "log-again")}</div>`
        : log.kind !== "all" || log.actor
          ? `<div class="company-line is-middle"><span class="company-note">Nothing matches what you picked.</span>${small("Show everything", "log-all")}</div>`
          : '<p class="company-note">Nothing here yet.</p>';
  const more = log.more ? `<div class="company-more">${small("Show older", "older", "", log.loading, log.loading ? "Loading…" : "")}</div>` : "";
  return section(
    "Activity log",
    `<div class="company-filters"><div class="company-chips" role="group" aria-label="What to show">${chips}</div>${pick("actor", "Person", people, log.actor, ' data-wide=""')}${small("Download CSV", "csv", "", !log.rows.length)}<span class="company-note" role="status">${esc(log.said)}</span></div>${list}${more}`,
    "Who made, shared, renamed, moved, marked up or deleted what, across every project your people own. Survey writes it on the server, so it can't be skipped or edited. Only owners and admins see it.",
  );
}

function endHtml(company: Company): string {
  const lastOwner = isOwner() && view.members.filter((one) => one.role === "owner").length <= 1;
  const paid = company.billing_status === "active" || company.billing_status === "trialing";
  return section(
    "Leave or delete",
    `<div class="company-row-actions">${lastOwner ? "" : small("Leave company", "leave", "is-danger")}${isOwner() ? small("Delete company", "delete", "is-danger", view.busy || paid) : ""}</div>${isOwner() && paid ? '<p class="company-note company-held">Cancel the company plan in Survey before you delete the company.</p>' : ""}`,
    "Projects and documents belong to the people who made them, so they stay when someone leaves or the company is deleted.",
    " settings-danger-zone",
  );
}

function invitesHtml(): string {
  const rows = view.mine
    .map((one) => `<li class="company-row"><div class="company-row-main"><div class="company-row-title">${esc(one.organization_name)}</div><div class="company-row-sub">${one.invited_by_email ? `${esc(one.invited_by_email)} invited you` : "You are invited"} as ${roleLabel(one.role).toLowerCase()}</div></div><div class="company-row-actions">${small("Decline", `decline:${one.id}`)}${small("Join", `join:${one.id}`, "is-primary")}</div></li>`)
    .join("");
  return section(
    "Company",
    rows ? `<ul class="company-list" aria-label="Company invites for you">${rows}</ul>` : "",
    "A company workspace keeps all your people in one list, with roles, seats on one bill, one shared storage pool and a log of who did what. It is part of the Enterprise plan. You can be in one company at a time.",
  );
}

export function companyHtml(): string {
  const { company } = view;
  const body = company ? [headHtml(company), peopleHtml(company), isAdmin() ? logHtml() : "", endHtml(company)].join("") : invitesHtml();
  return noteHtml(view.note) + body;
}

/* ---------- What it does ---------- */

async function press(what: string): Promise<void> {
  const [verb, id = ""] = what.split(":") as [string, string?];
  const org = view.company;
  const member = view.members.find((one) => one.user_id === id);
  const invite = view.invites.find((one) => one.id === id);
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
    if (verb === "log-again") view.note = null;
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

/** Once: the presses, picks and typing inside the section. `paint` draws the section list and the pane again. */
export function installCompany(paint: () => void): void {
  repaint = paint;
  const inside = <T extends Element>(event: Event, selector: string): T | null => (event.target instanceof Element ? event.target.closest<T>(`[data-settings-pane="company"] ${selector}`) : null);
  document.addEventListener("click", (event) => {
    const from = inside<HTMLButtonElement>(event, "[data-company-act]");
    if (from && !from.disabled) void press(from.dataset.companyAct ?? "");
  });
  document.addEventListener("change", (event) => {
    const from = inside<HTMLSelectElement>(event, "[data-company-pick]");
    if (from) void picked(from.dataset.companyPick ?? "", from.value);
    const box = inside<HTMLInputElement>(event, "[data-company-handoff]");
    if (!box) return;
    view.handoff = box.checked ? view.user : null;
    repaint();
  });
  document.addEventListener("input", (event) => {
    const box = inside<HTMLInputElement>(event, "[data-company-field]");
    if (!box) return;
    if (box.dataset.companyField === "renaming") view.renaming = box.value;
    else view.emails = box.value;
    const go = box.form?.querySelector<HTMLButtonElement>("[data-company-submit]");
    if (go) go.disabled = view.busy || (box.dataset.companyField === "renaming" ? !box.value.trim() : !parseEmails(box.value).length);
  });
  document.addEventListener("submit", (event) => {
    const form = inside<HTMLFormElement>(event, "[data-company-form]");
    if (!form) return;
    event.preventDefault();
    if (form.dataset.companyForm === "invite") return void sendInvites();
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
