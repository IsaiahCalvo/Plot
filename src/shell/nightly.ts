import { isNightly, saveNightly } from "../document/nightly.ts";

/**
 * Plot Nightly in the desk (docs/suite/plot-nightly.md). Opening Plot with `?nightly=1` turns it on for this device,
 * `?nightly=0` turns it off. While it is on, `<html>` carries `data-nightly` and the File menu shows a Nightly row
 * with a way out. Off, nothing here shows.
 */

/** The File menu's Nightly row; empty when Nightly is off. */
export function nightlyRowHtml(): string {
  if (!isNightly()) return "";
  return `<div class="menu-rule"></div>
        <div class="menu-nightly"><span class="nightly-tag">Nightly</span><span>Labor and other features in testing</span><button type="button" class="p-btn" data-nightly-off>Turn off</button></div>`;
}

function readUrl(): void {
  try {
    const url = new URL(window.location.href);
    const asked = url.searchParams.get("nightly");
    if (asked !== "1" && asked !== "0") return;
    saveNightly(asked === "1");
    url.searchParams.delete("nightly");
    window.history.replaceState(window.history.state, "", url.toString());
  } catch {
    // An odd address keeps the saved choice.
  }
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotNightly) {
    marks.__plotNightly = true;
    readUrl();
    if (isNightly()) document.documentElement.dataset.nightly = "";
    document.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-nightly-off]") : null;
      if (!button) return;
      saveNightly(false);
      window.location.reload();
    });
  }
}
