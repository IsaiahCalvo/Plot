/**
 * Home's toasts, Survey's (ToastHost.jsx, KAL-907 round 5 P13/P14): one at
 * a time, bottom centre 24px up, rising 8px in over the toast time and
 * fading as it drops 4px on the way out. An action (Undo) sits at its right
 * end. A drawing keeps Plot's own toast under the Sheet tabs, clear of its
 * bottom dock; Home has no dock, so its toast is Survey's.
 */
export type HomeToast = {
  readonly text: string;
  readonly kind?: "ok" | "error";
  readonly action?: { readonly label: string; readonly run: () => void } | null;
  /** How long it stays; an action or an error stays 8s, a plain note 3s. */
  readonly ms?: number;
};

let shown: { el: HTMLElement; timer: number | undefined; key: string } | null = null;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function stack(): HTMLElement {
  let host = document.querySelector<HTMLElement>("[data-home-toasts]");
  if (!host) {
    host = document.createElement("div");
    host.className = "home-toast-stack";
    host.setAttribute("data-home-toasts", "");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
  }
  return host;
}

/** The toast's markup, for tests and for the host. */
export function homeToastHtml(toast: HomeToast): string {
  const action = toast.action ? `<button type="button" class="home-toast-action" data-home-toast-action>${esc(toast.action.label)}</button>` : "";
  return `<div class="home-toast" data-kind="${toast.kind ?? "ok"}" role="${toast.kind === "error" ? "alert" : "status"}"><span class="home-toast-text">${esc(toast.text)}</span>${action}</div>`;
}

/** Take the toast away: it fades and drops 4px (Survey's toast exit), then goes. With a key, only that toast. */
export function hideHomeToast(key?: string): void {
  if (!shown || (key !== undefined && shown.key !== key)) return;
  const { el, timer } = shown;
  shown = null;
  window.clearTimeout(timer);
  el.classList.add("is-leaving");
  el.inert = true;
  const done = () => el.remove();
  el.addEventListener("animationend", done, { once: true });
  window.setTimeout(done, 400);
}

/**
 * Show a toast. The same words again (the same key) while it shows only
 * restart its time, so a repaint never replays its entry.
 */
export function showHomeToast(toast: HomeToast, key = `${toast.kind ?? "ok"}:${toast.text}`): void {
  if (typeof document === "undefined") return;
  const ms = toast.ms ?? (toast.action || toast.kind === "error" ? 8000 : 3000);
  if (shown && shown.key === key) {
    window.clearTimeout(shown.timer);
    shown.timer = window.setTimeout(() => hideHomeToast(), ms);
    return;
  }
  hideHomeToast();
  const host = stack();
  host.insertAdjacentHTML("beforeend", homeToastHtml(toast));
  const el = host.lastElementChild as HTMLElement;
  el.querySelector("[data-home-toast-action]")?.addEventListener("click", () => {
    hideHomeToast();
    toast.action?.run();
  });
  shown = { el, timer: window.setTimeout(() => hideHomeToast(), ms), key };
}
