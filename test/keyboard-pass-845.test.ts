import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { homeNavHtml } from "../src/shell/home.ts";

/** Issue 845: New / Import keeps Tab inside, and Home's Account menu takes the keys as the document's menus do. */

describe("Keys on Home", () => {
  it("marks New / Import modal, so the dialog trap keeps Tab inside it", () => {
    const source = readFileSync("src/shell/home-import.ts", "utf8");
    expect(source).toContain('dialog.setAttribute("aria-modal", "true");');
    // modal-trap.ts traps every dialog that says so.
    expect(readFileSync("src/shell/modal-trap.ts", "utf8")).toContain(`const MODAL = '[aria-modal="true"]';`);
  });

  it("builds the Account menu as a menu button: a button that opens a menu of items, signed out and signed in", () => {
    for (const nav of [homeNavHtml("documents"), homeNavHtml("documents", { email: "pat@example.com", online: true } as never)]) {
      expect(nav).toMatch(/<summary aria-label="Account menu" aria-haspopup="menu">/);
      expect(nav).toMatch(/<div class="home-profile-menu" role="menu" aria-label="Account">/);
      const menu = nav.slice(nav.indexOf('class="home-profile-menu"'), nav.indexOf("</details>"));
      const buttons = menu.match(/<button [^>]*>/g) ?? [];
      expect(buttons.length).toBe(4);
      for (const button of buttons) expect(button).toContain('role="menuitem"');
    }
  });

  it("shuts the Account menu when Tab leaves it, and Esc hands focus back to its button", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toMatch(/addEventListener\("focusout", \(event\) => \{\s*const menu = [^\n]*\.home-profile\[open\]/);
    expect(main).toMatch(/menu\.open = false;\s*menu\.querySelector\("summary"\)\?\.focus\(\);/);
    // Shift+Tab off the first row shuts it too, and lands on the button.
    expect(main).toContain('const backOut = event.key === "Tab" && event.shiftKey && event.target === first;');
  });

  it("rings a summary button reached with Tab", () => {
    expect(readFileSync("src/styles/chrome.css", "utf8")).toMatch(/:where\(button, summary, select, \[tabindex\]/);
  });
});
