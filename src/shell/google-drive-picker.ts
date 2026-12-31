/**
 * Google Drive in New / Import and in Share (KAL-916), through the Kal Voe
 * account (src/suite/google-drive.ts): the same Google sign-in Survey and
 * Walkthru use, so it needs no Google keys of Plot's own. The list shows the
 * files the suite's apps share with Google (drive.file); files made elsewhere
 * are downloaded first and uploaded from this device.
 */
import "../styles/onedrive.css";
import { openHomeDialog, type HomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { suiteState } from "../suite/suite-account.ts";
import {
  connectGoogle, downloadGoogleFile, googleConnected, googleLink, GOOGLE_SAVE_FOLDER, listGoogleFiles, needsConnect, saveToGoogleDrive, unlinkGoogle,
  type GoogleFile, type GoogleLink,
} from "../suite/google-drive.ts";

let known: boolean | null = null;
/** Whose answer `known` is: another account in this tab asks again. */
let knownFor: string | null = null;
const userId = (): string | null => suiteState().userId ?? null;
function learn(answer: boolean | null): void {
  known = answer;
  knownFor = userId();
}
const linked = (): boolean | null => (knownFor === userId() ? known : null);

/** Google Drive needs a Kal Voe sign-in: the server keeps the Google one on that account. */
export function googleDriveAvailable(): boolean {
  return Boolean(suiteState().userId);
}

/** Whether the account has its Google Drive linked; null until the server has answered. */
export const googleDriveLinked = linked;

export function googleDriveConnected(): boolean {
  return linked() === true;
}

/** Settings' Connected services: the account's Google Drive link, or null when the server could not be asked. */
export async function readGoogleLink(): Promise<GoogleLink | null> {
  const link = await googleLink();
  if (link) learn(link.connected);
  return link;
}

/** Ends the Google Drive link on the account (Settings' Connected services, Unlink). */
export async function disconnectGoogleDrive(): Promise<void> {
  await unlinkGoogle();
  learn(false);
}

/** Ask the server once, so the buttons can say Connect when Google isn't connected yet. */
export function checkGoogleDrive(then?: () => void): void {
  if (!googleDriveAvailable()) return;
  void googleConnected().then((answer) => {
    if (answer !== null) learn(answer);
    then?.();
  });
}

function words(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

const SKELETON = '<li class="home-drive-skeleton" aria-hidden="true"></li><li class="home-drive-skeleton is-short" aria-hidden="true"></li>';

/** Survey's "Open from OneDrive" frame (components/DriveFilePicker.jsx): the title, a sentence under it, the x, then the list. */
function googleDialog(title: string, message: string): { dialog: HomeDialog; status: HTMLParagraphElement; body: HTMLDivElement } {
  const dialog = openHomeDialog({
    title,
    message,
    width: 420,
    className: "home-drive",
    bodyHtml: '<div class="home-drive-stack" data-google-body></div><div class="home-drive-say"><p class="home-drive-status" role="status"></p></div>',
  });
  return { dialog, status: dialog.card.querySelector<HTMLParagraphElement>("[role=status]")!, body: dialog.card.querySelector<HTMLDivElement>("[data-google-body]")! };
}

/**
 * Connect when needed. Call during the click: a sign-in tab is opened at once
 * (browsers block one opened later), and closed again if Google is connected.
 */
async function ensureConnected(status: HTMLParagraphElement, dialog: HomeDialog): Promise<void> {
  if (linked()) return;
  // The desktop app opens Google in the person's own browser, so it needs no window.
  const outside = Boolean(window.kalvoeDesktop?.drive);
  const tab = outside ? null : window.open("about:blank", "_blank");
  if (!tab && !outside) {
    // A linked account needs no tab, so ask before blaming the browser.
    if (linked() === null) learn(await googleConnected());
    if (linked()) return;
    throw new Error("Your browser stopped the Google sign-in tab. Allow pop-ups for Plot, then try again.");
  }
  if (tab) tab.opener = null;
  try {
    learn(await googleConnected());
    if (linked()) return;
    status.textContent = "Say yes on the Google page in the new tab. Plot finishes on its own.";
    await connectGoogle(tab, { stopped: () => !dialog.isOpen() });
    learn(true);
  } finally {
    tab?.close();
  }
}

export function openGoogleDrive(onFile: (file: File) => void): void {
  if (!googleDriveAvailable()) return;
  const { dialog, status, body } = googleDialog("Open from Google Drive", "Pick a file to bring into Plot. This list shows the files your Kal Voe apps already share with Google Drive.");
  const list = document.createElement("ul");
  list.className = "home-drive-list is-steady";
  list.setAttribute("aria-label", "Google Drive files");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "home-dialog-btn";
  more.textContent = "Load more";
  more.hidden = true;
  const note = document.createElement("p");
  note.className = "home-drive-note";
  note.textContent = "File not here? Download it from Google Drive, then upload it from this device.";
  const again = document.createElement("button");
  again.type = "button";
  again.className = "home-dialog-btn is-primary";
  again.dataset.googleAgain = "";
  again.hidden = true;
  body.append(note, list);
  status.after(again, more);
  let cursor: string | undefined;
  let busy = false;

  const fail = (error: unknown, fallback: string) => {
    if (needsConnect(error)) learn(false);
    status.textContent = words(error, fallback);
    list.querySelectorAll(".home-drive-skeleton").forEach((each) => each.remove());
    // Nothing listed yet: the way on is a button here, not closing and opening the window.
    again.hidden = list.childElementCount > 0 && linked() === true;
    again.textContent = linked() === false ? "Connect Google Drive" : "Try again";
  };
  const add = (files: GoogleFile[]) => {
    for (const file of files) {
      // The whole row opens it, as in Survey's picker.
      const row = document.createElement("li");
      const open = document.createElement("button");
      open.type = "button";
      open.className = "home-drive-row";
      open.innerHTML = `${icon("file", 14)}<span></span>`;
      open.querySelector("span")!.textContent = file.name;
      open.onclick = () => void pick(file);
      row.append(open);
      list.append(row);
    }
  };
  const load = async () => {
    status.textContent = "Loading Google Drive…";
    if (!list.childElementCount) list.innerHTML = SKELETON;
    // A page can hold only files Plot does not open; look a few pages on before saying there are none.
    for (let page = 0; page < 5; page += 1) {
      const next = await listGoogleFiles(cursor);
      if (!dialog.isOpen()) return;
      list.querySelectorAll(".home-drive-skeleton").forEach((each) => each.remove());
      add(next.files);
      cursor = next.cursor;
      if (next.files.length || !cursor) break;
    }
    more.hidden = !cursor;
    status.textContent = list.childElementCount ? "" : cursor ? "No Plot files in the newest ones. Load more to look further back." : "No Plot files shared with your Kal Voe apps yet.";
  };
  const pick = async (file: GoogleFile) => {
    if (busy) return;
    busy = true;
    body.inert = true;
    dialog.hold(true);
    status.textContent = `Downloading ${file.name}…`;
    try {
      const got = await downloadGoogleFile(file);
      dialog.close();
      onFile(got);
    } catch (error) {
      fail(error, "Plot couldn't download that Google Drive file.");
    } finally {
      busy = false;
      body.inert = false;
      dialog.hold(false);
    }
  };
  more.onclick = () => {
    more.disabled = true;
    void load().catch((error) => fail(error, "Could not list Google Drive files. Try again.")).finally(() => { more.disabled = false; });
  };
  // Straight from the click, so the browser lets the sign-in tab open.
  const start = () => {
    again.hidden = true;
    status.textContent = "Opening Google Drive…";
    void ensureConnected(status, dialog).then(load).catch((error) => fail(error, "Could not open Google Drive. Try again."));
  };
  again.onclick = start;
  start();
}

export type GoogleSaveFormat = { id: string; label: string };

/**
 * Save an export to My Drive › Plot: pick a format, Plot makes it, and it
 * goes up in one upload. `make` builds the file for the chosen format.
 */
export function openGoogleSave(
  formats: readonly GoogleSaveFormat[],
  make: (format: string) => Promise<{ blob: Blob; name: string }>,
  signIn?: () => void,
): void {
  const { dialog, status, body } = googleDialog("Save to Google Drive", `Pick a format. Plot saves it in Google Drive › ${GOOGLE_SAVE_FOLDER}.`);
  if (!googleDriveAvailable()) {
    // Signed out: say why, and offer the Kal Voe sign-in, as New / Import does.
    status.textContent = "Sign in to Kal Voe to use Google Drive.";
    if (signIn) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "home-dialog-btn is-primary";
      button.dataset.googleSignIn = "";
      button.textContent = "Sign in";
      button.onclick = () => { dialog.close(); signIn(); };
      status.after(button);
      button.focus({ preventScroll: true });
    }
    return;
  }
  // Learn whether Google is linked before the first click, so a linked user gets no blank tab.
  if (linked() === null) checkGoogleDrive();
  const actions = document.createElement("div");
  actions.className = "home-drive-formats";
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", "Format");
  body.append(actions);
  let busy = false;
  for (const format of formats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "home-dialog-btn";
    button.dataset.googleSave = format.id;
    button.textContent = format.label;
    button.onclick = () => {
      if (busy) return;
      busy = true;
      body.inert = true;
      // Connect first, inside the click, so a sign-in tab may open.
      const connected = ensureConnected(status, dialog);
      void connected.then(async () => {
        status.textContent = `Making ${format.label}…`;
        const file = await make(format.id);
        if (!dialog.isOpen()) return;
        status.textContent = "Saving to Google Drive…";
        const saved = await saveToGoogleDrive(file.blob, file.name);
        if (!dialog.isOpen()) return;
        status.replaceChildren(`Saved in Google Drive › ${saved.folder} as `);
        const link = saved.webViewLink && /^https:\/\//.test(saved.webViewLink) ? document.createElement("a") : null;
        if (link) {
          link.href = saved.webViewLink!;
          link.target = "_blank";
          link.rel = "noreferrer";
          link.textContent = saved.name;
          status.append(link);
        } else status.append(saved.name);
      }).catch((error) => {
        const connect = needsConnect(error);
        if (connect) learn(false);
        // The next pick opens Google's sign-in, so say that.
        status.textContent = connect ? "Google Drive is not connected. Pick a format again to connect it."
          : words(error, "Could not save to Google Drive. Try again.");
      }).finally(() => {
        busy = false;
        body.inert = false;
      });
    };
    actions.append(button);
  }
}
