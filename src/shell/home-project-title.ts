import { PROJECT_NAME_MAX } from "../vendor/survey-feel/home/projectNameRules.js";

/**
 * The picked project's name, renamed where it stands, as Survey's
 * (ProjectsFolderTree.jsx projectNameField, KAL-988): the title is a field as
 * wide as its words; typing brings Cancel and Save under it,
 * Enter saves, Escape backs out, and leaving the field saves nothing.
 */
let draft: { id: string; value: string } | null = null;

export function bindProjectTitle(project: { readonly id: string; readonly name: string }, save: (name: string) => void): void {
  const title = document.querySelector<HTMLElement>(".home-project-detail .home-detail-title");
  if (!title) return;
  if (draft && draft.id !== project.id) draft = null;
  const field = document.createElement("input");
  field.className = "home-title-input";
  field.dataset.kind = "text";
  field.setAttribute("aria-label", "Project name");
  field.dataset.tip = "Click to rename";
  field.dataset.homeProjectTitle = "";
  field.maxLength = PROJECT_NAME_MAX;
  field.size = 1;
  field.autocomplete = "off";
  field.spellcheck = false;
  field.value = draft?.value ?? project.name;
  const wide = document.createElement("span");
  wide.className = "home-title-field";
  wide.dataset.value = field.value;
  wide.append(field);
  title.replaceChildren(wide);

  const buttons = (): void => {
    const name = field.value.trim();
    const changed = Boolean(draft && name && name !== project.name);
    let row = document.querySelector<HTMLElement>("[data-home-title-save]");
    if (!row) {
      row = document.createElement("span");
      row.className = "home-title-save";
      row.dataset.homeTitleSave = "";
      row.innerHTML = `<button type="button" class="p-btn">Cancel</button><button type="button" class="p-btn is-primary">Save</button>`;
      const [cancel, keep] = row.querySelectorAll("button");
      cancel!.addEventListener("click", back);
      keep!.addEventListener("click", commit);
      title.parentElement?.append(row);
    }
    row.hidden = !changed;
  };
  const back = (): void => {
    draft = null;
    field.value = project.name;
    wide.dataset.value = project.name;
    buttons();
  };
  const commit = (): void => {
    const name = field.value.trim();
    if (!name || name === project.name) {
      back();
      return;
    }
    draft = null;
    save(name);
  };
  field.addEventListener("input", () => {
    draft = { id: project.id, value: field.value };
    wide.dataset.value = field.value;
    buttons();
  });
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    field.blur();
    if (event.key === "Enter") commit();
    else back();
  });
  field.addEventListener("dblclick", () => field.select());
  buttons();
}
