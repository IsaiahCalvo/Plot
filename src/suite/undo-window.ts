/**
 * Survey's undoWindow.js: "You left it. Undo." hides the thing at once and
 * tells the server a few seconds later. If the window closes in between, the
 * wait ends there and the change goes out on the way, so what was left does
 * not come back at the next start. While the page is going, the Kal Voe client
 * sends with `keepalive`, which outlives the page.
 */
const waiting = new Set<() => void>();
let leaving = false;
let listening = false;

function listen(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pagehide", () => {
    leaving = true;
    for (const run of [...waiting]) run();
  });
  // Back from the browser's page cache: ordinary requests again.
  window.addEventListener("pageshow", () => { leaving = false; });
}

/** Runs `send` after `ms`, or at once when the page closes. Answers with the way to call it off, for Undo. */
export function afterUndoWindow(send: () => void, ms: number): () => void {
  listen();
  const cancel = () => {
    clearTimeout(timer);
    waiting.delete(run);
  };
  const run = () => {
    cancel();
    send();
  };
  const timer = setTimeout(run, ms);
  waiting.add(run);
  return cancel;
}

/** The browser holds 64 KB of `keepalive` for one page: only a small request can outlive it. */
const SMALL = 60_000;

/** What a request needs to finish after the page is gone; as it was while the page stays. */
export function leavingInit(init?: RequestInit): RequestInit | undefined {
  if (!leaving || (init?.body != null && !(typeof init.body === "string" && init.body.length < SMALL))) return init;
  return { ...init, keepalive: true };
}
