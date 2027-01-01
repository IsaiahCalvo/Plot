/**
 * Home's toasts, Survey's (ToastHost.jsx and toastQueue.js, KAL-907 round 5
 * P13/P14, KAL-988): a stack of at most four at the bottom centre, 24px up.
 * Each rises 8px in over the toast time and drops 4px on its way out; the
 * others glide to their new places. A note stays 3s, trouble 9s; a pointer
 * or the focus on one holds its clock. A click anywhere on it puts it away.
 *
 * "Moved to Archive · Undo" is Survey's UndoToast: one at a time, 24px from
 * the foot, 5s for one file and 6s for more, a new one in the old one's
 * place; while it is up the stack stands above it.
 *
 * A drawing keeps Plot's own toast under the Sheet tabs, clear of its bottom
 * dock; Home has no dock, so its toast is Survey's.
 */
export type HomeToast = {
  readonly text: string;
  readonly kind?: "ok" | "error" | "warn";
  readonly action?: { readonly label: string; readonly run: () => void } | null;
  /** How long it stays, when not the 3s of a note or the 9s of trouble. */
  readonly ms?: number;
  /** The Undo of an Archive: "one" for one file, "many" for more. It takes its own place at the foot. */
  readonly undo?: "one" | "many";
  /** Its clock runs on under the mouse: what its button undoes goes out when the time is up. */
  readonly steady?: true;
};

type Shown = {
  readonly el: HTMLElement;
  readonly key: string;
  readonly undo: boolean;
  text: string;
  action: HomeToast["action"];
  timer: number | undefined;
  /** What is left on the clock, and when it last started. */
  left: number;
  since: number;
  held: boolean;
};

const MAX = 4;
const live: Shown[] = [];

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Survey's clocks: a note 3s, trouble and caution 9s, an Undo 5s for one and 6s for more. */
export function homeToastMs(toast: HomeToast): number {
  if (toast.ms !== undefined) return toast.ms;
  if (toast.undo) return toast.undo === "many" ? 6000 : 5000;
  return toast.kind === "error" || toast.kind === "warn" ? 9000 : 3000;
}

function stack(undo: boolean): HTMLElement {
  const attr = undo ? "data-home-undo" : "data-home-toasts";
  let host = document.querySelector<HTMLElement>(`[${attr}]`);
  if (!host) {
    host = document.createElement("div");
    host.className = `home-toast-stack${undo ? " is-undo" : ""}`;
    host.setAttribute(attr, "");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
  }
  return host;
}

const WARN_SVG = `<span class="home-toast-icon" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg></span>`;

/** The toast's markup, for tests and for the host. */
export function homeToastHtml(toast: HomeToast): string {
  const action = toast.action ? `<button type="button" class="home-toast-action" data-home-toast-action>${esc(toast.action.label)}</button>` : "";
  const tip = toast.undo ? "" : ` data-tip="Dismiss" data-tip-side="top"`;
  return `<div class="home-toast" data-kind="${toast.kind ?? "ok"}" role="${toast.kind === "error" ? "alert" : "status"}"${tip}>${toast.kind === "warn" ? WARN_SVG : ""}<span class="home-toast-text">${esc(toast.text)}</span>${action}</div>`;
}

/** Every toast on screen with where it is drawn now; hand it to `glideFrom` once the page has changed. */
function places(): Map<HTMLElement, number> {
  return new Map([...document.querySelectorAll<HTMLElement>(".home-toast:not(.is-leaving)")].map((el) => [el, el.getBoundingClientRect().top]));
}

/** The toasts that stay glide to their new places (Survey's FLIP): nothing is shoved. */
function glideFrom(before: Map<HTMLElement, number>): void {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  for (const [el, top] of before) {
    if (!el.isConnected || el.classList.contains("is-leaving") || typeof el.animate !== "function") continue;
    const by = top - el.getBoundingClientRect().top;
    if (Math.abs(by) < 0.5) continue;
    el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 150, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
  }
}

