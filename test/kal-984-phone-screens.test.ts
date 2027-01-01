import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Container } from "postcss";
import { describe, expect, it } from "vitest";

/** What a stylesheet sets on one selector. `phone` keeps only the rules inside a phone @media. */
function setOn(file: string, selector: string, phone: boolean): Map<string, string> {
  const props = new Map<string, string>();
  postcss.parse(readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8")).walkRules((rule) => {
    let media = "";
    for (let up = rule.parent as Container | undefined; up && up.type !== "root"; up = up.parent as Container | undefined) {
      if (up.type === "atrule") media += (up as AtRule).params;
    }
    if (phone !== /max-(device-)?(width|height)/.test(media)) return;
    if (!rule.selectors.map((one) => one.replace(/\s+/g, " ")).includes(selector)) return;
    rule.each((node) => { if (node.type === "decl") props.set(node.prop, node.value); });
  });
  return props;
}

describe("KAL-984: Plot's phone screens in Safari's engine", () => {
  // 2 of 426 Typicals could be reached: the wrapper broke the chain of heights, so the list ran down a page that can't scroll.
  it("lets the Blocks and Typicals panes scroll", () => {
    expect(setOn("home.css", "[data-home-typicals]", true).get("display")).toBe("contents");
    expect(setOn("home.css", ".home-panes.is-three", true).get("overflow-y")).toBe("auto");
    expect(setOn("home.css", ".home-panes.is-three > .home-side-preview > .home-preview", true).get("height")).toBe("auto");
  });

  it("stands the three panes side by side on a phone held sideways", () => {
    expect(setOn("home.css", ".home-panes.is-three", true).get("flex-direction")).toBe("row");
  });

  // Details was tapped and the main menu opened: the page title lay over the row's menu.
  it("opens a row's menu over the page title", () => {
    const title = Number(setOn("home.css", ".home-section", false).get("z-index"));
    expect(Number(setOn("home.css", ".home-menu", true).get("z-index"))).toBeGreaterThan(title);
  });

  it("scrolls the account menu when the phone is too short for it", () => {
    const menu = setOn("home.css", ".home-profile-menu", true);
    expect(menu.get("overflow-y")).toBe("auto");
    expect(menu.get("max-height")).toContain("100dvh");
  });

  // The Details sheet hangs on the body, so a button styled under #app fell back to a solid blue one.
  it("gives the Details sheet a close button that is styled outside #app", () => {
    const sheet = readFileSync(new URL("../src/shell/home-phone.ts", import.meta.url), "utf8");
    expect(sheet).toMatch(/class="home-dialog-x" data-home-details-close/);
    expect(setOn("home.css", ".home-dialog-x", false).size).toBeGreaterThan(0);
  });

  it("hides the Selecting Viewport hint while a message shows on a phone", () => {
    expect(setOn("edit.css", "body:has(.is-phone .toast-stack > .toast) .frame-pick-hint", false).get("visibility")).toBe("hidden");
  });

  it("gives the blue bar's line its own row on an upright phone", () => {
    expect(setOn("edit-mode.css", ".is-phone .mode-strip", true).get("flex-wrap")).toBe("wrap");
    expect(setOn("edit-mode.css", ".is-phone .mode-line", true).get("flex")).toBe("1 0 100%");
  });
});
