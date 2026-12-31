/**
 * This account's kept file lists (KAL-1082, vendor/survey-feel/keptLists.js):
 * one holder for the page, so the file window, what warms it and New / Import
 * share the lists and never ask twice for the same one.
 */
import { clearKeptLists, keptLists, type KeptLists } from "../vendor/survey-feel/keptLists.js";

/** OneDrive works with no Kal Voe account, so its lists need a name to be kept under. */
const NO_ACCOUNT = "no-account";
const local = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
let held: { owner: string; kept: KeptLists } | null = null;

export function fileListsFor(userId: string | null | undefined): KeptLists {
  const owner = userId ?? NO_ACCOUNT;
  if (held?.owner !== owner) held = { owner, kept: keptLists(local(), owner) };
  return held.kept;
}

/** Signed out, or someone else signed in: nobody else's lists stay on the device. */
export function keepOnlyFileListsOf(userId: string | null): void {
  const owner = userId ?? NO_ACCOUNT;
  if (held && held.owner !== owner) {
    // An answer still on its way leaves nothing behind.
    held.kept.end();
    held = null;
  }
  const storage = local();
  if (storage) clearKeptLists(storage, { except: owner });
}
