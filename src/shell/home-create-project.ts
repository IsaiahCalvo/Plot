import "../styles/home-project-settings.css";
import { openHomeDialog, homeDialogEsc as esc } from "./home-dialog.ts";
import { showHomeToast } from "./home-toast.ts";
import { icon } from "./icons.ts";
import { projectWords } from "../suite/suite-projects.ts";
import { PROJECT_NAME_MAX, projectNameProblem } from "../vendor/survey-feel/home/projectNameRules.js";

/**
 * Create project, Survey's dialog (CreateProjectModal.jsx, KAL-1001 A90 and
 * A76): a name, and PDFs if there are any. `create` makes it; what it throws
 * shows in the dialog, and everything typed stays.
 */
export function openCreateProject(input: { onDevice: boolean; create: (name: string, files: readonly File[]) => Promise<void> }): void {
  if (document.querySelector("[data-create-project]")) return;
  let files: File[] = [];
  let busy = false;
  const dialog = openHomeDialog({
    title: "Create project",
    message: "Add PDFs now or start with an empty project.",
    width: 440,
    form: true,
    className: "home-create-project",
    bodyHtml: `<label><span class="home-dialog-label">Project name</span><input class="home-dialog-field" data-kind="name" type="text" maxlength="${PROJECT_NAME_MAX}" autocomplete="off" spellcheck="false" data-create-name autofocus /></label>
      <div class="home-create-files"><span class="home-dialog-label" id="home-create-files">PDF files (optional)</span><button type="button" class="home-dialog-btn" data-create-pick aria-labelledby="home-create-files home-create-pick">${icon("sPlus", 13)}<span id="home-create-pick">Choose PDFs</span></button><input type="file" data-kind="file" accept="application/pdf,.pdf" multiple hidden data-create-input /></div>
      <ul class="home-create-list" aria-label="Selected PDF files" data-create-list hidden></ul>
      ${input.onDevice ? '<p class="home-create-note">You are not signed in, so this project stays on this device. Sign in to share it and open it anywhere.</p>' : ""}
      <p class="home-settings-error" role="alert" data-create-error hidden></p>`,
    footerHtml: '<button type="button" class="home-dialog-btn" data-create-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" data-create-go disabled>Create project</button>',
    scrimCloses: () => !name.value && !files.length,
  });
  const { card } = dialog;
  card.setAttribute("data-create-project", "");
  const el = <T extends HTMLElement = HTMLElement>(part: string) => card.querySelector<T>(`[data-create-${part}]`)!;
  const name = el<HTMLInputElement>("name");
  const pick = el<HTMLButtonElement>("pick");
  const cancel = el<HTMLButtonElement>("cancel");
  const go = el<HTMLButtonElement>("go");
  const chosen = el<HTMLInputElement>("input");
  const wrong = (words: string) => {
    el("error").hidden = !words;
    el("error").textContent = words;
  };
  const paint = (): void => {
    go.disabled = busy || !name.value.trim();
    cancel.disabled = pick.disabled = name.disabled = busy;
    go.innerHTML = busy ? '<span class="home-spinner" aria-hidden="true"></span><span>Creating project…</span>' : "Create project";
    card.querySelector("#home-create-pick")!.textContent = files.length ? "Add more PDFs" : "Choose PDFs";
    const list = el("list");
    list.hidden = !files.length;
    list.innerHTML = files.map((file, at) => `<li><span>${esc(file.name)}</span><button type="button" class="home-icon-btn" data-create-drop="${at}" aria-label="Remove ${esc(file.name)}"${busy ? " disabled" : ""}>${icon("sClose", 13)}</button></li>`).join("");
  };
  name.addEventListener("input", () => {
    wrong("");
    paint();
  });
  pick.addEventListener("click", () => chosen.click());
  cancel.addEventListener("click", dialog.close);
  chosen.addEventListener("change", () => {
    const picked = [...(chosen.files ?? [])];
    chosen.value = "";
    const pdfs = picked.filter((file) => /\.pdf$/i.test(file.name) || file.type === "application/pdf");
    wrong(pdfs.length < picked.length ? "Only PDF files can go in here." : "");
    files = [...files, ...pdfs];
    paint();
  });
  el("list").addEventListener("click", (event) => {
    const at = (event.target as Element).closest<HTMLElement>("[data-create-drop]")?.dataset.createDrop;
    if (at === undefined || busy) return;
    files = files.filter((_, index) => index !== Number(at));
    paint();
    pick.focus();
  });
  card.addEventListener("submit", (event) => {
    event.preventDefault();
    if (go.disabled) return;
    const problem = projectNameProblem(name.value);
    if (problem) return wrong(problem);
    busy = true;
    dialog.hold(true);
    wrong("");
    paint();
    const called = name.value.replace(/\s+/g, " ").trim();
    void input.create(called, files).then(() => {
      dialog.hold(false);
      dialog.close();
      showHomeToast({ text: `Created ${called}` });
    }, (error: unknown) => {
      busy = false;
      dialog.hold(false);
      paint();
      wrong(projectWords("Couldn’t create the project", error));
      name.focus();
    });
  });
}
