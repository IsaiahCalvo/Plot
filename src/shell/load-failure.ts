/**
 * Words for a part of Plot that did not load (bughunt 11). The app loads
 * pdf.js, its worker, the paper fonts and the Excel reader only when a step
 * needs them. On the hosted test site a file can be missing from the upload,
 * or the connection drops; the browser then says "Failed to fetch dynamically
 * imported module: https://...". Plot says what happened and what to do
 * (docs/ui/writing-rules.md). site.html says the same before the app starts.
 */

import { failureWords, isRawWords } from "../vendor/survey-feel/failureWords.js";

export const LOAD_FAILED = "Part of Plot didn't load, so that step stopped. Reload the page to try again.";

/** With no internet a reload would lose the page, so the words never ask for one. site-load-boot.js says the same. */
export const LOAD_OFFLINE = "You're offline, and that step needs a part of Plot that isn't here yet. Try it again when you're back online.";

const LOAD_ERROR = /dynamically imported module|Importing a module script failed|Failed to load module script|Unable to preload|Setting up fake worker failed|Loading chunk|ChunkLoadError/i;

/** True when a message is the browser's words for a script or style that did not load. */
export function isLoadFailure(message: string): boolean {
  return LOAD_ERROR.test(message);
}

/** For a step that can do without its plan reading, but not without the part that reads: a file must not go out half right. */
export function stopIfUnloaded(error: unknown): never[] {
  if (isLoadFailure(error instanceof Error ? error.message : String(error))) throw error;
  return [];
}

export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Runs `again` once: when the internet is back, or in a few seconds when it never went (a file the site did not give). */
export function whenPartsMayLoad(again: () => void): void {
  if (isOffline()) window.addEventListener("online", again, { once: true });
  else window.setTimeout(again, 8000);
}

/**
 * The message, or Plot's plain words when the browser, a parser or the server
 * wrote it ("Failed to fetch", "Cannot read properties of undefined"). Every
 * error toast passes through here (KAL-1003).
 */
export function plainLoadWords(message: string): string {
  if (isLoadFailure(message)) return isOffline() ? LOAD_OFFLINE : LOAD_FAILED;
  return isRawWords(message) ? failureWords("That didn't work", message) : message;
}
