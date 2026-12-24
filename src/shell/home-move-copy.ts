import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { matchesHomeSearch } from "./home-ledger.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * Survey's Move or copy (BulkModals.jsx MoveCopyModal, KAL-988): the file's
 * name (or how many) under "Move or copy", Move and Copy side by side, a line
 * on what each does, then the projects as rows. Nothing is picked for you, the
 * project it is in already is off for a move, and "Move here" waits for a
 * pick. It stays up while the files go and says in place what went wrong.
 */
export type MoveCopyMode = "move" | "copy";

export type MoveCopyInput = {
  readonly mode: MoveCopyMode;
  readonly count: number;
  readonly name: string;
  readonly projects: readonly { readonly id: string; readonly name: string; readonly here: boolean }[];
  readonly run: (projectId: string, mode: MoveCopyMode) => Promise<void>;
};

const EXPLAIN: Record<MoveCopyMode, string> = {
  move: "Moves the documents into the chosen project.",
  copy: "Copies the documents into the chosen project; originals stay where they are.",
};

/** Past this many projects the list has a search over it. */
export const SEARCH_PAST = 8;

/** The list of projects for a mode and a pick, for the dialog and its tests. */
export function moveCopyRowsHtml(projects: MoveCopyInput["projects"], mode: MoveCopyMode, picked: string | null, query = ""): string {
  if (!projects.length) return `<p class="home-pick-none">No projects to ${mode} into.</p>`;
  const shown = projects.filter((project) => matchesHomeSearch(project.name, [], query));
  if (!shown.length) return `<p class="home-pick-none" role="status">No projects match. <button type="button" class="home-pick-clear" data-pick-clear>Clear search</button></p>`;
  return shown.map((project) => {
    const here = mode === "move" && project.here;
    return `<button type="button" class="home-pick-row" data-pick-project="${esc(project.id)}" aria-pressed="${picked === project.id && !here}"${here ? " disabled" : ""}>${esc(project.name)}${here ? " (it is here now)" : ""}</button>`;
  }).join("");
}

export function openMoveCopyDialog(input: MoveCopyInput): void {
  let mode = input.mode;
  let picked: string | null = null;
  let busy = false;
  let query = "";
  const seg = (value: MoveCopyMode, label: string) => `<button type="button" role="radio" aria-checked="${mode === value}" tabindex="${mode === value ? 0 : -1}" data-pick-mode="${value}">${label}</button>`;
  const dialog = openHomeDialog({
    title: input.count === 1 && input.name ? input.name : `${input.count} ${input.count === 1 ? "document" : "documents"}`,
    eyebrow: "Move or copy",
    className: "home-move-copy",
    width: 420,
    bodyHtml: `<div class="home-seg" role="radiogroup" aria-label="Move or copy">${seg("move", "Move")}${seg("copy", "Copy")}</div>
      <p class="home-pick-explain" data-pick-explain>${EXPLAIN[mode]}</p>
      ${input.projects.length > SEARCH_PAST ? '<input type="text" role="searchbox" enterkeyhint="search" class="home-dialog-field" data-kind="search" data-pick-search aria-label="Search projects" placeholder="Search projects" autocomplete="off" spellcheck="false">' : ""}
      <p class="home-pick-error" role="alert" data-pick-error hidden></p>
      <div><div class="home-pick-label">Destination project</div><div class="home-pick-list" data-pick-list>${moveCopyRowsHtml(input.projects, mode, picked)}</div></div>`,
    footerHtml: `<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="button" class="home-dialog-btn is-primary" data-pick-go disabled></button>`,
  });
  const { card } = dialog;
  const go = card.querySelector<HTMLButtonElement>("[data-pick-go]")!;
  const error = card.querySelector<HTMLElement>("[data-pick-error]")!;
  const list = card.querySelector<HTMLElement>("[data-pick-list]")!;
  const field = card.querySelector<HTMLInputElement>("[data-pick-search]");
  const paintList = () => { list.innerHTML = moveCopyRowsHtml(input.projects, mode, picked, query); };
  const search = (next: string) => {
    // The list keeps the height it opened with, so a search moves no button.
    if (!list.style.minHeight) list.style.minHeight = `${list.offsetHeight}px`;
    query = next;
    paintList();
  };
  field?.addEventListener("input", () => search(field.value));
  const sync = () => {
    const doing = mode === "move" ? "Moving…" : "Copying…";
    go.innerHTML = busy ? `<span class="home-spinner" aria-hidden="true"></span><span>${doing}</span>` : `<span>${mode === "move" ? "Move here" : "Copy here"}</span>`;
    go.disabled = busy || !picked || (mode === "move" && input.projects.some((project) => project.id === picked && project.here));
    for (const button of card.querySelectorAll<HTMLButtonElement>("[data-pick-mode], [data-home-dialog-cancel]")) button.disabled = busy;
  };
  const setMode = (next: MoveCopyMode) => {
    if (next === mode || busy) return;
    mode = next;
    for (const button of card.querySelectorAll<HTMLElement>("[data-pick-mode]")) {
      const on = button.dataset.pickMode === mode;
      button.setAttribute("aria-checked", String(on));
      button.tabIndex = on ? 0 : -1;
    }
    card.querySelector("[data-pick-explain]")!.textContent = EXPLAIN[mode];
    paintList();
    sync();
  };
  card.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const next = target?.closest<HTMLElement>("[data-pick-mode]")?.dataset.pickMode;
    if (next === "move" || next === "copy") setMode(next);
    if (field && target?.closest("[data-pick-clear]")) {
      field.value = "";
      search("");
      field.focus();
    }
    const row = target?.closest<HTMLButtonElement>("[data-pick-project]");
    if (row && !busy) {
      picked = row.dataset.pickProject ?? null;
      for (const each of card.querySelectorAll<HTMLElement>("[data-pick-project]")) each.setAttribute("aria-pressed", String(each === row));
      sync();
    }
  });
  // The arrows, Home and End move the focus along the two; Enter or Space picks (Survey's ButtonGroup).
  card.querySelector(".home-seg")!.addEventListener("keydown", (event) => {
    const key = (event as KeyboardEvent).key;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const all = [...card.querySelectorAll<HTMLElement>("[data-pick-mode]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = key === "Home" ? 0 : key === "End" ? all.length - 1 : (at + (key === "ArrowRight" || key === "ArrowDown" ? 1 : all.length - 1)) % all.length;
    all[to]?.focus();
  });
  card.querySelector("[data-home-dialog-cancel]")!.addEventListener("click", () => dialog.close());
  go.addEventListener("click", () => {
    if (!picked || busy) return;
    busy = true;
    error.hidden = true;
    dialog.hold(true);
    sync();
    void input.run(picked, mode).then(() => {
      dialog.hold(false);
      dialog.close();
    }, (reason: unknown) => {
      busy = false;
      dialog.hold(false);
      const said = failureWords(`Plot couldn't ${mode} the documents`, reason).replace(/[.\s]*$/, ".");
      error.textContent = /try again/i.test(said) ? said : `${said} Try again.`;
      error.hidden = false;
      sync();
    });
  });
  sync();
}
