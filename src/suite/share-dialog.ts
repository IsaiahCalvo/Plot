import { badInviteEmailsText, ownInviteEmailText, splitInviteEmails } from "../vendor/survey-feel/home/inviteSendSummary.js";
import { homeDialogEsc as esc, openHomeDialog, type HomeDialog } from "../shell/home-dialog.ts";
import { homeMenuPlace } from "../shell/home-menu-place.ts";
import { homeSelectHtml, syncHomeSelects } from "../shell/home-select.ts";
import { seePlansHtml } from "./plans.ts";
import { accessCountWords, accessRowsHtml, inviteBlocked, roleWord, sendWords, type AccessPerson, type AccessSort, type ProjectAccess, type SentInvite } from "./project-access.ts";
import { cleanProjectName, NEW_PROJECT, PROJECT_NAME_MAX, PROJECT_NAME_TAKEN, projectNameTaken } from "./send-dialog.ts";
import { cancelProjectInvite, createSuiteProject, inviteToProject, newProjectLink, readProjectAccess, removePerson, resendProjectInvite, setPersonRole, suiteState } from "./suite-account.ts";
import { inviteLink } from "./suite-projects.ts";
import type { ProjectInviteRole } from "./suite-invites.ts";
import type { SuiteProject } from "./suite-jobs.ts";

/**
 * Share: Survey's Document access dialog (home/AccessManagementModal.jsx) and its Invite dialog
 * (home/ShareModal.jsx), part for part (KAL-1001 E41). A Plot job has no people of its own: it is open to
 * everyone in the Survey Project it sits in. So the dialog has one row Survey's doesn't, the Project, and
 * the people, roles, invites and links under it are that Project's. To share one job and nothing else, New
 * project… makes a Project for it here, named after the job.
 */
export type ShareInput = {
  readonly name: string;
  /** The Project the job is in now, or "". */
  readonly projectId: string;
  /** The shared job's id, for when each person last opened it, or "" while it isn't shared. */
  readonly jobId: () => string;
  /** Put the job in a Project, or take it out (""): why it couldn't, or null. */
  readonly save: (projectId: string) => Promise<string | null>;
};

/** The longest note an invite email carries, as in Survey (INVITE_MESSAGE_MAX). */
export const INVITE_MESSAGE_MAX = 500;

export function shareBodyHtml(input: { projects: readonly SuiteProject[]; projectId: string; name?: string }): string {
  const editable = input.projects.filter((project) => project.role === "owner" || project.role === "editor" || project.id === input.projectId);
  const options = editable.map((project) => `<option value="${esc(project.id)}"${project.id === input.projectId ? " selected" : ""}>${esc(project.name)}</option>`).join("");
  return `<div class="access-project">
      <span class="access-project-word" aria-hidden="true">Project</span>
      ${homeSelectHtml(`<select id="access-project" data-access-project><option value="">Not shared</option>${options}<option value="${NEW_PROJECT}">New project…</option></select>`, "Project")}
      <button type="button" class="home-dialog-btn is-primary" data-access-save hidden>Save</button>
      <div class="access-new" data-access-new hidden><label for="access-new-name">Project name</label><input id="access-new-name" class="home-dialog-field" data-kind="name" data-access-name maxlength="${PROJECT_NAME_MAX}" autocomplete="off" spellcheck="false" value="${esc(cleanProjectName(input.name ?? "").slice(0, PROJECT_NAME_MAX))}" /></div>
      <p id="access-project-hint" data-access-hint></p>
    </div>
    <div class="access-bar"><strong data-access-people>People</strong><div class="access-sort"><span aria-hidden="true">Sort by</span>${homeSelectHtml('<select data-access-sort><option value="role">Role</option><option value="name">Name</option><option value="activity">Activity</option></select>', "Sort people by")}</div></div>
    <div class="access-grid access-head" aria-hidden="true"><span></span><span>Users</span><span>Role</span><span>Last opened</span><span></span></div>
    <ul class="access-list" aria-label="People with access" data-access-list></ul>
    <p class="access-said" role="status" data-access-said hidden></p>`;
}

