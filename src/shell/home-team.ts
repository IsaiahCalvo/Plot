import { dateWords } from "../vendor/survey-feel/utils/dateWords.js";
import { busyLabelHtml } from "./busy-label.ts";
import { seePlansHtml } from "../suite/plans.ts";
import "../styles/home-team.css";
import { isNightly } from "../document/nightly.ts";
import { cancelProjectInvite, inviteToProject, resendProjectInvite, suiteState } from "../suite/suite-account.ts";
import { canInvitePlan, changePersonRole, createInviteLink, hasPendingInvite, inviteLink, projectWords, ProjectProblem, readProjectEvents, readProjectTeam, removePerson, type ProjectTeam, type TeamInvite, type TeamPerson, type TeamRole } from "../suite/suite-projects.ts";
import { describeProjectEvent } from "../vendor/survey-feel/projectItems/projectActivity.js";
import { timeAgo } from "../vendor/survey-feel/projectItems/projectItems.js";
import { badInviteEmailsText, mergeRetryResult, ownInviteEmailText, splitInviteEmails, summarizeInviteSend, type InviteSendEntry } from "../vendor/survey-feel/home/inviteSendSummary.js";
import { csvRoleSummary, INVITE_CSV_EXAMPLE, INVITE_NOTE_MAX, parseInviteCsv, teamCsv, teamCsvFileName, type InviteCsvRow } from "../vendor/survey-feel/teamPlus/teamCsv.js";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { checkBoxHtml } from "./home-ledger.ts";
import { homeMenuPlace } from "./home-menu-place.ts";
import { homeSelectHtml, syncHomeSelects } from "./home-select.ts";
import { accountInitials, accountName, avatarFill } from "./home.ts";
import { icon, type IconName } from "./icons.ts";
import { skeletonBlockHtml, skeletonHtml, skeletonWidth } from "./skeleton.ts";

/**
 * Manage team, Survey's box (ManageTeamModal.jsx, KAL-1001 A88): who is in a
 * project and what they may do, the invites not taken up yet, and Invite by
 * link or by email. Survey's tables and rules decide; this only asks them.
 */
export type TeamProject = { readonly id: string; readonly name: string };

const ROLES: readonly TeamRole[] = ["Owner", "Editor", "Viewer"];
const ORDER: Record<TeamRole, number> = { Owner: 0, Editor: 1, Commenter: 2, Viewer: 3 };

/** Why this person can't be changed (role null: removed), or "" (Survey's guardMember). */
export function teamGuard(person: Pick<TeamPerson, "role" | "creator">, role: TeamRole | null, owners: number, mayManage: boolean): string {
  if (!mayManage) return "Only a project owner can change the team.";
  if (person.creator) return "The project creator is always an owner and cannot be changed here.";
  if (person.role === "Owner" && role !== "Owner" && owners <= 1) {
    return role === null
      ? "You cannot remove the last owner. Promote another collaborator first."
      : "You cannot demote the last owner. Promote another collaborator first.";
  }
  return "";
}

const dateOf = (at: string | null): string => (at ? dateWords(new Date(at), undefined, { month: "short", day: "numeric", year: "numeric" }) : "");
const myName = (): string => accountName(suiteState());

async function copyWords(words: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(words);
    return true;
  } catch {
    return false;
  }
}

function saveCsv(words: string, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([words], { type: "text/csv" }));
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

type Sort = { key: "default" | "name" | "role" | "added"; dir: "asc" | "desc" };

export function sortedTeam(people: readonly TeamPerson[], sort: Sort): TeamPerson[] {
  const added = (person: TeamPerson) => Date.parse(person.added ?? "") || 0;
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...people].sort((a, b) =>
    sort.key === "name" ? sign * a.name.localeCompare(b.name)
      : sort.key === "added" ? sign * (added(a) - added(b))
        : (sort.key === "role" ? sign : 1) * (ORDER[a.role] - ORDER[b.role]) || added(a) - added(b));
}

type TeamView = { sort: Sort; query: string; selecting: boolean; picked: ReadonlySet<string>; canManage: boolean; busy: boolean };

const roleHtml = (role: string): string => `<span class="home-team-part-role">${esc(role)}</span>`;

