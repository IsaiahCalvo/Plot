import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountMenuHtml, homeNavHtml } from "../src/shell/home.ts";

/** Issue 845: New / Import keeps Tab inside, and Home's Account menu takes the keys as the document's menus do. */

describe("Keys on Home", () => {
  it("marks New / Import modal, so Tab stays inside it (KAL-907 round 5: Survey's DialogCard)", () => {
    const source = readFileSync("src/shell/home-import.ts", "utf8");
    expect(source).toContain("openHomeDialog({");
    const dialog = readFileSync("src/shell/home-dialog.ts", "utf8");
    expect(dialog).toContain('aria-modal="true"');
    expect(dialog).toMatch(/event\.key === "Tab"[^]*?last\.focus\(\)[^]*?first\.focus\(\)/);
  });

  it("builds the Account menu as a menu button: a button that opens a menu of items, signed out and signed in", () => {
    for (const nav of [homeNavHtml("documents"), homeNavHtml("documents", { email: "pat@example.com", online: true } as never)]) {
      expect(nav).toMatch(/<button type="button" class="home-profile-chip" data-home-profile-chip aria-haspopup="menu" aria-expanded="false" aria-label="Open account menu"/);
    }
    for (const menu of [accountMenuHtml(undefined, "dev"), accountMenuHtml({ email: "pat@example.com", online: true }, "dev")]) {
      expect(menu).toMatch(/<div class="home-profile-menu" role="menu" aria-label="Account menu"/);
      const buttons = menu.match(/<button [^>]*>/g) ?? [];
      expect(buttons.length).toBe(6);
      for (const button of buttons) expect(button).toContain('role="menuitem"');
    }
  });

  it("shuts the Account menu when Tab leaves it, and Esc hands focus back to its button", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const bind = main.slice(main.indexOf("function bindAccountMenu("), main.indexOf("function bindHome(): void {"));
    expect(bind).toMatch(/event\.key === "Escape"[^]*?closeAccountMenu\(true\)/);
    expect(bind).toMatch(/event\.key === "Tab" && menu\.contains\(event\.target\)[^]*?closeAccountMenu\(true\)/);
    expect(bind).toMatch(/"ArrowDown", "ArrowUp", "Home", "End"/);
  });
});