/** What the Project row says under it. */
export function projectHint(picked: string, saved: string): string {
  if (picked === NEW_PROJECT) return saved ? "Save to make this Project and move the job into it. Then invite people." : "Save to make this Project with the job in it. Then invite people.";
  if (picked !== saved) return picked ? "Save to share this job with everyone in the Project." : "Save to take this job out of its Project. The people in it stop seeing it.";
  if (picked) return "Everyone in this Project can open this job in Plot.";
  return "Only on this computer. Pick a Project, or New project… to share this job alone.";
}

let open: HomeDialog | null = null;

export function showShareDialog(input: ShareInput): void {
  if (open?.isOpen()) return;
  let saved = input.projectId;
  let access: ProjectAccess | null = null;
  let sort: AccessSort = "role";
  let linksOpen = false;
  let busy = false;
  let asked = 0;

  const dialog = openHomeDialog({
    eyebrow: "Document access",
    title: input.name,
    width: 620,
    className: "access-dialog",
    bodyHtml: shareBodyHtml({ projects: suiteState().projects, projectId: saved, name: input.name }),
    footerHtml: '<span class="home-access-count" data-access-count></span><button type="button" class="home-dialog-btn" data-access-done>Done</button>',
    onClose: () => {
      closeMenu();
      if (open === dialog) open = null;
    },
  });
  open = dialog;
  const card = dialog.card;
  const part = <T extends HTMLElement>(name: string): T => card.querySelector<T>(`[data-access-${name}]`)!;
  const invite = document.createElement("button");
  invite.type = "button";
  invite.className = "home-dialog-btn is-primary";
  invite.dataset.accessInvite = "";
  invite.textContent = "Invite";
  card.querySelector("[data-home-dialog-close]")!.before(invite);

  /** What the Project setting shows and takes the keys on (home-select.ts). */
  const projectButton = () => card.querySelector<HTMLButtonElement>(".access-project .home-value-btn")!;
  const project = () => suiteState().projects.find((each) => each.id === saved);
  const owns = () => project()?.role === "owner";
  const say = (words: string, wrong = false): void => {
    const said = part("said");
    said.hidden = !words;
    said.textContent = words;
    said.classList.toggle("is-wrong", wrong);
  };

  /** Only you, while the job is on this computer alone. */
  const alone = (): ProjectAccess => {
    const me = suiteState();
    return { creator: me.userId ?? "", invites: [], people: [{ userId: me.userId ?? "", name: me.name ?? "", email: me.email ?? "", role: "owner" }] };
  };

  const paint = (): void => {
    const list = part("list");
    const shown = saved ? access : alone();
    const held = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement.closest<HTMLElement>("[data-access-row]")?.dataset.accessRow : undefined;
    list.innerHTML = shown
      ? accessRowsHtml(shown, { me: suiteState().userId ?? "", sort, linksOpen, linkUrl: (token) => inviteLink(token), local: !saved })
      : [0, 1].map(() => '<li class="access-row access-grid is-loading" aria-hidden="true"><span></span><span></span><span></span></li>').join("");
    if (held) list.querySelector<HTMLElement>(`[data-access-menu="${CSS.escape(held)}"]`)?.focus({ preventScroll: true });
    part("people").textContent = shown ? `People (${shown.people.length})` : "People";
    part("count").textContent = shown ? accessCountWords(shown) : "";
    const pick = part<HTMLSelectElement>("project").value;
    part("save").hidden = pick === saved;
    part("new").hidden = pick !== NEW_PROJECT;
    if (!busy) part<HTMLButtonElement>("save").disabled = pick === NEW_PROJECT && !cleanProjectName(part<HTMLInputElement>("name").value);
    part("hint").textContent = projectHint(pick, saved);
    syncHomeSelects(card);
    const why = !saved ? "Pick a Project first" : owns() ? "" : "Only the Project's owner can invite people";
    invite.setAttribute("aria-disabled", String(Boolean(why)));
    if (why) invite.dataset.tip = why;
    else delete invite.dataset.tip;
  };

  const load = async (): Promise<void> => {
    const ask = ++asked;
    if (!saved) return paint();
    const answer = await readProjectAccess(saved, input.jobId());
    if (ask !== asked || !dialog.isOpen()) return;
    if ("problem" in answer) {
      say(answer.problem, true);
      if (!access) {
        const list = part("list");
        const held = list.contains(document.activeElement);
        list.innerHTML = '<li class="access-none"><button type="button" class="home-dialog-btn" data-access-again>Try again</button></li>';
        const again = list.querySelector<HTMLButtonElement>("[data-access-again]")!;
        again.addEventListener("click", () => {
          say("");
          list.tabIndex = -1;
          list.focus({ preventScroll: true });
          paint();
          void load();
        });
        if (held || document.activeElement === list) again.focus({ preventScroll: true });
      }
      return;
    }
    access = answer;
    paint();
  };

  /** Run one change, say what it did, and read the list again. */
  const change = async (work: () => Promise<string | null>, done: string): Promise<void> => {
    if (busy) return;
    busy = true;
    say("");
    const problem = await work();
    busy = false;
    if (!dialog.isOpen()) return;
    say(problem ?? done, problem !== null);
    if (problem === null) await load();
  };

  const copy = (words: string, done: string): void => {
    void navigator.clipboard.writeText(words).then(() => say(done), () => say("Plot couldn't copy it. Try again.", true));
  };

  const personItems = (person: AccessPerson): MenuRow[] => {
    const lastOwner = person.role === "owner" && (access?.people.filter((each) => each.role === "owner").length ?? 0) <= 1;
    const why = !owns() ? "Only the Project's owner can change people" : lastOwner ? "At least one owner must remain" : "";
    const fixed = !saved || person.userId === access?.creator;
    const who = person.email || person.name || "them";
    return [
      ...(fixed ? [] : (["owner", "editor", "viewer"] as const).filter((role) => role !== person.role).map((role): MenuRow => ({ label: `Make ${role}`, why, run: () => void change(() => setPersonRole(saved, person.userId, role), `Updated ${who} to ${roleWord(role)}.`) }))),
      { label: "Copy email", why: person.email ? "" : "No email to copy", run: () => copy(person.email, "Email copied.") },
      ...(fixed ? [] : [{ label: "Remove access", danger: true, why, run: () => void change(() => removePerson(saved, person.userId), `Removed ${who}.`) } satisfies MenuRow]),
    ];
  };

  const rowItems = (key: string): MenuRow[] => {
    const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
    if (kind === "person") {
      const person = (saved ? access : alone())?.people.find((each) => each.userId === id);
      return person ? personItems(person) : [];
    }
    const row = access?.invites.find((each) => each.id === id);
    if (!row) return [];
    if (kind === "link") {
      return [
        { label: "Copy link", run: () => copy(inviteLink(row.token), "Link copied.") },
        { label: "Revoke link", danger: true, run: () => void change(() => cancelProjectInvite(row.id), "Link revoked.") },
      ];
    }
    return [
      {
        label: "Resend invite", run: () => void change(async () => {
          const answer = await resendProjectInvite(row.id, project()?.name ?? "");
          return "problem" in answer ? answer.problem : answer.emailed ? null : answer.note;
        }, `Invite to ${row.email} resent.`),
      },
      { label: "Revoke invite", danger: true, run: () => void change(() => cancelProjectInvite(row.id), "Invite revoked.") },
    ];
  };

  part("project").addEventListener("change", (event) => {
    say("");
    paint();
    if ((event.target as HTMLSelectElement).value !== NEW_PROJECT) return;
    part<HTMLInputElement>("name").focus({ preventScroll: true });
    part<HTMLInputElement>("name").select();
  });
  part("name").addEventListener("input", () => {
    say("");
    paint();
  });
  part("name").addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    part("save").click();
  });
  part("sort").addEventListener("change", (event) => {
    sort = (event.target as HTMLSelectElement).value as AccessSort;
    paint();
  });
  part("save").addEventListener("click", async () => {
    if (busy) return;
    const pick = part<HTMLSelectElement>("project");
    const save = part<HTMLButtonElement>("save");
    const name = part<HTMLInputElement>("name");
    const typed = cleanProjectName(name.value);
    if (pick.value === NEW_PROJECT && projectNameTaken(typed, suiteState().projects)) return say(PROJECT_NAME_TAKEN, true);
    busy = true;
    dialog.hold(true);
    pick.disabled = true;
    save.disabled = true;
    name.disabled = true;
    syncHomeSelects(card);
    save.innerHTML = '<span class="home-spinner" aria-hidden="true"></span>Saving…';
    say("");
    let problem: string | null = null;
    if (pick.value === NEW_PROJECT) {
      const made = await createSuiteProject(typed);
      if ("problem" in made) problem = made.problem;
      else {
        // It is in the list from now on, so a second try never makes another.
        const row = new Option(made.project.name, made.project.id);
        pick.add(row, pick.options.length - 1);
        pick.value = made.project.id;
      }
    }
    problem ??= await input.save(pick.value);
    busy = false;
    dialog.hold(false);
    pick.disabled = false;
    save.disabled = false;
    name.disabled = false;
    save.textContent = "Save";
    if (problem) {
      paint();
      return say(problem, true);
    }
    saved = pick.value;
    access = null;
    paint();
    projectButton().focus();
    say(saved ? `${input.name} is shared in ${project()?.name ?? "the Project"}.` : `${input.name} is only on this computer now.`);
    await load();
  });
  part("done").addEventListener("click", dialog.close);
  invite.addEventListener("click", () => {
    if (!saved) {
      say("Pick a Project first. The people you invite join it and see every job in it. To share this job alone, pick New project….");
      projectButton().focus();
      return;
    }
    const now = project();
    if (now && owns()) showInviteDialog(now, access, () => void load());
    else say("Only the Project's owner can invite people. Ask them to invite who you need.", true);
  });
  part("list").addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-access-links]")) {
      linksOpen = !linksOpen;
      paint();
      card.querySelector<HTMLElement>("[data-access-links]")?.focus();
      return;
    }
    const button = target?.closest<HTMLButtonElement>("[data-access-menu]");
    if (button) openMenu(button, rowItems(button.dataset.accessMenu!));
  });
  card.querySelector(".home-dialog-body")!.addEventListener("scroll", closeMenu, true);
  // Where the work starts: the people of a shared job, else the Project to share it in.
  (saved && owns() ? invite : projectButton()).setAttribute("autofocus", "");
  paint();
  void load();
}

