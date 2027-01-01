import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stripTabOrder, stripTabTarget } from "../src/shell/strip-tab-order.ts";

/** Issue 844: the plan shows the 2px ring when Tab reaches it, and Tab walks the dock, then the strip beside it, then the Properties panel. */

type El = { name: string; at: "dock" | "strip" | "panel" | "other" };
const el = (name: string, at: El["at"]): El => ({ name, at });
// The page's own order: the strip's markup sits at the foot of the panel.
const page = [el("Views", "other"), el("plan", "other"), el("Pan", "dock"), el("Toolbar size", "dock"), el("Project", "panel"), el("Collapse", "panel"), el("Page name", "panel"), el("Snap", "strip"), el("Zoom", "strip"), el("Hide properties", "other")];
const inDock = (one: El) => one.at === "dock";
const inStrip = (one: El) => one.at === "strip";
const names = (list: readonly El[]) => list.map((one) => one.name);
const find = (name: string) => page.find((one) => one.name === name)!;
const next = (name: string, back = false) => stripTabTarget(page as never[], find(name) as never, back, inDock as never, inStrip as never) as unknown as El | null;

describe("Tab order at the foot of the window", () => {
  it("puts Snap and Zoom right after the dock, before the Properties panel", () => {
    expect(names(stripTabOrder(page as never[], inDock as never, inStrip as never) as unknown as El[])).toEqual(["Views", "plan", "Pan", "Toolbar size", "Snap", "Zoom", "Project", "Collapse", "Page name", "Hide properties"]);
  });

  it("steps in only where the page's own order goes elsewhere, both ways", () => {
    expect(next("Toolbar size")?.name).toBe("Snap");
    expect(next("Zoom")?.name).toBe("Project");
    expect(next("Page name")?.name).toBe("Hide properties");
    expect(next("Snap")).toBeNull();
    expect(next("Pan")).toBeNull();
    expect(next("Project")).toBeNull();
    expect(next("Snap", true)?.name).toBe("Toolbar size");
    expect(next("Project", true)?.name).toBe("Zoom");
    expect(next("Hide properties", true)?.name).toBe("Page name");
    expect(next("Collapse", true)).toBeNull();
  });

  it("leaves the order alone with no strip or no dock on screen", () => {
    const noStrip = page.filter((one) => one.at !== "strip");
    expect(names(stripTabOrder(noStrip as never[], inDock as never, inStrip as never) as unknown as El[])).toEqual(names(noStrip));
    const noDock = page.filter((one) => one.at !== "dock");
    expect(names(stripTabOrder(noDock as never[], inDock as never, inStrip as never) as unknown as El[])).toEqual(names(noDock));
  });

  it("is installed with the app", () => {
    expect(readFileSync("src/main.ts", "utf8")).toContain('import "./shell/strip-tab-order.ts";');
  });
});

describe("Focus rings the keys show", () => {
  it("rings the plan inside its edge when Tab reaches it, and never after a click, another key, a reload or a page turn", () => {
    const css = readFileSync("src/styles/desk.css", "utf8");
    expect(css).toMatch(/html\[data-focus-ring="keyboard"\] \.desk\[data-tab-focus\]:focus-visible \{\s*outline: 2px solid var\(--focus\);\s*outline-offset: -2px;/);
  });

  it("rings a typing field, or the box round a search field, only while the keys move focus", () => {
    const css = readFileSync("src/styles/chrome.css", "utf8");
    expect(css).toMatch(/html\[data-focus-ring="keyboard"\] :is\(input:not\([^)]*\), textarea, \[contenteditable\]:not\(\[contenteditable="false"\]\)\):focus-visible:not\(:is\(\.p-search, \.search, \.find-field, \.tn-search, \.cp-field, \.arg-pill\) \*\) \{\s*outline: 2px solid var\(--focus\) !important;/);
    expect(css).toMatch(/html\[data-focus-ring="keyboard"\] :is\(\.p-search, \.search, \.find-field, \.tn-search, \.cp-field, \.arg-pill\):has\(:focus-visible\) \{\s*outline: 2px solid var\(--focus\) !important;/);
  });
});
