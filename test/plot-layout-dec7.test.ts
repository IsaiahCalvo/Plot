import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { viewKey, keyText } from "../src/shell/keymap.ts";
import { renderTopBarHtml, resetOpenTabs, withOpenJob, withoutTab, type OpenTab } from "../src/shell/open-tabs.ts";
import { BARS_SIZES, barsNow, barsSize, bottomBarsInset, pageBarsInset, resetBarsSize, setBarsRoom, setBarsSize, shownBarsSize, toggleBarsCompact, toggleBarsShown } from "../src/shell/bottom-bars.ts";
import { renderBottomStripHtml } from "../src/shell/zoom-control.ts";
import { toolbarsMenuHtml } from "../src/shell/rail-foot.ts";
import { renderDockHtml, renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { stripShift } from "../src/shell/pane-slide.ts";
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

  // Isaiah, Dec 30 2026: "we should also have the expanded version too, like we used to have" (KAL-1071).
  it("starts Large, and Small and Hidden are one choice away", () => {
    expect(barsSize.get()).toBe("large");
    expect(BARS_SIZES).toEqual(["large", "small", "hidden"]);
    setBarsSize("small");
    expect(barsSize.get()).toBe("small");
  });

  it("stands Small where Large has no room, and comes back Large with the room", () => {
    expect(setBarsRoom(1080, 860)).toBe(false);
    expect(barsNow()).toBe("large");
    expect(setBarsRoom(740, 727)).toBe(true);
    expect([barsNow(), barsSize.get(), bottomBarsInset()]).toEqual(["small", "large", 64]);
    // The page at Fit keeps its place: a panel that folds the tools must not fit the whole page again (KAL-1071).
    expect([pageBarsInset(1440), pageBarsInset(1000)]).toEqual([114, 64]);
    expect(renderDockHtml({ tool: "select" })).toMatch(/data-bars-toggle aria-disabled="true"[^>]*data-tip="Make the window bigger to show all the tools"/);
    expect(setBarsRoom(1080, 860)).toBe(true);
    expect(barsNow()).toBe("large");
    // A table open under the plan leaves too little height.
    expect(setBarsRoom(1080, 300)).toBe(true);
    expect(barsNow()).toBe("small");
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

  it("has the size button at the tool bar's end, as well as in Toolbars at the rail's foot", () => {
    expect(renderDockHtml({ tool: "select" })).toMatch(/data-bars-toggle aria-disabled="false"[^>]*data-tip="Show one line of tools"/);
    setBarsSize("small");
    expect(renderDockHtml({ tool: "select" })).toMatch(/data-bars-toggle[^>]*data-tip="Show all the tools"/);
    expect(renderDockHtml({ tool: "select" })).not.toContain('data-flyout="bars"');
    expect(renderToolBarHtml({ tool: "select", hasUnderlay: false })).not.toContain("bars-show");
    expect(toolbarsMenuHtml()).toContain('data-flyout="bars"');
  });

  it("names each group, and the name opens its whole list", () => {
    const html = renderDockHtml({ tool: "select" });
    const names = [...html.matchAll(/data-flyout="g-[^"]+"[^>]*data-tip="More ([^"]+) tools"[^>]*><span class="dock-name">([^<]+)</g)].map((m) => [m[1], m[2]]);
    expect(names.map(([, name]) => name)).toEqual(["Select", "Draw", "Shapes", "Text", "Measure", "Insert", "Elements", "Modify", "Edit"]);
    for (const [tip, name] of names) expect(tip).toBe(name);
    expect(html).toContain('<span class="dock-word">Saved tools</span>');
  });

  it("keeps the page clear of the bars at Fit, by their size", () => {
    expect(bottomBarsInset("large")).toBe(114);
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
    expect(css).toMatch(/#app \.desk-stack\.bars-large :is\(\.dock, \.bottom-strip\),[^{]*\{\s*--bars-h: var\(--h-dock\);/);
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

describe("the strip of Pages stands in the middle", () => {
  it("centers while it fits, and glides half the room the left panel takes", () => {
    expect(readStyle("chrome")).toMatch(/\.sheet-tabs \{[^}]*right: var\(--sp-2\);\s*width: max-content;\s*max-width: var\(--tabs-room\);\s*margin-inline: auto;/);
    // 1000 px of canvas, 8 px at each end, the panel takes 300.
    expect(stripShift(1000, 200, 300, 8)).toBe(150);
    // A strip that fills the canvas moves by all of it.
    expect(stripShift(1000, 2000, 300, 8)).toBe(300);
  });
});