/** Survey's Invite dialog: one role for the link and the emails, the link, the addresses, a note. */
export function inviteBodyHtml(blocked: string): string {
  return `<div class="access-permission"><span class="home-dialog-label" aria-hidden="true">Permission</span>${homeSelectHtml('<select id="access-role" data-invite-role><option value="viewer">Viewer</option><option value="editor">Editor</option><option value="owner">Owner</option></select>', "Permission")}</div>
    <section><h3 class="home-dialog-label">Invite link</h3>
      <div class="access-link-line"><output class="access-link-box" data-invite-link>No link yet</output><button type="button" class="home-dialog-btn" data-invite-copy${blocked ? " disabled" : ""}>Copy link</button></div>
      <p class="access-hint" data-invite-words></p></section>
    <section><label class="home-dialog-label" for="access-emails">Invite by email</label>
      <textarea id="access-emails" class="access-text" data-kind="text" data-invite-emails rows="3" placeholder="name@example.com, name@example.com" autofocus></textarea>
      <p class="access-hint" data-invite-hint></p></section>
    <section><div class="access-label-line"><label class="home-dialog-label" for="access-message">Message (optional)</label><span data-invite-count>0/${INVITE_MESSAGE_MAX}</span></div>
      <textarea id="access-message" class="access-text" data-kind="text" data-invite-message rows="2" maxlength="${INVITE_MESSAGE_MAX}" placeholder="Add a note to the invite email"></textarea>
      <p class="access-hint">Shows in the email as a note from you. Shift+Enter sends.</p></section>
    <div class="access-notice is-wrong" role="alert" data-invite-notice${blocked ? "" : " hidden"}>${esc(blocked)}${blocked ? seePlansHtml() : ""}</div>`;
}

