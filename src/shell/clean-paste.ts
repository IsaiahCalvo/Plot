/**
 * Every paste in the app leaves the signs nobody sees behind (`unseen-signs.ts`). A field that reads the paste
 * itself (a Schedule, the title block) gets the clean words; a plain field gets them typed in, so Ctrl+Z still
 * takes the paste back. A password is never touched.
 */
import { onlyWhatShows } from "../document/unseen-signs.ts";

export function installCleanPaste(root: Window = window): void {
  root.addEventListener("paste", (event) => {
    const field = event.target instanceof Element ? event.target.closest<HTMLElement>("input, textarea, [contenteditable]") : null;
    if (field instanceof HTMLInputElement && field.type === "password") return;
    const data = event.clipboardData;
    const raw = data?.getData("text/plain") ?? "";
    // A table keeps its rows: only the breaks inside a cell become a space.
    const clean = onlyWhatShows(raw, raw.includes("\t") ? " " : "\n");
    if (!data || clean === raw) return;
    Object.defineProperty(event, "clipboardData", {
      value: new Proxy(data, {
        get(of, key) {
          if (key === "getData") return (kind: string) => (/^text(\/plain)?$/i.test(kind) ? clean : of.getData(kind));
          const value: unknown = Reflect.get(of, key, of);
          return typeof value === "function" ? value.bind(of) : value;
        },
      }),
    });
    if (!field) return;
    // Asked last: a field with a paste of its own has done it by now.
    root.addEventListener("paste", (later) => {
      if (later !== event || event.defaultPrevented) return;
      event.preventDefault();
      document.execCommand("insertText", false, field instanceof HTMLInputElement ? clean.replace(/\s*\n\s*/g, " ") : clean);
    }, { once: true });
  }, true);
}
