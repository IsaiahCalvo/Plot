import { LIBRARY_SETS } from "../library/catalog.ts";
import { closePhoneDrawer } from "./bind-chrome.ts";
import { icon } from "./icons.ts";

/**
 * About Plot: the credits the licenses ask for, in one place he can find from
 * the main menu (and the phone's File drawer), instead of the Libraries panel.
 *
 * It lives outside `#app`, on `document.body`, so the app's repaints do not
 * take it down, and it closes on Close, Escape or a press on the backdrop.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Credit = { what: string; who: string; license: string; note?: string };

function credits(): Credit[] {
  const drawio = LIBRARY_SETS.map((set) => set.name).join(" and ");
  return [
    {
      what: `${drawio} symbols`,
      who: "Copyright JGraph Ltd and draw.io AG",
      license: "Apache License 2.0",
      note: "Converted from the draw.io stencils. License and notice ship in vendor/drawio.",
    },
    {
      what: "Geist and Geist Mono fonts",
      who: "Copyright Vercel, in collaboration with basement.studio",
      license: "SIL Open Font License 1.1",
    },
    { what: "Lucide icons", who: "Copyright Lucide contributors", license: "ISC License" },
    { what: "PDF.js", who: "Copyright Mozilla Foundation", license: "Apache License 2.0" },
  ];
}

export function renderAboutDialogHtml(): string {
  const rows = credits()
    .map(
      (item) => `<li class="about-credit">
          <b>${esc(item.what)}</b>
          <span>${esc(item.who)}</span>
          <span class="about-license">${esc(item.license)}</span>
          ${item.note ? `<span class="about-note">${esc(item.note)}</span>` : ""}
        </li>`,
    )
    .join("");
  return `<div class="dialog-backdrop about-backdrop" data-about-dialog>
      <div class="dialog about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-title">
        <div class="dialog-head">
          <h2 id="about-title">About Plot</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-about-close aria-label="Close">${icon("x", 14)}</button>
        </div>
        <p class="about-lead">Shop drawings for low-voltage contractors. Plot uses these free parts, with thanks.</p>
        <p><a href="https://kalvoe.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a> · <a href="https://kalvoe.com/terms" target="_blank" rel="noopener noreferrer">Terms</a> · <a href="https://kalvoe.com/docs/plot" target="_blank" rel="noopener noreferrer">Docs</a></p>
        <ul class="about-credits">${rows}</ul>
      </div>
    </div>`;
}

function closeAbout(): void {
  document.querySelector("[data-about-dialog]")?.remove();
  window.removeEventListener("keydown", onKey, true);
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeAbout();
  }
}

export function openAbout(): void {
  closeAbout();
  document.body.insertAdjacentHTML("beforeend", renderAboutDialogHtml());
  const root = document.querySelector<HTMLElement>("[data-about-dialog]");
  root?.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target === root || target.closest("[data-about-close]")) {
      closeAbout();
    }
  });
  window.addEventListener("keydown", onKey, true);
  root?.querySelector<HTMLButtonElement>("[data-about-close]")?.focus();
}

/** Any `[data-open-about]` opens it: the menu row and the phone File row. */
if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotAbout) {
    marks.__plotAbout = true;
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-open-about]")) {
        return;
      }
      // Close the menu or drawer it came from first. The menu closes through the
      // app's own Escape, sent only while it is open so nothing else hears it.
      if (document.querySelector(".file-popover:not([hidden])")) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      }
      closePhoneDrawer();
      openAbout();
    });
  }
}
