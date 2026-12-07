import { isUuid } from "../document/suite-link.ts";
import { isNightly } from "../document/nightly.ts";
import { listProjectMembers } from "../suite/suite-account.ts";
import { suiteAppOrigin } from "../suite/suite-config.ts";

type Project = { id: string; name: string };

export function projectAccessLinks(projectId: string, plotOrigin: string, nightly: boolean): { plot: string; survey: string } | null {
  if (!isUuid(projectId)) return null;
  const plot = new URL("/", plotOrigin);
  const survey = new URL("/", suiteAppOrigin("survey", nightly));
  plot.searchParams.set("project", projectId);
  if (nightly) plot.searchParams.set("nightly", "1");
  survey.searchParams.set("project", projectId);
  return { plot: plot.href, survey: survey.href };
}

export function showHomeProjectAccess(project: Project): void {
  if (document.querySelector(".home-project-access")) return;
  const trigger = document.activeElement;
  const links = projectAccessLinks(project.id, window.location.origin, isNightly());
  const dialog = document.createElement("dialog");
  dialog.className = "dialog home-import home-project-access";
  dialog.setAttribute("aria-labelledby", "project-access-heading");
  dialog.innerHTML = `
    <header><h2 id="project-access-heading">Project access</h2>
      <form method="dialog"><button class="p-btn">Close</button></form></header>
    <p class="home-access-name"></p>
    ${links ? `<section><h3>Members</h3><p data-members-status role="status">Loading members…</p><ul class="home-source-list" aria-label="Project members" hidden></ul></section>
      <section><h3>Project link</h3><p>People with project access can open this link.</p>
        <div class="home-import-actions">
          <button type="button" class="p-btn is-primary" data-copy-project>Copy link</button>
          <a class="p-btn" data-manage-project target="_blank" rel="noopener">Open project in Survey</a>
        </div>
        <input aria-label="Project link" data-kind="text" readonly hidden>
        <p class="home-import-status" data-link-status role="status" hidden></p>
      </section>` : "<p>This project is saved on this device. Add a drawing to a shared Kal Voe project to work with others.</p>"}`;
  dialog.querySelector(".home-access-name")!.textContent = project.name;
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  if (!links) return;

  dialog.querySelector<HTMLAnchorElement>("[data-manage-project]")!.href = links.survey;
  dialog.querySelector<HTMLButtonElement>("[data-copy-project]")!.onclick = async () => {
    const status = dialog.querySelector<HTMLElement>("[data-link-status]")!;
    status.hidden = false;
    try {
      await navigator.clipboard.writeText(links.plot);
      status.textContent = "Project link copied.";
    } catch {
      const field = dialog.querySelector("input")!;
      field.value = links.plot;
      field.hidden = false;
      field.select();
      status.textContent = "Copy the selected link.";
    }
  };
  const status = dialog.querySelector<HTMLElement>("[data-members-status]")!;
  const list = dialog.querySelector("ul")!;
  void listProjectMembers(project.id).then((members) => {
    if (!dialog.open) return;
    for (const { name, role } of members) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const access = document.createElement("small");
      label.textContent = name;
      access.textContent = role ? role[0]!.toUpperCase() + role.slice(1) : "";
      row.append(label, access);
      list.append(row);
    }
    status.textContent = members.length ? "" : "No members to show. Open the project in Survey to manage access.";
    list.hidden = members.length === 0;
  }).catch(() => {
    status.textContent = "Plot couldn't load the members. Open the project in Survey to check access.";
  });
}
