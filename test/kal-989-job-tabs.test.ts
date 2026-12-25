import { afterEach, describe, expect, it } from "vitest";
import { nearestSlot, tabListHtml } from "../src/shell/app-tab-strip.ts";
import { moveTab, openTabs, pathsToClose, renameTab, renderTopBarHtml, resetOpenTabs, withTabAt, type OpenTab } from "../src/shell/open-tabs.ts";
import { createTabStripGlide } from "../src/vendor/survey-feel/tabs/tabStripGlide.js";
import { MOTION_MS } from "../src/vendor/survey-feel/utils/motion.js";
import { readStyle } from "./styles.ts";

const a: OpenTab = { path: "Maple/Maple.plt", name: "Maple" };
const b: OpenTab = { path: "Oak/Oak.plt", name: "Oak" };
const c: OpenTab = { path: "Elm/Elm.plt", name: "Elm" };

afterEach(() => resetOpenTabs());

describe("job tabs work like Survey's document tabs (KAL-989)", () => {
  it("a dragged tab lands where it was dropped, and Home is never in the order", () => {
    expect(withTabAt([a, b, c], a.path, 2)).toEqual([b, c, a]);
    expect(withTabAt([a, b, c], c.path, 0)).toEqual([c, a, b]);
    const same = [a, b];
    expect(withTabAt(same, a.path, 0)).toBe(same);
    expect(withTabAt(same, "gone.plt", 1)).toBe(same);
    resetOpenTabs([a, b, c]);
    expect(moveTab(b.path, 9)).toBe(true);
    expect(openTabs().map((tab) => tab.name)).toEqual(["Maple", "Elm", "Oak"]);
  });

  it("takes the slot whose middle is nearest the held tab's", () => {
    const slots = [0, 100, 200].map((start) => ({ start, size: 100 }));
    expect(nearestSlot(slots, 0, 49)).toBe(0);
    expect(nearestSlot(slots, 0, 51)).toBe(1);
    expect(nearestSlot(slots, 0, 180)).toBe(2);
    expect(nearestSlot(slots, 2, -120)).toBe(1);
  });

  it("Close other tabs keeps the one clicked, Close all tabs keeps none", () => {
    expect(pathsToClose([a, b, c], "others", b.path)).toEqual([a.path, c.path]);
    expect(pathsToClose([a, b, c], "all", b.path)).toEqual([a.path, b.path, c.path]);
  });

  it("a rename keeps the tab in its place", () => {
    resetOpenTabs([a, b, c]);
    renameTab(b.path, { path: "Oak/Oak Street.plt", name: "Oak Street" });
    expect(openTabs()[1]).toEqual({ path: "Oak/Oak Street.plt", name: "Oak Street" });
  });

  it("lists every open job, the one on screen marked, each with its X", () => {
    const html = tabListHtml([a, b], b.path);
    expect(html).toContain("Open jobs (2)");
    expect(html).toContain("Close all");
    expect(html).toContain('aria-label="Close Maple"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(renderTopBarHtml({ active: null, tabs: [a, b] })).toContain('data-app-tabs-more aria-label="All open jobs (2)"');
  });

  it("moves on Survey's own strip glide, at the panel's time", () => {
    expect(typeof createTabStripGlide({ tabs: ".t", keyOf: () => "", closeButton: "button", strip: [] }).playTabFlip).toBe("function");
    expect(MOTION_MS.panel).toBe(200);
    const css = readStyle("chrome");
    expect(css).toMatch(/#app \.app-tab\.is-job \{[^}]*cursor: grab;/);
    expect(css).toMatch(/\.app-tab\.is-lifted \{[^}]*border-radius: var\(--drag-lift-radius\);/);
  });
});
