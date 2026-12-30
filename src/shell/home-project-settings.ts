import { busyLabelHtml } from "./busy-label.ts";
import "../styles/home-project-settings.css";
import { suiteState } from "../suite/suite-account.ts";
import { COVER_MAX_BYTES, coverLink, myCompany, projectWords, readProjectDetail, saveProjectSettings, type Company, type ProjectDetail } from "../suite/suite-projects.ts";
import { accessOf, accessSummary, COMPANY_ROLES, DESCRIPTION_MAX, NAME_MAX, ROLE_GUIDE, settingsChanges, settingsProblem } from "../vendor/survey-feel/projectAccess/projectAccess.js";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { showHomeToast } from "./home-toast.ts";
import { icon } from "./icons.ts";
import type { ProjectRole } from "./home-project-page.ts";

/** Project settings, Survey's dialog (ProjectSettings.jsx, KAL-1001 A89): the cover, the name, the description and who can open it. */
export function openProjectSettings(project: { id: string; name: string }, role: ProjectRole, saved: () => void): void {
  if (document.querySelector("[data-project-settings]")) return;
  const owner = role === "owner";
  const edits = role !== "viewer";
  let detail: ProjectDetail | null = null;
  let company: Company | null | undefined;
  let cover: string | null = null;
  let own: string | null = null;
  let coverLost = false;
  let busy = false;
  const draft = { name: project.name, description: "", access: "private" as "private" | "company", role: "viewer" as "viewer" | "editor", coverFile: null as File | null, removeCover: false };

  const dialog = openHomeDialog({
    title: "Project settings",
    width: 520,
    form: true,
    className: "home-project-settings",
    bodyHtml: `<div data-settings-body><div class="home-settings-cover" data-settings-cover></div>
      <label class="home-settings-field"><span>Project name</span><input class="home-dialog-field" data-kind="name" type="text" data-settings-name value="${esc(project.name)}" maxlength="${NAME_MAX}" autocomplete="off" disabled /></label>
      <label class="home-settings-field"><span>Description</span><textarea class="home-dialog-field" data-kind="text" data-settings-about rows="3" maxlength="${DESCRIPTION_MAX}" placeholder="${edits ? "What is this project for?" : ""}" disabled></textarea></label>
      <fieldset class="home-settings-access"${owner ? "" : " disabled"}><legend>Who can open this project</legend><div data-settings-access></div></fieldset>
      <button type="button" class="home-dialog-link" data-settings-guide>What can each role do?</button>
      <p class="home-settings-error" role="alert" data-settings-error hidden></p>
      <input type="file" data-kind="file" accept="image/jpeg,image/png,image/webp" hidden data-settings-file /></div>`,
    footerHtml: `<button type="button" class="home-dialog-btn" data-settings-cancel>Cancel</button>${edits ? '<button type="submit" class="home-dialog-btn is-primary" data-settings-save disabled>Save</button>' : ""}`,
    onClose: () => { if (own) URL.revokeObjectURL(own); },
  });
  const { card } = dialog;
  card.setAttribute("data-project-settings", project.id);
  const el = <T extends HTMLElement = HTMLElement>(name: string) => card.querySelector<T>(`[data-settings-${name}]`)!;
  const file = el<HTMLInputElement>("file");
  const save = card.querySelector<HTMLButtonElement>("[data-settings-save]");
  /** Survey's shape of a project, for its own rules. */
  const row = () => detail && { name: detail.name, description: detail.description, company_access: detail.access, cover_path: detail.coverPath, user_id: detail.ownerId };
  const wrong = (words: string) => {
    el("error").hidden = !words;
    el("error").textContent = words;
  };

  const paintCover = (): void => {
    const has = Boolean(draft.coverFile) || Boolean(!draft.removeCover && detail?.coverPath);
    const picture = own ?? cover;
    const round = (attr: string, label: string, glyph: "sEdit" | "sTrash") => `<button type="button" class="home-settings-round" ${attr} aria-label="${label}" data-tip="${label}">${icon(glyph, 14)}</button>`;
    el("cover").innerHTML = has
      ? `${!own && coverLost ? `<p>${icon("sImage", 18)}Couldn’t load the cover picture</p>` : picture ? `<img src="${esc(picture)}" alt="" />` : ""}${edits ? `<span>${round("data-settings-pick", "Change cover picture", "sEdit")}${round("data-settings-clear", "Remove cover picture", "sTrash")}</span>` : ""}`
      : edits ? `<button type="button" class="home-dialog-btn" data-settings-pick${detail ? "" : " disabled"}>${icon("sImage", 14)}Add cover picture</button>` : `<p>${icon("sImage", 18)}No cover picture</p>`;
    // Offline, or its link ran out: say so, not an empty box (Survey's words).
    if (!own) el("cover").querySelector("img")?.addEventListener("error", () => { coverLost = true; paintCover(); }, { once: true });
  };
  const paintAccess = (): void => {
    const none = company === null;
    const choice = (key: "private" | "company", title: string, words: string, off = false) =>
      `<button type="button" role="radio" class="home-settings-choice" data-settings-who="${key}" aria-checked="${draft.access === key}"${off || !detail ? " disabled" : ""}><span aria-hidden="true"></span><span><strong>${esc(title)}</strong><small>${esc(words)}</small></span></button>`;
    const roles = draft.access === "company" ? `<div class="home-settings-roles" role="radiogroup" aria-label="Company role"><span>They join as</span>${COMPANY_ROLES.map((each) => `<button type="button" role="radio" data-settings-role="${each.value}" aria-checked="${draft.role === each.value}">${esc(each.label)}</button>`).join("")}</div>` : "";
    el("access").innerHTML = `<div class="home-settings-choices" role="radiogroup" aria-label="Project access">${choice("private", "Private", "Only people you invite")}${choice("company", company?.name ? `Everyone in ${company.name}` : "Everyone in my company", none ? "Join or start a company in Account to use this" : "New company members get in too", none && draft.access !== "company")}</div>${roles}${owner ? "" : `<p>${esc(accessSummary(row(), company?.name))} Only the owner can change this.</p>`}`;
  };
  const ready = (): void => { if (save) save.disabled = busy || !detail || Boolean(settingsProblem(draft)); };
  const load = async (): Promise<void> => {
    try {
      detail = await readProjectDetail(project.id);
    } catch (error) {
      wrong(projectWords("Could not load the project settings", error));
      const again = document.createElement("button");
      again.type = "button";
      again.className = "home-dialog-link";
      again.dataset.settingsAgain = "";
      again.textContent = "Try again";
      again.addEventListener("click", () => {
        wrong("");
        card.querySelector<HTMLElement>("[data-settings-cancel]")?.focus({ preventScroll: true });
        void load();
      });
      el("error").append(" ", again);
      return;
    }
    const start = accessOf(row());
    Object.assign(draft, { name: detail.name, description: detail.description, access: start.kind, role: start.role });
    el<HTMLInputElement>("name").value = detail.name;
    el<HTMLTextAreaElement>("about").value = detail.description;
    if (edits) for (const name of ["name", "about"]) el<HTMLInputElement>(name).disabled = false;
    paintCover();
    paintAccess();
    ready();
    if (edits && dialog.isOpen() && (document.activeElement === document.body || card.contains(document.activeElement))) el<HTMLInputElement>("name").focus({ preventScroll: true });
    cover = await coverLink(detail.coverPath).catch(() => null);
    coverLost = Boolean(detail.coverPath) && !cover;
    paintCover();
  };

  card.addEventListener("input", (event) => {
    const field = event.target as HTMLInputElement;
    if (field.matches("[data-settings-name]")) draft.name = field.value;
    else if (field.matches("[data-settings-about]")) draft.description = field.value;
    ready();
  });
  file.addEventListener("change", () => {
    const picked = file.files?.[0];
    file.value = "";
    if (!picked) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(picked.type)) return wrong("Use a JPEG, PNG or WebP picture.");
    if (picked.size > COVER_MAX_BYTES) return wrong("That picture is over 10 MB.");
    wrong("");
    if (own) URL.revokeObjectURL(own);
    own = URL.createObjectURL(picked);
    draft.coverFile = picked;
    draft.removeCover = false;
    paintCover();
  });
  card.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    if (button.matches("[data-settings-cancel]")) dialog.close();
    else if (button.matches("[data-settings-pick]")) file.click();
    else if (button.matches("[data-settings-clear]")) {
      if (own) URL.revokeObjectURL(own);
      own = null;
      draft.coverFile = null;
      draft.removeCover = true;
      paintCover();
      card.querySelector<HTMLElement>("[data-settings-pick]")?.focus();
    } else if (button.matches("[data-settings-guide]")) openRoleGuide();
    else if (button.dataset.settingsWho) {
      draft.access = button.dataset.settingsWho as "private" | "company";
      paintAccess();
      card.querySelector<HTMLElement>(`[data-settings-who="${draft.access}"]`)?.focus();
    } else if (button.dataset.settingsRole) {
      draft.role = button.dataset.settingsRole as "viewer" | "editor";
      paintAccess();
      card.querySelector<HTMLElement>(`[data-settings-role="${draft.role}"]`)?.focus();
    }
  });
  card.addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy || !detail || !save) return;
    const problem = settingsProblem(draft);
    if (problem) return wrong(problem);
    const changes = settingsChanges(row(), draft);
    if (!owner) delete changes.access;
    if (!Object.keys(changes).length) return dialog.close();
    busy = true;
    dialog.hold(true);
    save.disabled = true;
    save.innerHTML = busyLabelHtml("Save", "Saving…", true);
    wrong("");
    void saveProjectSettings(detail, changes).then(() => {
      dialog.hold(false);
      dialog.close();
      showHomeToast({ text: "Project settings saved" });
      saved();
    }, (error: unknown) => {
      busy = false;
      dialog.hold(false);
      save.textContent = "Save";
      ready();
      wrong(projectWords("Could not save that change", error));
    });
  });
  paintCover();
  paintAccess();
  if (!suiteState().userId) wrong("Sign in to change this project.");
  else {
    void load();
    void myCompany().catch(() => null).then((mine) => {
      company = mine;
      paintAccess();
    });
  }
}

function openRoleGuide(): void {
  const cell = (yes: boolean) => `<td>${yes ? `<span aria-label="Yes" role="img">${icon("sCheck", 13)}</span>` : '<span aria-label="No" role="img">–</span>'}</td>`;
  const dialog = openHomeDialog({
    title: "What can each role do?",
    width: 560,
    bodyHtml: `<table class="home-role-guide"><thead><tr><td></td><th scope="col">Owner</th><th scope="col">Editor</th><th scope="col">Viewer</th></tr></thead><tbody>${ROLE_GUIDE.map((each) => `<tr><th scope="row">${esc(each.can)}</th>${cell(each.owner)}${cell(each.editor)}${cell(each.viewer)}</tr>`).join("")}</tbody></table>`,
    footerHtml: '<button type="button" class="home-dialog-btn is-primary" data-done autofocus>Done</button>',
  });
  dialog.card.querySelector("[data-done]")?.addEventListener("click", dialog.close);
}
