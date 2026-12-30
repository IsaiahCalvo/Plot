import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nativeMenuPlan } from "../src/vendor/survey-feel/utils/nativeContextMenuGuard.js";

const on = (match: Record<string, unknown>) => ({ defaultPrevented: false, pointerType: "mouse", clientX: 5, clientY: 5, target: { tagName: "DIV", closest: () => null, ...match } });
const plan = (event: object) => nativeMenuPlan(event, { touch: false, selection: null, desktopSpelling: false });

// The owner's rule of 2026-11-12: the browser's own right-click menu never shows, but in a text field, for its spelling.
describe("the browser's own right-click menu (KAL-1016)", () => {
  it("shows nowhere but in a text field", () => {
    expect(plan(on({})).block).toBe(true);
    expect(plan(on({ tagName: "INPUT", type: "text" })).block).toBe(false);
    expect(plan(on({ tagName: "INPUT", type: "checkbox" })).block).toBe(true);
  });

  it("leaves a menu of Plot's own alone, and gives a link its two rows", () => {
    expect(plan({ ...on({}), defaultPrevented: true })).toEqual({ block: false, menu: null });
    const link = { getAttribute: () => "https://plot.kalvoe.com/", href: "https://plot.kalvoe.com/" };
    expect(plan(on({ closest: (sel: string) => (sel === "a[href]" ? link : null) })).menu).toEqual({ kind: "link", href: link.href });
  });

  it("is bound at the start, after every menu of Plot's own", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    expect(main).toMatch(/\nbindOwnMenu\(\);/);
  });
});