function markUndo(): void {
  document.documentElement.toggleAttribute("data-home-undo-open", live.some((each) => each.undo));
}

function run(toast: Shown): void {
  window.clearTimeout(toast.timer);
  toast.held = false;
  toast.since = performance.now();
  toast.timer = window.setTimeout(() => leave(toast), toast.left);
}

function hold(toast: Shown): void {
  if (toast.held) return;
  toast.held = true;
  window.clearTimeout(toast.timer);
  toast.left = Math.max(0, toast.left - (performance.now() - toast.since));
}

/** Take one toast away: it fades and drops 4px, then goes, and the rest close up. `at once` for one that is replaced. */
function leave(toast: Shown, atOnce = false): void {
  const at = live.indexOf(toast);
  if (at < 0) return;
  live.splice(at, 1);
  window.clearTimeout(toast.timer);
  const before = places();
  if (atOnce) toast.el.remove();
  else {
    toast.el.classList.add("is-leaving");
    toast.el.inert = true;
    let gone = false;
    const done = () => {
      if (gone) return;
      gone = true;
      const was = places();
      toast.el.remove();
      glideFrom(was);
    };
    toast.el.addEventListener("animationend", done, { once: true });
    window.setTimeout(done, 400);
  }
  markUndo();
  glideFrom(before);
}

/** Take the toasts away. With a key, only that one. */
export function hideHomeToast(key?: string): void {
  for (const toast of [...live]) if (key === undefined || toast.key === key) leave(toast);
}

/** True while an Undo toast is up: a second Archive adds to it (Survey's), so Undo brings back both. */
export function homeUndoIsUp(): boolean {
  return live.some((each) => each.undo);
}

/**
 * Show a toast. The same key again while it shows changes its words in place
 * and starts its clock again, so a repaint never replays its entry.
 */
export function showHomeToast(toast: HomeToast, key = `${toast.kind ?? "ok"}:${toast.text}`): void {
  if (typeof document === "undefined") return;
  const ms = homeToastMs(toast);
  const undo = Boolean(toast.undo);
  const same = live.find((each) => each.key === key && !each.undo && !undo);
  if (same) {
    if (same.text !== toast.text || Boolean(same.action) !== Boolean(toast.action) || same.el.dataset.kind !== (toast.kind ?? "ok")) {
      const holder = document.createElement("div");
      holder.innerHTML = homeToastHtml(toast);
      const fresh = holder.firstElementChild as HTMLElement;
      same.el.innerHTML = fresh.innerHTML;
      same.el.dataset.kind = toast.kind ?? "ok";
      same.text = toast.text;
    }
    same.action = toast.action;
    same.left = ms;
    if (same.held) same.since = performance.now();
    else run(same);
    return;
  }
  const before = places();
  // One Undo at a time: the new one takes the old one's place.
  if (undo) for (const old of live.filter((each) => each.undo)) leave(old, true);
  const host = stack(undo);
  host.insertAdjacentHTML("beforeend", homeToastHtml(toast));
  const el = host.lastElementChild as HTMLElement;
  const shown: Shown = { el, key, undo, text: toast.text, action: toast.action, timer: undefined, left: ms, since: 0, held: false };
  live.push(shown);
  el.addEventListener("click", (event) => {
    const acted = event.target instanceof Element && event.target.closest("[data-home-toast-action]");
    if (undo && !acted) return;
    const go = shown.action?.run;
    leave(shown);
    if (acted) go?.();
  });
  // The Undo toast keeps its own clock, as Survey's; the rest wait while they are read.
  if (!undo && !toast.steady) {
    el.addEventListener("pointerenter", () => hold(shown));
    el.addEventListener("pointerleave", () => { if (live.includes(shown)) run(shown); });
    el.addEventListener("focusin", () => hold(shown));
    el.addEventListener("focusout", () => { if (live.includes(shown)) run(shown); });
  }
  markUndo();
  const stacked = live.filter((each) => !each.undo);
  if (stacked.length > MAX) leave(stacked[0]!);
  glideFrom(before);
  run(shown);
}
