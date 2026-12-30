import { busyLabelHtml, heldLabelHtml } from "../shell/busy-label.ts";
import { homeDialogEsc as esc, openHomeDialog } from "../shell/home-dialog.ts";
import { homeSelectHtml, syncHomeSelects } from "../shell/home-select.ts";
import type { SuiteProject } from "./suite-jobs.ts";

/**
 * "Send to Survey" and "Send to Walkthru" (KAL-1001 E54): the one Send window, with the same words in all
 * three apps (Survey's components/SuiteSendDialog.jsx). The job goes on its own ("No project") or into a
 * Project, and a new one can be made on the way. A Plot document already holds every Page of its job, so
 * there is no "What to send" here. The send itself is main.ts's; this is only its window.
 */
export type SendInput = {
  readonly app: "Survey" | "Walkthru";
  /** The job's name, under the heading. */
  readonly file: string;
  /** The Projects you can edit. */
  readonly projects: readonly SuiteProject[];
  /** The one the job is in, when you can edit it. */
  readonly projectId?: string;
  /** The job's own Project, when it is in your Archive (KAL-1055). */
  readonly away?: Promise<{ readonly id: string; readonly name: string } | null>;
  /** Take that Project out of Archive; what is wrong when it can't. */
  readonly restore?: (id: string) => Promise<{ project: SuiteProject } | { problem: string }>;
  /** Make a Project; what is wrong when it can't. */
  readonly create: (name: string) => Promise<{ project: SuiteProject } | { problem: string }>;
  /** Send was pressed: open the other app's tab now, while the press still counts. */
  readonly onSend?: () => void;
  /** It didn't go. */
  readonly onProblem?: () => void;
  /** Send the job: what went wrong, or null once it is on its way. */
  readonly send: (projectId: string | null) => Promise<string | null>;
  /** Signed out: the window offers a sign-in, and still the file. */
  readonly signIn?: () => void;
  /** Save the job as a file the other app opens, for a move with no internet: what went wrong, or null. */
  readonly saveFile: () => Promise<string | null>;
};

export const NEW_PROJECT = "new";
export const NO_PROJECT = "none";
/** Survey's projectNameRules.js. */
export const PROJECT_NAME_MAX = 255;
export const PROJECT_NAME_TAKEN = "A project with this name already exists. Please choose a different name.";

