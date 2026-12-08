/**
 * Google Drive in New / Import and in Share (KAL-916), through the Kal Voe
 * account (src/suite/google-drive.ts): the same Google sign-in Survey and
 * Walkthru use, so it needs no Google keys of Plot's own. The list shows the
 * files the suite's apps share with Google (drive.file); files made elsewhere
 * are downloaded first and uploaded from this device.
 */
import { suiteState } from "../suite/suite-account.ts";
import {
  connectGoogle, downloadGoogleFile, googleConnected, GOOGLE_SAVE_FOLDER, listGoogleFiles, needsConnect, saveToGoogleDrive,
  type GoogleFile,
} from "../suite/google-drive.ts";

let known: boolean | null = null;

/** Google Drive needs a Kal Voe sign-in: the server keeps the Google one on that account. */
export function googleDriveAvailable(): boolean {
  return Boolean(suiteState().userId);
}

export function googleDriveConnected(): boolean {
  return known === true;
}

/** Forgets what this tab knows about the Google Drive link (Settings' Connected services, Unlink). */
export function disconnectGoogleDrive(): void {
  known = null;
}

/** Ask the server once, so the buttons can say Connect when Google isn't connected yet. */
export function checkGoogleDrive(then?: () => void): void {
  if (!googleDriveAvailable()) return;
  void googleConnected().then((answer) => {
    if (answer !== null) known = answer;
    then?.();
  });
}

function words(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function googleDialog(label: string): { dialog: HTMLDialogElement; status: HTMLParagraphElement; body: HTMLDivElement } {
  const dialog = document.createElement("dialog");
  dialog.className = "dialog home-import";
  dialog.setAttribute("aria-label", label);
  dialog.innerHTML = `<header><h2>${label}</h2><form method="dialog"><button class="p-btn">Close</button></form></header>
    <p class="home-import-status" role="status"></p><div data-google-body></div>`;
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return { dialog, status: dialog.querySelector("p")!, body: dialog.querySelector<HTMLDivElement>("[data-google-body]")! };
}

/**
 * Connect when needed. Call during the click: a sign-in tab is opened at once
 * (browsers block one opened later), and closed again if Google is connected.
 */
async function ensureConnected(status: HTMLParagraphElement, dialog: HTMLDialogElement): Promise<void> {
  const tab = known ? null : window.open("about:blank", "_blank");
  if (!tab) {
    if (known) return;
    throw new Error("Allow pop-ups for Plot, then try Google Drive again.");
  }
  tab.opener = null;
  try {
    known = await googleConnected();
    if (known) return;
    status.textContent = "Finish signing in with Google…";
    await connectGoogle(tab, { cancelled: () => !dialog.open });
    known = true;
  } finally {
    tab.close();
  }
}

export function openGoogleDrive(onFile: (file: File) => void): void {
  if (!googleDriveAvailable()) return;
  const { dialog, status, body } = googleDialog("Google Drive");
  const list = document.createElement("ul");
  list.className = "home-source-list";
  const more = document.createElement("button");
  more.className = "p-btn";
  more.textContent = "Load more";
  more.hidden = true;
  const note = document.createElement("p");
  note.className = "landing-empty-note";
  note.textContent = "This list shows files your Kal Voe apps already share with Google Drive. For other files, download them from Google Drive and upload them from this device.";
  body.append(list, more, note);
  let cursor: string | undefined;
  let busy = false;

  const fail = (error: unknown, fallback: string) => {
    if (needsConnect(error)) known = false;
    status.textContent = words(error, fallback);
  };
  const add = (files: GoogleFile[]) => {
    for (const file of files) {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = file.name;
      const open = document.createElement("button");
      open.type = "button";
      open.className = "p-btn";
      open.textContent = "Import into Plot";
      open.onclick = () => void pick(file);
      row.append(name, open);
      list.append(row);
    }
  };
  const load = async () => {
    status.textContent = "Loading Google Drive…";
    const page = await listGoogleFiles(cursor);
    if (!dialog.open) return;
    add(page.files);
    cursor = page.cursor;
    more.hidden = !cursor;
    status.textContent = list.childElementCount ? "" : "No Plot files shared with your Kal Voe apps yet.";
  };
  const pick = async (file: GoogleFile) => {
    if (busy) return;
    busy = true;
    body.inert = true;
    status.textContent = `Downloading ${file.name}…`;
    try {
      const got = await downloadGoogleFile(file);
      if (!dialog.open) return;
      dialog.close();
      onFile(got);
    } catch (error) {
      fail(error, "Plot couldn't download that Google Drive file.");
    } finally {
      busy = false;
      body.inert = false;
    }
  };
  more.onclick = () => void load().catch((error) => fail(error, "Could not list Google Drive files. Try again."));
  status.textContent = "Opening Google Drive…";
  void ensureConnected(status, dialog).then(load).catch((error) => fail(error, "Could not open Google Drive. Try again."));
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
  const { dialog, status, body } = googleDialog("Save to Google Drive");
  if (!googleDriveAvailable()) {
    // Signed out: say why, and offer the Kal Voe sign-in, as New / Import does.
    status.textContent = "Sign in to Kal Voe to use Google Drive.";
    if (signIn) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "p-btn is-primary";
      button.dataset.googleSignIn = "";
      button.textContent = "Sign in";
      button.onclick = () => { dialog.close(); signIn(); };
      body.append(button);
      button.focus({ preventScroll: true });
    }
    return;
  }
  // Learn whether Google is linked before the first click, so a linked user gets no blank tab.
  if (known === null) checkGoogleDrive();
  const actions = document.createElement("div");
  actions.className = "home-import-actions";
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", "Format");
  const where = document.createElement("p");
  where.className = "landing-empty-note";
  where.textContent = `Saves in Google Drive › ${GOOGLE_SAVE_FOLDER}.`;
  body.append(actions, where);
  let busy = false;
  for (const format of formats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "p-btn";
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
        if (!dialog.open) return;
        status.textContent = "Saving to Google Drive…";
        const saved = await saveToGoogleDrive(file.blob, file.name);
        if (!dialog.open) return;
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
        if (needsConnect(error)) known = false;
        status.textContent = words(error, "Could not save to Google Drive. Try again.");
      }).finally(() => {
        busy = false;
        body.inert = false;
      });
    };
    actions.append(button);
  }
}