/** Three rows of the real size while the team is on its way. */
export function teamGhostHtml(): string {
  const row = (i: number) => `<div class="home-team-person is-ghost" aria-hidden="true">${skeletonBlockHtml({ w: 30, h: 30, round: true })}<span class="home-team-who">${skeletonBlockHtml({ w: skeletonWidth(i), h: 11 })}${skeletonBlockHtml({ w: skeletonWidth(i + 3), h: 9 })}</span>${skeletonBlockHtml({ w: 44, h: 10 })}${skeletonBlockHtml({ w: 58, h: 9 })}<span></span></div>`;
  return skeletonHtml({ label: "Loading team…", className: "home-team-list", inner: [0, 1, 2].map(row).join("") });
}

/** The rows: people, then the invites not taken up yet. */
export function teamRowsHtml(team: ProjectTeam, view: TeamView): string {
  const query = view.query.trim().toLowerCase();
  const emails = new Set(team.people.map((person) => person.email.toLowerCase()).filter(Boolean));
  const people = sortedTeam(team.people, view.sort).filter((person) => `${person.name}\n${person.email}`.toLowerCase().includes(query));
  const invites = team.invites.filter((invite) => !emails.has(invite.email.toLowerCase())).filter((invite) => (invite.email || "Link invite").toLowerCase().includes(query));
  if (!people.length && !invites.length) return `<p class="home-team-none">No one matches your search.</p>`;
  const more = (attr: string, name: string) => `<button type="button" class="home-icon-btn" ${attr} aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(name)}" data-tip="More"${view.busy ? " disabled" : ""}>${icon("sMore", 14)}</button>`;
  const rows = people.map((person) => {
    const on = view.picked.has(person.userId);
    const tick = `<span class="home-team-tick">${person.creator ? "" : checkBoxHtml({ state: on ? "true" : "false", label: `Select ${person.name}`, attr: `data-team-check="${esc(person.userId)}"` })}</span>`;
    const role = view.selecting && !person.creator
      ? `<button type="button" class="home-dialog-btn home-team-role" data-team-role="${esc(person.userId)}" aria-haspopup="menu" aria-expanded="false" aria-label="Role for ${esc(person.name)}: ${person.role}"${view.busy ? " disabled" : ""}>${person.role}${icon("chev", 14)}</button>`
      : roleHtml(person.role);
    return `<li class="home-team-person${on ? " is-picked" : ""}"><span class="home-avatar is-row" style="background-color:${avatarFill(person.userId)}" aria-hidden="true">${esc(accountInitials(person.name))}</span><span class="home-team-who"><b>${esc(person.name)}${person.creator ? " · creator" : ""}</b>${person.email && person.email !== person.name ? `<small>${esc(person.email)}</small>` : ""}</span>${role}<span class="home-team-added num">${esc(dateOf(person.added))}</span>${view.selecting ? tick : more(`data-team-more="${esc(person.userId)}"`, person.name)}</li>`;
  }).join("");
  const pending = invites.map((invite) => `<li class="home-team-person is-pending"><span class="home-avatar is-row is-blank" aria-hidden="true">${esc(invite.email ? accountInitials(invite.email) : "L")}</span><span class="home-team-who"><b>${esc(invite.email || "Link invite")}</b><small>${invite.expiresAt ? `expires ${esc(dateOf(invite.expiresAt))}` : "Anyone with the link"}</small></span>${roleHtml(invite.role)}<span class="home-team-waits">Pending</span>${view.selecting ? "<span></span>" : more(`data-team-invite="${esc(invite.id)}"`, invite.email || "Link invite")}</li>`).join("");
  return `<ul class="home-team-list" aria-label="People in this project">${rows}${pending}</ul>`;
}

type MenuRow = { label: string; glyph: IconName | null; danger?: boolean; off?: string; run: () => void };

