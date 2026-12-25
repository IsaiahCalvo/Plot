import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { viewKey, keyText } from "../src/shell/keymap.ts";
import { renderTopBarHtml, resetOpenTabs, withOpenJob, withoutTab, type OpenTab } from "../src/shell/open-tabs.ts";
import { BARS_SIZES, barsSize, bottomBarsInset, resetBarsSize, setBarsSize, shownBarsSize, toggleBarsCompact, toggleBarsShown } from "../src/shell/bottom-bars.ts";
import { renderBottomStripHtml } from "../src/shell/zoom-control.ts";
import { toolbarsMenuHtml } from "../src/shell/rail-foot.ts";
import { renderDockHtml, renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { readStyle } from "./styles.ts";

// Isaiah, Dec 7 2026: Cmd+0 still did not work properly; the right rail should sit in place and expand
// in and out as Survey's and Walkthru's do; a row of tabs across the top for several jobs; and a toggle
// for the bottom toolbars, all one height and corner, lined up (KAL-908).

const press = (key: string, more: Partial<{ code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({
  key,
  code: more.code ?? "",
  ctrlKey: more.ctrlKey ?? false,
  metaKey: more.metaKey ?? false,
  shiftKey: more.shiftKey ?? false,
  altKey: more.altKey ?? false,
});

describe("Cmd+0 works wherever the keys are", () => {
  it("reads Ctrl or ⌘ 0, 1 and 2 as Survey's three fits, and Ctrl +/- as zoom steps", () => {
    expect(viewKey(press("0", { ctrlKey: true, code: "Digit0" }))).toBe("fit-sheet");
    expect(viewKey(press("0", { metaKey: true, code: "Digit0" }))).toBe("fit-sheet");
    expect(viewKey(press("0", { ctrlKey: true, code: "Numpad0" }))).toBe("fit-sheet");
    expect(viewKey(press("1", { ctrlKey: true, code: "Digit1" }))).toBe("fit-width");
    expect(viewKey(press("2", { metaKey: true, code: "Digit2" }))).toBe("fit-height");
    expect(viewKey(press("=", { ctrlKey: true, code: "Equal" }))).toBe("in");
    expect(viewKey(press("-", { ctrlKey: true, code: "Minus" }))).toBe("out");
    expect(keyText("fit-height")).toBe("Ctrl 2");
  });

  it("leaves a plain 0, Alt 0 (fold the left panel) and Ctrl Shift 0 alone", () => {
    expect(viewKey(press("0", { code: "Digit0" }))).toBeNull();
    expect(viewKey(press("0", { altKey: true, code: "Digit0" }))).toBeNull();
    expect(viewKey(press(")", { ctrlKey: true, shiftKey: true, code: "Digit0" }))).toBeNull();
  });

  it("is run by the window's handler, not only the desk's, and the desk stops the ones it ran", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    expect(main).toMatch(/const view = viewKey\(event\);[\s\S]{0,200}event\.preventDefault\(\);/);
    const desk = readFileSync(new URL("../src/sheet/desk.ts", import.meta.url), "utf8");
    const zoomMap = desk.slice(desk.indexOf('if (matchesShortcut(event, "fit-sheet")) {'), desk.indexOf('if (matchesShortcut(event, "zoom-out")) {') + 200);
    expect(zoomMap.match(/event\.stopPropagation\(\);/g)).toHaveLength(5);
  });
});

describe("the tab strip across the top", () => {
  const a: OpenTab = { path: "Maple/Maple.plt", name: "Maple", id: "p-a" };
  const b: OpenTab = { path: "Oak/Oak.plt", name: "Oak", id: "p-b" };
  const c: OpenTab = { path: "Elm/Elm.plt", name: "Elm", id: "p-c" };

  afterEach(() => resetOpenTabs());

  it("adds a job once, and follows a rename by the job's id", () => {
    const one = withOpenJob([], a);
    expect(one).toEqual([a]);
    expect(withOpenJob(one, a)).toBe(one);
    const renamed = withOpenJob([a, b], { path: "Maple/Maple Street.plt", name: "Maple Street", id: "p-a" });
    expect(renamed.map((tab) => tab.name)).toEqual(["Maple Street", "Oak"]);
    expect(renamed[0]!.path).toBe("Maple/Maple Street.plt");
  });

  it("closing a tab goes to the one on its right, else its left, else Home", () => {
    expect(withoutTab([a, b, c], b.path)).toEqual({ tabs: [a, c], next: c });
    expect(withoutTab([a, b, c], c.path)).toEqual({ tabs: [a, b], next: b });
    expect(withoutTab([a], a.path)).toEqual({ tabs: [], next: null });
  });

  it("draws Home first, each job with its name and X, and marks the one on screen", () => {
    const html = renderTopBarHtml({ active: b.path, tabs: [a, b], actionsHtml: "<i>actions</i>" });
    expect(html.indexOf("data-app-tab-home")).toBeLessThan(html.indexOf('data-app-tab="Maple/Maple.plt"'));
    expect(html).toContain('data-app-tab-home aria-current="false"');
    expect(html).toContain('data-app-tab="Oak/Oak.plt" data-tab-active="true" aria-current="page"');
    expect(html).toContain('data-app-tab-close="Maple/Maple.plt" aria-label="Close Maple"');
    expect(html).toContain('<div class="top-bar-end"><i>actions</i></div>');
    // On Home, Home is the tab on screen and no actions show.
    const home = renderTopBarHtml({ active: null, tabs: [a] });
    expect(home).toContain('data-app-tab-home aria-current="page"');
    expect(home).not.toContain("top-bar-end");
  });

  it("escapes a job's name", () => {
    expect(renderTopBarHtml({ active: null, tabs: [{ path: "x/y.plt", name: '<b>"A&B"</b>' }] })).toContain("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;");
  });

  it("is Survey's size: Home 168 wide, jobs 96 to 280, a 2px accent on the one on screen", () => {
    const css = readStyle("chrome");
    expect(css).toMatch(/#app \.app-tab\.is-home \{[^}]*flex: 0 0 168px;/);
    expect(css).toMatch(/#app \.app-tab\.is-job \{[^}]*min-width: 96px;[^}]*max-width: 280px;/);
    expect(css).toMatch(/#app \.app-tab\[aria-current="page"\] \{[^}]*border-top-color: var\(--accent\);/);
    expect(css).toMatch(/grid-template-areas:\s*"tabs tabs tabs tabs"\s*"rail panel desk right";/);
  });
});

describe("the right rail docks beside its strip", () => {
  it("keeps the column to the strip while shut, and the plan takes the room", () => {
    const tokens = readStyle("tokens");
    expect(tokens).toContain("--w-right-col: calc(var(--w-rail-strip) + var(--w-right-rail));");
    expect(tokens).toMatch(/:root\.plot-props-shut \{\s*--w-right-col: var\(--w-rail-strip\);/);
    const css = readStyle("chrome");
    expect(css).toContain("grid-template-columns: var(--w-rail-strip) auto minmax(0, 1fr) var(--w-right-col);");
    // Nothing floats over the plan any more.
    expect(css).not.toContain("is-props-idle");
    expect(css).not.toContain("props-pin");
  });
});

describe("the bars along the bottom", () => {
  afterEach(() => resetBarsSize());

  it("starts Small, and Large and Hidden are one choice away", () => {
    expect(barsSize.get()).toBe("small");
    expect(BARS_SIZES).toEqual(["large", "small", "hidden"]);
    setBarsSize("large");
    expect(barsSize.get()).toBe("large");
  });

  it("hides and shows from the rail's Toolbars card, and comes back at the size it had", () => {
    setBarsSize("large");
    toggleBarsShown();
    expect(barsSize.get()).toBe("hidden");
    expect(shownBarsSize()).toBe("large");
    toggleBarsShown();
    expect(barsSize.get()).toBe("large");
    toggleBarsCompact();
    expect(barsSize.get()).toBe("small");
  });

  it("keeps the size choice off the tool bar: Toolbars at the rail's foot has it, as in Survey", () => {
    expect(renderDockHtml({ tool: "select" })).not.toContain('data-flyout="bars"');
    expect(renderToolBarHtml({ tool: "select", hasUnderlay: false })).not.toContain("bars-show");
    expect(toolbarsMenuHtml()).toContain('data-flyout="bars"');
  });

  it("keeps the page clear of the bars at Fit, by their size", () => {
    expect(bottomBarsInset("large")).toBe(84);
    expect(bottomBarsInset("small")).toBe(64);
    expect(bottomBarsInset("hidden")).toBe(24);
  });

  it("gives the tool bar and the strip one height, one corner and one gap above the bottom", () => {
    const css = readStyle("chrome");
    const strip = css.slice(css.indexOf("#app .desk-stack:not(.is-phone) .bottom-strip {"));
    const rule = strip.slice(0, strip.indexOf("}"));
    expect(rule).toContain("height: var(--bars-h);");
    expect(rule).toContain("border-radius: var(--r-dock);");
    expect(rule).toContain("bottom: calc(var(--dock-gap) + env(safe-area-inset-bottom, 0px));");
    expect(css).toMatch(/#app \.desk-stack:not\(\.is-phone\) \.dock\.is-fold \{\s*height: var\(--bars-h\);/);
    expect(css).toMatch(/#app \.desk-stack\.bars-large \{\s*--bars-h: var\(--h-dock\);/);
    expect(css).toMatch(/\.dock \{[^}]*border-radius: var\(--r-dock\);/);
  });

  it("shows the whole scale, Viewport word included: the strip is as wide as what it holds", () => {
    const css = readStyle("chrome");
    expect(css).toMatch(/#app \.desk-stack:not\(\.is-phone\) \.bottom-strip \{[^}]*width: max-content;/);
    expect(css).toMatch(/#app \.desk-stack:not\(\.is-phone\) \.bottom-strip \.scale-word \{\s*flex: 0 0 auto;\s*overflow: visible;/);
    const html = renderBottomStripHtml({ scaleLabel: `3/64" = 1'-0"` });
    expect(html).toContain('<span class="strip-row">');
    expect(html.indexOf("strip-row")).toBeLessThan(html.indexOf("data-zoom-readout"));
  });
});
