/**
 * The one banner for the job file's safety: a save that failed, a file that
 * changed elsewhere, a read-only tab, a damaged file. It lives outside `#app`
 * so the desk's repaint never takes it away, and it stays until the problem is
 * gone or he acts (Survey's StorageFailureBanner: honest, plain, one action).
 */

import { glideFrom } from "./flip-glide.ts";

export type BannerKind = "failed" | "conflict" | "readonly" | "damaged";
export type BannerAction = { label: string; primary?: boolean; run: () => void };

let host: HTMLElement | null = null;
let showing: BannerKind | null = null;
let lastKey = "";

function ensureHost(): HTMLElement {
  if (host && host.isConnected) return host;
  host = document.createElement("div");
  host.className = "save-banner";
  host.dataset.saveBanner = "";
  host.setAttribute("role", "alert");
  host.hidden = true;
  document.body.append(host);
  // The Projects page makes room for the banner under its bar instead of
  // sliding it over the "Projects" head (UI audit 35): it reads this height.
  if (typeof ResizeObserver !== "undefined") {
    const el = host;
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--save-banner-h", `${el.offsetHeight}px`);
    }).observe(el);
  }
  return host;
}

/**
 * On the Projects page the list moves down to make room for the banner
 * (save-guard.css). It moved in one frame; it glides there now, by a
 * transform on the toast time, as the banner slides in or fades (KAL-864).
 */
function withLandingGlide(change: () => void): void {
  const body = document.querySelector<HTMLElement>(".desk-stack.is-landing .landing-body");
  const was = body?.getBoundingClientRect();
  change();
  if (body && was) glideFrom(body, was, "--motion-toast");
}

export function showBanner(input: { kind: BannerKind; tone: "error" | "info"; text: string; actions: BannerAction[] }): void {
  const el = ensureHost();
  const key = `${input.kind}|${input.tone}|${input.text}|${input.actions.map((a) => a.label).join("|")}`;
  showing = input.kind;
  if (el.hidden) withLandingGlide(() => (el.hidden = false));
  el.dataset.kind = input.kind;
  el.dataset.tone = input.tone;
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren();
  const text = document.createElement("p");
  text.className = "save-banner-text";
  text.textContent = input.text;
  el.append(text);
  if (input.actions.length > 0) {
    const row = document.createElement("div");
    row.className = "save-banner-actions";
    for (const action of input.actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = action.primary ? "btn-primary" : "btn-secondary";
      button.textContent = action.label;
      button.addEventListener("click", () => action.run());
      row.append(button);
    }
    el.append(row);
  }
}

/** Hide the banner; with a kind, only when that is what it shows. */
export function hideBanner(kind?: BannerKind): void {
  if (!host || (kind && showing !== kind)) return;
  const el = host;
  if (!el.hidden) withLandingGlide(() => (el.hidden = true));
  showing = null;
  lastKey = "";
}

/** He tried to change a read-only job: draw the eye to why nothing happened. */
export function pulseBanner(): void {
  if (!host || host.hidden) return;
  host.classList.remove("is-pulse");
  void host.offsetWidth;
  host.classList.add("is-pulse");
}

export function bannerKind(): BannerKind | null {
  return showing;
}