function showInviteDialog(project: SuiteProject, access: ProjectAccess | null, onClose: () => void): void {
  const inside = new Set((access?.people ?? []).map((person) => person.email.toLowerCase()));
  const invited = new Set((access?.invites ?? []).map((each) => each.email).filter(Boolean));
  const blocked = suiteState().walkthruPlan ? "" : inviteBlocked(suiteState().tier);
  const dialog = openHomeDialog({
    eyebrow: "Share project",
    title: project.name,
    width: 440,
    className: "access-invite",
    form: true,
    bodyHtml: inviteBodyHtml(blocked),
    footerHtml: '<button type="button" class="home-dialog-btn" data-home-dialog-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" data-invite-send disabled></button>',
    scrimCloses: () => !emails.value.trim() && !message.value.trim(),
    onClose,
  });
  const part = <T extends HTMLElement>(name: string): T => dialog.card.querySelector<T>(`[data-invite-${name}]`)!;
  const emails = part<HTMLTextAreaElement>("emails");
  const message = part<HTMLTextAreaElement>("message");
  const send = part<HTMLButtonElement>("send");
  const copy = part<HTMLButtonElement>("copy");
  let busy = false;

  const role = (): ProjectInviteRole => {
    const picked = part<HTMLSelectElement>("role").value;
    return picked === "owner" || picked === "editor" ? picked : "viewer";
  };
  const words = (): void => {
    part("words").textContent = `The first person to open this link joins as ${role()}. Copy a new link for each person.`;
    part("hint").textContent = `Separate addresses with commas. They get an email with a link to join as ${role()}, and then see every job in the Project.`;
    send.innerHTML = busy ? '<span class="home-spinner" aria-hidden="true"></span>Sending invite…' : `Send ${role()} invite`;
    send.disabled = busy || Boolean(blocked) || !emails.value.trim();
    copy.disabled = busy || Boolean(blocked);
    syncHomeSelects(dialog.card);
  };
  const say = (text: string, good: boolean, lines: readonly string[] = []): void => {
    const notice = part("notice");
    notice.hidden = !text;
    notice.className = `access-notice ${good ? "is-good" : "is-wrong"}`;
    notice.innerHTML = `${esc(text)}${lines.length ? `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : ""}`;
    notice.scrollIntoView({ block: "nearest" });
  };
  const work = async (run: () => Promise<void>): Promise<void> => {
    if (busy || blocked) return;
    busy = true;
    dialog.hold(true);
    words();
    say("", true);
    await run().catch(() => say("Plot couldn't reach Survey. Check your connection and try again.", false));
    busy = false;
    dialog.hold(false);
    words();
  };

  part("role").addEventListener("change", words);
  emails.addEventListener("input", words);
  message.addEventListener("input", () => { part("count").textContent = `${message.value.length}/${INVITE_MESSAGE_MAX}`; });
  dialog.card.querySelector("[data-home-dialog-cancel]")!.addEventListener("click", dialog.close);
  copy.addEventListener("click", () => void work(async () => {
    const answer = await newProjectLink(project.id, role());
    if ("problem" in answer) return say(answer.problem, false);
    const url = inviteLink(answer.token);
    const box = part("link");
    box.textContent = url;
    box.classList.add("is-made");
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = "Copied";
      window.setTimeout(() => { copy.textContent = "Copy link"; }, 1800);
      say(`Link copied. The first person to open it joins as ${role()}.`, true);
    } catch {
      say("The link is made, but Plot couldn't copy it. Select the link and copy it yourself.", false);
    }
  }));
  const submit = (): void => {
    const { emails: list, bad } = splitInviteEmails(emails.value);
    const wrong = badInviteEmailsText(bad) || (list.length ? ownInviteEmailText(list, suiteState().email) : "Enter at least one valid email.");
    if (wrong) return say(wrong, false);
    void work(async () => {
      const sent: SentInvite[] = [];
      for (const email of list) {
        if (inside.has(email) || invited.has(email)) {
          sent.push({ email, sent: false, words: inside.has(email) ? "Already in this Project." : "Already invited. Close this, then press Resend invite in their row's menu." });
          continue;
        }
        const answer = await inviteToProject({ projectId: project.id, projectName: project.name, email, role: role(), message: message.value });
        sent.push("problem" in answer ? { email, sent: false, words: answer.problem } : { email, sent: answer.emailed, words: answer.note });
        if (!("problem" in answer)) invited.add(email);
      }
      const result = sendWords(sent, role());
      if (result.good) {
        emails.value = "";
        message.value = "";
        part("count").textContent = `0/${INVITE_MESSAGE_MAX}`;
      }
      say(result.words, result.good, result.lines);
    });
  };
  dialog.card.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });
  dialog.card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.shiftKey || !(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    submit();
  });
  words();
}

type MenuRow = { readonly label: string; readonly run: () => void; readonly danger?: boolean; /** Why it can't be used now. */ readonly why?: string };

let menu: { el: HTMLElement; button: HTMLElement; off: () => void } | null = null;

function closeMenu(): void {
  if (!menu) return;
  const { el, button, off } = menu;
  menu = null;
  off();
  button.setAttribute("aria-expanded", "false");
  if (el.contains(document.activeElement)) button.focus({ preventScroll: true });
  el.remove();
}

/** A row's More menu. It is fixed to the window, inside the dialog, so the list never clips it and the keys stay in. */
function openMenu(button: HTMLButtonElement, rows: readonly MenuRow[]): void {
  const again = menu?.button === button;
  closeMenu();
  if (again || !rows.length) return;
  const el = document.createElement("div");
  el.className = "access-menu";
  el.setAttribute("role", "menu");
  el.setAttribute("aria-label", button.getAttribute("aria-label") ?? "More");
  el.innerHTML = rows.map((row, index) => `${row.danger && index ? '<div class="access-menu-line" role="separator"></div>' : ""}<button type="button" role="menuitem" tabindex="-1" class="access-menu-item${row.danger ? " is-danger" : ""}" data-access-item="${index}"${row.why ? ` aria-disabled="true" data-tip="${esc(row.why)}" data-tip-side="left"` : ""}><span>${esc(row.label)}</span></button>`).join("");
  button.closest(".home-dialog")!.append(el);
  const box = button.getBoundingClientRect();
  const at = homeMenuPlace({ kind: "button", top: box.top, bottom: box.bottom, right: box.right }, { width: el.offsetWidth, height: el.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
  el.style.left = `${at.left}px`;
  el.style.top = `${at.top}px`;
  const items = [...el.querySelectorAll<HTMLButtonElement>("[role=menuitem]")];
  const press = (event: PointerEvent): void => {
    if (event.target instanceof Node && !el.contains(event.target) && !button.contains(event.target)) closeMenu();
  };
  // On the window, before the dialog's own keys: Escape shuts the menu first, and the arrows walk its rows.
  const key = (event: KeyboardEvent): void => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === "Escape" || event.key === "Tab") closeMenu();
    else if (step) items[(items.indexOf(document.activeElement as HTMLButtonElement) + step + items.length) % items.length]?.focus();
    else if (event.key === "Home") items[0]?.focus();
    else if (event.key === "End") items.at(-1)?.focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("pointerdown", press, true);
  window.addEventListener("keydown", key, true);
  menu = {
    el, button, off: () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", key, true);
    },
  };
  button.setAttribute("aria-expanded", "true");
  el.addEventListener("click", (event) => {
    event.stopPropagation();
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-access-item]") : null;
    const row = item && rows[Number(item.dataset.accessItem)];
    if (!row || row.why) return;
    closeMenu();
    row.run();
  });
  items[0]?.focus({ preventScroll: true });
}
