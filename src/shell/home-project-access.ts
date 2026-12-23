import { isUuid } from "../document/suite-link.ts";
import { isNightly } from "../document/nightly.ts";
import { listProjectMembers, suiteState } from "../suite/suite-account.ts";
import { suiteAppOrigin } from "../suite/suite-config.ts";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { accountInitials, avatarFill } from "./home.ts";

type Project = { id: string; name: string };
type Member = { name: string; role: string; userId?: string };

export function projectAccessLinks(projectId: string, plotOrigin: string, nightly: boolean): { plot: string; survey: string } | null {
  if (!isUuid(projectId)) return null;
  const plot = new URL("/", plotOrigin);
  const survey = new URL("/", suiteAppOrigin("survey", nightly));
  plot.searchParams.set("project", projectId);
  if (nightly) plot.searchParams.set("nightly", "1");
  survey.searchParams.set("project", projectId);
  return { plot: plot.href, survey: survey.href };
}

/** One person: a 30px picture, the name with "(you)" after yours, and the role (Survey's TeamRow). */
export function projectMembersHtml(members: readonly Member[], me = ""): string {
  if (!members.length) return '<p class="home-access-note">No members to show.</p>';
  const sorted = [...members].sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"));
  return `<div class="home-access-head" aria-hidden="true"><span></span><span>Users</span><span>Role</span></div>
    <ul class="home-access-list" aria-label="Project members">${sorted.map((person) => `<li>
      <span class="home-avatar is-row" style="background-color:${avatarFill(person.userId || person.name)}" aria-hidden="true">${esc(accountInitials(person.name))}</span>
      <span class="home-access-who">${esc(person.name)}${me && person.userId === me ? " <span>(you)</span>" : ""}</span>
      <span class="home-access-role">${esc(person.role ? person.role[0]!.toUpperCase() + person.role.slice(1) : "")}</span></li>`).join("")}</ul>`;
}

/**
 * A project's people and its link, in the frame of Survey's Manage team
 * (ManageTeamModal.jsx, KAL-988): a 560px card, the small line over the
 * project's name, one row per person, the count and Done at the foot. People
 * are added and changed in Survey, so its button goes there.
 */
export function showHomeProjectAccess(project: Project): void {
  if (document.querySelector("[data-home-project-people]")) return;
  const links = projectAccessLinks(project.id, window.location.origin, isNightly());
  const dialog = openHomeDialog({
    eyebrow: "Share / Members",
    title: project.name,
    width: 560,
    className: "home-access",
    bodyHtml: links
      ? `<div data-members role="status"><p class="home-access-note">Loading members…</p></div>
        <section class="home-access-link"><h3>Project link</h3>
          <div><input class="home-dialog-field" aria-label="Project link" data-kind="text" readonly value="${esc(links.plot)}"><button type="button" class="home-dialog-btn" data-copy-project>Copy link</button></div>
          <p data-link-status role="status">People with project access can open this link.</p></section>`
      : '<p class="home-access-note">This project is saved on this device. Add a drawing to a shared Kal Voe project to work with others.</p>',
    footerHtml: `<span class="home-access-count" data-member-count></span>${links ? `<a class="home-dialog-btn" href="${esc(links.survey)}" target="_blank" rel="noopener">Manage members in Survey</a>` : ""}<button type="button" class="home-dialog-btn" data-access-done autofocus>Done</button>`,
  });
  const card = dialog.card;
  card.setAttribute("data-home-project-people", "");
  card.querySelector("[data-access-done]")?.addEventListener("click", dialog.close);
  if (!links) return;

  const copy = card.querySelector<HTMLButtonElement>("[data-copy-project]")!;
  const field = card.querySelector<HTMLInputElement>(".home-access-link input")!;
  const said = card.querySelector<HTMLElement>("[data-link-status]")!;
  copy.addEventListener("click", () => void navigator.clipboard.writeText(links.plot).then(() => {
    // Survey's Copy link: the word turns to Copied for a moment.
    copy.textContent = "Copied";
    window.setTimeout(() => { copy.textContent = "Copy link"; }, 1800);
  }, () => {
    field.select();
    said.textContent = "Plot couldn't copy the link. Copy the selected words.";
  }));
  const people = card.querySelector<HTMLElement>("[data-members]")!;
  void listProjectMembers(project.id).then((members) => {
    people.innerHTML = projectMembersHtml(members, suiteState().userId ?? "");
    card.querySelector("[data-member-count]")!.textContent = `${members.length} member${members.length === 1 ? "" : "s"}`;
  }).catch(() => {
    people.innerHTML = '<p class="home-access-note">Plot couldn\'t load the members. Check access in Survey.</p>';
  });
}
