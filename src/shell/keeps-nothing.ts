/**
 * A browser that lets this site save nothing (public/keep-boot.js found it so). Plot works from memory while the tab is
 * open, says that plainly, never says Up to date, and asks before the tab closes over changed work.
 */
const root = (): HTMLElement | undefined => globalThis.document?.documentElement;

export function keepsNothing(): boolean {
  return root()?.dataset?.keepsNothing !== undefined;
}

/** A job was changed: closing the tab would lose it. */
export function noteUnkeptWork(): void {
  if (keepsNothing()) root()!.dataset.keepsNothing = "changed";
}

export function losesWorkOnClose(): boolean {
  return root()?.dataset?.keepsNothing === "changed";
}

const ALLOW = "To fix it, let this site save data in your browser's settings, then reload the page.";
export const KEEPS_NOTHING_WHY = `Your browser doesn't let Plot save, so your work is lost when you close this tab. To keep a job, open Share and press Save a copy of this job. ${ALLOW}`;
const NO_SIGN_IN = `You can't sign in here, because your browser doesn't let Plot save anything. ${ALLOW}`;

/** Microsoft's page brings him back to a fresh Plot, with neither the sign-in nor the open job. */
export const NO_ONEDRIVE = `You can't connect OneDrive here, because your browser doesn't let Plot save anything. ${ALLOW}`;

/** Over the page, for a step that needs the browser to save: signing in. */
export function sayNoSignIn(): void {
  document.querySelector("[data-keeps-nothing-note]")?.remove();
  const note = document.createElement("div");
  note.className = "load-banner";
  note.setAttribute("role", "alert");
  note.dataset.keepsNothingNote = "";
  const text = document.createElement("span");
  text.textContent = NO_SIGN_IN;
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "OK";
  close.addEventListener("click", () => note.remove());
  note.append(text, close);
  document.body.append(note);
}
