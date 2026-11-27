/**
 * The pages and banners that carry a browser's saved jobs from Plot's old
 * address to its new one (move-jobs.ts does the copying).
 *
 * The jobs are tied to the address they were saved at, so the new address
 * asks the old one for them:
 *  1. The new address (`?plot-move=receive`) opens the old address
 *     (`?plot-move=send&to=<new address>`) in a small window.
 *  2. The old address checks that `to` is on its list of new addresses and
 *     says hello to the window that opened it, at that address only.
 *  3. The new address asks; the old address reads its saved jobs and sends
 *     them; the new address adds them (never overwriting) and says done.
 * Every message is checked for the sender's address and window. When a
 * browser blocks the window, a file does the same job: download it at the
 * old address, choose it at the new one.
 */

import { isNewHome, isOldHome, NEW_HOMES, ANNOUNCE_MOVE } from "./move-config.ts";
import type { Snapshot } from "./move-read.ts";

export const MOVE_PARAM = "plot-move";
export const DONE_KEY = "plot.move.done";
export const DISMISSED_KEY = "plot.move.banner-dismissed";

/** Messages between the two addresses. */
export type MoveMessage =
  | { readonly type: "plot-move/hello" }
  | { readonly type: "plot-move/request" }
  | { readonly type: "plot-move/jobs"; readonly snapshot: Snapshot }
  | { readonly type: "plot-move/done" }
  | { readonly type: "plot-move/failed"; readonly message: string };

export type MoveRoute = "receive" | "send" | null;

/** Which move page the address asks for, if any. */
export function moveRoute(search: string): MoveRoute {
  const value = new URLSearchParams(search).get(MOVE_PARAM);
  return value === "receive" || value === "send" ? value : null;
}

export function messageType(data: unknown): string | null {
  return typeof data === "object" && data !== null && typeof (data as { type?: unknown }).type === "string" ? (data as { type: string }).type : null;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function button(text: string, onClick: () => void, quiet = false): HTMLButtonElement {
  const node = el("button", quiet ? "move-button is-quiet" : "move-button", text);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

export function setting(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A browser that won't save a setting just shows the banner again.
  }
}

/** A page in place of the app: a heading, a line of status and room for buttons. */
export function page(
  app: HTMLElement,
  heading: string,
  intro: string,
): {
  status: HTMLParagraphElement;
  actions: HTMLDivElement;
  extra: HTMLDivElement;
} {
  const root = el("main", "move-page");
  root.setAttribute("data-move-page", "");
  const status = el("p", "move-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const actions = el("div", "move-actions");
  const extra = el("div", "move-extra");
  root.append(el("h1", "", heading), el("p", "move-intro", intro), status, actions, extra);
  app.replaceChildren(root);
  return { status, actions, extra };
}

export function say(status: HTMLElement, text: string, tone: "plain" | "good" | "bad" = "plain"): void {
  status.textContent = text;
  status.dataset.tone = tone;
}

export function dateStamp(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A small bar over the app with one action and a way to close it. */
function banner(text: string, action: string, go: () => void, onClose: () => void): void {
  const bar = el("div", "move-banner");
  bar.setAttribute("role", "status");
  bar.setAttribute("data-move-banner", "");
  const close = (): void => {
    bar.remove();
    onClose();
  };
  bar.append(el("span", "", text), button(action, go), button("Not now", close, true));
  document.body.append(bar);
}

/** After the app starts: point people at the move, once, until they close it. */
export function showMoveBanner(): void {
  const here = window.location.origin;
  if (isNewHome(here)) {
    if (setting(DONE_KEY) || setting(DISMISSED_KEY)) return;
    banner(
      "Used Plot at its old address? Bring your saved jobs here.",
      "Bring my jobs",
      () => {
        window.location.search = `?${MOVE_PARAM}=receive`;
      },
      () => remember(DISMISSED_KEY, new Date().toISOString()),
    );
  } else if (ANNOUNCE_MOVE && isOldHome(here) && NEW_HOMES[0]) {
    const target = NEW_HOMES[0];
    if (setting(DISMISSED_KEY)) return;
    banner(
      "Plot has a new address. Your jobs can come with you.",
      "Go there",
      () => {
        window.location.href = `${target}/?${MOVE_PARAM}=receive`;
      },
      () => remember(DISMISSED_KEY, new Date().toISOString()),
    );
  }
}
