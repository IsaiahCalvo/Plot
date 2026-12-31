/**
 * Google Drive in New / Import and in Share (KAL-916), through the Kal Voe
 * account (src/suite/google-drive.ts): the same Google sign-in Survey and
 * Walkthru use, so it needs no Google keys of Plot's own. The window that lists
 * the files is file-window.ts.
 */
import { suiteState } from "../suite/suite-account.ts";
import { fileListsFor } from "../suite/file-lists.ts";
import { connectGoogle, googleConnected, googleLink, unlinkGoogle, type GoogleLink } from "../suite/google-drive.ts";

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
  fileListsFor(userId()).drop("google/");
}

/** The question on its way: New / Import and what loads its lists ahead ask it at once. */
let asking: { who: string | null; answer: Promise<void> } | null = null;
/** Ask the server once, so the buttons can say Connect when Google isn't connected yet. */
export function checkGoogleDrive(then?: () => void): void {
  if (!googleDriveAvailable()) return;
  const who = userId();
  if (asking?.who !== who) {
    const mine = { who, answer: googleConnected().then((answer) => {
      if (answer !== null && who === userId()) learn(answer);
      if (asking === mine) asking = null;
    }) };
    asking = mine;
  }
  void asking!.answer.then(() => then?.());
}

/**
 * Connect when needed. Call during the click: a sign-in tab is opened at once
 * (browsers block one opened later), and closed again if Google is connected.
 */
export async function connectGoogleInTab({ say, stopped }: { say?: (words: string) => void; stopped: () => boolean }): Promise<void> {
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
    say?.("Say yes on the Google page in the new tab. Plot finishes on its own.");
    await connectGoogle(tab, { stopped });
    learn(true);
  } finally {
    tab?.close();
  }
}

/** Whether this account's Google is linked, asked once; throws when the server can't be asked. */
export async function googleReady(): Promise<boolean> {
  if (linked() === null) {
    const answer = await googleConnected();
    if (answer === null) throw new Error("Could not reach Google Drive. Check your connection.");
    learn(answer);
  }
  return linked() === true;
}

/** Google said the link has ended: the next press connects again. */
export function forgetGoogle(): void {
  learn(false);
}