/** The name as it is kept: trimmed, one space at a time, with no marks that flip the reading order. */
export function cleanProjectName(value: string): string {
  return value.replace(/[\u202A-\u202E\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
}

export function projectNameTaken(name: string, projects: readonly SuiteProject[]): boolean {
  const key = cleanProjectName(name).toLowerCase();
  return projects.some((project) => cleanProjectName(project.name).toLowerCase() === key);
}

/** Why a send failed. No connection says so; the rest already speaks for itself. */
export function sendProblem(error: unknown, app: string, online = globalThis.navigator?.onLine !== false): string {
  const words = error instanceof Error ? error.message : String(error);
  return !online || /failed to fetch|networkerror|load failed|timed? ?out/i.test(words) ? `You're offline. Sending to ${app} needs a connection.` : words;
}

export function sendOptionsHtml(projects: readonly SuiteProject[], picked = NO_PROJECT): string {
  const option = (value: string, name: string) => `<option value="${esc(value)}"${value === picked ? " selected" : ""}>${esc(name)}</option>`;
  return `${option(NO_PROJECT, "No project")}${projects.map((project) => option(project.id, project.name)).join("")}${option(NEW_PROJECT, "New project…")}`;
}

/** The way without internet: the job as a file, carried over by hand. */
export function sendFileHtml(app: SendInput["app"]): string {
  return `<div class="send-file"><span>No internet? Save a file and open it in ${app} later.</span><button type="button" class="home-dialog-btn" data-send-file>Save file</button></div>`;
}

export function sendBodyHtml(projects: readonly SuiteProject[], picked?: string): string {
  return `<span class="home-dialog-label" aria-hidden="true">Project</span>
    ${homeSelectHtml(`<select id="send-project" data-send-project>${sendOptionsHtml(projects, picked)}</select>`, "Project")}
    <div data-send-new hidden><label class="home-dialog-label" for="send-name">Project name</label><input id="send-name" class="home-dialog-field" data-kind="name" data-send-name maxlength="${PROJECT_NAME_MAX}" autocomplete="off" spellcheck="false" /></div>
    <div class="send-away" data-send-away hidden></div>`;
}

/** The suite rules want this one in words (SUITE-RULES, The Share menu). */
const SENDING = '<span class="home-spinner" aria-hidden="true"></span><span>Sending…</span>';

/** The job's Project is in Archive: the crew's work is there, so sending without it starts a second job. */
export function awayHtml(name: string, restoring = false): string {
  return `<span>This document's project, “${esc(name)}”, is in Archive. Restore it to update the work that is there.</span>
    <button type="button" class="home-dialog-btn" data-send-restore>${busyLabelHtml("Restore", "Restoring…", restoring)}</button>`;
}

export function openSendDialog(input: SendInput): void {
  let projects = [...input.projects];
  let sending = false;
  let saving = false;
  let restoring = false;
  let away: { readonly id: string; readonly name: string } | null = null;
  /** The Project this window has just made: picked once the send stops, so a second try never makes another. */
  let madeId = "";
  let name: HTMLInputElement | null = null;
  const dialog = openHomeDialog({
    title: `Send to ${input.app}`,
    message: input.file,
    form: true,
    width: 420,
    className: "send-dialog",
    bodyHtml: `<div data-send-to ${input.signIn ? "hidden" : ""}>${sendBodyHtml(projects, projects.some((project) => project.id === input.projectId) ? input.projectId : undefined)}</div>${sendFileHtml(input.app)}`,
    // What went wrong stands beside the buttons, as in the Save windows.
    footerHtml: '<p class="send-problem" role="alert" data-send-problem></p><button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary send-go">Send</button>'.replace(">Send<", input.signIn ? ">Sign in<" : ">Send<"),
    // A stray press on the cover never throws typing away.
    scrimCloses: () => !name?.value,
  });
  const { card } = dialog;
  const pick = card.querySelector<HTMLSelectElement>("[data-send-project]")!;
  const fresh = card.querySelector<HTMLElement>("[data-send-new]")!;
  const wrong = card.querySelector<HTMLElement>("[data-send-problem]")!;
  const cancel = card.querySelector<HTMLButtonElement>("[data-home-dialog-cancel]")!;
  const go = card.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const field = card.querySelector<HTMLInputElement>("[data-send-name]")!;
  name = field;
  // The keys start on the Project, before anything is painted over it.
  const pickButton = card.querySelector<HTMLButtonElement>(".home-value-btn")!;
  (input.signIn ? go : pickButton).setAttribute("autofocus", "");
  const file = card.querySelector<HTMLButtonElement>("[data-send-file]")!;

  const isNew = () => pick.value === NEW_PROJECT;
  const awayBox = card.querySelector<HTMLElement>("[data-send-away]")!;
  const ready = () => !isNew() || cleanProjectName(field.value) !== "";
  const say = (problem: string) => {
    wrong.textContent = problem;
  };
  const busy = () => sending || saving || restoring;
  const paint = () => {
    fresh.hidden = !isNew();
    pick.disabled = field.disabled = cancel.disabled = file.disabled = busy();
    go.disabled = busy() || !ready();
    const back = awayBox.querySelector<HTMLButtonElement>("[data-send-restore]");
    if (back) back.disabled = busy();
    go.innerHTML = input.signIn ? busyLabelHtml("Sign in", "Signing in…", sending) : heldLabelHtml("Send", SENDING, sending);
    file.innerHTML = busyLabelHtml("Save file", "Saving…", saving);
    if (sending || saving) card.setAttribute("aria-busy", "true");
    else card.removeAttribute("aria-busy");
    dialog.hold(busy());
    syncHomeSelects(card);
  };
  /** The Project to send to, made first when it is a new one. */
  const target = async (): Promise<{ id: string | null } | { problem: string }> => {
    if (!isNew()) return { id: pick.value === NO_PROJECT ? null : pick.value };
    const typed = cleanProjectName(field.value);
    if (projectNameTaken(typed, projects)) return { problem: PROJECT_NAME_TAKEN };
    const made = await input.create(typed);
    if ("problem" in made) return made;
    projects = [made.project, ...projects];
    madeId = made.project.id;
    return { id: madeId };
  };

  const sayAway = () => {
    awayBox.hidden = !away;
    awayBox.innerHTML = away ? awayHtml(away.name, restoring) : "";
  };
  void input.away?.then((found) => {
    if (!found || !input.restore || !card.isConnected || projects.some((project) => project.id === found.id)) return;
    away = found;
    sayAway();
    paint();
  }).catch(() => undefined);
  awayBox.addEventListener("click", async (event) => {
    if (!away || busy() || !(event.target as Element).closest("[data-send-restore]")) return;
    restoring = true;
    say("");
    sayAway();
    paint();
    const back = await input.restore!(away.id).catch((error: unknown) => ({ problem: error instanceof Error ? error.message : String(error) }));
    restoring = false;
    if ("problem" in back) say(back.problem);
    else {
      projects = [back.project, ...projects.filter((project) => project.id !== back.project.id)];
      pick.innerHTML = sendOptionsHtml(projects, back.project.id);
      away = null;
    }
    sayAway();
    paint();
    (away ? awayBox.querySelector<HTMLButtonElement>("[data-send-restore]")! : go).focus({ preventScroll: true });
  });

  pick.addEventListener("change", () => {
    say("");
    paint();
    // Picking "New project…" is asking to type its name.
    if (isNew()) field.focus({ preventScroll: true });
  });
  field.addEventListener("input", () => {
    say("");
    paint();
  });
  cancel.addEventListener("click", () => dialog.close());
  card.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (input.signIn) {
      dialog.close();
      input.signIn();
      return;
    }
    if (busy() || !ready()) return;
    sending = true;
    input.onSend?.();
    say("");
    paint();
    // Every control is off now: the focus waits on the card, not on the page behind it.
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    let problem: string | null;
    try {
      const to = await target();
      problem = "problem" in to ? to.problem : await input.send(to.id);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    sending = false;
    dialog.hold(false);
    if (problem === null) {
      dialog.close();
      return;
    }
    input.onProblem?.();
    if (madeId) {
      pick.innerHTML = sendOptionsHtml(projects, madeId);
      field.value = "";
      madeId = "";
    }
    paint();
    say(problem);
    (isNew() ? field : go).focus({ preventScroll: true });
  });
  file.addEventListener("click", async () => {
    if (busy()) return;
    saving = true;
    say("");
    paint();
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    const problem = await input.saveFile().catch((error: unknown) => (error instanceof Error ? error.message : String(error)));
    saving = false;
    dialog.hold(false);
    if (problem === null) return dialog.close();
    paint();
    say(problem);
    file.focus({ preventScroll: true });
  });
  paint();
}