/** A small menu over the dialog, at its button. */
function openMenu(button: HTMLElement, rows: readonly MenuRow[], host: HTMLElement): void {
  host.querySelector("[data-team-menu]")?.remove();
  const menu = document.createElement("div");
  menu.className = "home-menu home-team-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("data-team-menu", "");
  menu.innerHTML = rows.map((row, at) => `<button type="button" role="menuitem" class="home-menu-item${row.danger ? " is-danger" : ""}" data-at="${at}"${row.off ? ` aria-disabled="true" data-tip="${esc(row.off)}"` : ""}>${row.glyph ? icon(row.glyph, 14) : '<span class="ic" aria-hidden="true"></span>'}<span>${esc(row.label)}</span></button>`).join("");
  host.append(menu);
  const box = button.getBoundingClientRect();
  const place = homeMenuPlace({ kind: "button", top: box.top, bottom: box.bottom, right: box.right }, { width: menu.offsetWidth, height: menu.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
  menu.style.left = `${place.left}px`;
  menu.style.top = `${place.top}px`;
  menu.style.right = "auto";
  if (place.maxHeight !== null) menu.style.maxHeight = `${place.maxHeight}px`;
  button.setAttribute("aria-expanded", "true");
  const items = [...menu.querySelectorAll<HTMLElement>("[role=menuitem]")];
  items[0]?.focus({ preventScroll: true });
  const shut = (refocus: boolean) => {
    if (!menu.isConnected) return;
    menu.remove();
    document.removeEventListener("pointerdown", outside, true);
    window.removeEventListener("keydown", keys, true);
    button.setAttribute("aria-expanded", "false");
    if (refocus && button.isConnected) button.focus({ preventScroll: true });
  };
  const outside = (event: Event) => {
    if (event.target instanceof Node && !menu.contains(event.target)) shut(false);
  };
  const keys = (event: KeyboardEvent) => {
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape" || event.key === "Tab") shut(true);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") items[(at + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  // On the window, before the dialog's own Escape, so one Escape shuts only the menu.
  window.addEventListener("keydown", keys, true);
  document.addEventListener("pointerdown", outside, true);
  menu.addEventListener("click", (event) => {
    const row = rows[Number((event.target as Element).closest<HTMLElement>("[data-at]")?.dataset.at ?? -1)];
    if (!row || row.off) return;
    shut(true);
    row.run();
  });
}

/** Open Manage team. `changed` runs after anything the page behind also shows. */
export function openTeamDialog(project: TeamProject, options: { owner: boolean; changed: () => void }): void {
  if (document.querySelector("[data-home-team-dialog]")) return;
  let team: ProjectTeam | null = null;
  let failed = "";
  let said: { text: string; bad: boolean } | null = null;
  const view: { -readonly [K in keyof TeamView]: TeamView[K] } & { picked: Set<string> } = { sort: { key: "default", dir: "asc" }, query: "", selecting: false, picked: new Set(), canManage: options.owner, busy: false };
  const dialog = openHomeDialog({
    eyebrow: "Manage team",
    title: project.name,
    width: 560,
    className: "home-team",
    bodyHtml: `<div class="home-team-find"><label class="p-search home-search">${icon("sSearch", 13)}<span class="sr-only">Find a teammate</span><input type="search" data-kind="search" placeholder="Find a teammate…" autocomplete="off" spellcheck="false" data-team-search /></label><span data-team-tools></span></div>
      <div class="home-team-cols" data-team-cols></div><div class="home-team-body" data-team-body></div>`,
    footerHtml: `<span class="home-team-foot num" data-team-count></span><button type="button" class="home-dialog-btn" data-team-done autofocus>Done</button>`,
  });
  const { card } = dialog;
  card.setAttribute("data-home-team-dialog", "");
  card.querySelector("[data-home-dialog-close]")?.insertAdjacentHTML("beforebegin", `<span class="home-team-head"><button type="button" class="home-icon-btn" data-team-csv aria-label="Download team list" data-tip="Download team list (CSV)" disabled>${icon("sDownload", 13)}</button>${options.owner ? `<button type="button" class="p-btn is-primary" data-team-add>${icon("sPlus", 11)}Invite</button>` : `<span class="home-team-owner">Only the owner can invite</span>`}</span>`);
  const part = (name: string) => card.querySelector<HTMLElement>(`[data-team-${name}]`)!;
  const changeable = () => (team?.people ?? []).filter((person) => !person.creator && `${person.name}\n${person.email}`.toLowerCase().includes(view.query.trim().toLowerCase()));
  const picked = () => changeable().filter((person) => view.picked.has(person.userId));

  /** The control he used, by its name: a paint rebuilds it, and it is off while the change runs. */
  let using = "";
  const paint = (): void => {
    const held = document.activeElement instanceof HTMLElement && card.contains(document.activeElement) ? document.activeElement : null;
    const named = held ? [...held.attributes].find((each) => /^data-team-(role|more|invite|check|bulk)$/.test(each.name)) : undefined;
    if (named) using = `[${named.name}="${CSS.escape(named.value)}"]`;
    const head = (key: "name" | "role" | "added", label: string) => `<button type="button" class="home-col-sort" data-team-sort="${key}" aria-pressed="${view.sort.key === key}">${label}${view.sort.key === key ? `<span class="home-col-arrow" aria-hidden="true">${view.sort.dir === "asc" ? "↑" : "↓"}</span>` : ""}</button>`;
    const some = picked().length;
    const all = some > 0 && some === changeable().length;
    const tool = (attr: string, glyph: IconName, label: string, danger = false) => `<button type="button" class="home-icon-btn${danger ? " is-danger" : ""}" ${attr} aria-label="${label}" data-tip="${label}"${some && !view.busy ? "" : " disabled"}>${icon(glyph, 14)}</button>`;
    part("tools").innerHTML = view.selecting
      ? `<button type="button" class="home-dialog-btn" data-team-all${changeable().length ? "" : " disabled"}>${all ? "None" : "All"}</button>${tool('data-team-bulk="role" aria-haspopup="menu"', "sUsers", "Change role")}${tool('data-team-bulk="copy"', "sCopy", "Copy emails")}${tool('data-team-bulk="remove"', "sTrash", "Remove from team", true)}<button type="button" class="home-dialog-word" data-team-select>Done</button>`
      : options.owner && changeable().length ? '<button type="button" class="home-dialog-word" data-team-select>Select</button>' : "";
    part("cols").innerHTML = `<span></span>${head("name", "Users")}${head("role", "Role")}${head("added", "Added")}<span></span>`;
    const news = said ? `<p class="home-team-said${said.bad ? " is-bad" : ""}" role="${said.bad ? "alert" : "status"}">${esc(said.text)}</p>` : "";
    part("body").innerHTML = news + (team
      ? teamRowsHtml(team, view)
      : failed ? `<div class="home-app-files-note" role="alert"><span>${esc(failed)}</span><button type="button" class="p-btn" data-team-again>Try again</button></div>`
        : teamGhostHtml());
    const emails = new Set((team?.people ?? []).map((person) => person.email.toLowerCase()));
    const pending = (team?.invites ?? []).filter((invite) => !emails.has(invite.email.toLowerCase())).length;
    const members = team?.people.length ?? 0;
    part("count").textContent = team ? `${members} ${members === 1 ? "member" : "members"}${pending ? ` · ${pending} pending` : ""}` : "";
    card.querySelector<HTMLButtonElement>("[data-team-csv]")!.disabled = !team;
    if (!using || view.busy) return;
    const again = card.querySelector<HTMLButtonElement>(using);
    (again && !again.disabled ? again : card.querySelector<HTMLElement>("[data-team-done]"))?.focus({ preventScroll: true });
    using = "";
  };

  const load = async (): Promise<void> => {
    try {
      team = await readProjectTeam(project.id, options.owner);
      failed = "";
    } catch (error) {
      failed = projectWords("Could not load the team list", error);
      if (team) said = { text: failed, bad: true };
    }
    if (dialog.isOpen()) paint();
  };

  /** One after another, stopping at the first that is refused, so a later success never hides it. */
  const change = async (people: readonly TeamPerson[], role: TeamRole | null): Promise<void> => {
    if (view.busy || !people.length || !team) return;
    view.busy = true;
    said = null;
    paint();
    let owners = team.people.filter((person) => person.role === "Owner").length;
    let changed = 0;
    let wrong = "";
    for (const person of people) {
      wrong = teamGuard(person, role, owners, view.canManage);
      if (wrong) break;
      if (person.role === role) continue;
      try {
        if (role) await changePersonRole(project, person, role, myName());
        else await removePerson(project, person, myName());
      } catch (error) {
        wrong = projectWords(role ? "Could not update role" : "Could not remove collaborator", error);
        break;
      }
      changed += 1;
      if (person.role === "Owner") owners -= 1;
      if (role === "Owner") owners += 1;
      view.picked.delete(person.userId);
    }
    const one = people[0]!;
    const done = !changed ? "" : people.length === 1
      ? role ? `Updated ${one.email || one.name} to ${role}.` : `Removed ${one.email || one.name}.`
      : `${role ? "Updated" : "Removed"} ${changed} ${changed === 1 ? "person" : "people"}.`;
    said = wrong ? { text: done && people.length > 1 ? `${done} Stopped before finishing. ${wrong}` : wrong, bad: true } : done ? { text: done, bad: false } : null;
    view.busy = false;
    if (changed) {
      await load();
      options.changed();
    } else paint();
  };

  const say = (text: string, bad = false): void => {
    said = { text, bad };
    paint();
  };
  const roleRows = (people: readonly TeamPerson[]): MenuRow[] => ROLES.map((role) => ({
    label: role,
    glyph: people.length === 1 && people[0]!.role === role ? "sCheck" : null,
    off: people.length === 1 ? teamGuard(people[0]!, role, (team?.people ?? []).filter((each) => each.role === "Owner").length, view.canManage) : "",
    run: () => void change(people, role),
  }));
  const invite = (): void => openInviteDialog(project, () => { void load(); });
  const copyEmails = async (people: readonly TeamPerson[]): Promise<void> => {
    const emails = people.map((person) => person.email).filter(Boolean);
    if (!emails.length) say("There is no email to copy.", true);
    else if (await copyWords(emails.join(", "))) say(emails.length === 1 ? "Email copied." : "Emails copied.");
    else say("Plot could not copy the email. Try again.", true);
  };

  card.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    const host = card.parentElement!;
    const { teamSort, teamMore, teamInvite, teamCheck, teamBulk, teamRole } = button.dataset;
    if (button.matches("[data-team-done]")) dialog.close();
    else if (button.matches("[data-team-add]")) invite();
    else if (button.matches("[data-team-again]")) {
      failed = "";
      paint();
      void load();
    } else if (button.matches("[data-team-csv]") && team) {
      const emails = new Set(team.people.map((person) => person.email.toLowerCase()));
      saveCsv(teamCsv([
        ...team.people.map((person) => ({ name: person.name, email: person.email, role: person.role, status: "Active", access: person.creator ? "Owner" : "Invited", added: dateOf(person.added) })),
        ...team.invites.filter((each) => each.email && !emails.has(each.email.toLowerCase())).map((each) => ({ name: "", email: each.email, role: each.role, status: "Invited", access: "Invited", added: dateOf(each.createdAt) })),
      ]), teamCsvFileName(project.name));
    } else if (button.matches("[data-team-select]")) {
      view.selecting = !view.selecting;
      view.picked.clear();
      paint();
      card.querySelector<HTMLElement>("[data-team-select]")?.focus();
    } else if (button.matches("[data-team-all]")) {
      const all = picked().length === changeable().length;
      view.picked = new Set(all ? [] : changeable().map((person) => person.userId));
      paint();
      card.querySelector<HTMLElement>("[data-team-all]")?.focus();
    } else if (teamCheck) {
      if (!view.picked.delete(teamCheck)) view.picked.add(teamCheck);
      paint();
      card.querySelector<HTMLElement>(`[data-team-check="${CSS.escape(teamCheck)}"]`)?.focus();
    } else if (teamSort === "name" || teamSort === "role" || teamSort === "added") {
      view.sort = view.sort.key === teamSort ? { key: teamSort, dir: view.sort.dir === "asc" ? "desc" : "asc" } : { key: teamSort, dir: teamSort === "added" ? "desc" : "asc" };
      paint();
      card.querySelector<HTMLElement>(`[data-team-sort="${teamSort}"]`)?.focus();
    } else if (teamRole) {
      const person = team?.people.find((each) => each.userId === teamRole);
      if (person) openMenu(button, roleRows([person]), host);
    } else if (teamBulk === "role") openMenu(button, roleRows(picked()), host);
    else if (teamBulk === "copy") void copyEmails(picked());
    else if (teamBulk === "remove") void change(picked(), null);
    else if (teamMore) {
      const person = team?.people.find((each) => each.userId === teamMore);
      if (!person) return;
      const owners = team!.people.filter((each) => each.role === "Owner").length;
      openMenu(button, [
        ...(options.owner ? [
          { label: "Invite user", glyph: "sPlus" as const, run: invite },
          { label: "Change role", glyph: "sUsers" as const, off: person.creator ? teamGuard(person, "Viewer", owners, true) : "", run: () => openMenu(card.querySelector<HTMLElement>(`[data-team-more="${CSS.escape(teamMore)}"]`) ?? button, roleRows([person]), host) },
        ] : []),
        { label: "View activity", glyph: "sClock", run: () => openActivityDialog(project, person) },
        { label: "Copy email", glyph: "sCopy", off: person.email ? "" : "There is no email to copy.", run: () => void copyEmails([person]) },
        ...(options.owner ? [{ label: "Remove from team", glyph: "sTrash" as const, danger: true, off: teamGuard(person, null, owners, true), run: () => void change([person], null) }] : []),
      ], host);
    } else if (teamInvite) {
      const waiting = team?.invites.find((each) => each.id === teamInvite);
      if (waiting) openMenu(button, inviteRows(waiting), host);
    }
  });
  const inviteRows = (waiting: TeamInvite): MenuRow[] => [
    { label: "Copy invite link", glyph: "sLink", run: () => void copyWords(inviteLink(waiting.token, isNightly())).then((ok) => say(ok ? "Link copied." : "Plot could not copy the invite link. Try again.", !ok)) },
    ...(waiting.email ? [{ label: "Resend invite", glyph: "sShare" as const, run: () => void work(async () => {
      const answer = await resendProjectInvite(waiting.id, project.name);
      if ("problem" in answer) throw new ProjectProblem(answer.problem);
      said = { text: answer.note, bad: !answer.emailed };
    }, "Could not resend invite") }] : []),
    { label: "Revoke invite", glyph: "sTrash", danger: true, run: () => void work(async () => {
      const problem = await cancelProjectInvite(waiting.id);
      if (problem) throw new ProjectProblem(problem);
      said = { text: "Invite revoked.", bad: false };
    }, "Could not revoke invite") },
  ];
  const work = async (run: () => Promise<void>, lead: string): Promise<void> => {
    if (view.busy) return;
    view.busy = true;
    said = null;
    paint();
    try {
      await run();
    } catch (error) {
      said = { text: projectWords(lead, error), bad: true };
    }
    view.busy = false;
    await load();
  };
  card.querySelector<HTMLInputElement>("[data-team-search]")?.addEventListener("input", (event) => {
    view.query = (event.target as HTMLInputElement).value;
    paint();
  });
  paint();
  void load();
}

const LOADING_ACTIVITY = '<p class="home-team-none" role="status">Loading activity…</p>';

/** What one person did in the project (the row menu's View activity). */
function openActivityDialog(project: TeamProject, person: TeamPerson): void {
  const dialog = openHomeDialog({
    eyebrow: "Activity",
    title: `${person.name} · activity`,
    width: 520,
    className: "home-team",
    bodyHtml: `<div class="home-team-body" data-person-activity>${LOADING_ACTIVITY}</div>`,
    footerHtml: `<button type="button" class="home-dialog-btn is-primary" data-done autofocus>Done</button>`,
  });
  dialog.card.querySelector("[data-done]")?.addEventListener("click", dialog.close);
  const body = dialog.card.querySelector<HTMLElement>("[data-person-activity]")!;
  const load = (): void => void readProjectEvents(project.id, null, person.userId).then(({ events }) => {
    body.innerHTML = events.length
      ? `<ul class="home-person-events">${events.map((event) => `<li><span>${esc(describeProjectEvent(event, { memberName: () => person.name }))}</span><small class="num">${esc(timeAgo(event.created_at, Date.now()))}</small></li>`).join("")}</ul>`
      : `<p class="home-team-none">No activity in this project yet.</p>`;
  }, (error: unknown) => {
    body.innerHTML = `<div class="home-app-files-note" role="alert"><span>${esc(projectWords("Could not load activity", error))}</span><button type="button" class="p-btn" data-activity-again>Try again</button></div>`;
    body.querySelector("[data-activity-again]")!.addEventListener("click", () => {
      body.innerHTML = LOADING_ACTIVITY;
      dialog.card.querySelector<HTMLElement>("[data-done]")?.focus({ preventScroll: true });
      load();
    });
  });
  load();
}

const FREE_PLAN = "Free plan accounts cannot create invite links. Upgrade to Pro or higher to share.";

/** Invite User (Survey's): a link anyone can join by, or an email to each address. */
export function openInviteDialog(project: TeamProject, changed: () => void): void {
  if (document.querySelector("[data-home-invite]")) return;
  const roles = (picked: TeamRole, attr: string, label: string) => homeSelectHtml(`<select data-kind="choice" ${attr}>${[...ROLES].reverse().map((role) => `<option${role === picked ? " selected" : ""}>${role}</option>`).join("")}</select>`, label);
  const blocked = canInvitePlan() ? "" : FREE_PLAN;
  const dialog = openHomeDialog({
    eyebrow: "Invite User",
    title: project.name,
    width: 440,
    className: "home-invite",
    bodyHtml: `<section><h3>Share link</h3><div class="home-invite-link"><span class="home-invite-url" data-invite-url><span>No link yet</span></span>${roles("Viewer", "data-link-role", "Link permission")}<button type="button" class="home-dialog-btn" data-invite-copy>Copy link</button></div><p data-link-note></p></section>
      <section><h3>Invite by email</h3><div class="home-invite-mail"><textarea class="home-dialog-field" data-kind="text" data-invite-emails rows="3" placeholder="name@example.com, name@example.com" aria-label="Emails" spellcheck="false"></textarea>${roles("Editor", "data-mail-role", "Email invite permission")}</div><p data-mail-note></p>
        <textarea class="home-dialog-field home-invite-note" data-kind="text" data-invite-note rows="2" maxlength="${INVITE_NOTE_MAX}" placeholder="Add a note to the email (optional)" aria-label="Note in the invite email"></textarea>
        <div class="home-invite-csv"><button type="button" class="home-dialog-btn" data-invite-csv>${icon("sUpload", 12)}Invite from a CSV file</button><button type="button" class="home-dialog-link" data-invite-example>Download an example</button><input type="file" data-kind="file" accept=".csv,text/csv,text/plain" hidden data-invite-file /></div><div class="home-invite-people" data-invite-people hidden></div></section>
      <div data-invite-said></div>`,
    footerHtml: `<button type="button" class="home-dialog-btn" data-invite-cancel>Cancel</button><button type="button" class="home-dialog-btn is-primary" data-invite-send disabled></button>`,
  });
  const { card } = dialog;
  card.setAttribute("data-home-invite", "");
  syncHomeSelects(card);
  const el = <T extends HTMLElement = HTMLElement>(name: string) => card.querySelector<T>(`[data-${name}]`)!;
  const linkRole = el<HTMLSelectElement>("link-role");
  const mailRole = el<HTMLSelectElement>("mail-role");
  const emails = el<HTMLTextAreaElement>("invite-emails");
  const note = el<HTMLTextAreaElement>("invite-note");
  const copy = el<HTMLButtonElement>("invite-copy");
  const send = el<HTMLButtonElement>("invite-send");
  let busy = false;
  let csv: { name: string; rows: InviteCsvRow[]; problems: string[] } | null = null;
  let entries: InviteSendEntry<{ id: string }>[] = [];

  const say = (text: string, tone: "danger" | "ok" | "" = "danger"): void => {
    el("invite-said").innerHTML = text ? `<p class="home-invite-said" data-tone="${tone}" role="${tone === "danger" ? "alert" : "status"}">${esc(text)}</p>` : "";
  };
  const paint = (): void => {
    el("link-note").textContent = `The first person to open this link joins as ${linkRole.value.toLowerCase()}. Copy a new link for each person.${linkRole.value === "Viewer" ? "" : " Free recipients enter as Viewer until they upgrade."}`;
    el("mail-note").textContent = `Separate addresses with commas. Each invitee gets an email with a link to join as ${mailRole.value}.`;
    copy.disabled = busy || Boolean(blocked);
    send.disabled = busy || Boolean(blocked) || (!emails.value.trim() && !csv?.rows.length);
    // With a file, the button counts everyone the press invites.
    const count = csv?.rows.length ? new Set([...csv.rows.map((row) => row.email), ...splitInviteEmails(emails.value).emails]).size : 0;
    send.innerHTML = busyLabelHtml(count ? `Send ${count} ${count === 1 ? "invite" : "invites"}` : `Send ${mailRole.value} invite`, "Sending invite…", Boolean(busy && send.dataset.sending));
    const people = el("invite-people");
    people.hidden = !csv;
    people.innerHTML = csv ? `<span>${csv.rows.length} ${csv.rows.length === 1 ? "person" : "people"} from ${esc(csv.name)}: ${esc(csvRoleSummary(csv.rows))}. </span><button type="button" class="home-dialog-link" data-invite-clear>Clear</button>${csv.problems.slice(0, 3).map((each) => `<small>${esc(each)}</small>`).join("")}${csv.problems.length > 3 ? `<small>And ${csv.problems.length - 3} more.</small>` : ""}` : "";
  };
  const outcome = (): void => {
    const sum = summarizeInviteSend(entries, { roleLabel: csv?.rows.length ? "" : mailRole.value });
    if (sum.tone === "success") {
      emails.value = "";
      csv = null;
      say(sum.message, "ok");
      return;
    }
    const single = sum.total === 1;
    const link = (email: string) => `<button type="button" class="home-dialog-btn" data-invite-link="${esc(email)}">Copy link</button>`;
    const again = sum.items.some((item) => item.canRetry) ? '<button type="button" class="home-dialog-btn" data-invite-retry>Try again</button>' : "";
    el("invite-said").innerHTML = `<div class="home-invite-said" data-tone="${sum.tone}" role="status"><div>${esc(sum.message)}</div>${single ? "" : sum.items.map((item) => `<div class="home-invite-one"><span>${esc(item.text)}</span>${item.canCopyLink ? link(item.email) : ""}</div>`).join("")}${(single && sum.items[0]?.canCopyLink) || again ? `<div class="home-invite-acts">${single && sum.items[0]?.canCopyLink ? link(sum.items[0].email) : ""}${again}</div>` : ""}</div>`;
  };
  const run = async (sending: boolean, work: () => Promise<void>, lead: string): Promise<void> => {
    if (busy) return;
    busy = true;
    if (sending) send.dataset.sending = "1";
    say("");
    paint();
    try {
      await work();
    } catch (error) {
      say(projectWords(lead, error));
    }
    busy = false;
    delete send.dataset.sending;
    if (dialog.isOpen()) paint();
    changed();
  };
  const sendAll = (): Promise<void> => run(true, async () => {
    const typed = splitInviteEmails(emails.value);
    // The file's people and the typed ones go out together, as in Survey.
    const fromFile = csv?.rows ?? [];
    const people = [...fromFile, ...typed.emails.filter((email) => !fromFile.some((row) => row.email === email)).map((email) => ({ email, role: mailRole.value }))];
    const wrong = badInviteEmailsText(typed.bad) || (people.length ? ownInviteEmailText(people.map((row) => row.email), suiteState().email) : "Enter at least one valid email.");
    if (wrong) {
      say(wrong);
      return;
    }
    entries = await Promise.all(people.map(async ({ email, role }): Promise<InviteSendEntry<{ id: string }>> => {
      if (await hasPendingInvite(project.id, email)) return { email, result: { success: false, error: "They're already invited. Press Resend invite to email them again" } };
      const answer = await inviteToProject({ projectId: project.id, projectName: project.name, email, role: role.toLowerCase() as "viewer" | "editor" | "owner", message: note.value }).catch((error: unknown) => ({ problem: projectWords("Plot could not send it", error) }));
      return "problem" in answer
        ? { email, result: { success: false, error: answer.problem } }
        : { email, result: { success: answer.emailed, emailSent: answer.emailed, invite: answer.invite, error: answer.note } };
    }));
    outcome();
  }, "Could not send the invites");

  card.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    if (button.matches("[data-invite-cancel]")) dialog.close();
    else if (button === send) void sendAll();
    else if (button === copy) void run(false, async () => {
      const link = inviteLink(await createInviteLink(project.id, linkRole.value as TeamRole), isNightly());
      el("invite-url").innerHTML = `<span class="is-link">${esc(link)}</span>`;
      if (!(await copyWords(link))) {
        say("Invite link created, but Plot could not copy it. Select the link and copy it manually.");
        return;
      }
      copy.textContent = "Copied";
      window.setTimeout(() => { copy.textContent = "Copy link"; }, 1800);
      say(`Link copied. Anyone with it can join as ${linkRole.value}.`, "ok");
    }, "Could not create invite link");
    else if (button.matches("[data-invite-csv]")) el<HTMLInputElement>("invite-file").click();
    else if (button.matches("[data-invite-example]")) saveCsv(INVITE_CSV_EXAMPLE, "invite-example.csv");
    else if (button.matches("[data-invite-clear]")) {
      csv = null;
      paint();
    } else if (button.matches("[data-invite-retry]")) void run(true, async () => {
      const again = new Set(summarizeInviteSend(entries).items.filter((item) => item.canRetry).map((item) => item.email));
      entries = await Promise.all(entries.map(async (entry) => {
        if (!again.has(entry.email) || !entry.result.invite) return entry;
        const answer = await resendProjectInvite(entry.result.invite.id, project.name);
        return mergeRetryResult(entry, "problem" in answer ? { success: false, error: answer.problem } : { success: answer.emailed, emailSent: answer.emailed, error: answer.note });
      }));
      outcome();
    }, "Could not send the invites");
    else if (button.dataset.inviteLink) void readProjectTeam(project.id, true).then(async (team) => {
      const token = team.invites.find((each) => each.email.toLowerCase() === button.dataset.inviteLink!.toLowerCase())?.token;
      if (!token || !(await copyWords(inviteLink(token, isNightly())))) throw new ProjectProblem("Plot could not copy the invite link. Try again.");
      button.textContent = "Copied";
      window.setTimeout(() => { button.textContent = "Copy link"; }, 1800);
    }).catch((error: unknown) => say(projectWords("Plot could not copy the invite link", error)));
  });
  card.addEventListener("input", paint);
  card.addEventListener("change", paint);
  el<HTMLInputElement>("invite-file").addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      input.value = "";
      const read = parseInviteCsv(text, { fallbackRole: mailRole.value });
      csv = read.rows.length ? { name: file.name, ...read } : null;
      say(read.rows.length ? "" : read.problems[0] ?? "No email addresses in that file.");
      paint();
    }, () => say("That file could not be read."));
  });
  paint();
  if (blocked) {
    say(blocked);
    el("invite-said").firstElementChild!.insertAdjacentHTML("beforeend", seePlansHtml());
  }
}
